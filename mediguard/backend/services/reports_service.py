import json
from datetime import datetime
from typing import Dict, Any
from backend.database import get_db
from backend.models.schemas import ReportSummaryResponse, MedicationResponse, RiskAlert
from backend.services.adherence_service import calculate_adherence
from backend.safety.engine import safety_engine

def generate_patient_report(patient_id: str = "patient_sharma_001") -> ReportSummaryResponse:
    now_str = datetime.now().strftime("%Y-%m-%d %H:%M:%S")

    with get_db() as conn:
        cursor = conn.cursor()

        # 1. Patient Profile
        cursor.execute("SELECT * FROM patient_profiles WHERE id = ?", (patient_id,))
        patient = cursor.fetchone()
        if not patient:
            raise ValueError(f"Patient profile {patient_id} not found")

        allergies = json.loads(patient["allergies"] or "[]")
        conditions = json.loads(patient["conditions"] or "[]")

        # 2. Active Medications
        cursor.execute("""
        SELECT * FROM medications 
        WHERE patient_id = ? AND status = 'active'
        ORDER BY created_at ASC
        """, (patient_id,))
        med_rows = cursor.fetchall()
        active_medications = [MedicationResponse(**row) for row in med_rows]

        # 3. Adherence Statistics
        adh_stats = calculate_adherence(patient_id)
        # 30 day adherence approximation from database
        cursor.execute("""
        SELECT COUNT(*) as total,
               SUM(CASE WHEN status = 'TAKEN' THEN 1 ELSE 0 END) as taken,
               SUM(CASE WHEN status = 'MISSED' THEN 1 ELSE 0 END) as missed
        FROM dose_events
        WHERE patient_id = ?
        """, (patient_id,))
        dose_counts = cursor.fetchone()
        total_historical = dose_counts["total"] or 0
        taken_historical = dose_counts["taken"] or 0
        adherence_30day = round((taken_historical / total_historical * 100), 1) if total_historical > 0 else adh_stats.weekly_percentage

        # 4. Safety Screening
        raw_med_list = [dict(m) for m in med_rows]
        safety_analysis = safety_engine.analyze(raw_med_list, allergies, patient_id)
        
        cursor.execute("""
        SELECT * FROM risk_alerts 
        WHERE patient_id = ? AND status = 'active'
        ORDER BY created_at DESC
        """, (patient_id,))
        alert_rows = cursor.fetchall()
        active_alerts = [
            RiskAlert(
                id=r["id"],
                patient_id=r["patient_id"],
                risk_type=r["risk_type"],
                severity=r["severity"],
                title=r["title"],
                description=r["description"],
                recommendation=r["recommendation"],
                related_medications=json.loads(r["related_medications"] or "[]"),
                status=r["status"],
                created_at=r["created_at"]
            )
            for r in alert_rows
        ]

        # 5. Prescription Versions Count
        cursor.execute("SELECT COUNT(*) as cnt FROM prescription_versions WHERE patient_id = ?", (patient_id,))
        rx_ver_cnt = cursor.fetchone()["cnt"]

        # 6. Caregiver and Consent
        cursor.execute("""
        SELECT r.caregiver_name, r.relationship, r.status,
               c.share_adherence_status, c.share_missed_dose_alerts,
               c.share_safety_alerts, c.share_full_records
        FROM caregiver_relationships r
        LEFT JOIN consents c ON c.relationship_id = r.id
        WHERE r.patient_id = ?
        ORDER BY r.created_at DESC
        LIMIT 1
        """, (patient_id,))
        cg = cursor.fetchone()

        cg_name = cg["caregiver_name"] if cg else None
        cg_rel = cg["relationship"] if cg else None
        cg_consent = {
            "share_adherence_status": bool(cg["share_adherence_status"]) if cg else False,
            "share_missed_dose_alerts": bool(cg["share_missed_dose_alerts"]) if cg else False,
            "share_safety_alerts": bool(cg["share_safety_alerts"]) if cg else False,
            "share_full_records": bool(cg["share_full_records"]) if cg else False
        } if cg else {}

        # 7. Pending Professional Reviews
        cursor.execute("""
        SELECT id, issue_type, issue_description, status, created_at, reviewer_notes
        FROM professional_review_requests
        WHERE patient_id = ?
        ORDER BY created_at DESC
        LIMIT 5
        """, (patient_id,))
        review_rows = cursor.fetchall()
        pending_reviews = [dict(r) for r in review_rows]

        disclaimer = (
            "MediGuard AI is a clinical support, adherence monitoring, and medication organization platform. "
            "This report is generated for care coordination and patient empowerment. It does not constitute a "
            "medical diagnosis, prescription, or clinical endorsement. Always consult qualified healthcare professionals."
        )

        return ReportSummaryResponse(
            patient_name=patient["name"],
            age=patient["age"],
            gender=patient["gender"] or "Female",
            allergies=allergies,
            conditions=conditions,
            generated_at=now_str,
            active_medications=active_medications,
            regimen_complexity=safety_analysis.complexity.model_dump(),
            adherence_7day=adh_stats.weekly_percentage,
            adherence_30day=adherence_30day,
            missed_doses_count=adh_stats.missed_doses,
            safety_summary={
                "interactions_screened": len(active_medications),
                "allergy_conflicts": len(safety_analysis.alerts),
                "total_issues": safety_analysis.total_issues,
                "requires_review": safety_analysis.requires_review
            },
            active_safety_alerts=active_alerts,
            prescription_versions_count=rx_ver_cnt,
            caregiver_name=cg_name,
            caregiver_relationship=cg_rel,
            caregiver_consent=cg_consent,
            pending_reviews=pending_reviews,
            disclaimer=disclaimer
        )


def _format_time_12h(time_str: str) -> str:
    """Convert '08:30' or '2026-09-26 08:37:00' to '8:30 AM' / '8:37 AM'."""
    if not time_str:
        return "—"
    raw = str(time_str).strip()
    try:
        if " " in raw:
            time_part = raw.split(" ")[1]
        elif "T" in raw:
            time_part = raw.split("T")[1]
        else:
            time_part = raw
        parts = time_part.split(":")
        hour = int(parts[0])
        minute = int(parts[1])
        suffix = "AM" if hour < 12 else "PM"
        disp_hr = hour % 12
        if disp_hr == 0:
            disp_hr = 12
        return f"{disp_hr}:{minute:02d} {suffix}"
    except Exception:
        return raw


def _compute_late_minutes(scheduled_date: str, scheduled_time: str, taken_at: str):
    """Calculate integer minutes difference between scheduled datetime and actual taken_at."""
    if not scheduled_date or not scheduled_time or not taken_at:
        return None, None
    try:
        sched_dt = datetime.strptime(f"{scheduled_date} {scheduled_time[:5]}", "%Y-%m-%d %H:%M")
        raw_taken = str(taken_at).strip().replace("T", " ")
        if len(raw_taken) == 16:
            taken_dt = datetime.strptime(raw_taken, "%Y-%m-%d %H:%M")
        else:
            taken_dt = datetime.strptime(raw_taken[:19], "%Y-%m-%d %H:%M:%S")
        diff_min = int(round((taken_dt - sched_dt).total_seconds() / 60.0))
        if diff_min == 0:
            return 0, "Taken right on scheduled time"
        elif diff_min > 0:
            return diff_min, f"Taken {diff_min} minute{'s' if diff_min != 1 else ''} after scheduled time"
        else:
            early = abs(diff_min)
            return diff_min, f"Taken {early} minute{'s' if early != 1 else ''} before scheduled time"
    except Exception:
        return None, None


def get_detailed_intake_report(
    patient_id: str = "patient_sharma_001",
    period: str = "7days",
    start_date: str = None,
    end_date: str = None,
    medication_id: str = "ALL",
    status_filter: str = "ALL",
    actor_role: str = "patient",
    actor_name: str = "Mrs. Sharma"
) -> Dict[str, Any]:
    from datetime import timedelta
    from backend.models.schemas import DetailedIntakeReportResponse, IntakeTimelineEvent
    from backend.services.audit_service import log_audit_event

    today = datetime.now().date()
    today_str = today.strftime("%Y-%m-%d")

    if period == "today":
        s_date = today_str
        e_date = today_str
    elif period == "30days":
        s_date = (today - timedelta(days=29)).strftime("%Y-%m-%d")
        e_date = today_str
    elif period == "90days":
        s_date = (today - timedelta(days=89)).strftime("%Y-%m-%d")
        e_date = today_str
    elif period == "custom" and start_date and end_date:
        s_date = start_date
        e_date = end_date
    else:
        # Default: last 7 days
        s_date = (today - timedelta(days=6)).strftime("%Y-%m-%d")
        e_date = today_str

    with get_db() as conn:
        cursor = conn.cursor()

        # Check Caregiver Consent if requested by caregiver
        if actor_role.lower() == "caregiver":
            cursor.execute("""
            SELECT c.share_adherence_status, c.share_full_records, r.status
            FROM caregiver_relationships r
            LEFT JOIN consents c ON c.relationship_id = r.id
            WHERE r.patient_id = ?
            ORDER BY r.created_at DESC
            LIMIT 1
            """, (patient_id,))
            cg = cursor.fetchone()
            if not cg or cg["status"] != "active" or (not cg["share_adherence_status"] and not cg["share_full_records"]):
                log_audit_event(
                    patient_id=patient_id,
                    event_type="REPORT_ACCESS_DENIED",
                    actor=actor_name or "Caregiver",
                    actor_role="caregiver",
                    resource_type="intake_report",
                    resource_id=f"intake_{period}",
                    details={"reason": "Caregiver consent for adherence/intake records is revoked or inactive."}
                )
                raise PermissionError("Caregiver access to Detailed Medication Intake Report is restricted by patient privacy consent settings.")

        cursor.execute("SELECT * FROM patient_profiles WHERE id = ?", (patient_id,))
        patient = cursor.fetchone()
        patient_name = patient["name"] if patient else "Mrs. Sharma"

        # Query all actual recorded dose_events within [s_date, e_date]
        query_sql = """
        SELECT
            d.id as dose_event_id,
            d.medication_id,
            d.schedule_id,
            d.scheduled_date,
            d.scheduled_time,
            d.reminder_sent_at,
            d.second_reminder_sent_at,
            d.acknowledged_at,
            d.taken_at,
            d.status as raw_status,
            d.recorded_by,
            m.brand_name,
            m.generic_name,
            m.strength,
            m.dosage,
            m.instructions,
            s.time_of_day,
            s.meal_relation
        FROM dose_events d
        JOIN medications m ON d.medication_id = m.id
        LEFT JOIN medication_schedules s ON d.schedule_id = s.id
        WHERE d.patient_id = ? AND d.scheduled_date >= ? AND d.scheduled_date <= ?
        ORDER BY d.scheduled_date DESC, d.scheduled_time ASC
        """
        cursor.execute(query_sql, (patient_id, s_date, e_date))
        all_rows = [dict(r) for r in cursor.fetchall()]

    # Build timeline events and compute statistics
    timeline_events = []
    med_stats_map: Dict[str, Dict[str, Any]] = {}

    total_scheduled = 0
    taken_count = 0
    missed_count = 0
    not_confirmed_count = 0

    tod_counts = {
        "morning": {"total": 0, "taken": 0},
        "afternoon": {"total": 0, "taken": 0},
        "night": {"total": 0, "taken": 0}
    }

    for row in all_rows:
        med_id = row["medication_id"]
        brand_name = row.get("brand_name") or row["generic_name"]
        generic_name = row["generic_name"]
        strength = row["strength"]
        dosage = row.get("dosage") or "1 tablet"
        raw_status = (row["raw_status"] or "PENDING").upper()

        # Normalize status strictly from actual recorded dose event
        if raw_status == "TAKEN" and row.get("taken_at"):
            norm_status = "TAKEN"
        elif raw_status == "MISSED":
            norm_status = "MISSED"
        elif raw_status == "REMINDER_SENT":
            norm_status = "REMINDER_SENT"
        else:
            norm_status = "NOT_CONFIRMED"

        # Update per-medication breakdown (always across the date range so breakdown is complete)
        if med_id not in med_stats_map:
            med_stats_map[med_id] = {
                "medication_id": med_id,
                "brand_name": brand_name,
                "generic_name": generic_name,
                "strength": strength,
                "total_scheduled": 0,
                "taken": 0,
                "missed": 0,
                "not_confirmed": 0
            }
        med_stats_map[med_id]["total_scheduled"] += 1
        if norm_status == "TAKEN":
            med_stats_map[med_id]["taken"] += 1
        elif norm_status == "MISSED":
            med_stats_map[med_id]["missed"] += 1
        else:
            med_stats_map[med_id]["not_confirmed"] += 1

        # Filter by medication_id if specified
        if medication_id and medication_id.upper() != "ALL":
            if med_id != medication_id and medication_id.lower() not in brand_name.lower() and medication_id.lower() not in generic_name.lower():
                continue

        # Filter by status if specified
        if status_filter and status_filter.upper() != "ALL":
            sf = status_filter.upper()
            if sf == "REMINDER_SENT":
                if norm_status != "REMINDER_SENT" and not row.get("reminder_sent_at"):
                    continue
            elif sf == "NOT_CONFIRMED":
                if norm_status not in ("NOT_CONFIRMED", "REMINDER_SENT"):
                    continue
            elif norm_status != sf:
                continue

        # Tally filtered summary stats
        total_scheduled += 1
        if norm_status == "TAKEN":
            taken_count += 1
        elif norm_status == "MISSED":
            missed_count += 1
        else:
            not_confirmed_count += 1

        tod = (row.get("time_of_day") or "morning").lower()
        if tod not in tod_counts:
            tod = "morning"
        tod_counts[tod]["total"] += 1
        if norm_status == "TAKEN":
            tod_counts[tod]["taken"] += 1

        sched_time_fmt = _format_time_12h(row["scheduled_time"])
        rem1_fmt = _format_time_12h(row.get("reminder_sent_at")) if row.get("reminder_sent_at") else None
        rem2_fmt = _format_time_12h(row.get("second_reminder_sent_at")) if row.get("second_reminder_sent_at") else None
        ack_fmt = _format_time_12h(row.get("acknowledged_at")) if row.get("acknowledged_at") else None
        actual_fmt = _format_time_12h(row["taken_at"]) if (norm_status == "TAKEN" and row.get("taken_at")) else "—"

        late_min, late_desc = (None, None)
        if norm_status == "TAKEN" and row.get("taken_at"):
            late_min, late_desc = _compute_late_minutes(row["scheduled_date"], row["scheduled_time"], row["taken_at"])

        # Build 5-step Dose Journey
        journey_steps = [
            {
                "step": 1,
                "label": "Scheduled",
                "time": sched_time_fmt,
                "detail": f"Scheduled for {sched_time_fmt} ({(row.get('meal_relation') or 'after_meal').replace('_', ' ')})",
                "completed": True,
                "state": "completed"
            },
            {
                "step": 2,
                "label": "Reminder Sent",
                "time": rem1_fmt or "Pending",
                "detail": f"First reminder dispatched at {rem1_fmt}" if rem1_fmt else "Reminder scheduled",
                "completed": bool(rem1_fmt),
                "state": "completed" if rem1_fmt else "pending"
            },
            {
                "step": 3,
                "label": "Second Reminder",
                "time": rem2_fmt or ("Not required" if norm_status == "TAKEN" else "Not sent"),
                "detail": f"Follow-up reminder sent at {rem2_fmt}" if rem2_fmt else (
                    "Confirmed on first reminder" if norm_status == "TAKEN" else "Awaiting follow-up window"
                ),
                "completed": bool(rem2_fmt) or norm_status == "TAKEN",
                "state": "warning" if rem2_fmt else ("completed" if norm_status == "TAKEN" else "pending")
            },
            {
                "step": 4,
                "label": "Patient Confirmation",
                "time": ack_fmt or (actual_fmt if norm_status == "TAKEN" else "No confirmation received"),
                "detail": (
                    f"Confirmed by {row.get('recorded_by') or 'patient'} at {ack_fmt or actual_fmt}"
                    if norm_status == "TAKEN"
                    else ("No confirmation received within grace window" if norm_status == "MISSED" else "Awaiting patient confirmation")
                ),
                "completed": norm_status == "TAKEN",
                "state": "completed" if norm_status == "TAKEN" else ("missed" if norm_status == "MISSED" else "pending")
            },
            {
                "step": 5,
                "label": "Intake Outcome",
                "time": actual_fmt if norm_status == "TAKEN" else ("Marked as Missed" if norm_status == "MISSED" else "Not Confirmed"),
                "detail": (
                    late_desc or f"Taken at {actual_fmt}"
                    if norm_status == "TAKEN"
                    else ("Dose missed — logged for adherence & escalation check" if norm_status == "MISSED" else "Scheduled dose not yet confirmed")
                ),
                "completed": norm_status in ("TAKEN", "MISSED"),
                "state": "completed" if norm_status == "TAKEN" else ("missed" if norm_status == "MISSED" else "pending")
            }
        ]

        timeline_events.append(IntakeTimelineEvent(
            dose_event_id=row["dose_event_id"],
            patient_id=patient_id,
            medication_id=med_id,
            brand_name=brand_name,
            generic_name=generic_name,
            medicine_name=brand_name,
            strength=strength,
            dosage=dosage,
            scheduled_date=row["scheduled_date"],
            scheduled_time=row["scheduled_time"],
            scheduled_time_formatted=sched_time_fmt,
            scheduled_at=f"{row['scheduled_date']} {row['scheduled_time']}",
            reminder_sent_at=rem1_fmt,
            second_reminder_sent_at=rem2_fmt,
            acknowledged_at=ack_fmt,
            taken_at=row.get("taken_at") if norm_status == "TAKEN" else None,
            actual_time_formatted=actual_fmt,
            actual_time_display=actual_fmt,
            status=norm_status,
            status_label=norm_status,
            late_minutes=late_min,
            late_description=late_desc,
            time_of_day=tod,
            meal_relation=row.get("meal_relation") or row.get("instructions") or "after_meal",
            recorded_by=row.get("recorded_by") if norm_status == "TAKEN" else None,
            journey_steps=journey_steps
        ))

    adherence_pct = round((taken_count / total_scheduled) * 100.0, 1) if total_scheduled > 0 else 0.0
    resolved_total = taken_count + missed_count
    resolved_pct = round((taken_count / resolved_total) * 100.0, 1) if resolved_total > 0 else adherence_pct

    # Timing pattern math
    m_tot, m_tak = tod_counts["morning"]["total"], tod_counts["morning"]["taken"]
    a_tot, a_tak = tod_counts["afternoon"]["total"], tod_counts["afternoon"]["taken"]
    n_tot, n_tak = tod_counts["night"]["total"], tod_counts["night"]["taken"]

    morning_pct = round((m_tak / m_tot) * 100.0, 1) if m_tot > 0 else 100.0
    afternoon_pct = round((a_tak / a_tot) * 100.0, 1) if a_tot > 0 else 100.0
    evening_pct = round((n_tak / n_tot) * 100.0, 1) if n_tot > 0 else 100.0

    if n_tot > 0 and (morning_pct - evening_pct >= 12.0 or evening_pct < 80.0):
        observation = "Evening doses are missed or delayed more frequently than morning doses."
    elif total_scheduled == 0:
        observation = "No dose events match the selected filter criteria."
    else:
        observation = "Consistent intake timing observed across scheduled windows."

    medication_breakdown = []
    for m_id, m_stat in med_stats_map.items():
        tot = m_stat["total_scheduled"]
        tak = m_stat["taken"]
        pct = round((tak / tot) * 100.0, 1) if tot > 0 else 0.0
        medication_breakdown.append({
            **m_stat,
            "adherence_percentage": pct,
            "summary_text": f"{m_stat['brand_name']} ({m_stat['generic_name']} {m_stat['strength']}): {tak} / {tot} doses taken ({pct}%)"
        })

    # Audit log
    log_audit_event(
        patient_id=patient_id,
        event_type="REPORT_VIEWED",
        actor=actor_name or "Patient",
        actor_role=actor_role,
        resource_type="intake_report",
        resource_id=f"intake_{period}",
        details={
            "period": period,
            "medication_id": medication_id,
            "status_filter": status_filter,
            "events_returned": len(timeline_events)
        }
    )

    summary_dict = {
        "total_scheduled": total_scheduled,
        "taken": taken_count,
        "taken_count": taken_count,
        "missed": missed_count,
        "missed_count": missed_count,
        "not_confirmed": not_confirmed_count,
        "not_confirmed_count": not_confirmed_count,
        "adherence_percentage": adherence_pct,
        "resolved_adherence_percentage": resolved_pct
    }

    timing_dict = {
        "morning_pct": morning_pct,
        "morning_adherence_pct": morning_pct,
        "morning_taken": m_tak,
        "morning_total": m_tot,
        "afternoon_pct": afternoon_pct,
        "afternoon_adherence_pct": afternoon_pct,
        "afternoon_taken": a_tak,
        "afternoon_total": a_tot,
        "evening_pct": evening_pct,
        "evening_adherence_pct": evening_pct,
        "evening_taken": n_tak,
        "evening_total": n_tot,
        "observation": observation,
        "insight": observation
    }

    resp = DetailedIntakeReportResponse(
        patient_id=patient_id,
        patient_name=patient_name,
        generated_at=datetime.now().strftime("%Y-%m-%d %H:%M:%S"),
        period_label=period,
        start_date=s_date,
        end_date=e_date,
        summary=summary_dict,
        adherence_summary=summary_dict,
        timing_patterns=timing_dict,
        medication_breakdown=medication_breakdown,
        timeline=timeline_events,
        timeline_events=timeline_events,
        disclaimer=(
            "This Medication Intake Timeline is generated strictly from verified dose events and timestamps. "
            "Unconfirmed reminders are never counted as taken doses. Always consult your physician before altering any regimen."
        )
    )
    return resp.model_dump()



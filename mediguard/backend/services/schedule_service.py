import uuid
from datetime import datetime
from typing import Optional, Dict, Any, List
from fastapi import HTTPException
from backend.database import get_db
from backend.models.schemas import TodayScheduleResponse, DoseEventResponse

def sync_and_ensure_today_doses(cursor, patient_id: str, today_str: str):
    now_iso = datetime.now().strftime("%Y-%m-%d %H:%M:%S")

    # 1. Sync schedule slots for active medications based on their timing and frequency
    cursor.execute("""
    SELECT id, timing, frequency, instructions, dosage, status
    FROM medications
    WHERE patient_id = ? AND LOWER(status) = 'active'
    """, (patient_id,))
    active_meds = cursor.fetchall()

    for med in active_meds:
        med_id = med["id"]
        timing_str = (med.get("timing") or "").lower()
        freq_str = (med.get("frequency") or "").lower()

        # If medication is twice daily, it must have two schedule slots (Morning and Night)
        if "twice" in freq_str or freq_str == "twice_daily":
            if "night" not in timing_str and "afternoon" not in timing_str:
                timing_str = "morning_night"
                cursor.execute("UPDATE medications SET timing = 'morning_night' WHERE id = ?", (med_id,))
        elif "thrice" in freq_str or freq_str == "thrice_daily":
            if not ("morning" in timing_str and "afternoon" in timing_str and "night" in timing_str):
                timing_str = "morning_afternoon_night"
                cursor.execute("UPDATE medications SET timing = 'morning_afternoon_night' WHERE id = ?", (med_id,))

        desired_slots = []
        if "morning" in timing_str:
            desired_slots.append(("morning", "08:30"))
        if "afternoon" in timing_str:
            desired_slots.append(("afternoon", "13:00"))
        if "night" in timing_str or "bedtime" in timing_str or "evening" in timing_str:
            desired_slots.append(("night", "20:30"))

        if ("twice" in freq_str or freq_str == "twice_daily") and len(desired_slots) < 2:
            if ("night", "20:30") not in desired_slots:
                desired_slots.append(("night", "20:30"))
            elif ("morning", "08:30") not in desired_slots:
                desired_slots.insert(0, ("morning", "08:30"))

        if not desired_slots:
            desired_slots.append(("morning", "08:30"))

        desired_slot_names = [s[0] for s in desired_slots]
        placeholders = ",".join("?" * len(desired_slot_names))

        # Deactivate schedules that are no longer in desired_slots
        cursor.execute(f"""
        UPDATE medication_schedules
        SET active = 0
        WHERE patient_id = ? AND medication_id = ? AND time_of_day NOT IN ({placeholders})
        """, (patient_id, med_id, *desired_slot_names))

        # Clean up pending dose_events for today belonging to deactivated schedules
        cursor.execute("""
        DELETE FROM dose_events
        WHERE patient_id = ? AND medication_id = ? AND scheduled_date = ? AND status = 'PENDING'
        AND schedule_id IN (
            SELECT id FROM medication_schedules
            WHERE patient_id = ? AND medication_id = ? AND active = 0
        )
        """, (patient_id, med_id, today_str, patient_id, med_id))

        # Activate or create desired slots
        for slot_name, sched_time in desired_slots:
            cursor.execute("""
            SELECT id, active FROM medication_schedules
            WHERE patient_id = ? AND medication_id = ? AND time_of_day = ?
            """, (patient_id, med_id, slot_name))
            row = cursor.fetchone()
            if row:
                if row["active"] != 1:
                    cursor.execute("""
                    UPDATE medication_schedules
                    SET active = 1, scheduled_time = ?, meal_relation = ?, dose_amount = ?
                    WHERE id = ?
                    """, (sched_time, med.get("instructions") or "after_meal", med.get("dosage") or "1 tablet", row["id"]))
            else:
                sched_id = f"sched_{uuid.uuid4().hex[:8]}"
                cursor.execute("""
                INSERT INTO medication_schedules (id, patient_id, medication_id, time_of_day, scheduled_time, meal_relation, dose_amount, active)
                VALUES (?, ?, ?, ?, ?, ?, ?, 1)
                """, (sched_id, patient_id, med_id, slot_name, sched_time, med.get("instructions") or "after_meal", med.get("dosage") or "1 tablet"))

    # 2. Ensure today's dose events exist for all active schedules of active medications
    cursor.execute("""
    SELECT s.id as schedule_id, s.medication_id, s.scheduled_time
    FROM medication_schedules s
    JOIN medications m ON s.medication_id = m.id
    WHERE s.patient_id = ? AND s.active = 1 AND LOWER(m.status) = 'active'
    """, (patient_id,))
    active_schedules = cursor.fetchall()

    for sched in active_schedules:
        cursor.execute("""
        SELECT id FROM dose_events
        WHERE patient_id = ? AND schedule_id = ? AND scheduled_date = ?
        """, (patient_id, sched["schedule_id"], today_str))
        if not cursor.fetchone():
            dose_id = f"dose_{uuid.uuid4().hex[:8]}"
            sched_time = sched["scheduled_time"]
            cursor.execute("""
            INSERT INTO dose_events (
                id, patient_id, schedule_id, medication_id, scheduled_date, scheduled_time,
                status, reminder_sent_at, created_at, updated_at
            ) VALUES (?, ?, ?, ?, ?, ?, 'PENDING', ?, ?, ?)
            """, (dose_id, patient_id, sched["schedule_id"], sched["medication_id"], today_str, sched_time, f"{today_str} {sched_time}:00", now_iso, now_iso))

def get_today_schedule(patient_id: str) -> TodayScheduleResponse:
    today_str = datetime.now().date().strftime("%Y-%m-%d")
    
    with get_db() as conn:
        cursor = conn.cursor()
        sync_and_ensure_today_doses(cursor, patient_id, today_str)
        conn.commit()
        
        # Query today's doses joining schedules and medications
        cursor.execute("""
        SELECT 
            d.id as dose_id,
            d.schedule_id,
            d.medication_id,
            d.scheduled_date,
            d.scheduled_time,
            d.status,
            d.taken_at,
            d.reminder_sent_at,
            d.second_reminder_sent_at,
            d.acknowledged_at,
            m.generic_name as medicine_name,
            m.generic_name,
            m.brand_name,
            m.strength,
            m.instructions,
            m.purpose,
            s.time_of_day,
            s.meal_relation
        FROM dose_events d
        JOIN medication_schedules s ON d.schedule_id = s.id
        JOIN medications m ON d.medication_id = m.id
        WHERE d.patient_id = ? AND d.scheduled_date = ? AND s.active = 1 AND LOWER(m.status) = 'active'
        ORDER BY d.scheduled_time ASC
        """, (patient_id, today_str))
        
        rows = cursor.fetchall()
        
        morning = []
        afternoon = []
        night = []
        total = len(rows)
        taken = 0
        pending = 0
        missed = 0
        next_dose = None

        for row in rows:
            event = DoseEventResponse(
                id=row["dose_id"],
                schedule_id=row["schedule_id"],
                medication_id=row["medication_id"],
                medicine_name=row["medicine_name"],
                brand_name=row.get("brand_name") or row["medicine_name"],
                generic_name=row.get("generic_name") or row["medicine_name"],
                strength=row["strength"],
                scheduled_date=row["scheduled_date"],
                scheduled_time=row["scheduled_time"],
                time_of_day=row["time_of_day"],
                meal_relation=row["meal_relation"] or "after_meal",
                status=row["status"],
                taken_at=row["taken_at"],
                reminder_sent_at=row.get("reminder_sent_at"),
                second_reminder_sent_at=row.get("second_reminder_sent_at"),
                acknowledged_at=row.get("acknowledged_at"),
                instructions=row["instructions"] or "after_meal",
                purpose=row["purpose"]
            )

            if event.status in ("TAKEN",):
                taken += 1
            elif event.status in ("PENDING", "REMINDER_SENT", "PATIENT_ACKNOWLEDGED", "SNOOZED"):
                pending += 1
                if next_dose is None:
                    next_dose = event
            elif event.status == "MISSED":
                missed += 1

            if event.time_of_day == "morning":
                morning.append(event)
            elif event.time_of_day == "afternoon":
                afternoon.append(event)
            elif event.time_of_day == "night":
                night.append(event)

        return TodayScheduleResponse(
            date=today_str,
            next_dose=next_dose,
            morning=morning,
            afternoon=afternoon,
            night=night,
            total_doses=total,
            taken_doses=taken,
            pending_doses=pending,
            missed_doses=missed
        )

def confirm_dose(dose_id: str, recorded_by: str = "patient", patient_id: str | None = None) -> Dict[str, Any]:
    now_str = datetime.now().strftime("%Y-%m-%d %H:%M:%S")
    with get_db() as conn:
        cursor = conn.cursor()
        cursor.execute("""
        UPDATE dose_events 
        SET status = 'TAKEN',
            taken_at = ?,
            acknowledged_at = COALESCE(acknowledged_at, ?),
            reminder_sent_at = COALESCE(reminder_sent_at, scheduled_date || ' ' || scheduled_time || ':00'),
            updated_at = ?,
            recorded_by = ?
        WHERE id = ? AND patient_id = ?
        """, (now_str, now_str, now_str, recorded_by, dose_id, patient_id))
        
        cursor.execute("""
        SELECT d.*, m.generic_name, m.brand_name, s.dose_amount as sched_dose_amount
        FROM dose_events d 
        JOIN medications m ON d.medication_id = m.id 
        JOIN medication_schedules s ON d.schedule_id = s.id
        WHERE d.id = ? AND d.patient_id = ?
        """, (dose_id, patient_id))
        row = cursor.fetchone()
        if not row:
            return {"success": False, "message": "Dose event not found.", "dose_id": dose_id}

    # Automatically reduce medicine stock according to configured dose quantity
    if row:
        from backend.services.stock_service import deduct_dose_stock
        # Parse dose amount if available (e.g. '1 tablet' -> 1.0)
        dose_val = 1.0
        raw_amt = str(row.get("sched_dose_amount") or "1")
        for part in raw_amt.split():
            try:
                dose_val = float(part)
                break
            except ValueError:
                continue
        deduct_dose_stock(row["medication_id"], row["patient_id"], dose_amount=dose_val)

    # Log to audit trail
    from backend.services.audit_service import log_audit_event
    log_audit_event(
        patient_id=patient_id or (row["patient_id"] if row else ""),
        event_type="DOSE_TAKEN",
        actor=recorded_by,
        actor_role="patient" if recorded_by == "patient" else "system",
        resource_type="dose_event",
        resource_id=dose_id,
        details={"medicine": row["generic_name"] if row else "", "taken_at": now_str}
    )
        
    return {
        "success": True,
        "message": "Medication recorded successfully.",
        "dose_id": dose_id,
        "taken_at": now_str,
        "medicine_name": row["generic_name"] if row else ""
    }

def acknowledge_dose(dose_id: str, patient_id: str) -> Dict[str, Any]:
    now_str = datetime.now().strftime("%Y-%m-%d %H:%M:%S")
    with get_db() as conn:
        cursor = conn.cursor()
        cursor.execute("""
        UPDATE dose_events
        SET status = 'PATIENT_ACKNOWLEDGED', acknowledged_at = ?
        WHERE id = ? AND patient_id = ?
        """, (now_str, dose_id, patient_id))
        if cursor.rowcount == 0:
            return {"success": False, "message": "Dose event not found.", "dose_id": dose_id}

    from backend.services.audit_service import log_audit_event
    log_audit_event(
        patient_id=patient_id,
        event_type="DOSE_ACKNOWLEDGED",
        actor="patient",
        actor_role="patient",
        resource_type="dose_event",
        resource_id=dose_id,
        details={"acknowledged_at": now_str}
    )
    return {"success": True, "message": "Dose reminder acknowledged by patient.", "dose_id": dose_id}

def snooze_dose(dose_id: str, minutes: int = 15, patient_id: str | None = None) -> Dict[str, Any]:
    with get_db() as conn:
        cursor = conn.cursor()
        cursor.execute("UPDATE dose_events SET status = 'SNOOZED' WHERE id = ? AND patient_id = ?", (dose_id, patient_id))
        if cursor.rowcount == 0:
            return {"success": False, "message": "Dose event not found.", "dose_id": dose_id}

    from backend.services.audit_service import log_audit_event
    log_audit_event(
        patient_id=patient_id or "",
        event_type="DOSE_SNOOZED",
        actor="patient",
        actor_role="patient",
        resource_type="dose_event",
        resource_id=dose_id,
        details={"snooze_minutes": minutes}
    )
    return {"success": True, "message": f"Dose snoozed for {minutes} minutes.", "dose_id": dose_id}

def mark_missed(dose_id: str, patient_id: str | None = None) -> Dict[str, Any]:
    with get_db() as conn:
        cursor = conn.cursor()
        cursor.execute("UPDATE dose_events SET status = 'MISSED' WHERE id = ? AND patient_id = ?", (dose_id, patient_id))
        cursor.execute("SELECT patient_id FROM dose_events WHERE id = ? AND patient_id = ?", (dose_id, patient_id))
        row = cursor.fetchone()
        if not row:
            raise HTTPException(status_code=404, detail="Dose event not found.")
        patient_id = row["patient_id"]

    # Trigger intelligent escalation (patient reminder -> caregiver alert IF consented -> professional review)
    from backend.services.escalation_service import handle_missed_dose_escalation
    handle_missed_dose_escalation(dose_id, patient_id)

    return {"success": True, "message": "Dose status marked as MISSED", "dose_id": dose_id}

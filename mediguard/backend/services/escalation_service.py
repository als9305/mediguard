import uuid
from datetime import datetime, timedelta
from typing import Dict, Any, List, Optional
from backend.database import get_db
from backend.models.schemas import EscalationHistoryItem, EscalationRulesResponse
from backend.services.audit_service import log_audit_event

def get_escalation_rules() -> EscalationRulesResponse:
    return EscalationRulesResponse(
        first_missed_delay_mins=30,
        second_missed_delay_mins=60,
        caregiver_escalation_consecutive_misses=2,
        professional_review_misses_threshold=3,
        caregiver_consent_required=True
    )

def handle_missed_dose_escalation(dose_id: str, patient_id: str) -> Dict[str, Any]:
    with get_db() as conn:
        cursor = conn.cursor()
        
        # Fetch dose and medication info
        cursor.execute("""
        SELECT d.id, d.patient_id, d.scheduled_time, d.scheduled_date,
               m.id as medication_id, m.generic_name as medicine_name,
               s.time_of_day
        FROM dose_events d
        JOIN medications m ON d.medication_id = m.id
        JOIN medication_schedules s ON d.schedule_id = s.id
        WHERE d.id = ?
        """, (dose_id,))
        dose_info = cursor.fetchone()

        if not dose_info:
            return {"success": False, "message": "Dose not found"}

        med_name = dose_info["medicine_name"]
        time_of_day = dose_info["time_of_day"]

        # Count recent missed doses in past 48 hours
        cutoff = (datetime.now() - timedelta(hours=48)).strftime("%Y-%m-%d %H:%M:%S")
        cursor.execute("""
        SELECT COUNT(*) as count 
        FROM dose_events 
        WHERE patient_id = ? AND status = 'MISSED'
        """, (patient_id,))
        missed_count_row = cursor.fetchone()
        recent_missed_count = missed_count_row["count"] if missed_count_row else 1

        # Check caregiver consent
        cursor.execute("""
        SELECT c.share_missed_dose_alerts, r.id as rel_id, r.caregiver_name
        FROM caregiver_relationships r
        LEFT JOIN consents c ON c.relationship_id = r.id
        WHERE r.patient_id = ? AND r.status = 'active'
        LIMIT 1
        """, (patient_id,))
        consent_row = cursor.fetchone()

        escalation_stage = "FIRST_MISSED_REMINDER"
        notifications_created = []

        if recent_missed_count <= 1:
            # 1. First missed dose -> Patient reminder only
            escalation_stage = "FIRST_MISSED_REMINDER"
            notif_id = f"notif_{uuid.uuid4().hex[:8]}"
            cursor.execute("""
            INSERT INTO notifications (
                id, recipient_id, recipient_type, type, notification_type,
                title, message, severity, priority, is_read, related_medication_id, patient_id
            ) VALUES (?, ?, 'patient', 'warning', 'DOSE_MISSED', ?, ?, 'warning', 'NORMAL', 0, ?, ?)
            """, (
                notif_id, patient_id,
                f"Missed Dose: {med_name}",
                f"Your {time_of_day} dose of {med_name} was not confirmed. Please check your instructions and take it when safe.",
                dose_info["medication_id"], patient_id
            ))
            notifications_created.append({"recipient": "patient", "type": "DOSE_MISSED"})

        elif recent_missed_count == 2:
            # 2. Repeated missed doses -> Stronger patient notification + Caregiver notification IF consented
            escalation_stage = "REPEATED_MISSED_WARNING"
            notif_id = f"notif_{uuid.uuid4().hex[:8]}"
            cursor.execute("""
            INSERT INTO notifications (
                id, recipient_id, recipient_type, type, notification_type,
                title, message, severity, priority, is_read, related_medication_id, patient_id,
                escalation_status
            ) VALUES (?, ?, 'patient', 'warning', 'REPEATED_MISSED_DOSE', ?, ?, 'warning', 'IMPORTANT', 0, ?, ?, 'PENDING_RESPONSE')
            """, (
                notif_id, patient_id,
                f"Repeated Missed Medication Warning: {med_name}",
                f"You have missed 2 scheduled doses recently ({med_name}). Consistency with your prescribed treatment is important for your health.",
                dose_info["medication_id"], patient_id
            ))
            notifications_created.append({"recipient": "patient", "type": "REPEATED_MISSED_DOSE"})

            # Caregiver alert if patient consented
            if consent_row and consent_row["share_missed_dose_alerts"] and consent_row["rel_id"]:
                cg_notif_id = f"notif_{uuid.uuid4().hex[:8]}"
                cg_msg = f"Mrs. Sharma's {time_of_day} medication ({med_name}) has not been confirmed."
                cursor.execute("""
                INSERT INTO notifications (
                    id, recipient_id, recipient_type, type, notification_type,
                    title, message, severity, priority, is_read, related_medication_id, patient_id,
                    escalation_status
                ) VALUES (?, ?, 'caregiver', 'warning', 'CAREGIVER_ESCALATION', ?, ?, 'critical', 'IMPORTANT', 0, ?, ?, 'ESCALATED_CAREGIVER')
                """, (
                    cg_notif_id, consent_row["rel_id"],
                    f"Caregiver Escalation: Missed {med_name}",
                    cg_msg,
                    dose_info["medication_id"], patient_id
                ))
                notifications_created.append({"recipient": "caregiver", "type": "CAREGIVER_ESCALATION"})

                # Record in audit trail
                log_audit_event(
                    patient_id=patient_id,
                    event_type="CAREGIVER_ALERT_SENT",
                    actor="System",
                    actor_role="system",
                    resource_type="dose_event",
                    resource_id=dose_id,
                    details={"caregiver": consent_row["caregiver_name"], "message": cg_msg}
                )

        else:
            # 3. Persistent adherence concern (>= 3 missed) -> Suggest professional review
            escalation_stage = "PROFESSIONAL_ESCALATION"
            notif_id = f"notif_{uuid.uuid4().hex[:8]}"
            cursor.execute("""
            INSERT INTO notifications (
                id, recipient_id, recipient_type, type, notification_type,
                title, message, severity, priority, is_read, related_medication_id, patient_id,
                action_required, action_url, escalation_status
            ) VALUES (?, ?, 'patient', 'warning', 'PROFESSIONAL_REVIEW_REQUIRED', ?, ?, 'critical', 'REVIEW_REQUIRED', 0, ?, ?, 1, '/reviews', 'PROFESSIONAL_ESCALATION')
            """, (
                notif_id, patient_id,
                "Persistent Adherence Concern — Professional Review Recommended",
                "You have missed multiple doses in recent days. We recommend discussing your medication schedule with your doctor or pharmacist.",
                dose_info["medication_id"], patient_id
            ))
            notifications_created.append({"recipient": "patient", "type": "PROFESSIONAL_REVIEW_REQUIRED"})

            # Caregiver alert
            if consent_row and consent_row["share_missed_dose_alerts"] and consent_row["rel_id"]:
                cg_notif_id = f"notif_{uuid.uuid4().hex[:8]}"
                cg_msg = f"Mrs. Sharma has missed multiple recent medication doses ({recent_missed_count} misses recorded). A professional review is recommended."
                cursor.execute("""
                INSERT INTO notifications (
                    id, recipient_id, recipient_type, type, notification_type,
                    title, message, severity, priority, is_read, related_medication_id, patient_id,
                    escalation_status
                ) VALUES (?, ?, 'caregiver', 'warning', 'CAREGIVER_ESCALATION', ?, ?, 'critical', 'REVIEW_REQUIRED', 0, ?, ?, 'PROFESSIONAL_ESCALATION')
                """, (
                    cg_notif_id, consent_row["rel_id"],
                    "Caregiver Alert: Persistent Adherence Concern",
                    cg_msg,
                    dose_info["medication_id"], patient_id
                ))
                notifications_created.append({"recipient": "caregiver", "type": "CAREGIVER_ESCALATION"})

        # Record escalation event
        esc_id = f"esc_{uuid.uuid4().hex[:8]}"
        import json
        cursor.execute("""
        INSERT INTO escalation_history (id, patient_id, dose_event_id, stage, target_recipient, details_json)
        VALUES (?, ?, ?, ?, ?, ?)
        """, (
            esc_id, patient_id, dose_id, escalation_stage,
            "caregiver" if ("caregiver" in [n["recipient"] for n in notifications_created]) else "patient",
            json.dumps({"recent_missed_count": recent_missed_count, "notifications": notifications_created})
        ))

    log_audit_event(
        patient_id=patient_id,
        event_type="DOSE_MISSED",
        actor="System",
        actor_role="system",
        resource_type="dose_event",
        resource_id=dose_id,
        details={"stage": escalation_stage, "recent_missed_count": recent_missed_count}
    )

    return {
        "success": True,
        "dose_id": dose_id,
        "escalation_stage": escalation_stage,
        "recent_missed_count": recent_missed_count,
        "notifications_created": notifications_created
    }

def get_patient_escalation_history(patient_id: str) -> List[EscalationHistoryItem]:
    with get_db() as conn:
        cursor = conn.cursor()
        cursor.execute("""
        SELECT id, patient_id, dose_event_id, stage, target_recipient, details_json, created_at
        FROM escalation_history
        WHERE patient_id = ?
        ORDER BY created_at DESC
        LIMIT 50
        """, (patient_id,))
        rows = cursor.fetchall()
        import json
        return [EscalationHistoryItem(
            id=r["id"],
            patient_id=r["patient_id"],
            dose_event_id=r["dose_event_id"],
            stage=r["stage"],
            target_recipient=r["target_recipient"],
            details=json.loads(r["details_json"] or "{}"),
            created_at=str(r["created_at"])
        ) for r in rows]

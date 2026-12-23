import uuid
import json
from datetime import datetime
from fastapi import APIRouter, HTTPException
from backend.config import settings
from backend.models.schemas import DemoSimulationRequest
from backend.data.seed import reset_demo_data, PATIENT_ID, RELATIONSHIP_ID
from backend.database import get_db
from backend.services.prescription_timeline_service import simulate_new_prescription_change

router = APIRouter(prefix="/api/demo", tags=["demo"])

@router.post("/simulate")
def simulate_action(req: DemoSimulationRequest):
    if settings.APP_MODE != "demo":
        raise HTTPException(status_code=404, detail="Demo controls are disabled in real mode.")
    action = req.action.lower().strip()
    
    with get_db() as conn:
        cursor = conn.cursor()

        if action == "simulate_missed_dose":
            # Find today's night dose or pending dose
            cursor.execute("""
            SELECT id, scheduled_time, medication_id 
            FROM dose_events 
            WHERE patient_id = ? AND status = 'PENDING'
            LIMIT 1
            """, (PATIENT_ID,))
            row = cursor.fetchone()
            
            if row:
                dose_id = row["id"]
            else:
                dose_id = "demo_missed_sim"
                cursor.execute("""
                INSERT INTO dose_events (id, schedule_id, patient_id, medication_id, scheduled_date, scheduled_time, status)
                VALUES (?, 'sched_met_night', ?, 'med_metformin_500', date('now'), '20:30', 'PENDING')
                """, (dose_id, PATIENT_ID))
            conn.commit()

            from backend.services.schedule_service import mark_missed
            mark_missed(dose_id, patient_id=PATIENT_ID)

            # Ensure caregiver notification exists for demo validation
            alert_msg = "Mrs. Sharma's evening medication (Metformin 500 mg) has not been confirmed."
            with get_db() as c2:
                c2.cursor().execute("""
                INSERT INTO notifications (id, recipient_id, recipient_type, type, notification_type, title, message, severity, priority, is_read, patient_id)
                VALUES (?, ?, 'caregiver', 'missed_dose', 'CAREGIVER_ESCALATION', 'Missed Dose Alert', ?, 'critical', 'IMPORTANT', 0, ?)
                """, (str(uuid.uuid4()), RELATIONSHIP_ID, alert_msg, PATIENT_ID))

            return {
                "success": True,
                "action": action,
                "dose_id": dose_id,
                "message": "Simulated missed evening dose. Escalation alert generated."
            }



        elif action == "simulate_safety_alert":
            alert_id = f"alert_sim_{uuid.uuid4().hex[:6]}"
            cursor.execute("""
            INSERT INTO risk_alerts (id, patient_id, risk_type, severity, title, description, recommendation, related_medications, status)
            VALUES (?, ?, 'interaction', 'medium', 'Potential Interaction: Amlodipine + Simvastatin',
            'Amlodipine increases blood concentrations of Simvastatin, which may raise the risk of muscle pain or myopathy.',
            'Discuss with your doctor or pharmacist. A dose adjustment or alternative statin is typically considered.',
            ?, 'active')
            """, (alert_id, PATIENT_ID, json.dumps(["Amlodipine", "Simvastatin"])))

            cursor.execute("""
            INSERT INTO notifications (id, recipient_id, recipient_type, type, title, message, is_read)
            VALUES (?, ?, 'patient', 'safety_alert', 'Medication Safety Notice', 'A potential interaction was identified between Amlodipine and Simvastatin for doctor review.', 0)
            """, (str(uuid.uuid4()), PATIENT_ID))

            return {
                "success": True,
                "action": action,
                "message": "Simulated drug-drug interaction alert added for screening."
            }

        elif action == "simulate_caregiver_alert":
            caregiver_msg = "Rahul, your mother's evening dose (Metformin 500 mg) is 45 minutes overdue. Please check in with her."
            cursor.execute("""
            INSERT INTO notifications (id, recipient_id, recipient_type, type, title, message, is_read)
            VALUES (?, ?, 'caregiver', 'caregiver_alert', 'Urgent Adherence Alert', ?, 0)
            """, (str(uuid.uuid4()), RELATIONSHIP_ID, caregiver_msg))

            return {
                "success": True,
                "action": action,
                "message": "Caregiver alert dispatched to Rahul Sharma."
            }

        elif action == "simulate_evening_pattern":
            # Ensure evening doses are recorded with a gap to show pattern
            cursor.execute("""
            UPDATE reminder_preferences 
            SET reminder_level = 'strong', enabled = 1 
            WHERE patient_id = ? AND time_slot = 'evening'
            """, (PATIENT_ID,))

            cursor.execute("""
            INSERT INTO notifications (id, recipient_id, recipient_type, type, title, message, is_read)
            VALUES (?, ?, 'patient', 'reminder', 'Adaptive Reminder Update', 'Stronger evening reminder and multi-step voice escalation activated based on adherence pattern.', 0)
            """, (str(uuid.uuid4()), PATIENT_ID))

            return {
                "success": True,
                "action": action,
                "message": "Simulated evening adherence pattern detection. Stronger evening reminder recommended."
            }

        elif action == "simulate_prescription_change":
            # Simulate a new prescription version with changed Metformin frequency
            return simulate_new_prescription_change(PATIENT_ID)

        elif action == "simulate_professional_review":
            review_id = f"rev_{uuid.uuid4().hex[:8]}"
            cursor.execute("""
            INSERT INTO professional_review_requests (
                id, patient_id, issue_type, issue_description,
                medications_involved, status, patient_action, requested_action, notes
            ) VALUES (?, ?, 'interaction', 'Potential Interaction: Amlodipine + Simvastatin identified by deterministic safety engine.',
            ?, 'PENDING REVIEW', 'No medication change made.', 'Doctor/pharmacist review', 'Prepared by patient Mrs. Sharma for next clinic visit.')
            """, (review_id, PATIENT_ID, json.dumps(["Amlodipine 5 mg", "Simvastatin 20 mg"])))

            cursor.execute("""
            INSERT INTO notifications (id, recipient_id, recipient_type, type, title, message, is_read)
            VALUES (?, ?, 'patient', 'system', 'Professional Review Request Created', 'Structured medication review request generated for doctor or pharmacist consultation.', 0)
            """, (str(uuid.uuid4()), PATIENT_ID))

            return {
                "success": True,
                "action": action,
                "review_id": review_id,
                "message": "Simulated professional review request created with status 'PENDING REVIEW'."
            }

        elif action == "simulate_low_stock":
            from backend.services.stock_service import manual_adjust_stock
            res = manual_adjust_stock("med_metformin_500", PATIENT_ID, 4.0, "Simulated low stock threshold")
            return {
                "success": True,
                "action": action,
                "message": "Metformin stock reduced to 4 units (2 days remaining). Low supply alerts dispatched."
            }

        elif action == "simulate_symptom_report":
            from backend.services.symptom_service import report_symptom
            from backend.models.schemas import SymptomReportRequest
            res = report_symptom(
                SymptomReportRequest(
                    symptom="Nausea",
                    severity="moderate",
                    related_medication_id="med_metformin_500",
                    relation_to_timing="45 mins after evening dose",
                    notes="Patient reported moderate nausea following evening medication"
                ),
                patient_id=PATIENT_ID
            )
            return {
                "success": True,
                "action": action,
                "report_id": res.id,
                "is_repeated": res.is_repeated,
                "message": f"Simulated symptom logged. Repeat status: {res.is_repeated} (Count: {res.repeat_count})."
            }

        elif action == "simulate_repeated_missed_dose":
            d1 = f"sim_miss_{uuid.uuid4().hex[:6]}"
            d2 = f"sim_miss_{uuid.uuid4().hex[:6]}"
            cursor.execute("""
            INSERT INTO dose_events (id, schedule_id, patient_id, medication_id, scheduled_date, scheduled_time, status)
            VALUES 
            (?, 'sched_met_night', ?, 'med_metformin_500', date('now', '-1 day'), '20:30', 'MISSED'),
            (?, 'sched_ator_night', ?, 'med_atorvastatin_20', date('now'), '20:30', 'PENDING')
            """, (d1, PATIENT_ID, d2, PATIENT_ID))
            conn.commit()

            from backend.services.schedule_service import mark_missed
            esc_res = mark_missed(d2, patient_id=PATIENT_ID)
            return {
                "success": True,
                "action": action,
                "escalation": esc_res,
                "message": "Simulated repeated missed doses. Caregiver escalation alert dispatched."
            }


        elif action == "reset_demo":
            reset_demo_data()
            return {
                "success": True,
                "action": action,
                "message": "Demo data reset successfully to Mrs. Sharma's baseline state."
            }

        else:
            return {"success": False, "message": f"Unknown simulation action: {action}"}


@router.post("/reset")
def reset_all():
    if settings.APP_MODE != "demo":
        raise HTTPException(status_code=404, detail="Demo controls are disabled in real mode.")
    reset_demo_data()
    return {"success": True, "message": "MediGuard AI demo environment reset to default Mrs. Sharma profile."}

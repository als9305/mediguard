import uuid
from datetime import datetime, timedelta
from typing import Dict, Any, List, Optional
from backend.database import get_db
from backend.models.schemas import SymptomReportRequest, SymptomReportResponse, SymptomSummaryResponse
from backend.services.audit_service import log_audit_event

SAFE_SYMPTOM_KNOWLEDGE = {
    "nausea": "Gastrointestinal symptoms like nausea are commonly reported when initiating or taking certain medications. Taking oral medicines with or right after food may help reduce stomach upset. Discuss persistent symptoms with your doctor.",
    "dizziness": "Lightheadedness or dizziness can occur, particularly when changing posture or if blood pressure varies. Sit or lie down safely. Report recurrent or severe episodes to your physician.",
    "headache": "Headaches can be associated with medication adjustments or lifestyle factors. Stay hydrated and rest in a quiet space. Consult your doctor if headaches are severe or accompanied by vision changes.",
    "vomiting": "Nausea progressing to vomiting requires hydration and monitoring. Do not stop prescribed therapy without calling your doctor's clinic for advice.",
    "rash": "Skin reactions can range from mild irritations to drug hypersensitivities. If you experience hives, facial swelling, or breathing difficulty, seek emergency medical care immediately.",
    "stomach discomfort": "Digestive discomfort is frequently minimized by taking medications with food or water as directed. Never double doses if an earlier dose caused discomfort.",
    "fatigue": "Tiredness or fatigue may occur as your body adjusts to therapeutic treatments. Ensure adequate rest and mention persistent lethargy at your next clinical consultation."
}

def report_symptom(req: SymptomReportRequest, patient_id: str = "patient_sharma_001") -> SymptomReportResponse:
    symptom_key = req.symptom.strip().lower()
    now_str = datetime.now().strftime("%Y-%m-%d %H:%M:%S")

    # Safe explanation (strictly avoiding "this medication caused...")
    med_name = None
    with get_db() as conn:
        cursor = conn.cursor()
        if req.related_medication_id:
            cursor.execute("SELECT generic_name FROM medications WHERE id = ?", (req.related_medication_id,))
            med_row = cursor.fetchone()
            if med_row:
                med_name = med_row["generic_name"]

        # Check for repeated reports of this symptom in past 30 days
        cutoff = (datetime.now() - timedelta(days=30)).strftime("%Y-%m-%d %H:%M:%S")
        cursor.execute("""
        SELECT COUNT(*) as count 
        FROM symptom_reports 
        WHERE patient_id = ? AND LOWER(symptom) = ? AND reported_at >= ?
        """, (patient_id, symptom_key, cutoff))
        prev_row = cursor.fetchone()
        prev_count = prev_row["count"] if prev_row else 0
        repeat_count = prev_count + 1
        is_repeated = repeat_count >= 2

        # Check for urgent care criteria
        is_severe = req.severity.lower() == "severe" or any(w in (req.notes or "").lower() for w in ["chest pain", "breath", "faint", "swelling", "hives", "bleeding"])
        urgent_guidance = None
        if is_severe:
            urgent_guidance = "This symptom may require urgent medical attention. If you feel sudden chest pain, difficulty breathing, severe dizziness, or severe allergic reaction, please contact emergency services (108 / 112) or go to the nearest emergency clinic immediately. Do not alter or discontinue prescription medications without professional guidance."

        # Safe educational information
        base_info = SAFE_SYMPTOM_KNOWLEDGE.get(symptom_key, "General supportive rest and hydration are recommended. Inform your healthcare team about any new or changing symptoms.")
        if med_name:
            safe_info = f"You reported {req.symptom} while taking {med_name}. {base_info} Note: MediGuard AI does not provide medical diagnoses or alter prescribed treatments."
        else:
            safe_info = f"You reported {req.symptom}. {base_info} Note: MediGuard AI does not provide medical diagnoses or alter prescribed treatments."

        symptom_id = f"symp_{uuid.uuid4().hex[:8]}"
        cursor.execute("""
        INSERT INTO symptom_reports (
            id, patient_id, symptom, severity, related_medication_id,
            relation_to_timing, reported_at, notes, is_repeated, repeat_count,
            urgent_care_guidance, status
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'RECORDED')
        """, (
            symptom_id, patient_id, req.symptom, req.severity, req.related_medication_id,
            req.relation_to_timing, now_str, req.notes, 1 if is_repeated else 0, repeat_count,
            urgent_guidance
        ))

        # Create patient notification
        notif_id = f"notif_{uuid.uuid4().hex[:8]}"
        if is_repeated:
            notif_msg = f"You have reported {req.symptom} {repeat_count} times recently. Consider discussing this pattern with your doctor or pharmacist."
            cursor.execute("""
            INSERT INTO notifications (
                id, recipient_id, recipient_type, type, notification_type,
                title, message, severity, priority, is_read, related_medication_id, patient_id,
                action_required, action_url
            ) VALUES (?, ?, 'patient', 'warning', 'SYMPTOM_FOLLOWUP', ?, ?, 'warning', 'IMPORTANT', 0, ?, ?, 1, '/reviews')
            """, (
                notif_id, patient_id, f"Recurring Symptom Noticed: {req.symptom}", notif_msg,
                req.related_medication_id, patient_id
            ))
        else:
            cursor.execute("""
            INSERT INTO notifications (
                id, recipient_id, recipient_type, type, notification_type,
                title, message, severity, priority, is_read, related_medication_id, patient_id
            ) VALUES (?, ?, 'patient', 'info', 'SYMPTOM_FOLLOWUP', ?, ?, 'info', 'NORMAL', 0, ?, ?)
            """, (
                notif_id, patient_id, f"Symptom Recorded: {req.symptom}",
                f"Your report of {req.symptom} ({req.severity}) was logged in your clinical record.",
                req.related_medication_id, patient_id
            ))

        # Check caregiver consent for sharing symptom alerts
        cursor.execute("""
        SELECT c.share_symptom_alerts, r.id as rel_id, r.caregiver_name
        FROM caregiver_relationships r
        LEFT JOIN consents c ON c.relationship_id = r.id
        WHERE r.patient_id = ? AND r.status = 'active'
        LIMIT 1
        """, (patient_id,))
        consent_row = cursor.fetchone()

        if consent_row and consent_row["share_symptom_alerts"] and consent_row["rel_id"]:
            cg_notif_id = f"notif_{uuid.uuid4().hex[:8]}"
            cg_msg = f"Mrs. Sharma reported a {req.severity} symptom ({req.symptom})" + (f" while taking {med_name}." if med_name else ".")
            cursor.execute("""
            INSERT INTO notifications (
                id, recipient_id, recipient_type, type, notification_type,
                title, message, severity, priority, is_read, related_medication_id, patient_id
            ) VALUES (?, ?, 'caregiver', 'info', 'SYMPTOM_FOLLOWUP', ?, ?, ?, 'NORMAL', 0, ?, ?)
            """, (
                cg_notif_id, consent_row["rel_id"], f"Patient Symptom Logged: {req.symptom}",
                cg_msg, "warning" if is_severe else "info", req.related_medication_id, patient_id
            ))

    log_audit_event(
        patient_id=patient_id,
        event_type="SYMPTOM_REPORTED",
        actor="Mrs. Sharma",
        actor_role="patient",
        resource_type="symptom_report",
        resource_id=symptom_id,
        details={"symptom": req.symptom, "severity": req.severity, "is_repeated": is_repeated, "repeat_count": repeat_count}
    )

    return SymptomReportResponse(
        id=symptom_id,
        patient_id=patient_id,
        symptom=req.symptom,
        severity=req.severity,
        related_medication_id=req.related_medication_id,
        medicine_name=med_name,
        relation_to_timing=req.relation_to_timing,
        reported_at=now_str,
        notes=req.notes,
        is_repeated=is_repeated,
        repeat_count=repeat_count,
        safe_information=safe_info,
        urgent_care_guidance=urgent_guidance,
        status="RECORDED"
    )

def get_symptom_history(patient_id: str) -> List[SymptomReportResponse]:
    with get_db() as conn:
        cursor = conn.cursor()
        cursor.execute("""
        SELECT s.*, m.generic_name as medicine_name
        FROM symptom_reports s
        LEFT JOIN medications m ON s.related_medication_id = m.id
        WHERE s.patient_id = ?
        ORDER BY s.reported_at DESC
        LIMIT 50
        """, (patient_id,))
        rows = cursor.fetchall()

        results = []
        for r in rows:
            med_name = r["medicine_name"]
            symptom_key = (r["symptom"] or "").lower()
            base_info = SAFE_SYMPTOM_KNOWLEDGE.get(symptom_key, "Inform your healthcare team about any new or changing symptoms.")
            safe_info = f"You reported {r['symptom']}" + (f" while taking {med_name}. " if med_name else ". ") + base_info

            results.append(SymptomReportResponse(
                id=r["id"],
                patient_id=r["patient_id"],
                symptom=r["symptom"],
                severity=r["severity"],
                related_medication_id=r["related_medication_id"],
                medicine_name=med_name,
                relation_to_timing=r["relation_to_timing"],
                reported_at=str(r["reported_at"]),
                notes=r["notes"],
                is_repeated=bool(r["is_repeated"]),
                repeat_count=int(r["repeat_count"] or 1),
                safe_information=safe_info,
                urgent_care_guidance=r["urgent_care_guidance"],
                status=r["status"] or "RECORDED"
            ))
        return results

def get_symptom_summary(patient_id: str) -> SymptomSummaryResponse:
    history = get_symptom_history(patient_id)
    repeated_items = [s for s in history if s.is_repeated or s.repeat_count >= 2]
    has_repeated = len(repeated_items) > 0
    advisory = "You have reported symptoms multiple times. Consider discussing them with your doctor or pharmacist." if has_repeated else "No recurring symptom patterns flagged in your recent timeline."
    return SymptomSummaryResponse(
        total_reported=len(history),
        has_repeated_symptoms=has_repeated,
        repeated_symptoms_count=len(repeated_items),
        recent_symptoms=history[:5],
        advisory=advisory
    )

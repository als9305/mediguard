import json
import uuid
from typing import Dict, Any, List, Optional
from fastapi import HTTPException
from backend.database import get_db
from backend.services.adherence_service import calculate_adherence
from backend.services.audit_service import log_audit_event
from backend.models.schemas import (
    DoctorProfileResponse,
    DoctorPatientItem,
    DoctorDashboardResponse,
    DoctorReviewActionRequest
)

def get_or_create_doctor_profile(user_id: str) -> Dict[str, Any]:
    with get_db() as conn:
        cursor = conn.cursor()
        cursor.execute("SELECT * FROM doctor_profiles WHERE user_id = ? OR id = ?", (user_id, user_id))
        doc = cursor.fetchone()
        if not doc:
            cursor.execute("SELECT * FROM users WHERE id = ?", (user_id,))
            user = cursor.fetchone()
            if not user:
                raise HTTPException(status_code=404, detail="Doctor profile not found.")

            doc_id = f"doc_{uuid.uuid4().hex[:8]}"
            cursor.execute("""
            INSERT INTO doctor_profiles (id, user_id, doctor_name, specialization, license_number, clinic_hospital_name, phone, email, verified)
            VALUES (?, ?, ?, 'Healthcare Professional', NULL, NULL, NULL, NULL, 0)
            """, (doc_id, user["id"], user["full_name"]))

            cursor.execute("SELECT * FROM doctor_profiles WHERE id = ?", (doc_id,))
            doc = cursor.fetchone()

        return dict(doc)

def get_doctor_patients(doctor_user_id: str) -> List[Dict[str, Any]]:
    with get_db() as conn:
        cursor = conn.cursor()
        # Find all patients connected to this doctor with active status
        cursor.execute("""
        SELECT p.*, r.status as relationship_status
        FROM patient_profiles p
        JOIN doctor_patient_relationships r ON p.id = r.patient_id
        WHERE (r.doctor_user_id = ? OR r.doctor_id = ?) AND (r.status = 'active' OR r.status IS NULL)
        """, (doctor_user_id, doctor_user_id))
        rows = cursor.fetchall()

        patients_list = []
        for r in rows:
            p_id = r["id"]
            adherence_res = calculate_adherence(p_id)
            adh_7d = adherence_res.weekly_percentage

            # Count active medications
            cursor.execute("SELECT COUNT(*) as cnt FROM medications WHERE patient_id = ? AND status = 'active'", (p_id,))
            active_meds = cursor.fetchone()["cnt"]

            # Count active alerts
            cursor.execute("SELECT COUNT(*) as cnt FROM risk_alerts WHERE patient_id = ? AND status = 'active'", (p_id,))
            active_alerts = cursor.fetchone()["cnt"]

            # Count pending reviews
            cursor.execute("SELECT COUNT(*) as cnt FROM professional_review_requests WHERE patient_id = ? AND status LIKE '%PENDING%'", (p_id,))
            pending_revs = cursor.fetchone()["cnt"]

            conds = []
            try:
                conds = json.loads(r["conditions"] or "[]")
            except Exception:
                conds = []

            algs = []
            try:
                algs = json.loads(r["allergies"] or "[]")
            except Exception:
                algs = []

            patients_list.append({
                "patient_id": p_id,
                "patient_name": r["name"],
                "age": r["age"],
                "gender": r["gender"],
                "conditions": conds,
                "allergies": algs,
                "adherence_7day": adh_7d,
                "active_medications_count": active_meds,
                "active_alerts_count": active_alerts,
                "pending_reviews_count": pending_revs,
                "relationship_status": r["relationship_status"] or "active"
            })

        return patients_list

def get_available_patients_for_doctor(doctor_user_id: str) -> List[Dict[str, Any]]:
    profile = get_or_create_doctor_profile(doctor_user_id)
    doc_id = profile["id"]
    with get_db() as conn:
        cursor = conn.cursor()
        cursor.execute("""
            SELECT patient_id FROM doctor_patient_relationships
            WHERE (doctor_user_id = ? OR doctor_id = ?) AND (status = 'active' OR status IS NULL)
        """, (doctor_user_id, doc_id))
        connected_ids = {r["patient_id"] for r in cursor.fetchall()}

        cursor.execute("""
            SELECT p.id as patient_id, p.user_id, p.name, p.age, p.gender, p.conditions, p.allergies,
                   u.email, u.phone, u.username
            FROM patient_profiles p
            LEFT JOIN users u ON p.user_id = u.id
            ORDER BY p.name ASC
        """)
        rows = cursor.fetchall()
        result = []
        for r in rows:
            p_id = r["patient_id"]
            conds = []
            allergies = []
            try:
                conds = json.loads(r["conditions"] or "[]")
            except Exception:
                conds = []
            try:
                allergies = json.loads(r["allergies"] or "[]")
            except Exception:
                allergies = []

            result.append({
                "patient_id": p_id,
                "user_id": r["user_id"],
                "name": r["name"],
                "age": r["age"],
                "gender": r["gender"],
                "email": r["email"] or "",
                "phone": r["phone"] or "",
                "username": r["username"] or "",
                "conditions": conds,
                "allergies": allergies,
                "is_connected": p_id in connected_ids
            })
        return result

def link_multiple_patients_to_doctor(doctor_user_id: str, patient_identifiers: List[str]) -> Dict[str, Any]:
    if not patient_identifiers:
        raise HTTPException(status_code=400, detail="Please select or provide at least one patient identifier.")

    profile = get_or_create_doctor_profile(doctor_user_id)
    doc_id = profile["id"]

    connected = []
    already_connected = []
    not_found = []

    with get_db() as conn:
        cursor = conn.cursor()
        for raw_ident in patient_identifiers:
            ident = str(raw_ident).strip().lower()
            if not ident:
                continue

            cursor.execute("""
                SELECT p.id as patient_id, p.name, u.email
                FROM patient_profiles p
                LEFT JOIN users u ON p.user_id = u.id
                WHERE lower(p.id) = ? 
                   OR lower(u.email) = ? 
                   OR lower(u.username) = ? 
                   OR lower(p.name) = ?
                   OR (u.phone IS NOT NULL AND u.phone = ?)
                LIMIT 1
            """, (ident, ident, ident, ident, ident))
            pat = cursor.fetchone()

            if not pat:
                cursor.execute("""
                    SELECT p.id as patient_id, p.name, u.email
                    FROM patient_profiles p
                    LEFT JOIN users u ON p.user_id = u.id
                    WHERE lower(p.name) LIKE ?
                    LIMIT 1
                """, (f"%{ident}%",))
                pat = cursor.fetchone()

            if not pat:
                not_found.append(raw_ident)
                continue

            p_id = pat["patient_id"]
            p_name = pat["name"]

            cursor.execute("""
                SELECT id, status FROM doctor_patient_relationships
                WHERE (doctor_user_id = ? OR doctor_id = ?) AND patient_id = ?
            """, (doctor_user_id, doc_id, p_id))
            existing = cursor.fetchone()

            if existing:
                if existing["status"] == "active":
                    already_connected.append(p_name)
                else:
                    cursor.execute("""
                        UPDATE doctor_patient_relationships
                        SET status = 'active', connected_at = CURRENT_TIMESTAMP
                        WHERE id = ?
                    """, (existing["id"],))
                    connected.append(p_name)
            else:
                rel_id = f"rel_doc_{uuid.uuid4().hex[:8]}"
                cursor.execute("""
                    INSERT INTO doctor_patient_relationships (id, doctor_id, doctor_user_id, patient_id, status)
                    VALUES (?, ?, ?, ?, 'active')
                """, (rel_id, doc_id, doctor_user_id, p_id))
                connected.append(p_name)

    msg_parts = []
    if connected:
        msg_parts.append(f"Successfully connected {len(connected)} patient(s): {', '.join(connected)}.")
    if already_connected:
        msg_parts.append(f"Already connected: {', '.join(already_connected)}.")
    if not_found:
        msg_parts.append(f"Could not find {len(not_found)} patient(s): {', '.join(not_found)}.")

    return {
        "success": True,
        "connected": connected,
        "already_connected": already_connected,
        "not_found": not_found,
        "message": " ".join(msg_parts) or "Patients processed."
    }

def unlink_patient_from_doctor(doctor_user_id: str, patient_id: str) -> Dict[str, Any]:
    profile = get_or_create_doctor_profile(doctor_user_id)
    doc_id = profile["id"]
    with get_db() as conn:
        cursor = conn.cursor()
        cursor.execute("""
            UPDATE doctor_patient_relationships
            SET status = 'revoked'
            WHERE (doctor_user_id = ? OR doctor_id = ?) AND patient_id = ?
        """, (doctor_user_id, doc_id, patient_id))
    return {"success": True, "message": "Patient unlinked successfully."}

def send_doctor_nudge(doctor_user_id: str, patient_id: str, message: str) -> Dict[str, Any]:
    profile = get_or_create_doctor_profile(doctor_user_id)
    doc_name = profile["doctor_name"]
    notif_id = str(uuid.uuid4())
    with get_db() as conn:
        cursor = conn.cursor()
        cursor.execute("""
            INSERT INTO notifications (id, recipient_id, recipient_type, type, title, message, is_read, metadata_json, priority, notification_type, severity, patient_id)
            VALUES (?, ?, 'patient', 'doctor_clinical_nudge', ?, ?, 0, ?, 'HIGH', 'DOCTOR_ALERT', 'warning', ?)
        """, (
            notif_id,
            patient_id,
            f"Clinical Advisory from {doc_name}",
            message,
            json.dumps({"doctor_id": profile["id"], "doctor_name": doc_name}),
            patient_id
        ))
    return {"success": True, "message": "Clinical advisory sent to patient successfully."}

def get_doctor_dashboard_data(doctor_user_id: str, active_patient_id: Optional[str] = None) -> Dict[str, Any]:
    profile = get_or_create_doctor_profile(doctor_user_id)
    patients = get_doctor_patients(doctor_user_id)

    patient_ids = [p["patient_id"] for p in patients]

    if not patient_ids:
        return {
            "doctor": profile,
            "patients": [],
            "pending_reviews": [],
            "recent_symptoms": [],
            "safety_alerts_summary": {
                "counts": {},
                "total_active": 0,
                "top_alerts": []
            },
            "medication_intake_summary": []
        }

    with get_db() as conn:
        cursor = conn.cursor()

        # Pending reviews
        placeholders = ",".join("?" for _ in patient_ids)
        cursor.execute(f"""
        SELECT r.*, p.name as patient_name
        FROM professional_review_requests r
        JOIN patient_profiles p ON r.patient_id = p.id
        WHERE r.patient_id IN ({placeholders})
        ORDER BY r.created_at DESC
        """, patient_ids)
        review_rows = cursor.fetchall()

        pending_reviews = []
        for row in review_rows:
            meds_list = []
            if row["medications_involved"]:
                try:
                    meds_list = json.loads(row["medications_involved"])
                except Exception:
                    meds_list = [row["medications_involved"]]
            pending_reviews.append({
                "id": row["id"],
                "patient_id": row["patient_id"],
                "patient_name": row["patient_name"],
                "issue_type": row["issue_type"],
                "issue_description": row["issue_description"],
                "medications_involved": meds_list,
                "status": row["status"],
                "patient_action": row["patient_action"],
                "requested_action": row["requested_action"],
                "notes": row["notes"],
                "reviewer_notes": row["reviewer_notes"],
                "created_at": row["created_at"]
            })

        # Recent symptoms
        cursor.execute(f"""
        SELECT s.*, m.generic_name as medication_name, p.name as patient_name
        FROM symptom_reports s
        LEFT JOIN medications m ON s.related_medication_id = m.id
        JOIN patient_profiles p ON s.patient_id = p.id
        WHERE s.patient_id IN ({placeholders})
        ORDER BY s.reported_at DESC
        LIMIT 10
        """, patient_ids)
        symptom_rows = cursor.fetchall()
        recent_symptoms = [dict(sr) for sr in symptom_rows]

        # Safety alerts summary
        cursor.execute(f"""
        SELECT severity, COUNT(*) as cnt
        FROM risk_alerts
        WHERE patient_id IN ({placeholders}) AND status = 'active'
        GROUP BY severity
        """, patient_ids)
        severity_counts = {r["severity"]: r["cnt"] for r in cursor.fetchall()}

        cursor.execute(f"""
        SELECT id, patient_id, title, description, severity, recommendation
        FROM risk_alerts
        WHERE patient_id IN ({placeholders}) AND status = 'active'
        ORDER BY CASE severity WHEN 'critical' THEN 1 WHEN 'high' THEN 2 WHEN 'moderate' THEN 3 ELSE 4 END
        LIMIT 5
        """, patient_ids)
        top_alerts = [dict(a) for a in cursor.fetchall()]

        # Per-medication intake summary (last 7 days) for Doctor View
        cursor.execute(f"""
        SELECT
            m.id as medication_id,
            m.patient_id,
            m.brand_name,
            m.generic_name,
            m.strength,
            COUNT(d.id) as total_scheduled,
            SUM(CASE WHEN d.status = 'TAKEN' THEN 1 ELSE 0 END) as taken,
            SUM(CASE WHEN d.status = 'MISSED' THEN 1 ELSE 0 END) as missed,
            SUM(CASE WHEN d.status NOT IN ('TAKEN', 'MISSED') THEN 1 ELSE 0 END) as not_confirmed
        FROM medications m
        JOIN dose_events d ON d.medication_id = m.id
        WHERE m.patient_id IN ({placeholders})
        GROUP BY m.id
        ORDER BY m.created_at ASC
        """, patient_ids)
        med_intake_rows = cursor.fetchall()
        medication_intake_summary = []
        for mr in med_intake_rows:
            tot = mr["total_scheduled"] or 0
            tak = mr["taken"] or 0
            pct = round((tak / tot) * 100.0, 1) if tot > 0 else 0.0
            b_name = mr.get("brand_name") or mr["generic_name"]
            g_name = mr["generic_name"]
            medication_intake_summary.append({
                "medication_id": mr["medication_id"],
                "patient_id": mr["patient_id"],
                "brand_name": b_name,
                "generic_name": g_name,
                "strength": mr["strength"],
                "total_scheduled": tot,
                "taken": tak,
                "missed": mr["missed"] or 0,
                "not_confirmed": mr["not_confirmed"] or 0,
                "adherence_percentage": pct,
                "summary_text": f"{b_name} ({g_name} {mr['strength']}): {tak} / {tot} doses taken"
            })

    return {
        "doctor": {
            "id": profile["id"],
            "user_id": profile["user_id"],
            "doctor_name": profile["doctor_name"],
            "specialization": profile["specialization"],
            "license_number": profile.get("license_number"),
            "clinic_hospital_name": profile.get("clinic_hospital_name"),
            "phone": profile.get("phone"),
            "email": profile.get("email"),
            "verified": bool(profile.get("verified", 1)),
            "created_at": str(profile.get("created_at", ""))
        },
        "patients": patients,
        "pending_reviews": pending_reviews,
        "recent_symptoms": recent_symptoms,
        "safety_alerts_summary": {
            "counts": severity_counts,
            "total_active": sum(severity_counts.values()),
            "top_alerts": top_alerts
        },
        "medication_intake_summary": medication_intake_summary
    }

def record_doctor_review_action(
    review_id: str,
    doctor_user_id: str,
    doctor_name: str,
    action: str,
    clinician_notes: str,
    recommendations: Optional[str] = None
) -> Dict[str, Any]:
    with get_db() as conn:
        cursor = conn.cursor()
        cursor.execute("SELECT * FROM professional_review_requests WHERE id = ?", (review_id,))
        review = cursor.fetchone()
        if not review:
            return {"success": False, "error": "Review request not found"}

        patient_id = review["patient_id"]
        cursor.execute("""
        SELECT 1 FROM doctor_patient_relationships
        WHERE patient_id = ? AND status = 'active'
          AND (doctor_user_id = ? OR doctor_id = ?)
        LIMIT 1
        """, (patient_id, doctor_user_id, doctor_user_id))
        if not cursor.fetchone():
            return {"success": False, "error": "This patient is not linked to your account"}

        status_map = {
            "UNDER_REVIEW": "UNDER REVIEW",
            "RESOLVED": "RESOLVED",
            "DISMISSED": "DISMISSED"
        }
        new_status = status_map.get(action.upper(), "RESOLVED")
        reviewer_note_entry = f"Reviewed by {doctor_name}: {clinician_notes}. Recommendations: {recommendations or 'Follow current instructions.'}"

        cursor.execute("""
        UPDATE professional_review_requests
        SET status = ?, reviewer_notes = ?
        WHERE id = ?
        """, (new_status, reviewer_note_entry, review_id))

        # Notify patient and caregiver
        notif_id = str(uuid.uuid4())
        cursor.execute("""
        INSERT INTO notifications (id, recipient_id, recipient_type, type, title, message, is_read, metadata_json, priority, notification_type, severity, patient_id)
        VALUES (?, ?, 'patient', 'review_update', 'Doctor Review Completed', ?, 0, ?, 'HIGH', 'DOCTOR_REVIEW', 'info', ?)
        """, (
            notif_id,
            patient_id,
            f"{doctor_name} has reviewed your case: {clinician_notes}",
            json.dumps({"review_id": review_id, "action": action, "recommendations": recommendations}),
            patient_id
        ))

    log_audit_event(
        patient_id=patient_id,
        event_type="PROFESSIONAL_REVIEW_ACTION",
        actor=doctor_name,
        actor_role="doctor",
        resource_type="professional_review_request",
        resource_id=review_id,
        details={"action": action, "notes": clinician_notes, "recommendations": recommendations}
    )

    return {
        "success": True,
        "review_id": review_id,
        "new_status": new_status,
        "reviewer_notes": reviewer_note_entry
    }

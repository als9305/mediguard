import uuid
from typing import Dict, Any, List
from backend.database import get_db
from backend.models.schemas import PrivacyConsentResponse

def get_privacy_consent_status(patient_id: str) -> PrivacyConsentResponse:
    with get_db() as conn:
        cursor = conn.cursor()

        # 1. Fetch relationship & consent
        cursor.execute("""
        SELECT r.id as rel_id, r.caregiver_name, r.caregiver_phone, r.relationship, r.status as rel_status,
               COALESCE(c.share_adherence_status, 1) as share_adherence_status,
               COALESCE(c.share_missed_dose_alerts, 1) as share_missed_dose_alerts,
               COALESCE(c.share_safety_alerts, 1) as share_safety_alerts,
               COALESCE(c.share_full_records, 0) as share_full_records
        FROM caregiver_relationships r
        LEFT JOIN consents c ON c.relationship_id = r.id
        WHERE r.patient_id = ?
        ORDER BY r.created_at DESC
        LIMIT 1
        """, (patient_id,))
        row = cursor.fetchone()

        if not row:
            raise ValueError("No caregiver relationship found for patient")

        # 2. Fetch audit events
        cursor.execute("""
        SELECT event_type, actor, description, timestamp
        FROM privacy_audit_events
        WHERE patient_id = ?
        ORDER BY timestamp DESC
        LIMIT 10
        """, (patient_id,))
        audit_rows = cursor.fetchall()

    caregivers_list = [
        {
            "caregiver_id": row["rel_id"],
            "relationship_id": row["rel_id"],
            "name": row["caregiver_name"],
            "caregiver_name": row["caregiver_name"],
            "relationship": row["relationship"],
            "phone": row["caregiver_phone"],
            "caregiver_phone": row["caregiver_phone"],
            "status": row["rel_status"],
            "caregiver_status": row["rel_status"],
            "share_adherence_status": bool(row["share_adherence_status"]) if row["rel_status"] == "active" else False,
            "share_missed_dose_alerts": bool(row["share_missed_dose_alerts"]) if row["rel_status"] == "active" else False,
            "share_safety_alerts": bool(row["share_safety_alerts"]) if row["rel_status"] == "active" else False,
            "share_full_records": bool(row["share_full_records"]) if row["rel_status"] == "active" else False,
        }
    ]

    audit_events_list = [
        {
            "id": f"aud_{idx}",
            "event_type": a["event_type"],
            "action": a["event_type"].lower(),
            "actor": a["actor"],
            "description": a["description"],
            "details": a["description"],
            "caregiver_id": row["rel_id"],
            "timestamp": a["timestamp"]
        }
        for idx, a in enumerate(audit_rows)
    ]

    return PrivacyConsentResponse(
        relationship_id=row["rel_id"],
        caregiver_name=row["caregiver_name"],
        relationship=row["relationship"],
        caregiver_phone=row["caregiver_phone"],
        caregiver_status=row["rel_status"],
        share_adherence_status=bool(row["share_adherence_status"]) if row["rel_status"] == "active" else False,
        share_missed_dose_alerts=bool(row["share_missed_dose_alerts"]) if row["rel_status"] == "active" else False,
        share_safety_alerts=bool(row["share_safety_alerts"]) if row["rel_status"] == "active" else False,
        share_full_records=bool(row["share_full_records"]) if row["rel_status"] == "active" else False,
        caregivers=caregivers_list,
        audit_events=audit_events_list,
        audit_trail=audit_events_list
    )

def update_privacy_consent_permissions(
    patient_id: str,
    relationship_id: str,
    share_adherence: bool,
    share_missed: bool,
    share_safety: bool,
    share_records: bool
) -> Dict[str, Any]:
    with get_db() as conn:
        cursor = conn.cursor()

        # Update consent
        cursor.execute("""
        UPDATE consents SET
            share_adherence_status = ?,
            share_missed_dose_alerts = ?,
            share_safety_alerts = ?,
            share_full_records = ?,
            updated_at = CURRENT_TIMESTAMP
        WHERE relationship_id = ?
        """, (
            1 if share_adherence else 0,
            1 if share_missed else 0,
            1 if share_safety else 0,
            1 if share_records else 0,
            relationship_id
        ))

        # Log audit event
        audit_id = f"aud_{uuid.uuid4().hex[:8]}"
        desc = f"Updated consent: adherence={share_adherence}, missed={share_missed}, safety={share_safety}, records={share_records}"
        cursor.execute("""
        INSERT INTO privacy_audit_events (id, patient_id, event_type, actor, description)
        VALUES (?, ?, 'CONSENT_UPDATED', 'Patient (Mrs. Sharma)', ?)
        """, (audit_id, patient_id, desc))

    return {
        "success": True,
        "message": "Privacy & consent preferences updated successfully and logged in audit history."
    }

def revoke_caregiver(patient_id: str, relationship_id: str, reason: str = "Patient requested revocation") -> Dict[str, Any]:
    with get_db() as conn:
        cursor = conn.cursor()

        # Update status to 'revoked'
        cursor.execute("""
        UPDATE caregiver_relationships 
        SET status = 'revoked' 
        WHERE id = ? AND patient_id = ?
        """, (relationship_id, patient_id))

        # Reset consents to 0
        cursor.execute("""
        UPDATE consents 
        SET share_adherence_status = 0, share_missed_dose_alerts = 0, share_safety_alerts = 0, share_full_records = 0
        WHERE relationship_id = ?
        """, (relationship_id,))

        # Log audit event
        audit_id = f"aud_{uuid.uuid4().hex[:8]}"
        cursor.execute("""
        INSERT INTO privacy_audit_events (id, patient_id, event_type, actor, description)
        VALUES (?, ?, 'CAREGIVER_REVOKED', 'Patient (Mrs. Sharma)', ?)
        """, (audit_id, patient_id, f"Revoked caregiver access. Reason: {reason}"))

    return {
        "success": True,
        "message": "Caregiver access revoked immediately. Restricted data will not be transmitted."
    }

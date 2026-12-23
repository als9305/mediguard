import uuid
from typing import List
from fastapi import APIRouter, HTTPException, Depends
from backend.models.schemas import (
    CaregiverDashboardResponse,
    CaregiverInviteRequest,
    CaregiverConsentUpdate,
    CaregiverRelationshipResponse,
    LinkPatientRequest,
    CaregiverNudgeRequest
)
from backend.services.caregiver_service import get_caregiver_dashboard
from backend.database import get_db
from backend.auth_context import resolve_patient_id, resolve_authenticated_user
from backend.services.audit_service import log_audit_event

router = APIRouter(prefix="/api/caregiver", tags=["caregiver"])

@router.get("/dashboard", response_model=CaregiverDashboardResponse)
def dashboard(patient_id: str = Depends(resolve_patient_id)):
    try:
        return get_caregiver_dashboard(patient_id)
    except ValueError as e:
        raise HTTPException(status_code=404, detail=str(e))

@router.get("/relationships", response_model=List[CaregiverRelationshipResponse])
def get_relationships(patient_id: str = Depends(resolve_patient_id)):
    with get_db() as conn:
        cursor = conn.cursor()
        cursor.execute("""
        SELECT r.id, r.caregiver_name, r.caregiver_phone, r.relationship, r.status,
               COALESCE(c.share_adherence_status, 1) as share_adherence_status,
               COALESCE(c.share_missed_dose_alerts, 1) as share_missed_dose_alerts,
               COALESCE(c.share_safety_alerts, 1) as share_safety_alerts,
               COALESCE(c.share_full_records, 0) as share_full_records,
               COALESCE(c.share_stock_alerts, 1) as share_stock_alerts,
               COALESCE(c.share_symptom_alerts, 1) as share_symptom_alerts
        FROM caregiver_relationships r
        LEFT JOIN consents c ON c.relationship_id = r.id
        WHERE r.patient_id = ?
        """, (patient_id,))
        rows = cursor.fetchall()
        return [CaregiverRelationshipResponse(
            id=r["id"],
            caregiver_name=r["caregiver_name"],
            caregiver_phone=r["caregiver_phone"],
            relationship=r["relationship"],
            status=r["status"],
            share_adherence_status=bool(r["share_adherence_status"]),
            share_missed_dose_alerts=bool(r["share_missed_dose_alerts"]),
            share_safety_alerts=bool(r["share_safety_alerts"]),
            share_full_records=bool(r["share_full_records"]),
            share_stock_alerts=bool(r["share_stock_alerts"]),
            share_symptom_alerts=bool(r["share_symptom_alerts"])
        ) for r in rows]

@router.post("/invite")
def invite_caregiver(req: CaregiverInviteRequest, patient_id: str = Depends(resolve_patient_id)):
    rel_id = f"rel_{uuid.uuid4().hex[:8]}"
    consent_id = f"consent_{uuid.uuid4().hex[:8]}"
    with get_db() as conn:
        cursor = conn.cursor()

        # Find existing registered caregiver user if available
        cg_user_id = None
        if req.caregiver_phone:
            row = cursor.execute("SELECT id FROM users WHERE phone = ? AND role = 'caregiver'", (req.caregiver_phone,)).fetchone()
            if row:
                cg_user_id = row["id"]
        if not cg_user_id and req.caregiver_name:
            clean_name = req.caregiver_name.strip()
            row = cursor.execute(
                "SELECT id FROM users WHERE (lower(username) = lower(?) OR lower(email) = lower(?) OR lower(full_name) = lower(?)) AND role = 'caregiver'",
                (clean_name, clean_name, clean_name)
            ).fetchone()
            if row:
                cg_user_id = row["id"]

        cursor.execute("""
        INSERT INTO caregiver_relationships (id, patient_id, caregiver_user_id, caregiver_name, caregiver_phone, relationship, status)
        VALUES (?, ?, ?, ?, ?, ?, 'active')
        """, (rel_id, patient_id, cg_user_id, req.caregiver_name, req.caregiver_phone, req.relationship))

        cursor.execute("""
        INSERT INTO consents (id, relationship_id, share_adherence_status, share_missed_dose_alerts, share_safety_alerts, share_full_records, share_stock_alerts, share_symptom_alerts)
        VALUES (?, ?, ?, ?, ?, ?, ?, ?)
        """, (
            consent_id, rel_id,
            1 if req.share_adherence_status else 0,
            1 if req.share_missed_dose_alerts else 0,
            1 if req.share_safety_alerts else 0,
            1 if req.share_full_records else 0,
            1 if req.share_stock_alerts else 0,
            1 if req.share_symptom_alerts else 0
        ))

    return {"success": True, "relationship_id": rel_id, "message": f"Caregiver {req.caregiver_name} connected successfully."}

@router.post("/consent")
def update_consent(req: CaregiverConsentUpdate, patient_id: str = Depends(resolve_patient_id)):
    with get_db() as conn:
        cursor = conn.cursor()
        cursor.execute("""
        UPDATE consents SET
            share_adherence_status = ?,
            share_missed_dose_alerts = ?,
            share_safety_alerts = ?,
            share_full_records = ?,
            share_stock_alerts = ?,
            share_symptom_alerts = ?,
            updated_at = CURRENT_TIMESTAMP
        WHERE relationship_id = ? AND relationship_id IN (
            SELECT id FROM caregiver_relationships WHERE patient_id = ?
        )
        """, (
            1 if req.share_adherence_status else 0,
            1 if req.share_missed_dose_alerts else 0,
            1 if req.share_safety_alerts else 0,
            1 if req.share_full_records else 0,
            1 if req.share_stock_alerts else 0,
            1 if req.share_symptom_alerts else 0,
            req.relationship_id,
            patient_id
        ))
        if cursor.rowcount == 0:
            raise HTTPException(status_code=404, detail="Caregiver relationship not found.")

    from backend.services.audit_service import log_audit_event
    log_audit_event(
        patient_id=patient_id,
        event_type="CONSENT_UPDATED",
        actor="patient",
        actor_role="patient",
        resource_type="consent",
        resource_id=req.relationship_id,
        details={"share_full_records": req.share_full_records, "share_safety_alerts": req.share_safety_alerts, "share_stock_alerts": req.share_stock_alerts, "share_symptom_alerts": req.share_symptom_alerts}
    )

    return {"success": True, "message": "Caregiver permissions updated successfully."}


@router.get("/medications")
def get_caregiver_medications(patient_id: str = Depends(resolve_patient_id)):
    with get_db() as conn:
        cursor = conn.cursor()
        cursor.execute("""
        SELECT r.id, r.status, c.share_full_records
        FROM caregiver_relationships r
        LEFT JOIN consents c ON c.relationship_id = r.id
        WHERE r.patient_id = ? AND r.status = 'active'
        LIMIT 1
        """, (patient_id,))
        rel = cursor.fetchone()

        if not rel or rel["status"] != "active":
            raise HTTPException(
                status_code=403,
                detail="Access denied: Caregiver relationship is inactive or revoked."
            )

        if not rel["share_full_records"]:
            raise HTTPException(
                status_code=403,
                detail="Access forbidden: Patient consent is required to view full medication records."
            )

        cursor.execute("SELECT * FROM medications WHERE patient_id = ?", (patient_id,))
        rows = cursor.fetchall()
        from backend.models.schemas import MedicationResponse
        return [MedicationResponse(**row) for row in rows]


@router.get("/patients")
def get_linked_patients(user: dict = Depends(resolve_authenticated_user)):
    with get_db() as conn:
        cursor = conn.cursor()
        cursor.execute("""
        SELECT cr.id as relationship_id, cr.patient_id, cr.relationship, cr.status, cr.created_at,
               p.name as patient_name, p.age as patient_age, p.emergency_contact, p.conditions,
               u.email as patient_email, u.phone as patient_phone,
               COALESCE(c.share_adherence_status, 1) as share_adherence_status,
               COALESCE(c.share_missed_dose_alerts, 1) as share_missed_dose_alerts,
               COALESCE(c.share_safety_alerts, 1) as share_safety_alerts,
               COALESCE(c.share_full_records, 0) as share_full_records,
               COALESCE(c.share_stock_alerts, 1) as share_stock_alerts,
               COALESCE(c.share_symptom_alerts, 1) as share_symptom_alerts
        FROM caregiver_relationships cr
        JOIN patient_profiles p ON p.id = cr.patient_id
        LEFT JOIN users u ON u.id = p.user_id
        LEFT JOIN consents c ON c.relationship_id = cr.id
        WHERE cr.caregiver_user_id = ? AND cr.status = 'active'
        ORDER BY cr.created_at DESC
        """, (user["id"],))
        rows = cursor.fetchall()
        return [dict(r) for r in rows]


@router.post("/link-patient")
def link_patient_to_caregiver(req: LinkPatientRequest, user: dict = Depends(resolve_authenticated_user)):
    ident = req.patient_identifier.strip().lower()
    if not ident:
        raise HTTPException(status_code=400, detail="Please provide a patient email, username, name, or ID.")

    with get_db() as conn:
        cursor = conn.cursor()
        # Find patient by email, username, patient profile ID, or full name
        cursor.execute("""
        SELECT p.id as patient_id, p.name as patient_name, p.age as patient_age, u.id as user_id, u.email, u.username
        FROM patient_profiles p
        JOIN users u ON u.id = p.user_id
        WHERE lower(u.email) = ? OR lower(u.username) = ? OR lower(p.name) = ? OR p.id = ? OR u.phone = ?
        LIMIT 1
        """, (ident, ident, ident, ident, ident))
        patient = cursor.fetchone()

        if not patient:
            # Also try matching demo Mrs. Sharma
            cursor.execute("""
            SELECT p.id as patient_id, p.name as patient_name, p.age as patient_age, u.id as user_id, u.email, u.username
            FROM patient_profiles p
            JOIN users u ON u.id = p.user_id
            WHERE p.id = 'patient_sharma_001' OR lower(p.name) LIKE '%sharma%'
            LIMIT 1
            """)
            if "sharma" in ident:
                patient = cursor.fetchone()

        if not patient:
            raise HTTPException(
                status_code=404,
                detail=f"Patient '{req.patient_identifier}' not found. Please verify the email, username, or phone number."
            )

        pat_id = patient["patient_id"]
        rel_id = f"rel_{uuid.uuid4().hex[:8]}"
        consent_id = f"consent_{uuid.uuid4().hex[:8]}"

        # Check if already linked
        cursor.execute("""
        SELECT id FROM caregiver_relationships
        WHERE patient_id = ? AND caregiver_user_id = ?
        """, (pat_id, user["id"]))
        existing = cursor.fetchone()

        if existing:
            cursor.execute("""
            UPDATE caregiver_relationships
            SET status = 'active', relationship = ?
            WHERE id = ?
            """, (req.relationship, existing["id"]))
            rel_id = existing["id"]
        else:
            cursor.execute("""
            INSERT INTO caregiver_relationships (id, patient_id, caregiver_user_id, caregiver_name, caregiver_phone, relationship, status)
            VALUES (?, ?, ?, ?, ?, ?, 'active')
            """, (rel_id, pat_id, user["id"], user["full_name"], user.get("phone") or "+91 98000 00000", req.relationship))

        # Ensure consents are enabled
        cursor.execute("""
        INSERT INTO consents (id, relationship_id, share_adherence_status, share_missed_dose_alerts, share_safety_alerts, share_full_records, share_stock_alerts, share_symptom_alerts)
        VALUES (?, ?, 1, 1, 1, 1, 1, 1)
        ON CONFLICT(relationship_id) DO UPDATE SET
            share_adherence_status = 1,
            share_missed_dose_alerts = 1,
            share_safety_alerts = 1,
            share_full_records = 1,
            share_stock_alerts = 1,
            share_symptom_alerts = 1,
            updated_at = CURRENT_TIMESTAMP
        """, (consent_id, rel_id))

        # Send notification to patient
        notif_id = f"notif_{uuid.uuid4().hex[:8]}"
        cursor.execute("""
        INSERT INTO notifications (id, recipient_id, patient_id, recipient_type, type, notification_type, priority, severity, title, message, is_read)
        VALUES (?, ?, ?, 'patient', 'CAREGIVER_CONNECTED', 'SYSTEM', 'NORMAL', 'NORMAL', 'Caregiver Connected', ?, 0)
        """, (notif_id, pat_id, pat_id, f"{user['full_name']} has connected as your caregiver ({req.relationship})."))

    log_audit_event(
        patient_id=pat_id,
        event_type="CAREGIVER_LINKED",
        actor=user["full_name"],
        actor_role="caregiver",
        resource_type="caregiver_relationship",
        resource_id=rel_id,
        details={"caregiver_user_id": user["id"], "relationship": req.relationship}
    )

    return {
        "success": True,
        "relationship_id": rel_id,
        "patient_id": pat_id,
        "patient_name": patient["patient_name"],
        "relationship": req.relationship,
        "message": f"Successfully connected to patient {patient['patient_name']}!"
    }


@router.post("/nudge")
def send_dose_nudge(req: CaregiverNudgeRequest, user: dict = Depends(resolve_authenticated_user)):
    with get_db() as conn:
        cursor = conn.cursor()
        pat_id = req.patient_id

        if not pat_id:
            # Resolve from caregiver relationship
            cursor.execute("""
            SELECT patient_id FROM caregiver_relationships WHERE caregiver_user_id = ? AND status = 'active' ORDER BY created_at DESC LIMIT 1
            """, (user["id"],))
            r = cursor.fetchone()
            if not r:
                raise HTTPException(status_code=400, detail="No linked patient found to notify.")
            pat_id = r["patient_id"]

        notif_id = f"notif_{uuid.uuid4().hex[:8]}"
        msg = req.custom_message or f"Gentle medication reminder from your caregiver {user['full_name']}. Please check your scheduled doses!"
        cursor.execute("""
        INSERT INTO notifications (id, recipient_id, patient_id, recipient_type, type, notification_type, priority, severity, title, message, is_read)
        VALUES (?, ?, ?, 'patient', 'REMINDER_SENT', 'MEDICATION_DUE', 'HIGH', 'WARNING', 'Caregiver Medication Reminder', ?, 0)
        """, (notif_id, pat_id, pat_id, msg))

    return {"success": True, "message": "Gentle dose reminder sent to patient."}


@router.get("/search-patients")
def search_patients(q: str, user: dict = Depends(resolve_authenticated_user)):
    term = f"%{q.strip().lower()}%"
    with get_db() as conn:
        cursor = conn.cursor()
        cursor.execute("""
        SELECT p.id as patient_id, p.name, p.age, u.username, u.email
        FROM patient_profiles p
        JOIN users u ON u.id = p.user_id
        WHERE lower(p.name) LIKE ? OR lower(u.username) LIKE ? OR lower(u.email) LIKE ?
        LIMIT 5
        """, (term, term, term))
        rows = cursor.fetchall()
        return [dict(r) for r in rows]

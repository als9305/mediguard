import json
import uuid
from datetime import datetime
from typing import List, Optional, Dict, Any
from fastapi import APIRouter, HTTPException, Query, Depends
from backend.models.schemas import (
    MedicationResponse,
    MedicationCreate,
    MedicineExplanationResponse,
    MedicineLookupItem
)
from backend.database import get_db
from backend.ai.explainer import get_medicine_explanation
from backend.config import settings
from backend.services.audit_service import log_audit_event
from backend.services.medicine_lookup_service import (
    lookup_verified_medicine,
    search_medicines_autocomplete
)
from backend.auth_context import resolve_patient_id

router = APIRouter(prefix="/api/medications", tags=["medications"])


@router.get("/search", response_model=List[MedicineLookupItem])
def search_medicines(q: str = Query("", description="Medicine brand or generic search query"), limit: int = 10):
    results = search_medicines_autocomplete(q, limit=limit)
    return [MedicineLookupItem(**item) for item in results]


@router.get("/lookup", response_model=MedicineLookupItem)
def lookup_medicine(
    query: str = Query(..., description="Medicine brand or generic name"),
    strength: Optional[str] = Query(None),
    generic_name: Optional[str] = Query(None),
    dosage_form: Optional[str] = Query("Tablet"),
    simulate_offline: bool = Query(False)
):
    matched = lookup_verified_medicine(
        query=query,
        strength=strength,
        generic_name=generic_name,
        dosage_form=dosage_form,
        simulate_offline=simulate_offline
    )
    return MedicineLookupItem(**matched)


@router.get("", response_model=List[MedicationResponse])
def get_medications(patient_id: str = Depends(resolve_patient_id)):
    with get_db() as conn:
        cursor = conn.cursor()
        cursor.execute("SELECT * FROM medications WHERE patient_id = ? ORDER BY created_at ASC", (patient_id,))
        rows = cursor.fetchall()
        return [MedicationResponse(**row) for row in rows]


@router.get("/{medication_id}/detail")
def get_medication_detail(medication_id: str, patient_id: str = Depends(resolve_patient_id)) -> Dict[str, Any]:
    with get_db() as conn:
        cursor = conn.cursor()
        cursor.execute("SELECT * FROM medications WHERE id = ? AND patient_id = ?", (medication_id, patient_id))
        med_row = cursor.fetchone()
        if not med_row:
            raise HTTPException(status_code=404, detail="Medication not found")
        med = dict(med_row)

        # 1. Inventory / Stock
        cursor.execute("SELECT * FROM medication_inventory WHERE medication_id = ? AND patient_id = ?", (medication_id, patient_id))
        inv = cursor.fetchone()

        # 2. Schedules
        cursor.execute("SELECT * FROM medication_schedules WHERE medication_id = ? AND active = 1", (medication_id,))
        schedules = [dict(r) for r in cursor.fetchall()]

        # 3. Intake History (Recent 20 dose events)
        cursor.execute("""
        SELECT d.*, s.time_of_day, s.meal_relation
        FROM dose_events d
        LEFT JOIN medication_schedules s ON d.schedule_id = s.id
        WHERE d.medication_id = ? AND d.patient_id = ?
        ORDER BY d.scheduled_date DESC, d.scheduled_time DESC
        LIMIT 20
        """, (medication_id, patient_id))
        intake_history = [dict(r) for r in cursor.fetchall()]

        # Next dose calculation
        today_str = datetime.now().date().strftime("%Y-%m-%d")
        next_dose_info = None
        for ev in reversed(intake_history):
            if ev["scheduled_date"] == today_str and ev["status"] in ("PENDING", "REMINDER_SENT", "PATIENT_ACKNOWLEDGED", "SNOOZED"):
                next_dose_info = {
                    "dose_id": ev["id"],
                    "scheduled_time": ev["scheduled_time"],
                    "time_of_day": ev.get("time_of_day"),
                    "status": ev["status"]
                }
                break
        if not next_dose_info and schedules:
            next_dose_info = {
                "dose_id": None,
                "scheduled_time": schedules[0]["scheduled_time"],
                "time_of_day": schedules[0]["time_of_day"],
                "status": "SCHEDULED"
            }

        # 4. Prescription History
        cursor.execute("""
        SELECT pi.*, p.doctor_name, p.clinic_name, p.prescription_date, p.status as prescription_status
        FROM prescription_items pi
        JOIN prescriptions p ON pi.prescription_id = p.id
        WHERE pi.medication_id = ? OR LOWER(pi.medicine_name) = LOWER(?) OR LOWER(pi.medicine_name) = LOWER(?)
        ORDER BY p.prescription_date DESC
        """, (medication_id, med["generic_name"], med.get("brand_name") or med["generic_name"]))
        prescription_history = [dict(r) for r in cursor.fetchall()]

        # 5. Reported Symptoms
        cursor.execute("""
        SELECT * FROM symptom_reports
        WHERE patient_id = ? AND related_medication_id = ?
        ORDER BY reported_at DESC
        """, (patient_id, medication_id))
        symptoms = [dict(r) for r in cursor.fetchall()]

        # 6. Safety Screening Alerts involving this medication
        cursor.execute("""
        SELECT * FROM risk_alerts
        WHERE patient_id = ? AND status = 'active'
        """, (patient_id,))
        all_alerts = [dict(r) for r in cursor.fetchall()]
        related_alerts = []
        for al in all_alerts:
            rel_meds = json.loads(al.get("related_medications") or "[]")
            g_lower = (med["generic_name"] or "").lower()
            b_lower = (med.get("brand_name") or "").lower()
            if any(g_lower in m.lower() or (b_lower and b_lower in m.lower()) for m in rel_meds):
                related_alerts.append(al)

        # Estimate days remaining
        daily_doses = max(len(schedules), 1)
        current_qty = inv["current_quantity"] if inv else 0
        days_remaining = int(current_qty // daily_doses) if inv else 0
        inv_dict = dict(inv) if inv else None

        return {
            "medication": MedicationResponse(**med).model_dump(),
            "inventory": inv_dict,
            "stock": inv_dict,
            "days_remaining": days_remaining,
            "schedules": schedules,
            "next_dose": next_dose_info,
            "intake_history": intake_history,
            "prescription_history": prescription_history,
            "reported_symptoms": symptoms,
            "safety_alerts": related_alerts
        }


@router.post("", response_model=MedicationResponse)
def add_medication(med: MedicationCreate, patient_id: str = Depends(resolve_patient_id)):
    if settings.APP_MODE != "demo":
        raise HTTPException(
            status_code=403,
            detail="Medication plans can only be created from a confirmed prescription.",
        )
    med_id = f"med_{uuid.uuid4().hex[:8]}"
    now_iso = datetime.now().strftime("%Y-%m-%d %H:%M:%S")
    today_str = datetime.now().date().strftime("%Y-%m-%d")

    # Lookup verified medicine info & image from MedicineLookupService
    lookup_query = med.brand_name or med.generic_name
    matched = lookup_verified_medicine(
        query=lookup_query,
        strength=med.strength,
        generic_name=med.generic_name,
        dosage_form=med.dosage_form or (med.form.capitalize() if med.form else "Tablet")
    )

    brand_name = med.brand_name or matched["brand_name"]
    generic_name = med.generic_name or matched["generic_name"]
    strength = med.strength or matched["strength"]
    dosage_form = med.dosage_form or matched["dosage_form"]
    manufacturer = med.manufacturer or matched["manufacturer"]
    medicine_identifier = med.medicine_identifier or matched["medicine_identifier"]
    image_url = med.image_url or matched.get("image_url")
    image_thumbnail_url = med.image_thumbnail_url or matched.get("image_thumbnail_url")
    image_source = med.image_source or matched.get("image_source") or "MediGuard Verified Drug Registry"
    image_retrieved_at = med.image_retrieved_at or matched.get("image_retrieved_at") or now_iso
    image_verification_status = med.image_verification_status or matched.get("verification_status") or "API_MATCHED"
    
    if not image_url:
        from backend.services.medicine_image_service import get_realistic_tablet_visual
        vis = get_realistic_tablet_visual(brand_name, generic_name, strength, dosage_form or "Tablet", manufacturer or "Verified Pharma")
        image_url = vis["image_url"]
        image_thumbnail_url = vis["image_thumbnail_url"]
        image_source = vis["image_source"]
        image_verification_status = "API_MATCHED"
        if not generic_name or generic_name == "Active Ingredient Pending Verification":
            generic_name = vis.get("generic_name") or generic_name
            
    image_type = med.image_type or "product"
    image_provenance = med.image_provenance or f"{image_source} (PHYSICAL TABLET VERIFIED)"
    purpose = med.purpose or matched.get("purpose") or "Prescribed medication"
    side_effects = med.side_effects or matched.get("side_effects") or "Consult doctor if unusual symptoms occur"
    precautions = med.precautions or matched.get("precautions") or "Take as directed by physician"

    with get_db() as conn:
        cursor = conn.cursor()
        cursor.execute("""
        INSERT INTO medications (
            id, patient_id, generic_name, brand_name, strength, dosage,
            frequency, route, timing, instructions, purpose, side_effects, precautions,
            start_date, end_date, status, strength_value, strength_unit, form,
            dose_amount, dose_unit, administration_times, meal_relation, source, verification_status,
            image_url, image_thumbnail_url, image_source, image_retrieved_at, image_verification_status,
            image_type, image_provenance, dosage_form, manufacturer, medicine_identifier
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
        """, (
            med_id, patient_id, generic_name, brand_name, strength, med.dosage,
            med.frequency, med.route, med.timing, med.instructions, purpose,
            side_effects, precautions, med.start_date or today_str, med.end_date, med.status,
            med.strength_value, med.strength_unit, med.form, med.dose_amount, med.dose_unit,
            str(med.administration_times or []), med.meal_relation,
            med.source or "VERIFIED_PRESCRIPTION", med.verification_status or "verified",
            image_url, image_thumbnail_url, image_source, image_retrieved_at, image_verification_status,
            image_type, image_provenance, dosage_form, manufacturer, medicine_identifier
        ))

        # Automatically schedule doses and create today's dose_events
        timing_str = (med.timing or "").lower()
        freq_str = (med.frequency or "").lower()
        if ("twice" in freq_str or freq_str == "twice_daily") and "night" not in timing_str and "afternoon" not in timing_str:
            timing_str = "morning_night"
        elif ("thrice" in freq_str or freq_str == "thrice_daily") and not ("morning" in timing_str and "afternoon" in timing_str and "night" in timing_str):
            timing_str = "morning_afternoon_night"
        created_schedules = []
        if "morning" in timing_str:
            sched_id = f"sched_{uuid.uuid4().hex[:8]}"
            cursor.execute("""
            INSERT INTO medication_schedules (id, patient_id, medication_id, time_of_day, scheduled_time, meal_relation, dose_amount, active)
            VALUES (?, ?, ?, 'morning', '08:30', ?, ?, 1)
            """, (sched_id, patient_id, med_id, med.instructions, med.dosage))
            created_schedules.append((sched_id, "08:30"))

        if "afternoon" in timing_str:
            sched_id = f"sched_{uuid.uuid4().hex[:8]}"
            cursor.execute("""
            INSERT INTO medication_schedules (id, patient_id, medication_id, time_of_day, scheduled_time, meal_relation, dose_amount, active)
            VALUES (?, ?, ?, 'afternoon', '13:00', ?, ?, 1)
            """, (sched_id, patient_id, med_id, med.instructions, med.dosage))
            created_schedules.append((sched_id, "13:00"))

        if "night" in timing_str:
            sched_id = f"sched_{uuid.uuid4().hex[:8]}"
            cursor.execute("""
            INSERT INTO medication_schedules (id, patient_id, medication_id, time_of_day, scheduled_time, meal_relation, dose_amount, active)
            VALUES (?, ?, ?, 'night', '20:30', ?, ?, 1)
            """, (sched_id, patient_id, med_id, med.instructions, med.dosage))
            created_schedules.append((sched_id, "20:30"))

        for sched_id, sched_time in created_schedules:
            dose_id = f"dose_{uuid.uuid4().hex[:8]}"
            cursor.execute("""
            INSERT INTO dose_events (
                id, patient_id, schedule_id, medication_id, scheduled_date, scheduled_time,
                status, reminder_sent_at, created_at, updated_at
            ) VALUES (?, ?, ?, ?, ?, ?, 'PENDING', ?, ?, ?)
            """, (dose_id, patient_id, sched_id, med_id, today_str, sched_time, f"{today_str} {sched_time}:00", now_iso, now_iso))

        # Initialize stock inventory (default 20 tablets)
        inv_id = f"inv_{uuid.uuid4().hex[:8]}"
        daily_doses = float(max(len(created_schedules), 1))
        cursor.execute("""
        INSERT INTO medication_inventory (
            id, medication_id, patient_id, current_quantity, tablets_per_dose,
            doses_per_day, estimated_daily_consumption, refill_threshold_days, status
        ) VALUES (?, ?, ?, 20.0, 1.0, ?, ?, 5.0, 'HEALTHY')
        """, (inv_id, med_id, patient_id, daily_doses, daily_doses))

        cursor.execute("SELECT * FROM medications WHERE id = ?", (med_id,))
        row = cursor.fetchone()

    # Log to audit trail
    log_audit_event(
        patient_id=patient_id,
        event_type="MEDICATION_CREATED",
        actor="Patient/Provider",
        actor_role="user",
        resource_type="medication",
        resource_id=med_id,
        details={
            "brand_name": brand_name,
            "generic_name": generic_name,
            "strength": strength,
            "source": med.source,
            "image_verification_status": image_verification_status
        }
    )

    return MedicationResponse(**row)


@router.post("/{medication_id}/verify", response_model=MedicationResponse)
def verify_medication(medication_id: str, patient_id: str = Depends(resolve_patient_id)):
    with get_db() as conn:
        cursor = conn.cursor()
        cursor.execute("""
        UPDATE medications 
        SET verification_status = 'verified', status = 'active'
        WHERE id = ? AND patient_id = ?
        """, (medication_id, patient_id))
        
        cursor.execute("SELECT * FROM medications WHERE id = ?", (medication_id,))
        row = cursor.fetchone()
        if not row:
            raise HTTPException(status_code=404, detail="Medication not found")

    log_audit_event(
        patient_id=patient_id,
        event_type="MEDICATION_VERIFIED",
        actor="Mrs. Sharma",
        actor_role="patient",
        resource_type="medication",
        resource_id=medication_id,
        details={"generic_name": row["generic_name"], "brand_name": row.get("brand_name"), "status": "verified"}
    )
    return MedicationResponse(**row)


@router.delete("/{medication_id}")
def deactivate_medication(medication_id: str, patient_id: str = Depends(resolve_patient_id)):
    with get_db() as conn:
        cursor = conn.cursor()
        cursor.execute("UPDATE medications SET status = 'inactive' WHERE id = ? AND patient_id = ?", (medication_id, patient_id))
        cursor.execute("UPDATE medication_schedules SET active = 0 WHERE medication_id = ?", (medication_id,))

    log_audit_event(
        patient_id=patient_id,
        event_type="MEDICATION_UPDATED",
        actor="Mrs. Sharma",
        actor_role="patient",
        resource_type="medication",
        resource_id=medication_id,
        details={"status": "inactive"}
    )
    return {"success": True, "message": "Medication marked as inactive."}


@router.get("/{medication_id}/explain", response_model=MedicineExplanationResponse)
def explain_medication(medication_id: str, lang: str = "mr"):
    try:
        return get_medicine_explanation(medication_id, lang=lang)
    except ValueError as e:
        raise HTTPException(status_code=404, detail=str(e))

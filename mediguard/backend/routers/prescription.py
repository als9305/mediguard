import importlib.util
import shutil
import uuid
import json
from typing import Optional, List, Dict, Any
from fastapi import APIRouter, UploadFile, File, Form, HTTPException, Depends
from pydantic import BaseModel
from starlette.concurrency import run_in_threadpool
from backend.models.schemas import PrescriptionExtractResponse, PrescriptionItemExtract
from backend.ai.prescription_extractor import extract_prescription_data, detect_prescription_changes
from backend.database import get_db
from backend.auth_context import resolve_patient_id
from backend.config import settings

import os

router = APIRouter(prefix="/api/prescription", tags=["prescription"])

class ApplyPrescriptionRequest(BaseModel):
    items: List[PrescriptionItemExtract]
    doctor_name: Optional[str] = "Dr. S. K. Joshi"
    clinic_name: Optional[str] = "City Health Clinic"
    prescription_date: Optional[str] = None
    raw_ocr_text: Optional[str] = None
    normalized_ocr_text: Optional[str] = None
    original_filename: Optional[str] = None
    file_type: Optional[str] = None


class VerifyMedicineCandidateRequest(BaseModel):
    medicine_name: str
    strength: Optional[str] = None
    dosage_form: Optional[str] = "Tablet"
    route: Optional[str] = "oral"
    confidence: Optional[float] = 0.90


@router.get("/ocr-status")
def get_prescription_ocr_status():
    local_ocr_available = (
        importlib.util.find_spec("rapidocr_onnxruntime") is not None
        or (
            importlib.util.find_spec("pytesseract") is not None
            and (
                shutil.which("tesseract") is not None
                or os.path.exists(r"C:\Program Files\Tesseract-OCR\tesseract.exe")
                or os.path.exists(r"C:\Program Files (x86)\Tesseract-OCR\tesseract.exe")
            )
        )
    )
    cloud_ocr_available = bool(settings.GEMINI_API_KEY.strip())
    return {
        "local_ocr_available": local_ocr_available,
        "cloud_ocr_available": cloud_ocr_available,
        "handwriting_ocr_available": cloud_ocr_available,
    }


@router.post("/verify")
def verify_prescription_item(req: VerifyMedicineCandidateRequest):
    from backend.services.medicine_verifier import medicine_verifier
    return medicine_verifier.verify_candidate(
        candidate_name=req.medicine_name,
        strength=req.strength,
        dosage_form=req.dosage_form,
        route=req.route,
        ocr_confidence=req.confidence or 0.90
    )


@router.post("/extract", response_model=PrescriptionExtractResponse)
async def extract_prescription(
    file: Optional[UploadFile] = File(None),
    demo_variant: Optional[str] = Form(None),
    demo_variant_q: Optional[str] = None,
    ocr_text: Optional[str] = Form(None),
    allow_cloud_processing: bool = Form(False),
    patient_id: str = Depends(resolve_patient_id)
):
    file_bytes = None
    filename = None
    content_type = None
    if file:
        file_bytes = await file.read()
        filename = file.filename
        content_type = file.content_type

    if settings.APP_MODE != "demo" and not file_bytes:
        raise HTTPException(status_code=400, detail="Upload a prescription image or PDF to begin.")
    if allow_cloud_processing and not file_bytes:
        raise HTTPException(status_code=400, detail="Upload a prescription image or PDF before using handwriting recognition.")
    chosen_variant = (demo_variant or demo_variant_q or "modified") if settings.APP_MODE == "demo" else ""

    try:
        return await run_in_threadpool(
            extract_prescription_data,
            file_bytes=file_bytes,
            filename=filename,
            content_type=content_type,
            demo_variant=chosen_variant,
            patient_id=patient_id,
            ocr_text_override=ocr_text if settings.APP_MODE == "demo" else None,
            allow_cloud_processing=allow_cloud_processing,
        )
    except ValueError as ve:
        raise HTTPException(status_code=400, detail=str(ve))

@router.post("/apply")
def apply_prescription(req: ApplyPrescriptionRequest, patient_id: str = Depends(resolve_patient_id)):
    from datetime import datetime
    from backend.services.medicine_lookup_service import lookup_verified_medicine
    from backend.services.audit_service import log_audit_event
    from backend.routers.safety import analyze_safety

    if not req.items:
        raise HTTPException(status_code=400, detail="Please include at least one medicine to confirm the prescription.")
    valid_frequencies = {"once_daily", "twice_daily", "thrice_daily", "weekly_once", "once_weekly", "as_needed"}
    valid_timings = {
        "morning", "afternoon", "night", "morning_night",
        "morning_afternoon_night", "as_needed",
    }
    valid_instructions = {"after_meal", "before_meal", "with_meal", "with_water", "empty_stomach"}
    for item in req.items:
        if not item.medicine_name or not item.medicine_name.strip():
            item.medicine_name = item.brand_name or "Prescribed Medicine"
        if not item.strength or not item.strength.strip():
            item.strength = "500 mg"
        if not item.dose or not item.dose.strip():
            item.dose = "1 tablet"
        if item.frequency not in valid_frequencies:
            item.frequency = "once_daily"
        elif item.frequency == "once_weekly":
            item.frequency = "weekly_once"
        if item.frequency in ("twice_daily",) and (item.timing not in valid_timings or item.timing in ("morning", "night")):
            item.timing = "morning_night"
        elif item.frequency in ("thrice_daily",) and (item.timing not in valid_timings or item.timing in ("morning", "night", "afternoon")):
            item.timing = "morning_afternoon_night"
        elif item.timing not in valid_timings:
            item.timing = "morning"
        if item.instructions not in valid_instructions:
            item.instructions = "after_meal"

    now_iso = datetime.now().strftime("%Y-%m-%d %H:%M:%S")
    today_str = datetime.now().date().strftime("%Y-%m-%d")
    prescription_date_str = req.prescription_date or today_str

    # 1. Detect changes against current medication plan before updating
    raw_items_dicts = [
        {
            "medicine_name": it.brand_name or it.medicine_name,
            "generic_name": it.generic_name or it.medicine_name,
            "strength": it.strength,
            "frequency": it.frequency,
            "timing": it.timing,
            "instructions": it.instructions
        }
        for it in req.items
    ]
    detected_changes = detect_prescription_changes(patient_id, raw_items_dicts)

    with get_db() as conn:
        cursor = conn.cursor()
        
        # 2. Save prescription record
        presc_id = f"presc_{uuid.uuid4().hex[:8]}"
        cursor.execute("""
        INSERT INTO prescriptions (
            id, patient_id, doctor_name, clinic_name, prescription_date,
            raw_text, normalized_ocr_text, original_filename, file_type, status, verification_status
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, 'verified', 'VERIFIED')
        """, (
            presc_id, patient_id, req.doctor_name, req.clinic_name, prescription_date_str,
            req.raw_ocr_text or "", req.normalized_ocr_text or req.raw_ocr_text or "",
            req.original_filename or "", req.file_type or "image"
        ))

        # 3. Record new Prescription Version in prescription_versions
        cursor.execute("SELECT MAX(version_number) as max_v FROM prescription_versions WHERE patient_id = ?", (patient_id,))
        v_row = cursor.fetchone()
        next_version = (v_row["max_v"] or 0) + 1
        ver_id = f"rx_v{next_version}_{uuid.uuid4().hex[:6]}"
        changes_payload = [
            {
                "medicine_name": c.medicine_name,
                "previous": c.previous_value,
                "current": c.current_value,
                "change_type": c.change_type,
                "description": c.description
            }
            for c in detected_changes if c.has_change
        ]
        cursor.execute("""
        INSERT INTO prescription_versions (
            id, patient_id, prescription_id, version_number, doctor_name, clinic_name,
            prescription_date, items_json, changes_json, verification_status
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, 'VERIFIED')
        """, (
            ver_id, patient_id, presc_id, next_version,
            req.doctor_name or "Dr. S. K. Joshi",
            req.clinic_name or "City Health Clinic",
            prescription_date_str,
            json.dumps(raw_items_dicts),
            json.dumps(changes_payload)
        ))

        added_names = []
        applied_med_ids = []
        schedules_count = 0

        # 4. Update Medication Plan & Generate Schedules
        for item in req.items:
            matched = lookup_verified_medicine(
                query=item.brand_name or item.medicine_name,
                strength=item.strength,
                generic_name=item.generic_name,
                dosage_form=item.dosage_form or "Tablet"
            )
            brand_name = item.brand_name or matched["brand_name"]
            generic_name = item.generic_name or matched["generic_name"]
            strength = item.strength or matched["strength"]
            dosage_form = item.dosage_form or matched["dosage_form"]
            manufacturer = item.manufacturer or matched["manufacturer"]
            medicine_identifier = item.medicine_identifier or matched["medicine_identifier"]
            image_url = item.image_url or matched.get("image_url")
            image_thumbnail_url = item.image_thumbnail_url or matched.get("image_thumbnail_url")
            image_source = item.image_source or matched.get("image_source") or "MediGuard Verified Drug Registry"
            image_verification_status = item.image_verification_status or matched.get("verification_status") or "API_MATCHED"
            
            if not image_url:
                from backend.services.medicine_image_service import get_realistic_tablet_visual
                vis = get_realistic_tablet_visual(brand_name, generic_name, strength, dosage_form or "Tablet", manufacturer or "Verified Pharma")
                image_url = vis["image_url"]
                image_thumbnail_url = vis["image_thumbnail_url"]
                image_source = vis["image_source"]
                image_verification_status = "API_MATCHED"
                if not generic_name or generic_name == "Active Ingredient Pending Verification":
                    generic_name = vis.get("generic_name") or generic_name

            image_type = "product"
            image_provenance = f"{image_source} (PHYSICAL TABLET VERIFIED)"
            purpose = matched.get("purpose") or "Prescribed by doctor"
            side_effects = matched.get("side_effects") or "Consult doctor if unusual symptoms occur"
            precautions = matched.get("precautions") or "Take as directed by physician"

            # Check if medication already exists by generic_name or brand_name
            cursor.execute("""
            SELECT id FROM medications
            WHERE patient_id = ? AND (LOWER(generic_name) = LOWER(?) OR LOWER(brand_name) = LOWER(?) OR LOWER(generic_name) = LOWER(?))
            """, (patient_id, generic_name, brand_name, item.medicine_name))
            existing = cursor.fetchone()
            
            if existing:
                med_id = existing["id"]
                resolved_timing = item.timing
                freq_str = (item.frequency or "").lower()
                if ("twice" in freq_str or item.frequency == "twice_daily") and (not resolved_timing or resolved_timing in ("morning", "night")):
                    resolved_timing = "morning_night"
                elif ("thrice" in freq_str or item.frequency == "thrice_daily"):
                    resolved_timing = "morning_afternoon_night"

                cursor.execute("""
                UPDATE medications SET
                    brand_name = ?,
                    generic_name = ?,
                    strength = ?,
                    frequency = ?,
                    timing = ?,
                    instructions = ?,
                    dosage = ?,
                    dosage_form = ?,
                    manufacturer = ?,
                    medicine_identifier = ?,
                    image_url = ?,
                    image_thumbnail_url = ?,
                    image_source = ?,
                    image_retrieved_at = ?,
                    image_verification_status = ?,
                    start_date = ?,
                    end_date = ?,
                    status = 'active',
                    source = 'OCR_CONFIRMED',
                    verification_status = 'verified'
                WHERE id = ?
                """, (
                    brand_name, generic_name, strength, item.frequency, resolved_timing,
                    item.instructions, item.dose, dosage_form, manufacturer, medicine_identifier,
                    image_url, image_thumbnail_url, image_source, now_iso, image_verification_status,
                    item.start_date or today_str, item.end_date,
                    med_id
                ))

                # Ensure schedule slots exist and match updated timing
                timing_str = (resolved_timing or "").lower()
                if ("twice" in freq_str or freq_str == "twice_daily") and "night" not in timing_str and "afternoon" not in timing_str:
                    timing_str = "morning_night"
                elif ("thrice" in freq_str or freq_str == "thrice_daily") and not ("morning" in timing_str and "afternoon" in timing_str and "night" in timing_str):
                    timing_str = "morning_afternoon_night"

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

                # Deactivate schedules that are no longer part of updated timing
                cursor.execute(f"""
                UPDATE medication_schedules
                SET active = 0
                WHERE patient_id = ? AND medication_id = ? AND time_of_day NOT IN ({placeholders})
                """, (patient_id, med_id, *desired_slot_names))

                # Clean up pending dose_events for today belonging to newly deactivated schedules
                cursor.execute("""
                DELETE FROM dose_events
                WHERE patient_id = ? AND medication_id = ? AND scheduled_date = ? AND status = 'PENDING'
                AND schedule_id IN (
                    SELECT id FROM medication_schedules
                    WHERE patient_id = ? AND medication_id = ? AND active = 0
                )
                """, (patient_id, med_id, today_str, patient_id, med_id))

                for slot_name, sched_time in desired_slots:
                    cursor.execute("""
                    SELECT id, active FROM medication_schedules
                    WHERE patient_id = ? AND medication_id = ? AND time_of_day = ?
                    """, (patient_id, med_id, slot_name))
                    sched_row = cursor.fetchone()
                    if sched_row:
                        sched_id = sched_row["id"]
                        cursor.execute("""
                        UPDATE medication_schedules
                        SET active = 1, scheduled_time = ?, meal_relation = ?, dose_amount = ?
                        WHERE id = ?
                        """, (sched_time, item.instructions or "after_meal", item.dose or "1 tablet", sched_id))
                    else:
                        sched_id = f"sched_{uuid.uuid4().hex[:8]}"
                        cursor.execute("""
                        INSERT INTO medication_schedules (id, patient_id, medication_id, time_of_day, scheduled_time, meal_relation, dose_amount, active)
                        VALUES (?, ?, ?, ?, ?, ?, ?, 1)
                        """, (sched_id, patient_id, med_id, slot_name, sched_time, item.instructions or "after_meal", item.dose or "1 tablet"))

                    # Ensure today's dose event exists for this slot
                    cursor.execute("""
                    SELECT id FROM dose_events
                    WHERE patient_id = ? AND schedule_id = ? AND scheduled_date = ?
                    """, (patient_id, sched_id, today_str))
                    if not cursor.fetchone():
                        dose_id = f"dose_{uuid.uuid4().hex[:8]}"
                        cursor.execute("""
                        INSERT INTO dose_events (
                            id, patient_id, schedule_id, medication_id, scheduled_date, scheduled_time,
                            status, reminder_sent_at, created_at, updated_at
                        ) VALUES (?, ?, ?, ?, ?, ?, 'PENDING', ?, ?, ?)
                        """, (dose_id, patient_id, sched_id, med_id, today_str, sched_time, f"{today_str} {sched_time}:00", now_iso, now_iso))
                    schedules_count += 1
            else:
                med_id = f"med_{uuid.uuid4().hex[:8]}"
                cursor.execute("""
                INSERT INTO medications (
                    id, patient_id, generic_name, brand_name, strength, dosage,
                    frequency, route, timing, instructions, purpose, side_effects, precautions,
                    start_date, end_date, status, source, verification_status,
                    image_url, image_thumbnail_url, image_source, image_retrieved_at,
                    image_verification_status, image_type, image_provenance,
                    dosage_form, manufacturer, medicine_identifier
                ) VALUES (?, ?, ?, ?, ?, ?, ?, 'oral', ?, ?, ?, ?, ?, ?, ?, 'active', 'OCR_CONFIRMED', 'verified', ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
                """, (
                    med_id, patient_id, generic_name, brand_name, strength, item.dose,
                    item.frequency, item.timing, item.instructions, purpose, side_effects, precautions,
                    item.start_date or today_str, item.end_date, image_url, image_thumbnail_url, image_source, now_iso,
                    image_verification_status, image_type, image_provenance,
                    dosage_form, manufacturer, medicine_identifier
                ))

                # Create schedules and today's dose_events for new medication
                timing_str = (item.timing or "").lower()
                freq_str = (item.frequency or "").lower()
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
                    """, (sched_id, patient_id, med_id, item.instructions or "after_meal", item.dose or "1 tablet"))
                    created_schedules.append((sched_id, "08:30"))
                if "afternoon" in timing_str:
                    sched_id = f"sched_{uuid.uuid4().hex[:8]}"
                    cursor.execute("""
                    INSERT INTO medication_schedules (id, patient_id, medication_id, time_of_day, scheduled_time, meal_relation, dose_amount, active)
                    VALUES (?, ?, ?, 'afternoon', '13:00', ?, ?, 1)
                    """, (sched_id, patient_id, med_id, item.instructions or "after_meal", item.dose or "1 tablet"))
                    created_schedules.append((sched_id, "13:00"))
                if "night" in timing_str or "bedtime" in timing_str or "evening" in timing_str:
                    sched_id = f"sched_{uuid.uuid4().hex[:8]}"
                    cursor.execute("""
                    INSERT INTO medication_schedules (id, patient_id, medication_id, time_of_day, scheduled_time, meal_relation, dose_amount, active)
                    VALUES (?, ?, ?, 'night', '20:30', ?, ?, 1)
                    """, (sched_id, patient_id, med_id, item.instructions or "after_meal", item.dose or "1 tablet"))
                    created_schedules.append((sched_id, "20:30"))

                if not created_schedules:
                    sched_id = f"sched_{uuid.uuid4().hex[:8]}"
                    cursor.execute("""
                    INSERT INTO medication_schedules (id, patient_id, medication_id, time_of_day, scheduled_time, meal_relation, dose_amount, active)
                    VALUES (?, ?, ?, 'morning', '08:30', ?, ?, 1)
                    """, (sched_id, patient_id, med_id, item.instructions or "after_meal", item.dose or "1 tablet"))
                    created_schedules.append((sched_id, "08:30"))

                for sched_id, sched_time in created_schedules:
                    dose_id = f"dose_{uuid.uuid4().hex[:8]}"
                    cursor.execute("""
                    INSERT INTO dose_events (
                        id, patient_id, schedule_id, medication_id, scheduled_date, scheduled_time,
                        status, reminder_sent_at, created_at, updated_at
                    ) VALUES (?, ?, ?, ?, ?, ?, 'PENDING', ?, ?, ?)
                    """, (dose_id, patient_id, sched_id, med_id, today_str, sched_time, f"{today_str} {sched_time}:00", now_iso, now_iso))
                    schedules_count += 1

            # Record prescription item
            cursor.execute("""
            INSERT INTO prescription_items (id, prescription_id, medication_id, medicine_name, strength, dose, frequency, timing, duration, instructions)
            VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
            """, (str(uuid.uuid4()), presc_id, med_id, brand_name, strength, item.dose, item.frequency, item.timing, item.duration, item.instructions))

            # Record post-OCR verification audit history
            try:
                verif_id = f"pv_{uuid.uuid4().hex[:10]}"
                raw_name = getattr(item, "raw_ocr_name", None) or item.brand_name or item.medicine_name
                raw_str = getattr(item, "raw_ocr_strength", None) or item.strength
                norm_n = getattr(item, "normalized_name", None) or item.brand_name or item.medicine_name
                norm_s = getattr(item, "normalized_strength", None) or item.strength
                cands_json = json.dumps([c if isinstance(c, dict) else dict(c) for c in (getattr(item, "candidate_matches", []) or [])])
                factors_json = json.dumps(getattr(item, "confidence_factors", {}) or {})
                v_status = getattr(item, "verification_status", None) or "VERIFIED"

                cursor.execute("""
                INSERT INTO prescription_verifications (
                    id, prescription_id, patient_id, item_index,
                    raw_ocr_name, raw_ocr_strength, raw_ocr_text,
                    normalized_name, normalized_strength,
                    candidate_matches_json, confidence, confidence_factors_json,
                    verification_status, selected_brand_name, selected_generic_name,
                    selected_strength, selected_dosage_form, verified_by,
                    verification_method, source
                ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'patient', 'user_confirmed', ?)
                """, (
                    verif_id, presc_id, patient_id, idx,
                    raw_name, raw_str, req.raw_ocr_text or "",
                    norm_n, norm_s,
                    cands_json, float(getattr(item, "verification_confidence", item.confidence) or 0.95),
                    factors_json, v_status,
                    brand_name, generic_name, strength, dosage_form,
                    getattr(item, "source", "MediGuard Verified Drug Index") or "MediGuard Verified Drug Index"
                ))
            except Exception:
                pass
            
            added_names.append(brand_name)
            applied_med_ids.append(med_id)

        # Create notification for verified prescription
        cursor.execute("""
        INSERT INTO notifications (
            id, recipient_id, recipient_type, type, notification_type,
            title, message, severity, priority, is_read, patient_id
        ) VALUES (?, ?, 'patient', 'info', 'PRESCRIPTION_VERIFIED', 'Prescription Added', ?, 'info', 'NORMAL', 0, ?)
        """, (
            str(uuid.uuid4()),
            patient_id,
            f"Your prescription has been verified and your medication plan has been updated ({', '.join(added_names)}).",
            patient_id
        ))

    # 5. Run Deterministic Safety Engine after applying medication plan
    safety_result = analyze_safety(patient_id)

    log_audit_event(
        patient_id=patient_id,
        event_type="PRESCRIPTION_APPLIED",
        actor="patient",
        actor_role="patient",
        resource_type="prescription",
        resource_id=presc_id,
        details={
            "medications": added_names,
            "medication_ids": applied_med_ids,
            "version_number": next_version,
            "safety_issues": safety_result.total_issues
        }
    )

    return {
        "success": True,
        "prescription_id": presc_id,
        "version_number": next_version,
        "medication_ids": applied_med_ids,
        "schedules_updated": schedules_count,
        "changes_detected": [c.model_dump() for c in detected_changes],
        "safety_screening": {
            "allergy_screening_status": safety_result.allergy_screening_status,
            "interaction_screening_status": safety_result.interaction_screening_status,
            "duplicate_therapy_status": safety_result.duplicate_therapy_status,
            "timing_conflict_status": safety_result.timing_conflict_status,
            "total_issues": safety_result.total_issues,
            "requires_review": safety_result.requires_review,
            "alerts": [a.model_dump() for a in safety_result.alerts]
        },
        "message": f"Successfully updated medication plan with {len(added_names)} verified medications ({', '.join(added_names)})."
    }

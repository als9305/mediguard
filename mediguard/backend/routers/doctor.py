from typing import List, Optional
from fastapi import APIRouter, HTTPException, Header, Query
from backend.config import settings
from backend.auth_context import resolve_authenticated_user
from backend.models.schemas import (
    DoctorDashboardResponse,
    DoctorPatientItem,
    DoctorProfileResponse,
    DoctorReviewActionRequest,
    DoctorLinkPatientRequest,
    DoctorLinkBatchRequest,
    DoctorAvailablePatientItem,
    DoctorNudgeRequest
)
from backend.services.doctor_service import (
    get_or_create_doctor_profile,
    get_doctor_patients,
    get_doctor_dashboard_data,
    record_doctor_review_action,
    get_available_patients_for_doctor,
    link_multiple_patients_to_doctor,
    unlink_patient_from_doctor,
    send_doctor_nudge
)

router = APIRouter(prefix="/api/doctor", tags=["doctor"])

DEFAULT_DOCTOR_USER_ID = "user_mehta_001"

def extract_user_id(authorization: Optional[str]) -> str:
    if authorization:
        user = resolve_authenticated_user(authorization)
        if user["role"] != "doctor":
            raise HTTPException(status_code=403, detail="A doctor account is required.")
        return user["id"]
    if settings.APP_MODE == "demo":
        return DEFAULT_DOCTOR_USER_ID
    raise HTTPException(status_code=401, detail="Please sign in to access the doctor portal.")

@router.get("/profile", response_model=DoctorProfileResponse)
def get_profile(authorization: Optional[str] = Header(None)):
    user_id = extract_user_id(authorization)
    profile = get_or_create_doctor_profile(user_id)
    return DoctorProfileResponse(
        id=profile["id"],
        user_id=profile["user_id"],
        doctor_name=profile["doctor_name"],
        specialization=profile["specialization"],
        license_number=profile.get("license_number"),
        clinic_hospital_name=profile.get("clinic_hospital_name"),
        phone=profile.get("phone"),
        email=profile.get("email"),
        verified=bool(profile.get("verified", 1)),
        created_at=str(profile.get("created_at", ""))
    )

@router.get("/dashboard", response_model=DoctorDashboardResponse)
def get_dashboard(authorization: Optional[str] = Header(None), patient_id: Optional[str] = Query(None)):
    user_id = extract_user_id(authorization)
    data = get_doctor_dashboard_data(user_id, active_patient_id=patient_id)
    return DoctorDashboardResponse(**data)

@router.get("/patients", response_model=List[DoctorPatientItem])
def get_patients(authorization: Optional[str] = Header(None)):
    user_id = extract_user_id(authorization)
    patients = get_doctor_patients(user_id)
    return [DoctorPatientItem(**p) for p in patients]

@router.get("/available-patients", response_model=List[DoctorAvailablePatientItem])
def get_available_patients(authorization: Optional[str] = Header(None)):
    user_id = extract_user_id(authorization)
    patients = get_available_patients_for_doctor(user_id)
    return [DoctorAvailablePatientItem(**p) for p in patients]

@router.post("/link-patient")
def link_patient(req: DoctorLinkPatientRequest, authorization: Optional[str] = Header(None)):
    user_id = extract_user_id(authorization)
    result = link_multiple_patients_to_doctor(user_id, [req.patient_identifier])
    if not result.get("connected") and not result.get("already_connected"):
        raise HTTPException(
            status_code=404,
            detail=f"Patient '{req.patient_identifier}' could not be found. Please check their name, email, or ID."
        )
    return result

@router.post("/link-patients-batch")
def link_patients_batch(req: DoctorLinkBatchRequest, authorization: Optional[str] = Header(None)):
    user_id = extract_user_id(authorization)
    result = link_multiple_patients_to_doctor(user_id, req.patient_identifiers)
    return result

@router.delete("/patients/{patient_id}")
def unlink_patient(patient_id: str, authorization: Optional[str] = Header(None)):
    user_id = extract_user_id(authorization)
    return unlink_patient_from_doctor(user_id, patient_id)

@router.post("/nudge")
def send_nudge(req: DoctorNudgeRequest, authorization: Optional[str] = Header(None)):
    user_id = extract_user_id(authorization)
    return send_doctor_nudge(user_id, req.patient_id, req.message)

@router.post("/reviews/{review_id}/action")
def take_review_action(
    review_id: str,
    req: DoctorReviewActionRequest,
    authorization: Optional[str] = Header(None)
):
    user_id = extract_user_id(authorization)
    profile = get_or_create_doctor_profile(user_id)
    doc_name = profile["doctor_name"]

    result = record_doctor_review_action(
        review_id=review_id,
        doctor_user_id=user_id,
        doctor_name=doc_name,
        action=req.action,
        clinician_notes=req.clinician_notes,
        recommendations=req.recommendations
    )
    if not result.get("success"):
        status_code = 403 if result.get("error", "").startswith("This patient is not linked") else 404
        raise HTTPException(status_code=status_code, detail=result.get("error", "Failed to update review"))
    return result

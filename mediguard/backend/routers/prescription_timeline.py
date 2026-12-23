from fastapi import APIRouter, Depends
from backend.models.schemas import PrescriptionTimelineResponse
from backend.services.prescription_timeline_service import (
    get_prescription_timeline,
    verify_and_apply_version,
    simulate_new_prescription_change
)
from backend.auth_context import resolve_patient_id

router = APIRouter(prefix="/api/prescriptions", tags=["prescriptions"])

@router.get("/timeline", response_model=PrescriptionTimelineResponse)
def get_timeline(patient_id: str = Depends(resolve_patient_id)):
    return get_prescription_timeline(patient_id)

@router.post("/timeline/{version_id}/apply")
def apply_version(version_id: str, patient_id: str = Depends(resolve_patient_id)):
    return verify_and_apply_version(version_id, patient_id)

@router.post("/timeline/simulate")
def simulate_change(patient_id: str = Depends(resolve_patient_id)):
    return simulate_new_prescription_change(patient_id)

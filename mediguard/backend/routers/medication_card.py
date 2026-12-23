from fastapi import APIRouter, Depends
from backend.models.schemas import EmergencyMedicationCardResponse
from backend.services.medication_card_service import get_emergency_medication_card
from backend.auth_context import resolve_patient_id

router = APIRouter(prefix="/api/medication-card", tags=["medication-card"])

@router.get("", response_model=EmergencyMedicationCardResponse)
def get_card(patient_id: str = Depends(resolve_patient_id)):
    return get_emergency_medication_card(patient_id)

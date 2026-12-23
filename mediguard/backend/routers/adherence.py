from fastapi import APIRouter, Depends
from backend.models.schemas import AdherenceStatsResponse
from backend.services.adherence_service import calculate_adherence
from backend.auth_context import resolve_patient_id

router = APIRouter(prefix="/api/adherence", tags=["adherence"])

@router.get("", response_model=AdherenceStatsResponse)
def get_adherence(patient_id: str = Depends(resolve_patient_id)):
    return calculate_adherence(patient_id)

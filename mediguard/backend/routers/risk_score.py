from fastapi import APIRouter, Depends
from backend.models.schemas import RiskScoreResponse
from backend.services.risk_score_service import calculate_risk_score
from backend.auth_context import resolve_patient_id

router = APIRouter(prefix="/api/risk-score", tags=["risk-score"])

@router.get("", response_model=RiskScoreResponse)
def get_risk_score(patient_id: str = Depends(resolve_patient_id)):
    return calculate_risk_score(patient_id)

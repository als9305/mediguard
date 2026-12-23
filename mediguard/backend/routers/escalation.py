from typing import List
from fastapi import APIRouter, Depends
from backend.models.schemas import EscalationHistoryItem, EscalationRulesResponse
from backend.services.escalation_service import get_patient_escalation_history, get_escalation_rules
from backend.auth_context import resolve_patient_id

router = APIRouter(prefix="/api/escalation", tags=["escalation"])

@router.get("/history", response_model=List[EscalationHistoryItem])
def get_history(patient_id: str = Depends(resolve_patient_id)):
    return get_patient_escalation_history(patient_id)

@router.get("/rules", response_model=EscalationRulesResponse)
def get_rules():
    return get_escalation_rules()

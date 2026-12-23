from typing import List
from fastapi import APIRouter, HTTPException, Depends
from backend.models.schemas import SymptomReportRequest, SymptomReportResponse, SymptomSummaryResponse
from backend.services.symptom_service import report_symptom, get_symptom_history, get_symptom_summary
from backend.auth_context import resolve_patient_id

router = APIRouter(prefix="/api/symptoms", tags=["symptoms"])

@router.get("", response_model=List[SymptomReportResponse])
def get_symptoms(patient_id: str = Depends(resolve_patient_id)):
    return get_symptom_history(patient_id)

@router.post("", response_model=SymptomReportResponse)
def create_symptom_report(req: SymptomReportRequest, patient_id: str = Depends(resolve_patient_id)):
    return report_symptom(req, patient_id=patient_id)

@router.get("/summary", response_model=SymptomSummaryResponse)
def get_summary(patient_id: str = Depends(resolve_patient_id)):
    return get_symptom_summary(patient_id)

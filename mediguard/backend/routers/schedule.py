from fastapi import APIRouter, HTTPException, Depends
from backend.models.schemas import TodayScheduleResponse, DoseConfirmRequest
from backend.services.schedule_service import get_today_schedule, confirm_dose, mark_missed, acknowledge_dose, snooze_dose
from backend.auth_context import resolve_patient_id

router = APIRouter(prefix="/api", tags=["schedule"])

@router.get("/schedule/today", response_model=TodayScheduleResponse)
def get_today(patient_id: str = Depends(resolve_patient_id)):
    return get_today_schedule(patient_id)

@router.post("/doses/{dose_id}/take")
def take_dose(dose_id: str, req: DoseConfirmRequest = None, patient_id: str = Depends(resolve_patient_id)):
    recorded_by = req.recorded_by if req else "patient"
    res = confirm_dose(dose_id, recorded_by=recorded_by, patient_id=patient_id)
    if not res["success"]:
        raise HTTPException(status_code=404, detail="Dose event not found.")
    return res

@router.post("/doses/{dose_id}/acknowledge")
def ack_dose(dose_id: str, patient_id: str = Depends(resolve_patient_id)):
    result = acknowledge_dose(dose_id, patient_id=patient_id)
    if not result["success"]:
        raise HTTPException(status_code=404, detail="Dose event not found.")
    return result

@router.post("/doses/{dose_id}/snooze")
def snooze_dose_route(dose_id: str, minutes: int = 15, patient_id: str = Depends(resolve_patient_id)):
    result = snooze_dose(dose_id, minutes=minutes, patient_id=patient_id)
    if not result["success"]:
        raise HTTPException(status_code=404, detail="Dose event not found.")
    return result

@router.post("/doses/{dose_id}/miss")
def miss_dose(dose_id: str, patient_id: str = Depends(resolve_patient_id)):
    res = mark_missed(dose_id, patient_id=patient_id)
    if not res["success"]:
        raise HTTPException(status_code=404, detail="Dose event not found.")
    return res

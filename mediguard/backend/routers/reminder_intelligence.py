from fastapi import APIRouter, Depends
from backend.models.schemas import ReminderIntelligenceResponse, ReminderPreferenceRequest
from backend.services.reminder_intelligence import analyze_reminder_intelligence, save_reminder_preference
from backend.auth_context import resolve_patient_id

router = APIRouter(prefix="/api/reminders", tags=["reminders"])

@router.get("/intelligence", response_model=ReminderIntelligenceResponse)
def get_intelligence(patient_id: str = Depends(resolve_patient_id)):
    return analyze_reminder_intelligence(patient_id)

@router.post("/preferences")
def update_preference(req: ReminderPreferenceRequest, patient_id: str = Depends(resolve_patient_id)):
    target_id = patient_id
    return save_reminder_preference(
        patient_id=target_id,
        time_slot=req.time_slot or "evening",
        reminder_level=req.reminder_level or "standard",
        enabled=req.enabled if req.enabled is not None else True,
        preferred_evening_time=req.preferred_evening_time,
        grace_period_minutes=req.grace_period_minutes
    )

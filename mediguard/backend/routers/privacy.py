from typing import Optional, Dict, Any
from fastapi import APIRouter, Depends, HTTPException
from pydantic import BaseModel
from backend.models.schemas import PrivacyConsentResponse, PrivacyRevokeRequest
from backend.services.privacy_service import (
    get_privacy_consent_status,
    update_privacy_consent_permissions,
    revoke_caregiver
)
from backend.auth_context import resolve_patient_id

router = APIRouter(prefix="/api/privacy", tags=["privacy"])

class PrivacyConsentUpdatePayload(BaseModel):
    relationship_id: Optional[str] = None
    caregiver_id: Optional[str] = None
    share_adherence_status: Optional[bool] = None
    share_missed_dose_alerts: Optional[bool] = None
    share_safety_alerts: Optional[bool] = None
    share_full_records: Optional[bool] = None
    permissions: Optional[Dict[str, bool]] = None

@router.get("/consent", response_model=PrivacyConsentResponse)
def get_consent(patient_id: str = Depends(resolve_patient_id)):
    return get_privacy_consent_status(patient_id)

@router.put("/consent")
def update_consent(payload: PrivacyConsentUpdatePayload, patient_id: str = Depends(resolve_patient_id)):
    rel_id = payload.relationship_id or payload.caregiver_id
    if not rel_id:
        raise HTTPException(status_code=422, detail="Select a caregiver relationship to update.")
    perms = payload.permissions or {}
    share_adherence = payload.share_adherence_status if payload.share_adherence_status is not None else perms.get("share_adherence_status", True)
    share_missed = payload.share_missed_dose_alerts if payload.share_missed_dose_alerts is not None else perms.get("share_missed_dose_alerts", True)
    share_safety = payload.share_safety_alerts if payload.share_safety_alerts is not None else perms.get("share_safety_alerts", True)
    share_records = payload.share_full_records if payload.share_full_records is not None else perms.get("share_full_records", False)

    return update_privacy_consent_permissions(
        patient_id=patient_id,
        relationship_id=rel_id,
        share_adherence=share_adherence,
        share_missed=share_missed,
        share_safety=share_safety,
        share_records=share_records
    )

@router.post("/revoke")
def revoke_access(payload: PrivacyRevokeRequest, patient_id: str = Depends(resolve_patient_id)):
    rel_id = payload.relationship_id or payload.caregiver_id
    if not rel_id:
        raise HTTPException(status_code=422, detail="Select a caregiver relationship to revoke.")
    reason = payload.reason or "Patient requested revocation"
    return revoke_caregiver(patient_id, rel_id, reason)

from typing import List, Optional
from fastapi import APIRouter, Query, Depends
from backend.models.schemas import AuditEventItem
from backend.services.audit_service import get_audit_events
from backend.auth_context import resolve_patient_id

router = APIRouter(prefix="/api/audit", tags=["audit"])

@router.get("/logs", response_model=List[AuditEventItem])
def list_audit_logs(
    patient_id: str = Depends(resolve_patient_id),
    limit: int = Query(50, ge=1, le=200),
    event_type: Optional[str] = None
):
    return get_audit_events(patient_id=patient_id, limit=limit, event_type=event_type)

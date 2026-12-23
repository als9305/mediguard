from typing import Optional, Dict, Any
from fastapi import APIRouter, HTTPException, Query, Depends
from pydantic import BaseModel
from backend.models.schemas import ReportSummaryResponse, DetailedIntakeReportResponse
from backend.services.reports_service import generate_patient_report, get_detailed_intake_report
from backend.services.audit_service import log_audit_event
from backend.auth_context import resolve_patient_id

router = APIRouter(prefix="/api/reports", tags=["reports"])


class ReportAuditActionRequest(BaseModel):
    patient_id: Optional[str] = None
    event_type: str = "REPORT_DOWNLOADED"  # REPORT_VIEWED, REPORT_GENERATED, REPORT_DOWNLOADED, REPORT_SHARED, REPORT_ACCESS_DENIED
    actor: str = "Mrs. Sharma"
    actor_role: str = "patient"
    details: Optional[Dict[str, Any]] = None


@router.get("/summary", response_model=ReportSummaryResponse)
def get_report_summary(patient_id: str = Depends(resolve_patient_id)):
    try:
        report = generate_patient_report(patient_id)
        log_audit_event(
            patient_id=patient_id,
            event_type="REPORT_GENERATED",
            actor="Patient/Caregiver",
            actor_role="user",
            resource_type="report",
            resource_id="clinical_summary",
            details={"patient": report.patient_name, "medications_count": len(report.active_medications)}
        )
        return report
    except ValueError as e:
        raise HTTPException(status_code=404, detail=str(e))


@router.get("/intake-timeline", response_model=DetailedIntakeReportResponse)
def get_intake_timeline(
    patient_id: str = Depends(resolve_patient_id),
    period: str = Query("7days", description="today, 7days, 30days, 90days, custom"),
    start_date: Optional[str] = Query(None),
    end_date: Optional[str] = Query(None),
    medication_id: str = Query("ALL"),
    status_filter: str = Query("ALL", description="ALL, TAKEN, MISSED, NOT_CONFIRMED, REMINDER_SENT"),
    actor_role: str = Query("patient"),
    actor_name: str = Query("Mrs. Sharma")
):
    try:
        return get_detailed_intake_report(
            patient_id=patient_id,
            period=period,
            start_date=start_date,
            end_date=end_date,
            medication_id=medication_id,
            status_filter=status_filter,
            actor_role=actor_role,
            actor_name=actor_name
        )
    except PermissionError as e:
        raise HTTPException(status_code=403, detail=str(e))
    except ValueError as e:
        raise HTTPException(status_code=404, detail=str(e))


@router.post("/audit-action")
def log_report_audit_action(req: ReportAuditActionRequest, patient_id: str = Depends(resolve_patient_id)):
    allowed_events = {
        "REPORT_VIEWED",
        "REPORT_GENERATED",
        "REPORT_DOWNLOADED",
        "REPORT_SHARED",
        "REPORT_ACCESS_DENIED"
    }
    evt = req.event_type.upper() if req.event_type.upper() in allowed_events else "REPORT_VIEWED"
    log_audit_event(
        patient_id=patient_id,
        event_type=evt,
        actor=req.actor,
        actor_role=req.actor_role,
        resource_type="intake_report",
        resource_id="detailed_intake_timeline",
        details=req.details or {"action": evt}
    )
    return {"success": True, "event_type": evt}

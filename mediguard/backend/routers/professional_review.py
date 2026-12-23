from typing import List, Optional
from fastapi import APIRouter, Depends
from pydantic import BaseModel
from backend.models.schemas import ProfessionalReviewResponse, ProfessionalReviewCreate
from backend.services.professional_review_service import (
    create_review_request,
    get_review_requests,
    update_review_status
)
from backend.auth_context import resolve_patient_id

router = APIRouter(prefix="/api/professional-review", tags=["professional-review"])

class StatusUpdateRequest(BaseModel):
    status: str
    reviewer_notes: Optional[str] = None

@router.get("", response_model=List[ProfessionalReviewResponse])
def list_reviews(patient_id: str = Depends(resolve_patient_id)):
    return get_review_requests(patient_id)

@router.post("", response_model=ProfessionalReviewResponse)
def submit_review(req: ProfessionalReviewCreate, patient_id: str = Depends(resolve_patient_id)):
    return create_review_request(patient_id, req)

@router.post("/{review_id}/status")
def change_status(review_id: str, req: StatusUpdateRequest):
    return update_review_status(review_id, req.status, req.reviewer_notes)

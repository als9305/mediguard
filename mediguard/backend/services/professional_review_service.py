import uuid
import json
from typing import Dict, Any, List
from backend.database import get_db
from backend.models.schemas import ProfessionalReviewResponse, ProfessionalReviewCreate

def create_review_request(patient_id: str, req: ProfessionalReviewCreate) -> ProfessionalReviewResponse:
    req_id = f"rev_{uuid.uuid4().hex[:8]}"

    with get_db() as conn:
        cursor = conn.cursor()
        cursor.execute("SELECT name FROM patient_profiles WHERE id = ?", (patient_id,))
        patient = cursor.fetchone()
        patient_name = patient["name"] if patient else "Mrs. Sharma"

        # If medications_involved not provided, fetch current active medications
        meds = req.medications_involved
        if not meds:
            cursor.execute("SELECT generic_name, strength FROM medications WHERE patient_id = ? AND status = 'active'", (patient_id,))
            med_rows = cursor.fetchall()
            meds = [f"{m['generic_name']} {m['strength']}" for m in med_rows]

        cat_val = req.category or req.issue_type or "General Safety"
        desc_val = req.concern_description or req.issue_description or "Medication review requested"

        cursor.execute("""
        INSERT INTO professional_review_requests (
            id, patient_id, issue_type, issue_description,
            medications_involved, status, patient_action, requested_action, notes
        ) VALUES (?, ?, ?, ?, ?, 'PENDING REVIEW', 'No medication change made.', 'Doctor/pharmacist review', ?)
        """, (
            req_id,
            patient_id,
            cat_val,
            desc_val,
            json.dumps(meds),
            req.notes or "Generated via MediGuard deterministic safety review"
        ))

        cursor.execute("SELECT * FROM professional_review_requests WHERE id = ?", (req_id,))
        row = cursor.fetchone()

        return ProfessionalReviewResponse(
            id=row["id"],
            patient_id=row["patient_id"],
            patient_name=patient_name,
            issue_type=row["issue_type"],
            category=row["issue_type"],
            issue_description=row["issue_description"],
            concern_description=row["issue_description"],
            priority=req.priority or "Routine",
            medications_involved=json.loads(row["medications_involved"] or "[]"),
            status=row["status"],
            patient_action=row["patient_action"],
            requested_action=row["requested_action"],
            notes=row["notes"],
            reviewer_notes=row["reviewer_notes"],
            created_at=row["created_at"]
        )

def get_review_requests(patient_id: str) -> List[ProfessionalReviewResponse]:
    with get_db() as conn:
        cursor = conn.cursor()
        cursor.execute("SELECT name FROM patient_profiles WHERE id = ?", (patient_id,))
        patient = cursor.fetchone()
        patient_name = patient["name"] if patient else "Mrs. Sharma"

        cursor.execute("""
        SELECT * FROM professional_review_requests 
        WHERE patient_id = ? 
        ORDER BY created_at DESC
        """, (patient_id,))
        rows = cursor.fetchall()

        return [ProfessionalReviewResponse(
            id=r["id"],
            patient_id=r["patient_id"],
            patient_name=patient_name,
            issue_type=r["issue_type"],
            issue_description=r["issue_description"],
            medications_involved=json.loads(r["medications_involved"] or "[]"),
            status=r["status"],
            patient_action=r["patient_action"],
            requested_action=r["requested_action"],
            notes=r["notes"],
            reviewer_notes=r["reviewer_notes"],
            created_at=r["created_at"]
        ) for r in rows]

def update_review_status(review_id: str, new_status: str, reviewer_notes: str = None) -> Dict[str, Any]:
    with get_db() as conn:
        cursor = conn.cursor()
        cursor.execute("""
        UPDATE professional_review_requests 
        SET status = ?, reviewer_notes = ? 
        WHERE id = ?
        """, (new_status, reviewer_notes, review_id))

    return {
        "success": True,
        "id": review_id,
        "review_id": review_id,
        "status": new_status,
        "reviewer_notes": reviewer_notes,
        "message": f"Professional review request status updated to {new_status}."
    }

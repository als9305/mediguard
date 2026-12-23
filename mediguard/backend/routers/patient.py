import json
from fastapi import APIRouter, HTTPException, Depends
from backend.models.schemas import PatientProfileResponse, PatientProfileUpdate
from backend.database import get_db
from backend.auth_context import resolve_patient_id

router = APIRouter(prefix="/api/patient", tags=["patient"])

@router.get("/profile", response_model=PatientProfileResponse)
def get_profile(patient_id: str = Depends(resolve_patient_id)):
    with get_db() as conn:
        cursor = conn.cursor()
        cursor.execute("SELECT * FROM patient_profiles WHERE id = ?", (patient_id,))
        row = cursor.fetchone()
        if not row:
            raise HTTPException(status_code=404, detail="Patient profile not found")

        return PatientProfileResponse(
            id=row["id"],
            user_id=row["user_id"],
            name=row["name"],
            age=row["age"],
            gender=row["gender"],
            preferred_language=row["preferred_language"] or "mr",
            allergies=json.loads(row["allergies"] or "[]"),
            conditions=json.loads(row["conditions"] or "[]"),
            reminder_preference=row["reminder_preference"] or "moderate",
            senior_mode=bool(row["senior_mode"]),
            voice_enabled=bool(row["voice_enabled"]),
            emergency_contact=row["emergency_contact"],
            created_at=row["created_at"]
        )

@router.put("/profile", response_model=PatientProfileResponse)
def update_profile(updates: PatientProfileUpdate, patient_id: str = Depends(resolve_patient_id)):
    with get_db() as conn:
        cursor = conn.cursor()
        
        # Build dynamic update
        fields = []
        values = []
        if updates.name is not None:
            fields.append("name = ?"); values.append(updates.name)
        if updates.age is not None:
            fields.append("age = ?"); values.append(updates.age)
        if updates.preferred_language is not None:
            fields.append("preferred_language = ?"); values.append(updates.preferred_language)
        if updates.allergies is not None:
            fields.append("allergies = ?"); values.append(json.dumps(updates.allergies))
        if updates.conditions is not None:
            fields.append("conditions = ?"); values.append(json.dumps(updates.conditions))
        if updates.reminder_preference is not None:
            fields.append("reminder_preference = ?"); values.append(updates.reminder_preference)
        if updates.senior_mode is not None:
            fields.append("senior_mode = ?"); values.append(1 if updates.senior_mode else 0)
        if updates.voice_enabled is not None:
            fields.append("voice_enabled = ?"); values.append(1 if updates.voice_enabled else 0)
        if updates.emergency_contact is not None:
            fields.append("emergency_contact = ?"); values.append(updates.emergency_contact)

        if fields:
            values.append(patient_id)
            query = f"UPDATE patient_profiles SET {', '.join(fields)} WHERE id = ?"
            cursor.execute(query, tuple(values))

    return get_profile(patient_id)

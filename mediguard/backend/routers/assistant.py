from fastapi import APIRouter, Depends
from backend.models.schemas import VoiceQueryRequest, VoiceQueryResponse
from backend.ai.voice_intent import process_voice_query
from backend.auth_context import resolve_patient_id

router = APIRouter(prefix="/api/assistant", tags=["assistant"])

@router.post("/query", response_model=VoiceQueryResponse)
def query_assistant(req: VoiceQueryRequest, patient_id: str = Depends(resolve_patient_id)):
    result = process_voice_query(
        query=req.query,
        client_lang=req.language or "mr",
        patient_id=patient_id
    )
    return VoiceQueryResponse(**result)

from typing import List, Optional
from fastapi import APIRouter, HTTPException, Depends
from backend.models.schemas import (
    InventoryItemResponse,
    InventoryAdjustRequest,
    InventoryRefillRequest,
    InventoryLogResponse
)
from backend.services.stock_service import (
    get_patient_inventory,
    manual_adjust_stock,
    record_refill,
    get_inventory_logs
)
from backend.auth_context import resolve_patient_id

router = APIRouter(prefix="/api/inventory", tags=["inventory"])

@router.get("", response_model=List[InventoryItemResponse])
def get_inventory(patient_id: str = Depends(resolve_patient_id)):
    return get_patient_inventory(patient_id)

@router.post("/{medication_id}/adjust")
def adjust_inventory(medication_id: str, req: InventoryAdjustRequest, patient_id: str = Depends(resolve_patient_id)):
    try:
        return manual_adjust_stock(medication_id, patient_id, req.new_quantity, req.reason)
    except ValueError as e:
        raise HTTPException(status_code=404, detail=str(e))

@router.post("/{medication_id}/refill")
def refill_inventory(medication_id: str, req: InventoryRefillRequest, patient_id: str = Depends(resolve_patient_id)):
    try:
        return record_refill(medication_id, patient_id, req.added_quantity, req.notes)
    except ValueError as e:
        raise HTTPException(status_code=404, detail=str(e))

@router.get("/logs", response_model=List[InventoryLogResponse])
def get_logs(medication_id: Optional[str] = None, patient_id: str = Depends(resolve_patient_id)):
    return get_inventory_logs(patient_id, medication_id)

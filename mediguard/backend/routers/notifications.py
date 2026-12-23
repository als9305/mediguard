import uuid
from datetime import datetime
from typing import List, Dict, Any, Optional
from fastapi import APIRouter, Depends
from pydantic import BaseModel
from backend.database import get_db
from backend.models.schemas import NotificationItem
from backend.auth_context import resolve_patient_id

router = APIRouter(prefix="/api/notifications", tags=["notifications"])

class NotificationCreate(BaseModel):
    recipient_type: str = "patient"
    recipient_id: Optional[str] = None
    recipient_user_id: Optional[str] = None
    patient_id: Optional[str] = None
    type: str = "SYSTEM"
    notification_type: Optional[str] = "MEDICATION_DUE"
    title: str
    message: str
    priority: str = "NORMAL"
    severity: str = "NORMAL"
    related_medication_id: Optional[str] = None
    action_required: bool = False
    action_url: Optional[str] = None
    escalation_status: Optional[str] = "NONE"

@router.get("", response_model=List[NotificationItem])
def list_notifications(recipient_type: str = "patient", status: str = "all", limit: int = 50, patient_id: str = Depends(resolve_patient_id)):
    with get_db() as conn:
        cursor = conn.cursor()
        select_cols = """
        id, recipient_type, recipient_id, 
        COALESCE(recipient_user_id, recipient_id) as recipient_user_id,
        COALESCE(patient_id, recipient_id) as patient_id,
        type, COALESCE(notification_type, type) as notification_type,
        title, message, is_read,
        COALESCE(priority, 'NORMAL') as priority,
        COALESCE(severity, 'NORMAL') as severity,
        related_medication_id,
        COALESCE(action_required, 0) as action_required,
        action_url,
        COALESCE(escalation_status, 'NONE') as escalation_status,
        read_at, created_at
        """
        if status == "unread":
            cursor.execute(f"""
            SELECT {select_cols}
            FROM notifications
            WHERE recipient_type = ? AND COALESCE(patient_id, recipient_id) = ? AND is_read = 0
            ORDER BY created_at DESC
            LIMIT ?
            """, (recipient_type, patient_id, limit))
        else:
            cursor.execute(f"""
            SELECT {select_cols}
            FROM notifications
            WHERE recipient_type = ? AND COALESCE(patient_id, recipient_id) = ?
            ORDER BY created_at DESC
            LIMIT ?
            """, (recipient_type, patient_id, limit))
        rows = cursor.fetchall()
        return [NotificationItem(
            id=r["id"],
            recipient_type=r["recipient_type"],
            recipient_id=r["recipient_id"],
            recipient_user_id=r["recipient_user_id"],
            patient_id=r["patient_id"],
            type=r["type"],
            notification_type=r["notification_type"],
            title=r["title"],
            message=r["message"],
            priority=r["priority"],
            severity=r["severity"],
            related_medication_id=r["related_medication_id"],
            is_read=bool(r["is_read"]),
            read_at=str(r["read_at"]) if r["read_at"] else None,
            action_required=bool(r["action_required"]),
            action_url=r["action_url"],
            escalation_status=r["escalation_status"],
            created_at=str(r["created_at"])
        ) for r in rows]

@router.post("")
def create_notification(req: NotificationCreate):
    notif_id = f"notif_{uuid.uuid4().hex[:8]}"
    notif_type = req.notification_type or req.type or "MEDICATION_DUE"
    with get_db() as conn:
        cursor = conn.cursor()
        cursor.execute("""
        INSERT INTO notifications (
            id, recipient_id, recipient_user_id, patient_id, recipient_type,
            type, notification_type, title, message, priority, severity,
            related_medication_id, action_required, action_url, escalation_status, is_read
        )
        VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 0)
        """, (
            notif_id, req.recipient_id, req.recipient_user_id, req.patient_id, req.recipient_type,
            req.type, notif_type, req.title, req.message, req.priority, req.severity,
            req.related_medication_id, 1 if req.action_required else 0, req.action_url,
            req.escalation_status
        ))
    return {"success": True, "id": notif_id, "message": "Notification created."}

@router.post("/{notification_id}/read")
def mark_read(notification_id: str, patient_id: str = Depends(resolve_patient_id)):
    now_str = datetime.now().strftime("%Y-%m-%d %H:%M:%S")
    with get_db() as conn:
        cursor = conn.cursor()
        cursor.execute("UPDATE notifications SET is_read = 1, read_at = ? WHERE id = ? AND COALESCE(patient_id, recipient_id) = ?", (now_str, notification_id, patient_id))
    return {"success": True, "read_at": now_str}

@router.post("/mark-all-read")
def mark_all_read(recipient_type: str = "patient", patient_id: str = Depends(resolve_patient_id)):
    now_str = datetime.now().strftime("%Y-%m-%d %H:%M:%S")
    with get_db() as conn:
        cursor = conn.cursor()
        cursor.execute("UPDATE notifications SET is_read = 1, read_at = ? WHERE recipient_type = ? AND COALESCE(patient_id, recipient_id) = ?", (now_str, recipient_type, patient_id))
    return {"success": True, "message": "All notifications marked as read."}

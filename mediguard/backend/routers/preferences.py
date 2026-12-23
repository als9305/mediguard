from fastapi import APIRouter, HTTPException, Depends
from backend.models.schemas import NotificationPreferencesResponse, NotificationPreferencesUpdate
from backend.database import get_db
from backend.auth_context import resolve_patient_id

router = APIRouter(prefix="/api/preferences", tags=["preferences"])

@router.get("/notifications", response_model=NotificationPreferencesResponse)
def get_notification_preferences(patient_id: str = Depends(resolve_patient_id)):
    with get_db() as conn:
        cursor = conn.cursor()
        cursor.execute("SELECT * FROM notification_preferences WHERE patient_id = ?", (patient_id,))
        row = cursor.fetchone()
        if not row:
            cursor.execute("""
            INSERT INTO notification_preferences (
                patient_id, reminders_enabled, second_reminder_enabled, second_reminder_delay_mins,
                grace_period_mins, low_stock_alerts_enabled, caregiver_escalation_enabled,
                voice_reminders_enabled, preferred_language, delivery_channel
            ) VALUES (?, 1, 1, 30, 45, 1, 1, 1, 'mr', 'in_app')
            """, (patient_id,))
            cursor.execute("SELECT * FROM notification_preferences WHERE patient_id = ?", (patient_id,))
            row = cursor.fetchone()

        return NotificationPreferencesResponse(
            patient_id=row["patient_id"],
            reminders_enabled=bool(row["reminders_enabled"]),
            second_reminder_enabled=bool(row["second_reminder_enabled"]),
            second_reminder_delay_mins=int(row["second_reminder_delay_mins"]),
            grace_period_mins=int(row["grace_period_mins"]),
            low_stock_alerts_enabled=bool(row["low_stock_alerts_enabled"]),
            caregiver_escalation_enabled=bool(row["caregiver_escalation_enabled"]),
            voice_reminders_enabled=bool(row["voice_reminders_enabled"]),
            preferred_language=row["preferred_language"] or "mr",
            delivery_channel=row["delivery_channel"] or "in_app",
            updated_at=str(row["updated_at"])
        )

@router.post("/notifications", response_model=NotificationPreferencesResponse)
def update_notification_preferences(req: NotificationPreferencesUpdate, patient_id: str = Depends(resolve_patient_id)):
    with get_db() as conn:
        cursor = conn.cursor()
        cursor.execute("SELECT * FROM notification_preferences WHERE patient_id = ?", (patient_id,))
        row = cursor.fetchone()
        if not row:
            get_notification_preferences(patient_id)
            cursor.execute("SELECT * FROM notification_preferences WHERE patient_id = ?", (patient_id,))
            row = cursor.fetchone()

        reminders_enabled = 1 if (req.reminders_enabled if req.reminders_enabled is not None else row["reminders_enabled"]) else 0
        second_reminder_enabled = 1 if (req.second_reminder_enabled if req.second_reminder_enabled is not None else row["second_reminder_enabled"]) else 0
        second_reminder_delay_mins = req.second_reminder_delay_mins if req.second_reminder_delay_mins is not None else row["second_reminder_delay_mins"]
        grace_period_mins = req.grace_period_mins if req.grace_period_mins is not None else row["grace_period_mins"]
        low_stock_alerts_enabled = 1 if (req.low_stock_alerts_enabled if req.low_stock_alerts_enabled is not None else row["low_stock_alerts_enabled"]) else 0
        caregiver_escalation_enabled = 1 if (req.caregiver_escalation_enabled if req.caregiver_escalation_enabled is not None else row["caregiver_escalation_enabled"]) else 0
        voice_reminders_enabled = 1 if (req.voice_reminders_enabled if req.voice_reminders_enabled is not None else row["voice_reminders_enabled"]) else 0
        preferred_language = req.preferred_language or row["preferred_language"] or "mr"
        delivery_channel = req.delivery_channel or row["delivery_channel"] or "in_app"

        cursor.execute("""
        UPDATE notification_preferences SET
            reminders_enabled = ?,
            second_reminder_enabled = ?,
            second_reminder_delay_mins = ?,
            grace_period_mins = ?,
            low_stock_alerts_enabled = ?,
            caregiver_escalation_enabled = ?,
            voice_reminders_enabled = ?,
            preferred_language = ?,
            delivery_channel = ?,
            updated_at = CURRENT_TIMESTAMP
        WHERE patient_id = ?
        """, (
            reminders_enabled, second_reminder_enabled, second_reminder_delay_mins,
            grace_period_mins, low_stock_alerts_enabled, caregiver_escalation_enabled,
            voice_reminders_enabled, preferred_language, delivery_channel, patient_id
        ))

    return get_notification_preferences(patient_id)

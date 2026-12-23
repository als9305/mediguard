import uuid
import json
from typing import List, Optional, Dict, Any
from backend.database import get_db
from backend.models.schemas import AuditEventItem

def log_audit_event(
    patient_id: str,
    event_type: str,
    actor: str,
    actor_role: str = "patient",
    resource_type: Optional[str] = None,
    resource_id: Optional[str] = None,
    details: Optional[Dict[str, Any]] = None,
    conn: Optional[Any] = None
) -> str:
    event_id = f"audit_{uuid.uuid4().hex[:10]}"
    details_str = json.dumps(details or {})
    
    try:
        if conn is not None:
            conn.execute("""
            INSERT INTO audit_events (
                id, patient_id, event_type, actor, actor_role, resource_type, resource_id, details_json
            ) VALUES (?, ?, ?, ?, ?, ?, ?, ?)
            """, (event_id, patient_id, event_type, actor, actor_role, resource_type, resource_id, details_str))
        else:
            with get_db() as db_conn:
                db_conn.execute("""
                INSERT INTO audit_events (
                    id, patient_id, event_type, actor, actor_role, resource_type, resource_id, details_json
                ) VALUES (?, ?, ?, ?, ?, ?, ?, ?)
                """, (event_id, patient_id, event_type, actor, actor_role, resource_type, resource_id, details_str))
    except Exception as e:
        # Non-critical audit logging should never crash the primary request
        print(f"[AuditService] Warning: failed to log audit event {event_type}: {e}")
    
    return event_id

def get_audit_events(
    patient_id: str = "patient_sharma_001",
    limit: int = 50,
    event_type: Optional[str] = None
) -> List[AuditEventItem]:
    with get_db() as conn:
        cursor = conn.cursor()
        if event_type:
            cursor.execute("""
            SELECT id, patient_id, event_type, actor, actor_role, resource_type, resource_id, details_json, timestamp
            FROM audit_events
            WHERE patient_id = ? AND event_type = ?
            ORDER BY timestamp DESC
            LIMIT ?
            """, (patient_id, event_type, limit))
        else:
            cursor.execute("""
            SELECT id, patient_id, event_type, actor, actor_role, resource_type, resource_id, details_json, timestamp
            FROM audit_events
            WHERE patient_id = ?
            ORDER BY timestamp DESC
            LIMIT ?
            """, (patient_id, limit))
            
        rows = cursor.fetchall()
        return [
            AuditEventItem(
                id=r["id"],
                patient_id=r["patient_id"],
                event_type=r["event_type"],
                actor=r["actor"],
                actor_role=r["actor_role"] or "patient",
                resource_type=r["resource_type"],
                resource_id=r["resource_id"],
                details_json=r["details_json"] or "{}",
                timestamp=r["timestamp"]
            )
            for r in rows
        ]

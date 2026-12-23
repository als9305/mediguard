import uuid
from datetime import datetime, timedelta
from typing import List, Dict, Any, Optional
from backend.database import get_db
from backend.models.schemas import InventoryItemResponse, InventoryLogResponse
from backend.services.audit_service import log_audit_event

def get_patient_inventory(patient_id: str) -> List[InventoryItemResponse]:
    with get_db() as conn:
        cursor = conn.cursor()
        cursor.execute("""
        SELECT 
            i.id,
            i.medication_id,
            m.generic_name as medicine_name,
            m.strength,
            i.current_quantity,
            i.tablets_per_dose,
            i.doses_per_day,
            i.estimated_daily_consumption,
            i.refill_threshold_days,
            i.status,
            i.last_updated
        FROM medication_inventory i
        JOIN medications m ON i.medication_id = m.id
        WHERE i.patient_id = ?
        ORDER BY i.current_quantity ASC
        """, (patient_id,))
        rows = cursor.fetchall()
        
        # If no inventory exists yet for active medications, auto-initialize
        if not rows:
            cursor.execute("SELECT id, generic_name, strength, frequency, dose_amount FROM medications WHERE patient_id = ? AND status = 'active'", (patient_id,))
            meds = cursor.fetchall()
            for m in meds:
                doses_day = 2.0 if "twice" in m["frequency"] else 3.0 if "thrice" in m["frequency"] else 1.0
                dose_amt = float(m["dose_amount"] or 1.0)
                daily_consump = doses_day * dose_amt
                inv_id = f"inv_{uuid.uuid4().hex[:8]}"
                cursor.execute("""
                INSERT INTO medication_inventory (
                    id, medication_id, patient_id, current_quantity, tablets_per_dose,
                    doses_per_day, estimated_daily_consumption, refill_threshold_days, status
                ) VALUES (?, ?, ?, 30.0, ?, ?, ?, 5.0, 'HEALTHY')
                """, (inv_id, m["id"], patient_id, dose_amt, doses_day, daily_consump))
            
            cursor.execute("""
            SELECT 
                i.id,
                i.medication_id,
                m.generic_name as medicine_name,
                m.strength,
                i.current_quantity,
                i.tablets_per_dose,
                i.doses_per_day,
                i.estimated_daily_consumption,
                i.refill_threshold_days,
                i.status,
                i.last_updated
            FROM medication_inventory i
            JOIN medications m ON i.medication_id = m.id
            WHERE i.patient_id = ?
            ORDER BY i.current_quantity ASC
            """, (patient_id,))
            rows = cursor.fetchall()

        results = []
        today = datetime.now().date()

        for r in rows:
            qty = float(r["current_quantity"])
            daily_c = float(r["estimated_daily_consumption"]) if float(r["estimated_daily_consumption"]) > 0 else 1.0
            days_rem = round(qty / daily_c, 1)

            if qty <= 0:
                current_status = "OUT_OF_STOCK"
            elif days_rem <= 2:
                current_status = "REFILL_DUE"
            elif days_rem <= float(r["refill_threshold_days"]):
                current_status = "LOW_STOCK"
            else:
                current_status = "HEALTHY"

            # Update status in db if changed
            if current_status != r["status"]:
                cursor.execute("UPDATE medication_inventory SET status = ? WHERE id = ?", (current_status, r["id"]))

            run_out_date = (today + timedelta(days=int(days_rem))).strftime("%Y-%m-%d")

            results.append(InventoryItemResponse(
                id=r["id"],
                medication_id=r["medication_id"],
                medicine_name=r["medicine_name"],
                strength=r["strength"],
                current_quantity=qty,
                tablets_per_dose=float(r["tablets_per_dose"]),
                doses_per_day=float(r["doses_per_day"]),
                estimated_daily_consumption=daily_c,
                refill_threshold_days=float(r["refill_threshold_days"]),
                estimated_days_remaining=days_rem,
                expected_run_out_date=run_out_date,
                status=current_status,
                last_updated=str(r["last_updated"])
            ))

        return results

def deduct_dose_stock(medication_id: str, patient_id: str, dose_amount: float = 1.0) -> Dict[str, Any]:
    with get_db() as conn:
        cursor = conn.cursor()
        cursor.execute("SELECT * FROM medication_inventory WHERE medication_id = ? AND patient_id = ?", (medication_id, patient_id))
        inv = cursor.fetchone()

        if not inv:
            # Create default inventory if not present
            inv_id = f"inv_{uuid.uuid4().hex[:8]}"
            cursor.execute("""
            INSERT INTO medication_inventory (
                id, medication_id, patient_id, current_quantity, tablets_per_dose,
                doses_per_day, estimated_daily_consumption, refill_threshold_days, status
            ) VALUES (?, ?, ?, 20.0, ?, 1.0, ?, 5.0, 'HEALTHY')
            """, (inv_id, medication_id, patient_id, dose_amount, dose_amount))
            cursor.execute("SELECT * FROM medication_inventory WHERE id = ?", (inv_id,))
            inv = cursor.fetchone()

        current_qty = float(inv["current_quantity"])
        new_qty = max(0.0, current_qty - float(dose_amount))
        daily_c = float(inv["estimated_daily_consumption"]) if float(inv["estimated_daily_consumption"]) > 0 else 1.0
        days_rem = round(new_qty / daily_c, 1)

        if new_qty <= 0:
            status = "OUT_OF_STOCK"
        elif days_rem <= 2:
            status = "REFILL_DUE"
        elif days_rem <= float(inv["refill_threshold_days"]):
            status = "LOW_STOCK"
        else:
            status = "HEALTHY"

        cursor.execute("""
        UPDATE medication_inventory
        SET current_quantity = ?, status = ?, last_updated = CURRENT_TIMESTAMP
        WHERE id = ?
        """, (new_qty, status, inv["id"]))

        # Log consumption in inventory_logs
        log_id = f"invlog_{uuid.uuid4().hex[:8]}"
        cursor.execute("""
        INSERT INTO inventory_logs (id, medication_id, patient_id, action, quantity_change, new_quantity, notes)
        VALUES (?, ?, ?, 'DOSE_CONSUMED', ?, ?, 'Dose confirmed by patient')
        """, (log_id, medication_id, patient_id, -float(dose_amount), new_qty))

        # Fetch medicine generic name
        cursor.execute("SELECT generic_name FROM medications WHERE id = ?", (medication_id,))
        med_row = cursor.fetchone()
        med_name = med_row["generic_name"] if med_row else "Medication"

        # Check if low stock notification should be triggered
        if days_rem <= float(inv["refill_threshold_days"]):
            notif_id = f"notif_{uuid.uuid4().hex[:8]}"
            msg = f"Your {med_name} supply may run out in approximately {days_rem:.0f} days ({new_qty:.0f} units remaining). Consider arranging a refill according to your prescription."
            cursor.execute("""
            INSERT INTO notifications (
                id, recipient_id, recipient_type, type, notification_type,
                title, message, severity, priority, is_read, related_medication_id, patient_id
            ) VALUES (?, ?, 'patient', 'warning', 'LOW_MEDICINE_STOCK', ?, ?, 'warning', 'IMPORTANT', 0, ?, ?)
            """, (notif_id, patient_id, f"Low Supply Alert: {med_name}", msg, medication_id, patient_id))

            # Caregiver alert if consented
            cursor.execute("""
            SELECT c.share_stock_alerts, r.id as rel_id
            FROM caregiver_relationships r
            LEFT JOIN consents c ON c.relationship_id = r.id
            WHERE r.patient_id = ? AND r.status = 'active'
            LIMIT 1
            """, (patient_id,))
            consent_row = cursor.fetchone()

            if consent_row and consent_row["share_stock_alerts"]:
                cg_notif_id = f"notif_{uuid.uuid4().hex[:8]}"
                cg_msg = f"Mrs. Sharma's {med_name} stock is low (approximately {days_rem:.0f} days remaining)."
                cursor.execute("""
                INSERT INTO notifications (
                    id, recipient_id, recipient_type, type, notification_type,
                    title, message, severity, priority, is_read, related_medication_id, patient_id
                ) VALUES (?, ?, 'caregiver', 'warning', 'LOW_MEDICINE_STOCK', ?, ?, 'warning', 'IMPORTANT', 0, ?, ?)
                """, (cg_notif_id, consent_row["rel_id"], f"Low Medicine Stock Warning: {med_name}", cg_msg, medication_id, patient_id))

    log_audit_event(
        patient_id=patient_id,
        event_type="STOCK_UPDATED",
        actor="System",
        actor_role="system",
        resource_type="medication_inventory",
        resource_id=medication_id,
        details={"medication": med_name, "quantity_change": -float(dose_amount), "new_quantity": new_qty}
    )

    return {
        "success": True,
        "medication_id": medication_id,
        "previous_quantity": current_qty,
        "new_quantity": new_qty,
        "days_remaining": days_rem,
        "status": status
    }

def manual_adjust_stock(medication_id: str, patient_id: str, new_quantity: float, reason: str = "Manual patient count correction") -> Dict[str, Any]:
    with get_db() as conn:
        cursor = conn.cursor()
        cursor.execute("SELECT * FROM medication_inventory WHERE medication_id = ? AND patient_id = ?", (medication_id, patient_id))
        inv = cursor.fetchone()

        if not inv:
            raise ValueError("Inventory record not found")

        prev_qty = float(inv["current_quantity"])
        diff = float(new_quantity) - prev_qty
        daily_c = float(inv["estimated_daily_consumption"]) if float(inv["estimated_daily_consumption"]) > 0 else 1.0
        days_rem = round(float(new_quantity) / daily_c, 1)

        if float(new_quantity) <= 0:
            status = "OUT_OF_STOCK"
        elif days_rem <= 2:
            status = "REFILL_DUE"
        elif days_rem <= float(inv["refill_threshold_days"]):
            status = "LOW_STOCK"
        else:
            status = "HEALTHY"

        cursor.execute("""
        UPDATE medication_inventory
        SET current_quantity = ?, status = ?, last_updated = CURRENT_TIMESTAMP
        WHERE id = ?
        """, (float(new_quantity), status, inv["id"]))

        # Log
        log_id = f"invlog_{uuid.uuid4().hex[:8]}"
        cursor.execute("""
        INSERT INTO inventory_logs (id, medication_id, patient_id, action, quantity_change, new_quantity, notes)
        VALUES (?, ?, ?, 'MANUAL_ADJUSTMENT', ?, ?, ?)
        """, (log_id, medication_id, patient_id, diff, float(new_quantity), reason))

        # Check if low stock notification should be triggered
        if days_rem <= float(inv["refill_threshold_days"]):
            cursor.execute("SELECT generic_name FROM medications WHERE id = ?", (medication_id,))
            med_row = cursor.fetchone()
            med_name = med_row["generic_name"] if med_row else "Medication"

            notif_id = f"notif_{uuid.uuid4().hex[:8]}"
            msg = f"Your {med_name} supply may run out in approximately {days_rem:.0f} days ({new_quantity:.0f} units remaining). Consider arranging a refill according to your prescription."
            cursor.execute("""
            INSERT INTO notifications (
                id, recipient_id, recipient_type, type, notification_type,
                title, message, severity, priority, is_read, related_medication_id, patient_id
            ) VALUES (?, ?, 'patient', 'warning', 'LOW_MEDICINE_STOCK', ?, ?, 'warning', 'IMPORTANT', 0, ?, ?)
            """, (notif_id, patient_id, f"Low Supply Alert: {med_name}", msg, medication_id, patient_id))

            # Caregiver alert if consented
            cursor.execute("""
            SELECT c.share_stock_alerts, r.id as rel_id
            FROM caregiver_relationships r
            LEFT JOIN consents c ON c.relationship_id = r.id
            WHERE r.patient_id = ? AND r.status = 'active'
            LIMIT 1
            """, (patient_id,))
            consent_row = cursor.fetchone()

            if consent_row and consent_row["share_stock_alerts"]:
                cg_notif_id = f"notif_{uuid.uuid4().hex[:8]}"
                cg_msg = f"Mrs. Sharma's {med_name} stock is low (approximately {days_rem:.0f} days remaining)."
                cursor.execute("""
                INSERT INTO notifications (
                    id, recipient_id, recipient_type, type, notification_type,
                    title, message, severity, priority, is_read, related_medication_id, patient_id
                ) VALUES (?, ?, 'caregiver', 'warning', 'LOW_MEDICINE_STOCK', ?, ?, 'warning', 'IMPORTANT', 0, ?, ?)
                """, (cg_notif_id, consent_row["rel_id"], f"Low Medicine Stock Warning: {med_name}", cg_msg, medication_id, patient_id))


    log_audit_event(
        patient_id=patient_id,
        event_type="STOCK_UPDATED",
        actor="Mrs. Sharma",
        actor_role="patient",
        resource_type="medication_inventory",
        resource_id=medication_id,
        details={"previous": prev_qty, "new": float(new_quantity), "reason": reason}
    )

    return {
        "success": True,
        "medication_id": medication_id,
        "new_quantity": float(new_quantity),
        "days_remaining": days_rem,
        "status": status,
        "message": f"Inventory updated to {new_quantity} units."
    }

def record_refill(medication_id: str, patient_id: str, added_quantity: float, notes: str = "Prescription refill recorded") -> Dict[str, Any]:
    with get_db() as conn:
        cursor = conn.cursor()
        cursor.execute("SELECT * FROM medication_inventory WHERE medication_id = ? AND patient_id = ?", (medication_id, patient_id))
        inv = cursor.fetchone()

        if not inv:
            raise ValueError("Inventory record not found")

        prev_qty = float(inv["current_quantity"])
        new_qty = prev_qty + float(added_quantity)
        daily_c = float(inv["estimated_daily_consumption"]) if float(inv["estimated_daily_consumption"]) > 0 else 1.0
        days_rem = round(new_qty / daily_c, 1)

        status = "HEALTHY" if days_rem > float(inv["refill_threshold_days"]) else "LOW_STOCK"

        cursor.execute("""
        UPDATE medication_inventory
        SET current_quantity = ?, status = ?, last_updated = CURRENT_TIMESTAMP
        WHERE id = ?
        """, (new_qty, status, inv["id"]))

        # Log
        log_id = f"invlog_{uuid.uuid4().hex[:8]}"
        cursor.execute("""
        INSERT INTO inventory_logs (id, medication_id, patient_id, action, quantity_change, new_quantity, notes)
        VALUES (?, ?, ?, 'REFILL', ?, ?, ?)
        """, (log_id, medication_id, patient_id, float(added_quantity), new_qty, notes))

        # Also create confirmation notification
        cursor.execute("SELECT generic_name FROM medications WHERE id = ?", (medication_id,))
        med_row = cursor.fetchone()
        med_name = med_row["generic_name"] if med_row else "Medication"

        notif_id = f"notif_{uuid.uuid4().hex[:8]}"
        cursor.execute("""
        INSERT INTO notifications (
            id, recipient_id, recipient_type, type, notification_type,
            title, message, severity, priority, is_read, related_medication_id, patient_id
        ) VALUES (?, ?, 'patient', 'info', 'REFILL_REMINDER', ?, ?, 'info', 'NORMAL', 0, ?, ?)
        """, (notif_id, patient_id, f"Refill Recorded: {med_name}", f"Added {added_quantity:.0f} units to your {med_name} stock. Total remaining: {new_qty:.0f} units ({days_rem:.0f} days supply).", medication_id, patient_id))

    log_audit_event(
        patient_id=patient_id,
        event_type="REFILL_RECORDED",
        actor="Mrs. Sharma",
        actor_role="patient",
        resource_type="medication_inventory",
        resource_id=medication_id,
        details={"added": float(added_quantity), "new_total": new_qty, "notes": notes}
    )

    return {
        "success": True,
        "medication_id": medication_id,
        "added_quantity": float(added_quantity),
        "new_quantity": new_qty,
        "days_remaining": days_rem,
        "status": status,
        "message": f"Successfully added {added_quantity} units. Total stock is now {new_qty}."
    }

def get_inventory_logs(patient_id: str, medication_id: Optional[str] = None) -> List[InventoryLogResponse]:
    with get_db() as conn:
        cursor = conn.cursor()
        if medication_id:
            cursor.execute("""
            SELECT l.id, l.medication_id, m.generic_name as medicine_name, l.action, l.quantity_change, l.new_quantity, l.notes, l.timestamp
            FROM inventory_logs l
            JOIN medications m ON l.medication_id = m.id
            WHERE l.patient_id = ? AND l.medication_id = ?
            ORDER BY l.timestamp DESC
            LIMIT 50
            """, (patient_id, medication_id))
        else:
            cursor.execute("""
            SELECT l.id, l.medication_id, m.generic_name as medicine_name, l.action, l.quantity_change, l.new_quantity, l.notes, l.timestamp
            FROM inventory_logs l
            JOIN medications m ON l.medication_id = m.id
            WHERE l.patient_id = ?
            ORDER BY l.timestamp DESC
            LIMIT 50
            """, (patient_id,))
        rows = cursor.fetchall()
        return [InventoryLogResponse(
            id=r["id"],
            medication_id=r["medication_id"],
            medicine_name=r["medicine_name"],
            action=r["action"],
            quantity_change=float(r["quantity_change"]),
            new_quantity=float(r["new_quantity"]),
            notes=r["notes"],
            timestamp=str(r["timestamp"])
        ) for r in rows]

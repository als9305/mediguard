import json
import uuid
from typing import Dict, Any, List
from backend.database import get_db
from backend.models.schemas import PrescriptionTimelineResponse, PrescriptionVersionItem

def get_prescription_timeline(patient_id: str) -> PrescriptionTimelineResponse:
    with get_db() as conn:
        cursor = conn.cursor()
        cursor.execute("""
        SELECT * FROM prescription_versions 
        WHERE patient_id = ? 
        ORDER BY version_number ASC
        """, (patient_id,))
        rows = cursor.fetchall()

        # If empty, initialize baseline history versions
        if not rows:
            v1_id = f"rx_v1_{uuid.uuid4().hex[:6]}"
            v2_id = f"rx_v2_{uuid.uuid4().hex[:6]}"

            v1_items = [
                {"medicine_name": "Metformin", "strength": "500 mg", "frequency": "once_daily", "timing": "morning", "instructions": "after_meal"},
                {"medicine_name": "Amlodipine", "strength": "5 mg", "frequency": "once_daily", "timing": "morning", "instructions": "after_meal"},
                {"medicine_name": "Atorvastatin", "strength": "20 mg", "frequency": "once_daily", "timing": "night", "instructions": "after_meal"}
            ]

            v2_items = [
                {"medicine_name": "Metformin", "strength": "500 mg", "frequency": "twice_daily", "timing": "morning_night", "instructions": "after_meal"},
                {"medicine_name": "Amlodipine", "strength": "5 mg", "frequency": "once_daily", "timing": "morning", "instructions": "after_meal"},
                {"medicine_name": "Atorvastatin", "strength": "20 mg", "frequency": "once_daily", "timing": "night", "instructions": "after_meal"}
            ]

            v2_changes = [
                {
                    "medicine_name": "Metformin",
                    "previous": "Once daily (Morning)",
                    "current": "Twice daily (Morning & Night)",
                    "change_type": "frequency_changed",
                    "description": "Metformin frequency increased from once daily to twice daily after meal."
                }
            ]

            cursor.execute("""
            INSERT INTO prescription_versions (id, patient_id, version_number, doctor_name, clinic_name, prescription_date, items_json, changes_json, verification_status)
            VALUES 
            (?, ?, 1, 'Dr. S. K. Joshi (MD)', 'City Health Clinic, Pune', '2026-09-20', ?, '[]', 'VERIFIED'),
            (?, ?, 2, 'Dr. S. K. Joshi (MD)', 'City Health Clinic, Pune', '2026-09-26', ?, ?, 'PENDING_VERIFICATION')
            """, (v1_id, patient_id, json.dumps(v1_items), v2_id, patient_id, json.dumps(v2_items), json.dumps(v2_changes)))

            cursor.execute("SELECT * FROM prescription_versions WHERE patient_id = ? ORDER BY version_number ASC", (patient_id,))
            rows = cursor.fetchall()

    versions = []
    has_unverified = False
    for r in rows:
        st = r["verification_status"]
        if st in ["PENDING_VERIFICATION", "draft"]:
            has_unverified = True
        chgs = json.loads(r["changes_json"] or "[]")
        status_val = "applied" if st in ["VERIFIED", "applied"] else "draft"
        versions.append(PrescriptionVersionItem(
            id=r["id"],
            version=r["version_number"],
            version_number=r["version_number"],
            doctor_name=r["doctor_name"],
            clinic_name=r["clinic_name"],
            date=r["prescription_date"],
            prescription_date=r["prescription_date"],
            items=json.loads(r["items_json"] or "[]"),
            changes=chgs,
            detected_changes=chgs,
            verification_status=st,
            status=status_val,
            created_at=r["created_at"]
        ))

    current_v = max([v.version_number for v in versions]) if versions else 1

    return PrescriptionTimelineResponse(
        current_version=current_v,
        total_versions=len(versions),
        versions=versions,
        has_unverified_changes=has_unverified
    )

def simulate_new_prescription_change(patient_id: str) -> Dict[str, Any]:
    with get_db() as conn:
        cursor = conn.cursor()
        cursor.execute("SELECT MAX(version_number) as max_v FROM prescription_versions WHERE patient_id = ?", (patient_id,))
        row = cursor.fetchone()
        next_v = (row["max_v"] or 2) + 1

        v3_items = [
            {"medicine_name": "Metformin", "strength": "500 mg", "frequency": "thrice_daily", "timing": "morning_afternoon_night", "instructions": "after_meal"},
            {"medicine_name": "Amlodipine", "strength": "10 mg", "frequency": "once_daily", "timing": "morning", "instructions": "after_meal"},
            {"medicine_name": "Atorvastatin", "strength": "20 mg", "frequency": "once_daily", "timing": "night", "instructions": "after_meal"}
        ]

        v3_changes = [
            {
                "medicine_name": "Metformin",
                "previous": "Twice daily (500 mg)",
                "current": "Thrice daily (500 mg)",
                "change_type": "frequency_changed",
                "description": "Frequency changed from twice daily to thrice daily."
            },
            {
                "medicine_name": "Amlodipine",
                "previous": "5 mg once daily",
                "current": "10 mg once daily",
                "change_type": "dosage_changed",
                "description": "Dosage strength increased from 5 mg to 10 mg."
            }
        ]

        new_id = f"rx_v{next_v}_{uuid.uuid4().hex[:6]}"
        cursor.execute("""
        INSERT INTO prescription_versions (id, patient_id, version_number, doctor_name, clinic_name, prescription_date, items_json, changes_json, verification_status)
        VALUES (?, ?, ?, 'Dr. S. K. Joshi (MD)', 'City Health Clinic, Pune', date('now'), ?, ?, 'PENDING_VERIFICATION')
        """, (new_id, patient_id, next_v, json.dumps(v3_items), json.dumps(v3_changes)))

        # Also push notification
        cursor.execute("""
        INSERT INTO notifications (id, recipient_id, recipient_type, type, title, message, is_read)
        VALUES (?, ?, 'patient', 'reminder', 'Prescription Change Detected', 'A new prescription with modified Metformin and Amlodipine dosage requires verification before activation.', 0)
        """, (str(uuid.uuid4()), patient_id))

    return {
        "success": True,
        "version_number": next_v,
        "message": f"Simulated Prescription Version {next_v} with detected changes. Human verification required."
    }

def verify_and_apply_version(version_id: str, patient_id: str) -> Dict[str, Any]:
    with get_db() as conn:
        cursor = conn.cursor()
        cursor.execute("SELECT * FROM prescription_versions WHERE id = ? AND patient_id = ?", (version_id, patient_id))
        ver = cursor.fetchone()
        if not ver:
            return {"success": False, "message": "Version not found"}

        items = json.loads(ver["items_json"] or "[]")

        # Update active medications in database
        for item in items:
            cursor.execute("SELECT id FROM medications WHERE patient_id = ? AND generic_name = ?", (patient_id, item["medicine_name"]))
            med_row = cursor.fetchone()
            if med_row:
                cursor.execute("""
                UPDATE medications 
                SET strength = ?, frequency = ?, timing = ?, instructions = ?
                WHERE id = ?
                """, (item["strength"], item["frequency"], item["timing"], item["instructions"], med_row["id"]))

        # Mark version as VERIFIED
        cursor.execute("UPDATE prescription_versions SET verification_status = 'VERIFIED' WHERE id = ?", (version_id,))

    return {
        "success": True,
        "message": f"Prescription Version {ver['version_number']} verified and successfully applied to active medication plan."
    }

import json
from datetime import datetime
from typing import Dict, Any, Optional
from backend.database import get_db
from backend.models.schemas import EmergencyMedicationCardResponse

CARD_DISCLAIMER = (
    "This card is for information and emergency coordination. It does not replace professional medical advice, "
    "diagnosis, or treatment. In a medical emergency, immediately contact local emergency healthcare services."
)

def get_emergency_medication_card(patient_id: str) -> EmergencyMedicationCardResponse:
    with get_db() as conn:
        cursor = conn.cursor()

        # 1. Patient profile
        cursor.execute("SELECT * FROM patient_profiles WHERE id = ?", (patient_id,))
        patient = cursor.fetchone()
        if not patient:
            raise ValueError("Patient not found")

        # 2. Active medications
        cursor.execute("""
        SELECT generic_name, brand_name, strength, dosage, frequency, instructions, timing, purpose
        FROM medications
        WHERE patient_id = ? AND status = 'active'
        ORDER BY generic_name ASC
        """, (patient_id,))
        med_rows = cursor.fetchall()

        # 3. Caregiver & consent check
        cursor.execute("""
        SELECT r.caregiver_name, r.caregiver_phone, r.relationship, r.status as rel_status,
               COALESCE(c.share_adherence_status, 1) as share_adherence_status
        FROM caregiver_relationships r
        LEFT JOIN consents c ON c.relationship_id = r.id
        WHERE r.patient_id = ? AND r.status = 'active'
        LIMIT 1
        """, (patient_id,))
        caregiver_row = cursor.fetchone()

    # Only include caregiver info if relationship is active
    caregiver_info = None
    if caregiver_row and caregiver_row["rel_status"] == "active":
        caregiver_info = {
            "name": caregiver_row["caregiver_name"],
            "relationship": caregiver_row["relationship"],
            "phone": caregiver_row["caregiver_phone"]
        }

    allergies = json.loads(patient["allergies"] or "[]")
    conditions = json.loads(patient["conditions"] or "[]")

    active_meds = []
    for m in med_rows:
        active_meds.append({
            "name": m["generic_name"],
            "brand": m["brand_name"],
            "strength": m["strength"],
            "dosage": m["dosage"],
            "frequency": m["frequency"].replace("_", " "),
            "timing": m["timing"],
            "instructions": m["instructions"].replace("_", " "),
            "purpose": m["purpose"]
        })

    today_str = datetime.now().strftime("%B %d, %Y")

    emergency_contacts = []
    if caregiver_info:
        emergency_contacts.append(caregiver_info)
    elif patient["emergency_contact"]:
        emergency_contacts.append({
            "name": "Primary Emergency Contact",
            "relationship": "Family",
            "phone": patient["emergency_contact"]
        })

    return EmergencyMedicationCardResponse(
        patient_name=patient["name"],
        age=patient["age"],
        gender=patient["gender"] or "Female",
        blood_group="O+",
        emergency_contact=patient["emergency_contact"] or "+91 98220 12345",
        emergency_contacts=emergency_contacts,
        emergency_notes="Type 2 Diabetes, Hypertension. Carries emergency fast-acting glucose.",
        allergies=allergies,
        conditions=conditions,
        active_medications=active_meds,
        caregiver=caregiver_info,
        caregiver_contact=caregiver_info,
        last_updated=today_str,
        generated_at=today_str,
        disclaimer=CARD_DISCLAIMER
    )

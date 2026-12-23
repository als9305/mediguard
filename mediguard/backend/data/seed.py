import json
import uuid
from datetime import datetime, timedelta
from backend.database import get_db
from backend.services.medicine_lookup_service import lookup_verified_medicine

PATIENT_ID = "patient_sharma_001"
USER_PATIENT_ID = "user_sharma_001"
USER_CAREGIVER_ID = "user_rahul_001"
USER_DOCTOR_ID = "user_mehta_001"
DOC_MEHTA_ID = "doc_mehta_001"
RELATIONSHIP_ID = "rel_rahul_sharma_001"

MED_METFORMIN_ID = "med_metformin_500"
MED_AMLODIPINE_ID = "med_amlodipine_5"
MED_ATORVASTATIN_ID = "med_atorvastatin_20"
MED_DOLO_ID = "med_dolo_650"

def seed_database():
    with get_db() as conn:
        cursor = conn.cursor()

        # Check if already seeded
        cursor.execute("SELECT id FROM patient_profiles WHERE id = ?", (PATIENT_ID,))
        if cursor.fetchone():
            return  # Already seeded

        print("Seeding MediGuard AI database with Mrs. Sharma's records...")

        # 1. Users
        cursor.execute("""
        INSERT INTO users (id, username, password_hash, role, full_name, email, phone) VALUES
        (?, 'mrs_sharma', 'hash_sharma_123', 'patient', 'Mrs. Sharma', 'mrs.sharma@example.com', '+91 98220 12345'),
        (?, 'rahul_sharma', 'hash_rahul_123', 'caregiver', 'Rahul Sharma', 'rahul.sharma@example.com', '+91 98220 12345'),
        (?, 'dr_mehta', 'hash_mehta_123', 'doctor', 'Dr. Ramesh Mehta (MD, DM)', 'dr.mehta@cityheartclinic.in', '+91 98230 45678'),
        ('user_admin_001', 'admin', 'hash_admin_123', 'admin', 'Administrator', 'admin@mediguard.ai', '+91 90000 00000')
        """, (USER_PATIENT_ID, USER_CAREGIVER_ID, USER_DOCTOR_ID))

        # 2. Patient Profile
        cursor.execute("""
        INSERT INTO patient_profiles (
            id, user_id, name, age, gender, preferred_language,
            allergies, conditions, reminder_preference, senior_mode,
            voice_enabled, emergency_contact
        ) VALUES (
            ?, ?, 'Mrs. Sharma', 67, 'Female', 'mr',
            ?, ?, 'high', 1, 1, '+91 98220 12345 (Rahul Sharma)'
        )
        """, (
            PATIENT_ID,
            USER_PATIENT_ID,
            json.dumps(["Sulfa"]),
            json.dumps(["Type 2 Diabetes", "Hypertension", "Hyperlipidemia"])
        ))

        # 3. Medications (with Verified Medicine Image Lookup & Provenance)
        met_v = lookup_verified_medicine("Glycomet 500", "500 mg", "Metformin")
        amlo_v = lookup_verified_medicine("Amlong 5", "5 mg", "Amlodipine")
        ator_v = lookup_verified_medicine("Atorva 20", "20 mg", "Atorvastatin")
        dolo_v = lookup_verified_medicine("Dolo 650", "650 mg", "Paracetamol")

        cursor.execute("""
        INSERT INTO medications (
            id, patient_id, generic_name, brand_name, strength, dosage,
            frequency, route, timing, instructions, purpose, side_effects, precautions,
            start_date, status, strength_value, strength_unit, form, dosage_form,
            manufacturer, medicine_identifier, dose_amount, dose_unit,
            administration_times, meal_relation, source, verification_status,
            image_url, image_thumbnail_url, image_provenance, image_type,
            image_source, image_retrieved_at, image_verification_status
        ) VALUES 
        (?, ?, 'Metformin', 'Glycomet 500 Tablet', '500 mg', '1 tablet', 'twice_daily', 'oral', 'morning_night', 'after_meal', 'Controls blood sugar levels for Type 2 Diabetes', 'Mild nausea or bloating if taken empty stomach', 'Take immediately after food; do not skip meals', '2026-01-01', 'active', 500.0, 'mg', 'tablet', 'Tablet', ?, ?, 1.0, 'tablet', '["08:30", "20:30"]', 'after_meal', 'VERIFIED_PRESCRIPTION', 'verified', ?, ?, 'eVitalRx Medicine API (DEMO DATA)', 'illustration', ?, ?, 'API_MATCHED'),
        (?, ?, 'Amlodipine', 'Amlong 5 Tablet', '5 mg', '1 tablet', 'once_daily', 'oral', 'morning', 'after_meal', 'Lowers blood pressure and protects blood vessels', 'Mild ankle swelling or lightheadedness', 'Take consistently each morning with water', '2026-01-01', 'active', 5.0, 'mg', 'tablet', 'Tablet', ?, ?, 1.0, 'tablet', '["08:30"]', 'after_meal', 'VERIFIED_PRESCRIPTION', 'verified', ?, ?, 'eVitalRx Medicine API (DEMO DATA)', 'illustration', ?, ?, 'API_MATCHED'),
        (?, ?, 'Atorvastatin', 'Atorva 20 Tablet', '20 mg', '1 tablet', 'once_daily', 'oral', 'night', 'after_meal', 'Reduces LDL cholesterol and protects the heart', 'Occasional muscle stiffness', 'Take at night before going to sleep', '2026-01-01', 'active', 20.0, 'mg', 'tablet', 'Tablet', ?, ?, 1.0, 'tablet', '["20:30"]', 'after_meal', 'VERIFIED_PRESCRIPTION', 'verified', ?, ?, 'eVitalRx Medicine API (DEMO DATA)', 'illustration', ?, ?, 'API_MATCHED'),
        (?, ?, 'Paracetamol', 'Dolo 650 Tablet', '650 mg', '1 tablet', 'as_needed', 'oral', 'as_needed', 'after_meal', 'Patient-reported symptom relief (mild pain, headache, or fever as needed)', 'Rare at recommended dose', 'Do not exceed 3 tablets in 24 hours. Safe interval minimum 6-8 hours.', '2026-01-01', 'active', 650.0, 'mg', 'tablet', 'Tablet', ?, ?, 1.0, 'tablet', '[]', 'after_meal', 'PATIENT_ENTERED', 'verified', ?, ?, 'eVitalRx Medicine API (DEMO DATA)', 'illustration', ?, ?, 'API_MATCHED')
        """, (
            MED_METFORMIN_ID, PATIENT_ID, met_v["manufacturer"], met_v["medicine_identifier"], met_v["image_url"], met_v["image_thumbnail_url"], met_v["image_source"], met_v["retrieved_at"],
            MED_AMLODIPINE_ID, PATIENT_ID, amlo_v["manufacturer"], amlo_v["medicine_identifier"], amlo_v["image_url"], amlo_v["image_thumbnail_url"], amlo_v["image_source"], amlo_v["retrieved_at"],
            MED_ATORVASTATIN_ID, PATIENT_ID, ator_v["manufacturer"], ator_v["medicine_identifier"], ator_v["image_url"], ator_v["image_thumbnail_url"], ator_v["image_source"], ator_v["retrieved_at"],
            MED_DOLO_ID, PATIENT_ID, dolo_v["manufacturer"], dolo_v["medicine_identifier"], dolo_v["image_url"], dolo_v["image_thumbnail_url"], dolo_v["image_source"], dolo_v["retrieved_at"]
        ))

        # 4. Medication Schedules
        SCHED_MET_MORN = "sched_met_morn"
        SCHED_MET_NIGHT = "sched_met_night"
        SCHED_AMLO_MORN = "sched_amlo_morn"
        SCHED_ATOR_NIGHT = "sched_ator_night"

        cursor.execute("""
        INSERT INTO medication_schedules (id, patient_id, medication_id, time_of_day, scheduled_time, meal_relation, dose_amount, active)
        VALUES
        (?, ?, ?, 'morning', '08:30', 'after_meal', '1 tablet', 1),
        (?, ?, ?, 'night', '20:30', 'after_meal', '1 tablet', 1),
        (?, ?, ?, 'morning', '08:30', 'after_meal', '1 tablet', 1),
        (?, ?, ?, 'night', '20:30', 'after_meal', '1 tablet', 1)
        """, (
            SCHED_MET_MORN, PATIENT_ID, MED_METFORMIN_ID,
            SCHED_MET_NIGHT, PATIENT_ID, MED_METFORMIN_ID,
            SCHED_AMLO_MORN, PATIENT_ID, MED_AMLODIPINE_ID,
            SCHED_ATOR_NIGHT, PATIENT_ID, MED_ATORVASTATIN_ID
        ))

        # 5. Dose Events (Past 6 days + Today) with full Reminder & Confirmation Timestamps
        today = datetime.now().date()
        last_missed_dose_id = None
        
        # Historical past 6 days to establish ~92% adherence (25 taken, 2 missed, 2 pending)
        for day_offset in range(6, 0, -1):
            date_str = (today - timedelta(days=day_offset)).strftime("%Y-%m-%d")
            
            # Morning Metformin - Taken (5 mins after scheduled)
            cursor.execute("""
            INSERT INTO dose_events (id, schedule_id, patient_id, medication_id, scheduled_date, scheduled_time, status, reminder_sent_at, acknowledged_at, taken_at, recorded_by)
            VALUES (?, ?, ?, ?, ?, '08:30', 'TAKEN', ?, ?, ?, 'patient')
            """, (str(uuid.uuid4()), SCHED_MET_MORN, PATIENT_ID, MED_METFORMIN_ID, date_str, f"{date_str} 08:30:00", f"{date_str} 08:34:00", f"{date_str} 08:35:00"))

            # Morning Amlodipine - Taken (7 mins after scheduled)
            cursor.execute("""
            INSERT INTO dose_events (id, schedule_id, patient_id, medication_id, scheduled_date, scheduled_time, status, reminder_sent_at, acknowledged_at, taken_at, recorded_by)
            VALUES (?, ?, ?, ?, ?, '08:30', 'TAKEN', ?, ?, ?, 'patient')
            """, (str(uuid.uuid4()), SCHED_AMLO_MORN, PATIENT_ID, MED_AMLODIPINE_ID, date_str, f"{date_str} 08:30:00", f"{date_str} 08:35:00", f"{date_str} 08:37:00"))

            # Night Metformin - mostly taken (15 mins after scheduled), but missed 2 days ago
            night_met_id = str(uuid.uuid4())
            night_met_status = "MISSED" if day_offset == 2 else "TAKEN"
            night_met_taken_at = None if day_offset == 2 else f"{date_str} 20:45:00"
            night_met_ack_at = None if day_offset == 2 else f"{date_str} 20:43:00"
            night_met_second_rem = f"{date_str} 21:00:00" if day_offset == 2 else None
            if day_offset == 2:
                last_missed_dose_id = night_met_id
            cursor.execute("""
            INSERT INTO dose_events (id, schedule_id, patient_id, medication_id, scheduled_date, scheduled_time, status, reminder_sent_at, second_reminder_sent_at, acknowledged_at, taken_at, recorded_by)
            VALUES (?, ?, ?, ?, ?, '20:30', ?, ?, ?, ?, ?, 'patient')
            """, (night_met_id, SCHED_MET_NIGHT, PATIENT_ID, MED_METFORMIN_ID, date_str, night_met_status, f"{date_str} 20:30:00", night_met_second_rem, night_met_ack_at, night_met_taken_at))

            # Night Atorvastatin - mostly taken (17 mins after scheduled), but missed 4 days ago
            night_ator_status = "MISSED" if day_offset == 4 else "TAKEN"
            night_ator_taken_at = None if day_offset == 4 else f"{date_str} 20:47:00"
            night_ator_ack_at = None if day_offset == 4 else f"{date_str} 20:45:00"
            night_ator_second_rem = f"{date_str} 21:00:00" if day_offset == 4 else None
            cursor.execute("""
            INSERT INTO dose_events (id, schedule_id, patient_id, medication_id, scheduled_date, scheduled_time, status, reminder_sent_at, second_reminder_sent_at, acknowledged_at, taken_at, recorded_by)
            VALUES (?, ?, ?, ?, ?, '20:30', ?, ?, ?, ?, ?, 'patient')
            """, (str(uuid.uuid4()), SCHED_ATOR_NIGHT, PATIENT_ID, MED_ATORVASTATIN_ID, date_str, night_ator_status, f"{date_str} 20:30:00", night_ator_second_rem, night_ator_ack_at, night_ator_taken_at))

        # Today's doses
        today_str = today.strftime("%Y-%m-%d")
        
        # Today Morning - Taken at 08:32 AM
        cursor.execute("""
        INSERT INTO dose_events (id, schedule_id, patient_id, medication_id, scheduled_date, scheduled_time, status, reminder_sent_at, acknowledged_at, taken_at, recorded_by)
        VALUES 
        (?, ?, ?, ?, ?, '08:30', 'TAKEN', ?, ?, ?, 'patient'),
        (?, ?, ?, ?, ?, '08:30', 'TAKEN', ?, ?, ?, 'patient')
        """, (
            str(uuid.uuid4()), SCHED_MET_MORN, PATIENT_ID, MED_METFORMIN_ID, today_str, f"{today_str} 08:30:00", f"{today_str} 08:31:00", f"{today_str} 08:32:00",
            str(uuid.uuid4()), SCHED_AMLO_MORN, PATIENT_ID, MED_AMLODIPINE_ID, today_str, f"{today_str} 08:30:00", f"{today_str} 08:31:00", f"{today_str} 08:32:00"
        ))

        # Today Night - PENDING (Ready for Demo interaction!)
        cursor.execute("""
        INSERT INTO dose_events (id, schedule_id, patient_id, medication_id, scheduled_date, scheduled_time, status, reminder_sent_at, recorded_by)
        VALUES 
        (?, ?, ?, ?, ?, '20:30', 'PENDING', ?, 'system'),
        (?, ?, ?, ?, ?, '20:30', 'PENDING', ?, 'system')
        """, (
            "today_night_metformin", SCHED_MET_NIGHT, PATIENT_ID, MED_METFORMIN_ID, today_str, f"{today_str} 20:30:00",
            "today_night_atorvastatin", SCHED_ATOR_NIGHT, PATIENT_ID, MED_ATORVASTATIN_ID, today_str, f"{today_str} 20:30:00"
        ))

        # 6. Caregiver & Consents
        cursor.execute("""
        INSERT INTO caregiver_relationships (id, patient_id, caregiver_user_id, caregiver_name, caregiver_phone, relationship, status)
        VALUES (?, ?, ?, 'Rahul Sharma', '+91 98220 12345', 'Son', 'active')
        """, (RELATIONSHIP_ID, PATIENT_ID, USER_CAREGIVER_ID))

        cursor.execute("""
        INSERT INTO consents (id, relationship_id, share_adherence_status, share_missed_dose_alerts, share_safety_alerts, share_full_records, share_stock_alerts, share_symptom_alerts)
        VALUES (?, ?, 1, 1, 1, 0, 1, 1)
        """, (str(uuid.uuid4()), RELATIONSHIP_ID))

        # 7. Initial Risk Alert (deterministic review)
        cursor.execute("""
        INSERT INTO risk_alerts (id, patient_id, risk_type, severity, title, description, recommendation, related_medications, status)
        VALUES (?, ?, 'timing', 'low', 'Food Timing Verification: Metformin',
        'Metformin is best taken with or immediately after meals to minimize digestive discomfort.',
        'Discuss this potential issue with your doctor or pharmacist to confirm meal timings.',
        ?, 'active')
        """, (str(uuid.uuid4()), PATIENT_ID, json.dumps(["Metformin"])))

        # 8. Initial Notifications (Real Demo Notifications across all categories)
        cursor.execute("""
        INSERT INTO notifications (id, recipient_id, recipient_type, type, title, message, is_read, metadata_json, priority, notification_type, severity, patient_id, related_medication_id)
        VALUES 
        (?, ?, 'patient', 'reminder', 'Medication Reminder', 'Your evening Metformin dose is scheduled soon.', 0, '{"demo": true}', 'NORMAL', 'MEDICATION_DUE', 'info', ?, ?),
        (?, ?, 'patient', 'warning', 'Low Stock: Refill Soon', 'Glycomet has approximately 8 days of supply remaining (17 tablets left).', 0, '{"demo": true}', 'IMPORTANT', 'LOW_MEDICINE_STOCK', 'warning', ?, ?),
        (?, ?, 'patient', 'missed_dose', 'Missed Dose', 'An evening dose was not confirmed.', 0, '{"demo": true}', 'IMPORTANT', 'MISSED_DOSE', 'warning', ?, ?),
        (?, ?, 'patient', 'caregiver_alert', 'Caregiver Alert', 'Rahul Sharma was notified about a repeated missed-dose pattern.', 0, '{"demo": true}', 'NORMAL', 'CAREGIVER_ESCALATION', 'info', ?, ?),
        (?, ?, 'patient', 'system', 'Review Needed', 'A medication review request is under review.', 0, '{"demo": true}', 'NORMAL', 'PROFESSIONAL_REVIEW', 'info', ?, ?),
        (?, ?, 'caregiver', 'missed_dose', 'Caregiver Alert', 'Mrs. Sharma has missed a scheduled evening medication dose.', 0, '{"demo": true}', 'IMPORTANT', 'CAREGIVER_ESCALATION', 'warning', ?, ?),
        (?, ?, 'patient', 'reminder', 'Morning Medicines Completed', 'You have successfully taken your morning Metformin and Amlodipine at 08:32 AM.', 1, '{"demo": true}', 'NORMAL', 'MEDICATION_DUE', 'info', ?, ?)
        """, (
            str(uuid.uuid4()), PATIENT_ID, PATIENT_ID, MED_METFORMIN_ID,
            str(uuid.uuid4()), PATIENT_ID, PATIENT_ID, MED_METFORMIN_ID,
            str(uuid.uuid4()), PATIENT_ID, PATIENT_ID, MED_METFORMIN_ID,
            str(uuid.uuid4()), PATIENT_ID, PATIENT_ID, MED_METFORMIN_ID,
            str(uuid.uuid4()), PATIENT_ID, PATIENT_ID, MED_METFORMIN_ID,
            str(uuid.uuid4()), RELATIONSHIP_ID, PATIENT_ID, MED_METFORMIN_ID,
            str(uuid.uuid4()), PATIENT_ID, PATIENT_ID, MED_METFORMIN_ID
        ))

        # 8b. Smart Escalation History (Repeated evening missed dose -> Caregiver Alert)
        cursor.execute("""
        INSERT INTO escalation_history (id, patient_id, dose_event_id, stage, target_recipient, details_json)
        VALUES (?, ?, ?, 'CAREGIVER_NOTIFIED', 'Rahul Sharma (Son)', ?)
        """, (
            str(uuid.uuid4()),
            PATIENT_ID,
            last_missed_dose_id,
            json.dumps({
                "sequence": ["Reminder Sent (20:30)", "Second Reminder Sent (21:00)", "No Response", "Marked Missed", "Repeated Evening Pattern Detected", "Caregiver Alert Dispatched"],
                "message": "Mrs. Sharma has missed a scheduled evening medication dose.",
                "consent_verified": True,
                "demo_data": True
            })
        ))

        # 9. Reminder Preferences
        cursor.execute("""
        INSERT INTO reminder_preferences (id, patient_id, time_slot, reminder_level, enabled)
        VALUES 
        (?, ?, 'morning', 'standard', 1),
        (?, ?, 'afternoon', 'standard', 1),
        (?, ?, 'evening', 'standard', 1)
        """, (str(uuid.uuid4()), PATIENT_ID, str(uuid.uuid4()), PATIENT_ID, str(uuid.uuid4()), PATIENT_ID))

        # 10. Prescription Versions (Timeline)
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
                "description": "Metformin frequency changed from once daily to twice daily after meal."
            }
        ]
        cursor.execute("""
        INSERT INTO prescription_versions (id, patient_id, version_number, doctor_name, clinic_name, prescription_date, items_json, changes_json, verification_status)
        VALUES 
        ('rx_v1_init', ?, 1, 'Dr. S. K. Joshi (MD)', 'City Health Clinic, Pune', '2026-09-10', ?, '[]', 'VERIFIED'),
        ('rx_v2_init', ?, 2, 'Dr. S. K. Joshi (MD)', 'City Health Clinic, Pune', '2026-09-20', ?, ?, 'PENDING_VERIFICATION')
        """, (PATIENT_ID, json.dumps(v1_items), PATIENT_ID, json.dumps(v2_items), json.dumps(v2_changes)))

        # 11. Initial Privacy Audit Event
        cursor.execute("""
        INSERT INTO privacy_audit_events (id, patient_id, event_type, actor, description)
        VALUES (?, ?, 'CONSENT_INITIALIZED', 'System', 'Caregiver relationship established with Rahul Sharma (Son).')
        """, (str(uuid.uuid4()), PATIENT_ID))

        # 12. Initial System Audit Events
        cursor.execute("""
        INSERT INTO audit_events (id, patient_id, event_type, actor, actor_role, resource_type, resource_id, details_json)
        VALUES 
        (?, ?, 'PRESCRIPTION_VERIFIED', 'Dr. S. K. Joshi', 'clinician', 'prescription', 'rx_v1_init', '{"doctor": "Dr. S. K. Joshi", "clinic": "City Health Clinic", "demo": "DEMO DATA"}'),
        (?, ?, 'CONSENT_GRANTED', 'Mrs. Sharma', 'patient', 'consent', ?, '{"caregiver": "Rahul Sharma", "relationship": "Son"}')
        """, (str(uuid.uuid4()), PATIENT_ID, str(uuid.uuid4()), PATIENT_ID, RELATIONSHIP_ID))

        # 13. Initial Stock Inventory (Glycomet: 17 (~8.5 days, LOW_STOCK / Refill Soon), Amlong: 25, Atorvastatin: 18, Paracetamol: 12)
        cursor.execute("""
        INSERT INTO medication_inventory (
            id, medication_id, patient_id, current_quantity, tablets_per_dose,
            doses_per_day, estimated_daily_consumption, refill_threshold_days, status
        ) VALUES
        ('inv_metformin', ?, ?, 17.0, 1.0, 2.0, 2.0, 9.0, 'LOW_STOCK'),
        ('inv_amlodipine', ?, ?, 25.0, 1.0, 1.0, 1.0, 5.0, 'HEALTHY'),
        ('inv_atorvastatin', ?, ?, 18.0, 1.0, 1.0, 1.0, 5.0, 'HEALTHY'),
        ('inv_dolo', ?, ?, 12.0, 1.0, 0.5, 0.5, 3.0, 'HEALTHY')
        """, (
            MED_METFORMIN_ID, PATIENT_ID,
            MED_AMLODIPINE_ID, PATIENT_ID,
            MED_ATORVASTATIN_ID, PATIENT_ID,
            MED_DOLO_ID, PATIENT_ID
        ))

        # 14. Initial Inventory Log (including Refill History on 2026-09-12 and Stock Adjustment -3 -> 17)
        cursor.execute("""
        INSERT INTO inventory_logs (id, medication_id, patient_id, action, quantity_change, new_quantity, notes, timestamp)
        VALUES 
        (?, ?, ?, 'REFILL', 30.0, 30.0, 'Previous refill: 30 tablets (2026-09-12)', '2026-09-12 10:00:00'),
        (?, ?, ?, 'DOSE_CONSUMED', -3.0, 17.0, 'Dose confirmed (Previous: 20 tablets, Adjustment: -3, New: 17 tablets)', '2026-09-26 08:32:00'),
        (?, ?, ?, 'INITIAL_STOCK', 25.0, 25.0, 'Initial verified prescription inventory', '2026-09-10 09:00:00'),
        (?, ?, ?, 'INITIAL_STOCK', 18.0, 18.0, 'Initial verified prescription inventory', '2026-09-10 09:00:00'),
        (?, ?, ?, 'INITIAL_STOCK', 12.0, 12.0, 'Patient-entered symptom relief inventory', '2026-09-10 09:00:00')
        """, (
            str(uuid.uuid4()), MED_METFORMIN_ID, PATIENT_ID,
            str(uuid.uuid4()), MED_METFORMIN_ID, PATIENT_ID,
            str(uuid.uuid4()), MED_AMLODIPINE_ID, PATIENT_ID,
            str(uuid.uuid4()), MED_ATORVASTATIN_ID, PATIENT_ID,
            str(uuid.uuid4()), MED_DOLO_ID, PATIENT_ID
        ))

        # 15. Initial Symptom Reports (Patient-reported observations, never diagnosing causation)
        yesterday_str = (today - timedelta(days=1)).strftime("%Y-%m-%d")
        three_days_ago_str = (today - timedelta(days=3)).strftime("%Y-%m-%d")
        cursor.execute("""
        INSERT INTO symptom_reports (id, patient_id, symptom, severity, related_medication_id, relation_to_timing, reported_at, notes, is_repeated, repeat_count, status)
        VALUES 
        (?, ?, 'Mild headache', 'mild', ?, 'Morning (reported while taking medication)', ?, 'Patient reported a mild headache. Patient reported this symptom while taking the medication.', 0, 1, 'RECORDED'),
        (?, ?, 'Dizziness', 'moderate', ?, 'Morning (reported while taking medication)', ?, 'Symptom reported while taking medication.', 0, 1, 'RECORDED'),
        (?, ?, 'Nausea', 'mild', ?, '30 mins after morning dose (reported while taking medication)', '2026-09-24 09:15:00', 'Symptom reported while taking medication (30 mins after morning dose).', 0, 1, 'RECORDED')
        """, (
            str(uuid.uuid4()), PATIENT_ID, MED_AMLODIPINE_ID, f"{yesterday_str} 09:30:00",
            str(uuid.uuid4()), PATIENT_ID, MED_AMLODIPINE_ID, f"{three_days_ago_str} 10:15:00",
            str(uuid.uuid4()), PATIENT_ID, MED_METFORMIN_ID
        ))

        # 16. Initial Notification Preferences
        cursor.execute("""
        INSERT INTO notification_preferences (
            patient_id, reminders_enabled, second_reminder_enabled, second_reminder_delay_mins,
            grace_period_mins, low_stock_alerts_enabled, caregiver_escalation_enabled,
            voice_reminders_enabled, preferred_language, delivery_channel
        ) VALUES (?, 1, 1, 30, 45, 1, 1, 1, 'mr', 'in_app')
        """, (PATIENT_ID,))

        # 17. Doctor Profile & Relationship (Dr. Ramesh Mehta)
        cursor.execute("""
        INSERT INTO doctor_profiles (id, user_id, doctor_name, specialization, license_number, clinic_hospital_name, phone, email, verified)
        VALUES (?, ?, 'Dr. Ramesh Mehta (MD, DM)', 'Cardiology & Internal Medicine', 'MCI-2012-45892', 'City Heart & Wellness Clinic, Pune', '+91 98230 45678', 'dr.mehta@cityheartclinic.in', 1)
        """, (DOC_MEHTA_ID, USER_DOCTOR_ID))

        cursor.execute("""
        INSERT INTO doctor_patient_relationships (id, doctor_id, doctor_user_id, patient_id, status)
        VALUES ('rel_mehta_sharma_001', ?, ?, ?, 'active')
        """, (DOC_MEHTA_ID, USER_DOCTOR_ID, PATIENT_ID))

        # 18. Initial Professional Review Request
        cursor.execute("""
        INSERT INTO professional_review_requests (
            id, patient_id, issue_type, issue_description,
            medications_involved, status, patient_action, requested_action, notes
        ) VALUES (
            'rev_metformin_timing_001',
            ?,
            'Medication Review Request',
            'Repeated missed evening doses and reported symptoms on Metformin 500 mg. Review food timing and evening schedule.',
            '["Metformin 500 mg"]',
            'UNDER_REVIEW',
            'No medication change made. Advised to take with meals.',
            'Doctor review with Dr. Ramesh Mehta',
            'DEMO DATA — Requested for Mrs. Sharma'
        )
        """, (PATIENT_ID,))

        print("Database seeding completed successfully.")

def reset_demo_data():
    with get_db() as conn:
        cursor = conn.cursor()
        # Clear tables
        tables = [
            "doctor_patient_relationships", "doctor_profiles",
            "escalation_history", "notification_preferences", "symptom_reports",
            "inventory_logs", "medication_inventory",
            "audit_events", "privacy_audit_events", "reminder_preferences", "prescription_versions",
            "professional_review_requests", "notifications", "consents",
            "caregiver_relationships", "risk_alerts", "dose_events",
            "medication_schedules", "prescription_items", "prescriptions",
            "medications", "patient_profiles", "users"
        ]
        for t in tables:
            cursor.execute(f"DELETE FROM {t}")
    seed_database()


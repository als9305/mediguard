import sqlite3
import json
from contextlib import contextmanager
from backend.config import settings

def dict_factory(cursor, row):
    d = {}
    for idx, col in enumerate(cursor.description):
        d[col[0]] = row[idx]
    return d

def get_db_connection():
    conn = sqlite3.connect(settings.DATABASE_PATH, timeout=30.0)
    conn.row_factory = dict_factory
    conn.execute("PRAGMA foreign_keys = ON;")
    try:
        conn.execute("PRAGMA journal_mode = WAL;")
        conn.execute("PRAGMA busy_timeout = 30000;")
    except Exception:
        pass
    return conn

@contextmanager
def get_db():
    conn = get_db_connection()
    try:
        yield conn
        conn.commit()
    except Exception:
        conn.rollback()
        raise
    finally:
        conn.close()

def init_db():
    with get_db() as conn:
        cursor = conn.cursor()
        
        cursor.execute("""
        CREATE TABLE IF NOT EXISTS users (
            id TEXT PRIMARY KEY,
            username TEXT UNIQUE NOT NULL,
            password_hash TEXT NOT NULL,
            role TEXT NOT NULL,
            full_name TEXT NOT NULL,
            created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
        );
        """)

        cursor.execute("""
        CREATE TABLE IF NOT EXISTS patient_profiles (
            id TEXT PRIMARY KEY,
            user_id TEXT NOT NULL,
            name TEXT NOT NULL,
            age INTEGER NOT NULL,
            gender TEXT,
            preferred_language TEXT DEFAULT 'mr',
            allergies TEXT DEFAULT '[]',
            conditions TEXT DEFAULT '[]',
            reminder_preference TEXT DEFAULT 'moderate',
            senior_mode INTEGER DEFAULT 1,
            voice_enabled INTEGER DEFAULT 1,
            emergency_contact TEXT,
            created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
            FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
        );
        """)

        cursor.execute("""
        CREATE TABLE IF NOT EXISTS medications (
            id TEXT PRIMARY KEY,
            patient_id TEXT NOT NULL,
            generic_name TEXT NOT NULL,
            brand_name TEXT,
            strength TEXT NOT NULL,
            dosage TEXT NOT NULL,
            frequency TEXT NOT NULL,
            route TEXT DEFAULT 'oral',
            timing TEXT,
            instructions TEXT,
            purpose TEXT,
            side_effects TEXT,
            precautions TEXT,
            start_date TEXT,
            end_date TEXT,
            status TEXT DEFAULT 'active',
            created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
            FOREIGN KEY (patient_id) REFERENCES patient_profiles(id) ON DELETE CASCADE
        );
        """)

        cursor.execute("""
        CREATE TABLE IF NOT EXISTS prescriptions (
            id TEXT PRIMARY KEY,
            patient_id TEXT NOT NULL,
            doctor_name TEXT,
            clinic_name TEXT,
            prescription_date TEXT,
            image_url TEXT,
            raw_text TEXT,
            notes TEXT,
            status TEXT DEFAULT 'verified',
            created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
            FOREIGN KEY (patient_id) REFERENCES patient_profiles(id) ON DELETE CASCADE
        );
        """)

        cursor.execute("""
        CREATE TABLE IF NOT EXISTS prescription_items (
            id TEXT PRIMARY KEY,
            prescription_id TEXT NOT NULL,
            medication_id TEXT,
            medicine_name TEXT NOT NULL,
            strength TEXT,
            dose TEXT,
            frequency TEXT,
            timing TEXT,
            duration TEXT,
            instructions TEXT,
            FOREIGN KEY (prescription_id) REFERENCES prescriptions(id) ON DELETE CASCADE
        );
        """)

        cursor.execute("""
        CREATE TABLE IF NOT EXISTS medication_schedules (
            id TEXT PRIMARY KEY,
            patient_id TEXT NOT NULL,
            medication_id TEXT NOT NULL,
            time_of_day TEXT NOT NULL,
            scheduled_time TEXT NOT NULL,
            meal_relation TEXT,
            dose_amount TEXT DEFAULT '1 tablet',
            active INTEGER DEFAULT 1,
            FOREIGN KEY (patient_id) REFERENCES patient_profiles(id) ON DELETE CASCADE,
            FOREIGN KEY (medication_id) REFERENCES medications(id) ON DELETE CASCADE
        );
        """)

        cursor.execute("""
        CREATE TABLE IF NOT EXISTS dose_events (
            id TEXT PRIMARY KEY,
            schedule_id TEXT NOT NULL,
            patient_id TEXT NOT NULL,
            medication_id TEXT NOT NULL,
            scheduled_date TEXT NOT NULL,
            scheduled_time TEXT NOT NULL,
            status TEXT NOT NULL DEFAULT 'PENDING',
            taken_at TEXT,
            recorded_by TEXT DEFAULT 'patient',
            notes TEXT,
            FOREIGN KEY (schedule_id) REFERENCES medication_schedules(id) ON DELETE CASCADE,
            FOREIGN KEY (patient_id) REFERENCES patient_profiles(id) ON DELETE CASCADE,
            FOREIGN KEY (medication_id) REFERENCES medications(id) ON DELETE CASCADE
        );
        """)

        cursor.execute("""
        CREATE TABLE IF NOT EXISTS risk_alerts (
            id TEXT PRIMARY KEY,
            patient_id TEXT NOT NULL,
            risk_type TEXT NOT NULL,
            severity TEXT NOT NULL,
            title TEXT NOT NULL,
            description TEXT NOT NULL,
            recommendation TEXT NOT NULL,
            related_medications TEXT DEFAULT '[]',
            status TEXT DEFAULT 'active',
            created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
            FOREIGN KEY (patient_id) REFERENCES patient_profiles(id) ON DELETE CASCADE
        );
        """)

        cursor.execute("""
        CREATE TABLE IF NOT EXISTS caregiver_relationships (
            id TEXT PRIMARY KEY,
            patient_id TEXT NOT NULL,
            caregiver_user_id TEXT,
            caregiver_name TEXT NOT NULL,
            caregiver_phone TEXT NOT NULL,
            relationship TEXT NOT NULL,
            status TEXT DEFAULT 'active',
            created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
            FOREIGN KEY (patient_id) REFERENCES patient_profiles(id) ON DELETE CASCADE
        );
        """)

        cursor.execute("""
        CREATE TABLE IF NOT EXISTS consents (
            id TEXT PRIMARY KEY,
            relationship_id TEXT UNIQUE NOT NULL,
            share_adherence_status INTEGER DEFAULT 1,
            share_missed_dose_alerts INTEGER DEFAULT 1,
            share_safety_alerts INTEGER DEFAULT 1,
            share_full_records INTEGER DEFAULT 0,
            updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
            FOREIGN KEY (relationship_id) REFERENCES caregiver_relationships(id) ON DELETE CASCADE
        );
        """)

        cursor.execute("""
        CREATE TABLE IF NOT EXISTS notifications (
            id TEXT PRIMARY KEY,
            recipient_id TEXT NOT NULL,
            recipient_type TEXT NOT NULL,
            type TEXT NOT NULL,
            title TEXT NOT NULL,
            message TEXT NOT NULL,
            is_read INTEGER DEFAULT 0,
            metadata_json TEXT DEFAULT '{}',
            created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
        );
        """)

        cursor.execute("""
        CREATE TABLE IF NOT EXISTS professional_review_requests (
            id TEXT PRIMARY KEY,
            patient_id TEXT NOT NULL,
            issue_type TEXT NOT NULL,
            issue_description TEXT NOT NULL,
            medications_involved TEXT DEFAULT '[]',
            status TEXT DEFAULT 'PENDING REVIEW',
            patient_action TEXT DEFAULT 'No medication change made.',
            requested_action TEXT DEFAULT 'Doctor/pharmacist review',
            notes TEXT,
            reviewer_notes TEXT,
            created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
            FOREIGN KEY (patient_id) REFERENCES patient_profiles(id) ON DELETE CASCADE
        );
        """)

        cursor.execute("""
        CREATE TABLE IF NOT EXISTS prescription_versions (
            id TEXT PRIMARY KEY,
            patient_id TEXT NOT NULL,
            prescription_id TEXT,
            version_number INTEGER DEFAULT 1,
            doctor_name TEXT,
            clinic_name TEXT,
            prescription_date TEXT,
            items_json TEXT DEFAULT '[]',
            changes_json TEXT DEFAULT '[]',
            verification_status TEXT DEFAULT 'VERIFIED',
            created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
            FOREIGN KEY (patient_id) REFERENCES patient_profiles(id) ON DELETE CASCADE
        );
        """)

        cursor.execute("""
        CREATE TABLE IF NOT EXISTS reminder_preferences (
            id TEXT PRIMARY KEY,
            patient_id TEXT NOT NULL,
            time_slot TEXT NOT NULL,
            reminder_level TEXT DEFAULT 'standard',
            preferred_time TEXT DEFAULT '20:00',
            grace_period_minutes INTEGER DEFAULT 30,
            enabled INTEGER DEFAULT 1,
            updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
            FOREIGN KEY (patient_id) REFERENCES patient_profiles(id) ON DELETE CASCADE
        );
        """)

        try:
            cursor.execute("ALTER TABLE reminder_preferences ADD COLUMN preferred_time TEXT DEFAULT '20:00'")
        except Exception:
            pass

        try:
            cursor.execute("ALTER TABLE reminder_preferences ADD COLUMN grace_period_minutes INTEGER DEFAULT 30")
        except Exception:
            pass

        cursor.execute("""
        CREATE TABLE IF NOT EXISTS privacy_audit_events (
            id TEXT PRIMARY KEY,
            patient_id TEXT NOT NULL,
            event_type TEXT NOT NULL,
            actor TEXT NOT NULL,
            description TEXT NOT NULL,
            timestamp TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
            FOREIGN KEY (patient_id) REFERENCES patient_profiles(id) ON DELETE CASCADE
        );
        """)

        cursor.execute("""
        CREATE TABLE IF NOT EXISTS audit_events (
            id TEXT PRIMARY KEY,
            patient_id TEXT NOT NULL,
            event_type TEXT NOT NULL,
            actor TEXT NOT NULL,
            actor_role TEXT DEFAULT 'patient',
            resource_type TEXT,
            resource_id TEXT,
            details_json TEXT DEFAULT '{}',
            timestamp TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
            FOREIGN KEY (patient_id) REFERENCES patient_profiles(id) ON DELETE CASCADE
        );
        """)

        # Add structured medication columns if not present
        med_alter_cols = [
            ("strength_value", "REAL DEFAULT 500.0"),
            ("strength_unit", "TEXT DEFAULT 'mg'"),
            ("form", "TEXT DEFAULT 'tablet'"),
            ("dose_amount", "REAL DEFAULT 1.0"),
            ("dose_unit", "TEXT DEFAULT 'tablet'"),
            ("administration_times", "TEXT DEFAULT '[]'"),
            ("meal_relation", "TEXT DEFAULT 'after_meal'"),
            ("source", "TEXT DEFAULT 'VERIFIED_PRESCRIPTION'"),
            ("verification_status", "TEXT DEFAULT 'verified'")
        ]
        for col_name, col_type in med_alter_cols:
            try:
                cursor.execute(f"ALTER TABLE medications ADD COLUMN {col_name} {col_type}")
            except Exception:
                pass

        # Add notification priority and read_at
        notif_alter_cols = [
            ("priority", "TEXT DEFAULT 'NORMAL'"),
            ("read_at", "TEXT"),
            ("recipient_user_id", "TEXT"),
            ("patient_id", "TEXT DEFAULT 'patient_sharma_001'"),
            ("notification_type", "TEXT DEFAULT 'SYSTEM'"),
            ("severity", "TEXT DEFAULT 'NORMAL'"),
            ("related_medication_id", "TEXT"),
            ("action_required", "INTEGER DEFAULT 0"),
            ("action_url", "TEXT"),
            ("escalation_status", "TEXT DEFAULT 'NONE'")
        ]
        for col_name, col_type in notif_alter_cols:
            try:
                cursor.execute(f"ALTER TABLE notifications ADD COLUMN {col_name} {col_type}")
            except Exception:
                pass

        # Add consent columns
        consent_alter_cols = [
            ("share_stock_alerts", "INTEGER DEFAULT 1"),
            ("share_symptom_alerts", "INTEGER DEFAULT 1")
        ]
        for col_name, col_type in consent_alter_cols:
            try:
                cursor.execute(f"ALTER TABLE consents ADD COLUMN {col_name} {col_type}")
            except Exception:
                pass

        # Add dose event acknowledged_at
        try:
            cursor.execute("ALTER TABLE dose_events ADD COLUMN acknowledged_at TEXT")
        except Exception:
            pass

        # New Table: Medication Inventory & Stock
        cursor.execute("""
        CREATE TABLE IF NOT EXISTS medication_inventory (
            id TEXT PRIMARY KEY,
            medication_id TEXT UNIQUE NOT NULL,
            patient_id TEXT NOT NULL,
            current_quantity REAL NOT NULL DEFAULT 30.0,
            tablets_per_dose REAL NOT NULL DEFAULT 1.0,
            doses_per_day REAL NOT NULL DEFAULT 1.0,
            estimated_daily_consumption REAL NOT NULL DEFAULT 1.0,
            refill_threshold_days REAL NOT NULL DEFAULT 5.0,
            status TEXT NOT NULL DEFAULT 'HEALTHY',
            last_updated TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
            FOREIGN KEY (medication_id) REFERENCES medications(id) ON DELETE CASCADE,
            FOREIGN KEY (patient_id) REFERENCES patient_profiles(id) ON DELETE CASCADE
        );
        """)

        # New Table: Inventory Logs (Consumption, Refills, Adjustments)
        cursor.execute("""
        CREATE TABLE IF NOT EXISTS inventory_logs (
            id TEXT PRIMARY KEY,
            medication_id TEXT NOT NULL,
            patient_id TEXT NOT NULL,
            action TEXT NOT NULL,
            quantity_change REAL NOT NULL,
            new_quantity REAL NOT NULL,
            notes TEXT,
            timestamp TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
            FOREIGN KEY (medication_id) REFERENCES medications(id) ON DELETE CASCADE,
            FOREIGN KEY (patient_id) REFERENCES patient_profiles(id) ON DELETE CASCADE
        );
        """)

        # New Table: Side-Effect / Symptom Reporting
        cursor.execute("""
        CREATE TABLE IF NOT EXISTS symptom_reports (
            id TEXT PRIMARY KEY,
            patient_id TEXT NOT NULL,
            symptom TEXT NOT NULL,
            severity TEXT NOT NULL,
            related_medication_id TEXT,
            relation_to_timing TEXT,
            reported_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
            notes TEXT,
            is_repeated INTEGER DEFAULT 0,
            repeat_count INTEGER DEFAULT 1,
            urgent_care_guidance TEXT,
            status TEXT DEFAULT 'RECORDED',
            FOREIGN KEY (related_medication_id) REFERENCES medications(id) ON DELETE SET NULL,
            FOREIGN KEY (patient_id) REFERENCES patient_profiles(id) ON DELETE CASCADE
        );
        """)

        # New Table: Notification Preferences
        cursor.execute("""
        CREATE TABLE IF NOT EXISTS notification_preferences (
            patient_id TEXT PRIMARY KEY,
            reminders_enabled INTEGER DEFAULT 1,
            second_reminder_enabled INTEGER DEFAULT 1,
            second_reminder_delay_mins INTEGER DEFAULT 30,
            grace_period_mins INTEGER DEFAULT 45,
            low_stock_alerts_enabled INTEGER DEFAULT 1,
            caregiver_escalation_enabled INTEGER DEFAULT 1,
            voice_reminders_enabled INTEGER DEFAULT 1,
            preferred_language TEXT DEFAULT 'mr',
            delivery_channel TEXT DEFAULT 'in_app',
            updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
            FOREIGN KEY (patient_id) REFERENCES patient_profiles(id) ON DELETE CASCADE
        );
        """)

        # New Table: Escalation History
        cursor.execute("""
        CREATE TABLE IF NOT EXISTS escalation_history (
            id TEXT PRIMARY KEY,
            patient_id TEXT NOT NULL,
            dose_event_id TEXT,
            stage TEXT NOT NULL,
            target_recipient TEXT NOT NULL,
            details_json TEXT DEFAULT '{}',
            created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
            FOREIGN KEY (patient_id) REFERENCES patient_profiles(id) ON DELETE CASCADE
        );
        """)

        # New Table: Doctor Profiles (Healthcare Professionals)
        cursor.execute("""
        CREATE TABLE IF NOT EXISTS doctor_profiles (
            id TEXT PRIMARY KEY,
            user_id TEXT NOT NULL,
            doctor_name TEXT NOT NULL,
            specialization TEXT NOT NULL,
            license_number TEXT,
            clinic_hospital_name TEXT,
            phone TEXT,
            email TEXT,
            verified INTEGER DEFAULT 1,
            created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
            FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
        );
        """)

        # New Table: Doctor-Patient Relationships
        cursor.execute("""
        CREATE TABLE IF NOT EXISTS doctor_patient_relationships (
            id TEXT PRIMARY KEY,
            doctor_id TEXT NOT NULL,
            doctor_user_id TEXT NOT NULL,
            patient_id TEXT NOT NULL,
            status TEXT DEFAULT 'active',
            permissions_json TEXT DEFAULT '{"can_review_medications": true, "can_view_adherence": true, "can_view_symptoms": true, "can_view_safety_alerts": true}',
            connected_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
            FOREIGN KEY (patient_id) REFERENCES patient_profiles(id) ON DELETE CASCADE
        );
        """)

        # Add image provenance and verified product identity columns to medications
        med_img_cols = [
            ("image_url", "TEXT"),
            ("image_thumbnail_url", "TEXT"),
            ("image_provenance", "TEXT DEFAULT 'MediGuard Verified Drug Index'"),
            ("image_type", "TEXT DEFAULT 'product'"),
            ("image_source", "TEXT DEFAULT 'MediGuard Verified Drug Index'"),
            ("image_retrieved_at", "TEXT"),
            ("image_verification_status", "TEXT DEFAULT 'API_MATCHED'"),
            ("dosage_form", "TEXT DEFAULT 'Tablet'"),
            ("manufacturer", "TEXT"),
            ("medicine_identifier", "TEXT")
        ]
        for col_name, col_type in med_img_cols:
            try:
                cursor.execute(f"ALTER TABLE medications ADD COLUMN {col_name} {col_type}")
            except Exception:
                pass

        # Add reminder history columns to dose_events
        dose_alter_cols = [
            ("reminder_sent_at", "TEXT"),
            ("second_reminder_sent_at", "TEXT"),
            ("created_at", "TEXT"),
            ("updated_at", "TEXT")
        ]
        for col_name, col_type in dose_alter_cols:
            try:
                cursor.execute(f"ALTER TABLE dose_events ADD COLUMN {col_name} {col_type}")
            except Exception:
                pass

        # Add email and phone to users table
        user_alter_cols = [
            ("email", "TEXT"),
            ("phone", "TEXT")
        ]
        for col_name, col_type in user_alter_cols:
            try:
                cursor.execute(f"ALTER TABLE users ADD COLUMN {col_name} {col_type}")
            except Exception:
                pass

        # Add verification & audit columns to prescriptions table
        presc_alter_cols = [
            ("original_filename", "TEXT"),
            ("file_type", "TEXT"),
            ("normalized_ocr_text", "TEXT"),
            ("ocr_confidence", "REAL DEFAULT 0.95"),
            ("verification_status", "TEXT DEFAULT 'VERIFIED'")
        ]
        for col_name, col_type in presc_alter_cols:
            try:
                cursor.execute(f"ALTER TABLE prescriptions ADD COLUMN {col_name} {col_type}")
            except Exception:
                pass

        # New Table: Post-OCR Prescription Verification Audit History
        cursor.execute("""
        CREATE TABLE IF NOT EXISTS prescription_verifications (
            id TEXT PRIMARY KEY,
            prescription_id TEXT NOT NULL,
            patient_id TEXT NOT NULL,
            item_index INTEGER NOT NULL,
            raw_ocr_name TEXT,
            raw_ocr_strength TEXT,
            raw_ocr_text TEXT,
            normalized_name TEXT,
            normalized_strength TEXT,
            candidate_matches_json TEXT DEFAULT '[]',
            confidence REAL,
            confidence_factors_json TEXT DEFAULT '{}',
            verification_status TEXT NOT NULL,
            selected_brand_name TEXT,
            selected_generic_name TEXT,
            selected_strength TEXT,
            selected_dosage_form TEXT,
            verified_by TEXT DEFAULT 'patient',
            verification_method TEXT DEFAULT 'automated_and_human_review',
            source TEXT,
            created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
            updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
            FOREIGN KEY (prescription_id) REFERENCES prescriptions(id) ON DELETE CASCADE,
            FOREIGN KEY (patient_id) REFERENCES patient_profiles(id) ON DELETE CASCADE
        );
        """)

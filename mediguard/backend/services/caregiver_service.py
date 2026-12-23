from typing import Dict, Any, Optional, List
from backend.database import get_db
from backend.models.schemas import CaregiverDashboardResponse, RiskAlert, MedicationResponse
from backend.services.adherence_service import calculate_adherence
from backend.services.schedule_service import get_today_schedule

def get_caregiver_dashboard(patient_id: str) -> CaregiverDashboardResponse:
    with get_db() as conn:
        cursor = conn.cursor()

        # Get patient profile
        cursor.execute("SELECT name, age FROM patient_profiles WHERE id = ?", (patient_id,))
        patient = cursor.fetchone()
        if not patient:
            raise ValueError("Patient not found")

        # Get caregiver relationship and consent
        cursor.execute("""
        SELECT r.id as rel_id, r.caregiver_name, r.relationship, r.status,
               c.share_adherence_status, c.share_missed_dose_alerts,
               c.share_safety_alerts, c.share_full_records,
               COALESCE(c.share_stock_alerts, 1) as share_stock_alerts,
               COALESCE(c.share_symptom_alerts, 1) as share_symptom_alerts
        FROM caregiver_relationships r
        LEFT JOIN consents c ON c.relationship_id = r.id
        WHERE r.patient_id = ? AND r.status = 'active'
        LIMIT 1
        """, (patient_id,))
        rel = cursor.fetchone()

        if not rel:
            cursor.execute("SELECT status FROM caregiver_relationships WHERE patient_id = ? ORDER BY created_at DESC LIMIT 1", (patient_id,))
            any_rel = cursor.fetchone()
            rel_status = any_rel["status"] if any_rel else "none"

            return CaregiverDashboardResponse(
                patient_name=patient["name"],
                patient_age=patient["age"],
                relationship="Caregiver",
                can_view_adherence=False,
                can_view_missed_alerts=False,
                can_view_safety=False,
                can_view_full_records=False,
                can_view_stock=False,
                stock_warnings=[],
                can_view_symptoms=False,
                recent_symptoms=[],
                has_active_relationship=False,
                relationship_status=rel_status,
                notifications=[]
            )

        can_adherence = bool(rel["share_adherence_status"])
        can_missed = bool(rel["share_missed_dose_alerts"])
        can_safety = bool(rel["share_safety_alerts"])
        can_records = bool(rel["share_full_records"])
        can_stock = bool(rel["share_stock_alerts"])
        can_symptoms = bool(rel["share_symptom_alerts"])

        # Fetch notifications
        cursor.execute("""
        SELECT id, type, title, message, is_read, created_at, COALESCE(priority, 'NORMAL') as priority
        FROM notifications
        WHERE recipient_type = 'caregiver'
        ORDER BY created_at DESC
        LIMIT 10
        """)
        notifs = cursor.fetchall()

        today_adh = None
        weekly_adh = None
        period_summary = None
        missed_count = None
        active_safety = None
        meds = None
        stock_warns = None
        symptom_list = None

        if can_adherence:
            adh_stats = calculate_adherence(patient_id)
            today_adh = adh_stats.today_percentage
            weekly_adh = adh_stats.weekly_percentage

            today_sched = get_today_schedule(patient_id)
            
            def summarize_period(dose_list):
                if not dose_list:
                    return "No medication scheduled"
                if all(d.status == "TAKEN" for d in dose_list):
                    return "Completed"
                if any(d.status == "MISSED" for d in dose_list):
                    return "Missed"
                return "Not confirmed"

            period_summary = {
                "morning": summarize_period(today_sched.morning),
                "afternoon": summarize_period(today_sched.afternoon),
                "evening": summarize_period(today_sched.night)
            }

        if can_missed:
            adh_stats = calculate_adherence(patient_id)
            missed_count = adh_stats.missed_doses

        if can_safety:
            cursor.execute("""
            SELECT id, patient_id, risk_type, severity, title, description, recommendation, related_medications, status, created_at
            FROM risk_alerts
            WHERE patient_id = ? AND status = 'active'
            """, (patient_id,))
            alert_rows = cursor.fetchall()
            import json
            active_safety = [
                RiskAlert(
                    id=row["id"],
                    patient_id=row["patient_id"],
                    risk_type=row["risk_type"],
                    severity=row["severity"],
                    title=row["title"],
                    description=row["description"],
                    recommendation=row["recommendation"],
                    related_medications=json.loads(row["related_medications"] or "[]"),
                    status=row["status"],
                    created_at=row["created_at"]
                ) for row in alert_rows
            ]

        if can_records:
            cursor.execute("SELECT * FROM medications WHERE patient_id = ?", (patient_id,))
            med_rows = cursor.fetchall()
            meds = [MedicationResponse(**row) for row in med_rows]

        if can_stock:
            from backend.services.stock_service import get_patient_inventory
            inventory = get_patient_inventory(patient_id)
            stock_warns = [item.model_dump() for item in inventory]

        if can_symptoms:
            from backend.services.symptom_service import get_symptom_history
            symptoms = get_symptom_history(patient_id)
            symptom_list = [s.model_dump() for s in symptoms[:5]]

        return CaregiverDashboardResponse(
            patient_name=patient["name"],
            patient_age=patient["age"],
            relationship=rel["relationship"],
            can_view_adherence=can_adherence,
            today_adherence=today_adh,
            weekly_adherence=weekly_adh,
            period_summary=period_summary,
            can_view_missed_alerts=can_missed,
            missed_doses_count=missed_count,
            can_view_safety=can_safety,
            active_safety_alerts=active_safety,
            can_view_full_records=can_records,
            medications=meds,
            can_view_stock=can_stock,
            stock_warnings=stock_warns,
            can_view_symptoms=can_symptoms,
            recent_symptoms=symptom_list,
            has_active_relationship=True,
            relationship_status="active",
            notifications=notifs
        )


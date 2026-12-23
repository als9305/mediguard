"""
MediGuard AI - Automated End-to-End Test Suite
Tests:
1. Medication CRUD & Auto-scheduling
2. Adherence Engine & Formula Verification
3. Deterministic Safety Engine (Interactions, Allergies, Duplicate Therapy, Complexity)
4. Caregiver Consent Enforcement & Dashboard
5. Voice Assistant Intents (MR, HI, EN) & Medical Safety Guardrails
6. Prescription Extraction & Change Detection
7. Demo Simulation & Reset
"""

import sys
import os
from pathlib import Path

# Add project root to sys.path
sys.path.insert(0, str(Path(__file__).resolve().parent.parent))

import unittest
import json
from fastapi.testclient import TestClient

# Ensure UTF-8 output
sys.stdout.reconfigure(encoding='utf-8')

# The existing regression suite intentionally exercises the seeded showcase account.
os.environ["APP_MODE"] = "demo"

from backend.main import app
from backend.config import settings

# Keep the regression suite on seeded showcase data if settings were initialized
# before this module set APP_MODE.
settings.APP_MODE = "demo"

from backend.database import init_db
from backend.data.seed import seed_database, reset_demo_data
from backend.safety.engine import safety_engine

class TestMediGuardAI(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        init_db()
        seed_database()
        cls.client = TestClient(app)

    def setUp(self):
        reset_demo_data()

    def test_01_health_and_root(self):
        res = self.client.get("/")
        self.assertEqual(res.status_code, 200)
        self.assertEqual(res.json()["app"], "MediGuard AI")

        health = self.client.get("/api/health")
        self.assertEqual(health.status_code, 200)
        self.assertEqual(health.json()["status"], "ok")

    def test_02_patient_profile(self):
        res = self.client.get("/api/patient/profile")
        self.assertEqual(res.status_code, 200)
        data = res.json()
        self.assertEqual(data["name"], "Mrs. Sharma")
        self.assertEqual(data["age"], 67)
        self.assertEqual(data["preferred_language"], "mr")
        self.assertTrue(data["senior_mode"])
        self.assertIn("Sulfa", data["allergies"])

    def test_03_medications_list_and_add(self):
        # 1. List seeded meds
        res = self.client.get("/api/medications")
        self.assertEqual(res.status_code, 200)
        meds = res.json()
        self.assertGreaterEqual(len(meds), 3)
        med_names = [m["generic_name"] for m in meds]
        self.assertIn("Metformin", med_names)
        self.assertIn("Amlodipine", med_names)
        self.assertIn("Atorvastatin", med_names)

        # 2. Add new medication (e.g. Paracetamol)
        new_med = {
            "generic_name": "Paracetamol",
            "brand_name": "Dolo",
            "strength": "650 mg",
            "dosage": "1 tablet",
            "frequency": "once_daily",
            "timing": "afternoon",
            "instructions": "after_meal",
            "purpose": "Mild pain relief",
            "status": "active"
        }
        add_res = self.client.post("/api/medications", json=new_med)
        self.assertEqual(add_res.status_code, 200)
        self.assertEqual(add_res.json()["generic_name"], "Paracetamol")

        # 3. Check explanation
        explain_res = self.client.get(f"/api/medications/{meds[0]['id']}/explain?lang=mr")
        self.assertEqual(explain_res.status_code, 200)
        exp_data = explain_res.json()
        self.assertTrue(bool(exp_data["why"]))
        self.assertTrue(bool(exp_data["when"]))
        self.assertTrue(bool(exp_data["how"]))

        tamil_explanation = self.client.get(
            f"/api/medications/{meds[0]['id']}/explain?lang=ta"
        )
        self.assertEqual(tamil_explanation.status_code, 200)
        tamil_data = tamil_explanation.json()
        self.assertEqual(tamil_data["language"], "ta")
        self.assertRegex(tamil_data["why"], "[\u0B80-\u0BFF]")

        fallback_tamil_explanation = self.client.get(
            f"/api/medications/{add_res.json()['id']}/explain?lang=ta"
        )
        self.assertEqual(fallback_tamil_explanation.status_code, 200)
        self.assertEqual(fallback_tamil_explanation.json()["language"], "ta")
        self.assertRegex(fallback_tamil_explanation.json()["why"], "[\u0B80-\u0BFF]")

    def test_04_today_schedule_and_dose_confirmation(self):
        # 1. Fetch today's schedule
        sched_res = self.client.get("/api/schedule/today")
        self.assertEqual(sched_res.status_code, 200)
        sched = sched_res.json()
        self.assertIsNotNone(sched["next_dose"])
        
        target_dose = sched["next_dose"]
        dose_id = target_dose["id"]

        # 2. Confirm dose (One-tap "I Took It")
        take_res = self.client.post(f"/api/doses/{dose_id}/take", json={"recorded_by": "patient"})
        self.assertEqual(take_res.status_code, 200)
        self.assertTrue(take_res.json()["success"])
        self.assertEqual(take_res.json()["message"], "Medication recorded successfully.")

        # 3. Verify schedule updated
        sched_after = self.client.get("/api/schedule/today").json()
        updated_dose = next(d for d in (sched_after["morning"] + sched_after["night"]) if d["id"] == dose_id)
        self.assertEqual(updated_dose["status"], "TAKEN")

    def test_05_adherence_engine_and_pattern_detection(self):
        res = self.client.get("/api/adherence")
        self.assertEqual(res.status_code, 200)
        adh = res.json()

        # Check real math
        self.assertGreater(adh["expected_doses"], 0)
        self.assertGreater(adh["taken_doses"], 0)
        self.assertGreater(adh["weekly_percentage"], 50.0)

        # Pattern detection: Evening missed medicines
        self.assertIsNotNone(adh["pattern_insight"])
        self.assertIn("evening", adh["pattern_insight"].lower())
        self.assertIn("reminder", adh["pattern_action"].lower())

    def test_06_deterministic_safety_engine(self):
        res = self.client.get("/api/safety/alerts")
        self.assertEqual(res.status_code, 200)
        analysis = res.json()

        self.assertEqual(analysis["allergy_screening_status"], "completed")
        self.assertEqual(analysis["duplicate_therapy_status"], "completed")
        self.assertEqual(analysis["interaction_screening_status"], "completed")
        self.assertIn("MediGuard AI provides medication organization", analysis["disclaimer"])
        self.assertIsNotNone(analysis["complexity"])
        self.assertGreater(analysis["complexity"]["score"], 0)

        # Test interaction rule directly: Amlodipine + Simvastatin
        test_meds = [
            {"generic_name": "Amlodipine"},
            {"generic_name": "Simvastatin"}
        ]
        alerts = safety_engine.check_drug_interactions(test_meds)
        self.assertGreater(len(alerts), 0)
        self.assertIn("simvastatin", alerts[0]["title"].lower())

        # Test duplicate therapy: Atorvastatin + Rosuvastatin
        dup_meds = [
            {"generic_name": "Atorvastatin"},
            {"generic_name": "Rosuvastatin"}
        ]
        dup_alerts = safety_engine.check_duplicate_therapy(dup_meds)
        self.assertGreater(len(dup_alerts), 0)
        self.assertIn("duplicate therapy", dup_alerts[0]["title"].lower())

        # Test allergy check: Patient allergic to Sulfa + Gliclazide
        allergy_alerts = safety_engine.check_allergy_conflicts([{"generic_name": "Gliclazide"}], ["Sulfa"])
        self.assertGreater(len(allergy_alerts), 0)
        self.assertIn("allergy", allergy_alerts[0]["title"].lower())

    def test_07_caregiver_consent_and_dashboard(self):
        # 1. Fetch caregiver dashboard
        res = self.client.get("/api/caregiver/dashboard")
        self.assertEqual(res.status_code, 200)
        dash = res.json()
        self.assertEqual(dash["patient_name"], "Mrs. Sharma")
        self.assertTrue(dash["can_view_adherence"])
        self.assertTrue(dash["can_view_missed_alerts"])
        self.assertTrue(dash["can_view_safety"])
        self.assertFalse(dash["can_view_full_records"]) # Full records false by default

        # Period summary
        self.assertIn("morning", dash["period_summary"])
        self.assertIn("evening", dash["period_summary"])

        # 2. Update consent: Revoke safety alerts
        rels = self.client.get("/api/caregiver/relationships").json()
        rel_id = rels[0]["id"]
        
        update_res = self.client.post("/api/caregiver/consent", json={
            "relationship_id": rel_id,
            "share_adherence_status": True,
            "share_missed_dose_alerts": True,
            "share_safety_alerts": False,
            "share_full_records": False
        })
        self.assertEqual(update_res.status_code, 200)

        # 3. Verify caregiver dashboard honors revoked safety consent
        dash_updated = self.client.get("/api/caregiver/dashboard").json()
        self.assertFalse(dash_updated["can_view_safety"])
        self.assertIsNone(dash_updated["active_safety_alerts"])

    def test_08_voice_assistant_multilingual_and_guardrails(self):
        # 1. Marathi query: Next medicine
        mr_res = self.client.post("/api/assistant/query", json={
            "query": "माझी पुढची औषध कोणती?",
            "language": "mr"
        })
        self.assertEqual(mr_res.status_code, 200)
        mr_data = mr_res.json()
        self.assertEqual(mr_data["intent"], "NEXT_MEDICINE")
        self.assertIn("पुढील औषध", mr_data["response_text"])

        # 2. Voice confirmation: "मी औषध घेतले."
        confirm_res = self.client.post("/api/assistant/query", json={
            "query": "मी औषध घेतले.",
            "language": "mr"
        })
        self.assertEqual(confirm_res.status_code, 200)
        self.assertEqual(confirm_res.json()["intent"], "CONFIRM_DOSE")
        self.assertEqual(confirm_res.json()["action_taken"], "dose_confirmed")

        # 3. Medical Safety Guardrail: User asks to change / double dose
        unsafe_res = self.client.post("/api/assistant/query", json={
            "query": "Can I take two tablets?",
            "language": "en"
        })
        self.assertEqual(unsafe_res.status_code, 200)
        unsafe_data = unsafe_res.json()
        self.assertEqual(unsafe_data["intent"], "DOSE_CHANGE_UNSAFE")
        self.assertIn("determine", unsafe_data["response_text"].lower())
        self.assertIn("dose change", unsafe_data["response_text"].lower())


    def test_09_prescription_ocr_and_change_detection(self):
        # Extract modified sample prescription
        res = self.client.post("/api/prescription/extract", data={"demo_variant": "modified"})
        self.assertEqual(res.status_code, 200)
        data = res.json()
        self.assertTrue(data["verification_required"])
        self.assertGreater(len(data["extracted_items"]), 0)

        # Verify prescription change detected
        changes = data["changes_detected"]
        has_freq_change = any(c["change_type"] == "frequency_changed" for c in changes)
        has_new_med = any(c["change_type"] == "new_medicine" for c in changes)
        self.assertTrue(has_freq_change or has_new_med)

    def test_10_demo_simulation_controls(self):
        # Simulate missed dose
        sim_res = self.client.post("/api/demo/simulate", json={"action": "simulate_missed_dose"})
        self.assertEqual(sim_res.status_code, 200)
        self.assertTrue(sim_res.json()["success"])

        # Verify caregiver received missed dose notification
        dash = self.client.get("/api/caregiver/dashboard").json()
        self.assertTrue(any("missed" in n["title"].lower() or "evening" in n["message"].lower() for n in dash["notifications"]))

        # Reset demo
        reset_res = self.client.post("/api/demo/simulate", json={"action": "reset_demo"})
        self.assertEqual(reset_res.status_code, 200)
        self.assertTrue(reset_res.json()["success"])

    def test_11_risk_score_calculation(self):
        res = self.client.get("/api/risk-score")
        self.assertEqual(res.status_code, 200)
        data = res.json()

        self.assertIn("score", data)
        self.assertGreaterEqual(data["score"], 0)
        self.assertLessEqual(data["score"], 100)
        self.assertIn("label", data)
        self.assertIn(data["label"], ["LOW COMPLEXITY", "MODERATE RISK", "HIGH RISK", "VERY HIGH RISK"])
        self.assertIn("deductions", data)
        self.assertIsInstance(data["deductions"], list)
        self.assertIn("reasons", data)
        self.assertIn("disclaimer", data)
        self.assertIn("deterministic", data["disclaimer"].lower())

    def test_12_adaptive_reminder_intelligence(self):
        # 1. Fetch intelligence
        res = self.client.get("/api/reminders/intelligence")
        self.assertEqual(res.status_code, 200)
        data = res.json()
        self.assertIn("morning_adherence", data)
        self.assertIn("evening_adherence", data)
        self.assertIn("evening_lapse_pattern", data)
        self.assertIn("recommended_action", data)

        # 2. Save custom preferences
        pref_payload = {
            "patient_id": "patient_sharma_001",
            "preferred_evening_time": "20:00",
            "grace_period_minutes": 30,
            "notification_sound": "gentle_chime"
        }
        pref_res = self.client.post("/api/reminders/preferences", json=pref_payload)
        self.assertEqual(pref_res.status_code, 200)
        self.assertTrue(pref_res.json()["success"])

        # 3. Verify preferences reflected in intelligence
        updated_intel = self.client.get("/api/reminders/intelligence").json()
        self.assertEqual(updated_intel["preferred_time"], "20:00")
        self.assertEqual(updated_intel["grace_period_minutes"], 30)

    def test_13_prescription_timeline(self):
        # 1. Fetch timeline
        res = self.client.get("/api/prescriptions/timeline")
        self.assertEqual(res.status_code, 200)
        data = res.json()
        self.assertIn("versions", data)
        self.assertGreaterEqual(len(data["versions"]), 2)

        # Verify version 1 is applied, version 2 is draft
        v1 = next((v for v in data["versions"] if v["version"] == 1), None)
        self.assertIsNotNone(v1)
        self.assertEqual(v1["status"], "applied")

        v2 = next((v for v in data["versions"] if v["version"] == 2), None)
        self.assertIsNotNone(v2)
        self.assertIn("detected_changes", v2)

        # 2. Apply draft version with human verification guardrail
        apply_res = self.client.post(f"/api/prescriptions/timeline/{v2['id']}/apply")
        self.assertEqual(apply_res.status_code, 200)
        self.assertTrue(apply_res.json()["success"])

        # 3. Verify timeline reflects applied status
        updated_timeline = self.client.get("/api/prescriptions/timeline").json()
        v2_after = next(v for v in updated_timeline["versions"] if v["id"] == v2["id"])
        self.assertEqual(v2_after["status"], "applied")

    def test_14_professional_review_lifecycle(self):
        # 1. Create a professional review request
        req_payload = {
            "patient_id": "patient_sharma_001",
            "category": "Drug Interaction",
            "priority": "Urgent",
            "concern_description": "Possible dizziness when taking Amlodipine in morning."
        }
        create_res = self.client.post("/api/professional-review", json=req_payload)
        self.assertEqual(create_res.status_code, 200)
        created = create_res.json()
        self.assertEqual(created["status"], "PENDING REVIEW")
        review_id = created["id"]

        # 2. List reviews
        list_res = self.client.get("/api/professional-review")
        self.assertEqual(list_res.status_code, 200)
        reviews = list_res.json()
        self.assertTrue(any(r["id"] == review_id for r in reviews))

        # 3. Update status (e.g. physician reviews)
        status_res = self.client.post(f"/api/professional-review/{review_id}/status", json={
            "status": "UNDER REVIEW",
            "reviewer_notes": "Dr. Joshi has opened the inquiry and scheduled blood pressure check."
        })
        self.assertEqual(status_res.status_code, 200)
        updated = status_res.json()
        self.assertEqual(updated["status"], "UNDER REVIEW")
        self.assertIn("Dr. Joshi", updated["reviewer_notes"])

    def test_15_emergency_medication_card(self):
        res = self.client.get("/api/medication-card")
        self.assertEqual(res.status_code, 200)
        card = res.json()

        self.assertEqual(card["patient_name"], "Mrs. Sharma")
        self.assertEqual(card["age"], 67)
        self.assertIn("Sulfa", card["allergies"])
        self.assertGreater(len(card["active_medications"]), 0)
        self.assertGreater(len(card["emergency_contacts"]), 0)
        self.assertEqual(card["emergency_contacts"][0]["name"], "Rahul Sharma")
        self.assertIn("disclaimer", card)

    def test_16_privacy_consent_and_revocation(self):
        # 1. Get privacy consent & audit history
        res = self.client.get("/api/privacy/consent")
        self.assertEqual(res.status_code, 200)
        consent = res.json()
        self.assertIn("caregivers", consent)
        self.assertIn("audit_trail", consent)

        cg = consent["caregivers"][0]
        caregiver_id = cg["caregiver_id"]

        # 2. Update consent settings
        update_res = self.client.put("/api/privacy/consent", json={
            "caregiver_id": caregiver_id,
            "permissions": {
                "share_adherence_status": True,
                "share_missed_dose_alerts": False,
                "share_safety_alerts": False,
                "share_full_records": False
            }
        })
        self.assertEqual(update_res.status_code, 200)
        self.assertTrue(update_res.json()["success"])

        # 3. Revoke caregiver access completely
        revoke_res = self.client.post("/api/privacy/revoke", json={"caregiver_id": caregiver_id})
        self.assertEqual(revoke_res.status_code, 200)
        self.assertTrue(revoke_res.json()["success"])

        # 4. Verify caregiver dashboard denies access
        dash_res = self.client.get("/api/caregiver/dashboard")
        dash = dash_res.json()
        self.assertFalse(dash["has_active_relationship"])
        self.assertEqual(dash["relationship_status"], "revoked")

        # 5. Verify audit trail logged revocation
        consent_after = self.client.get("/api/privacy/consent").json()
        revoked_cg = next(c for c in consent_after["caregivers"] if c["caregiver_id"] == caregiver_id)
        self.assertEqual(revoked_cg["status"], "revoked")
        self.assertTrue(any(e["action"] == "caregiver_revoked" for e in consent_after["audit_trail"]))

    def test_17_authentication_and_roles(self):
        # 1. Valid login for Mrs. Sharma (patient)
        login_res = self.client.post("/api/auth/login", json={
            "username": "mrs_sharma",
            "password": "Sharma@2026"
        })
        self.assertEqual(login_res.status_code, 200)
        data = login_res.json()
        self.assertIn("access_token", data)
        self.assertEqual(data["user"]["role"], "patient")
        self.assertEqual(data["user"]["patient_id"], "patient_sharma_001")
        token = data["access_token"]

        # 2. Invalid login
        bad_login = self.client.post("/api/auth/login", json={
            "username": "mrs_sharma",
            "password": "WrongPassword!999"
        })
        self.assertEqual(bad_login.status_code, 401)

        # 3. Session info
        me_res = self.client.get("/api/auth/me", headers={"Authorization": f"Bearer {token}"})
        self.assertEqual(me_res.status_code, 200)
        self.assertEqual(me_res.json()["username"], "mrs_sharma")

        # 4. Logout
        logout_res = self.client.post(
            "/api/auth/logout",
            headers={"Authorization": f"Bearer {token}"},
        )
        self.assertEqual(logout_res.status_code, 200)

    def test_18_caregiver_server_side_rbac_403(self):
        # 1. By default, share_full_records is false for caregiver -> must return 403 Forbidden
        cg_meds_res = self.client.get("/api/caregiver/medications")
        self.assertEqual(cg_meds_res.status_code, 403)
        self.assertIn("consent is required", cg_meds_res.json()["detail"].lower())

        # 2. Grant full records consent
        rels = self.client.get("/api/caregiver/relationships").json()
        rel_id = rels[0]["id"]
        update_res = self.client.post("/api/caregiver/consent", json={
            "relationship_id": rel_id,
            "share_adherence_status": True,
            "share_missed_dose_alerts": True,
            "share_safety_alerts": True,
            "share_full_records": True
        })
        self.assertEqual(update_res.status_code, 200)

        # 3. Now caregiver can view full medication list
        permitted_res = self.client.get("/api/caregiver/medications")
        self.assertEqual(permitted_res.status_code, 200)
        meds = permitted_res.json()
        self.assertGreaterEqual(len(meds), 3)

    def test_19_clinical_reports_summary(self):
        res = self.client.get("/api/reports/summary")
        self.assertEqual(res.status_code, 200)
        rep = res.json()

        self.assertEqual(rep["patient_name"], "Mrs. Sharma")
        self.assertEqual(rep["age"], 67)
        self.assertIn("Sulfa", rep["allergies"])
        self.assertGreater(len(rep["active_medications"]), 0)
        self.assertGreater(rep["adherence_7day"], 0.0)
        self.assertIn("regimen_complexity", rep)
        self.assertIn("safety_summary", rep)
        self.assertIn("disclaimer", rep)
        self.assertIn("not constitute a medical diagnosis", rep["disclaimer"].lower())

    def test_20_audit_trail_and_event_logging(self):
        # Fetch audit events
        res = self.client.get("/api/audit/logs")
        self.assertEqual(res.status_code, 200)
        logs = res.json()
        self.assertIsInstance(logs, list)
        self.assertGreater(len(logs), 0)
        
        event_types = [l["event_type"] for l in logs]
        self.assertTrue(any("CONSENT" in et or "PRESCRIPTION" in et or "LOGIN" in et or "REPORT" in et for et in event_types))

    def test_21_notification_center_lifecycle(self):
        # 1. Fetch notifications
        res = self.client.get("/api/notifications")
        self.assertEqual(res.status_code, 200)
        notifs = res.json()
        self.assertGreater(len(notifs), 0)
        self.assertIn("priority", notifs[0])

        # 2. Mark specific notification as read
        notif_id = notifs[0]["id"]
        read_res = self.client.post(f"/api/notifications/{notif_id}/read")
        self.assertEqual(read_res.status_code, 200)
        self.assertTrue(read_res.json()["success"])

        # 3. Mark all read
        all_read_res = self.client.post("/api/notifications/mark-all-read")
        self.assertEqual(all_read_res.status_code, 200)
        self.assertTrue(all_read_res.json()["success"])

    def test_22_medication_provenance_and_state_machine(self):
        # 1. Verify structured provenance
        meds_res = self.client.get("/api/medications")
        self.assertEqual(meds_res.status_code, 200)
        first_med = meds_res.json()[0]
        self.assertIn("source", first_med)
        self.assertEqual(first_med["source"], "VERIFIED_PRESCRIPTION")
        self.assertEqual(first_med["verification_status"], "verified")
        self.assertIn("strength_unit", first_med)

        # 2. Verify dose acknowledge and snooze state transitions
        sched = self.client.get("/api/schedule/today").json()
        target_dose = sched["next_dose"]
        if target_dose:
            dose_id = target_dose["id"]
            # Acknowledge
            ack_res = self.client.post(f"/api/doses/{dose_id}/acknowledge")
            self.assertEqual(ack_res.status_code, 200)
            self.assertTrue(ack_res.json()["success"])

            # Snooze
            snooze_res = self.client.post(f"/api/doses/{dose_id}/snooze?minutes=15")
            self.assertEqual(snooze_res.status_code, 200)
            self.assertTrue(snooze_res.json()["success"])

    def test_23_stock_calculation_and_dose_reduction(self):
        # 1. Fetch initial inventory
        inv_res = self.client.get("/api/inventory")
        self.assertEqual(inv_res.status_code, 200)
        items = inv_res.json()
        self.assertGreaterEqual(len(items), 3)

        met = next(i for i in items if "Metformin" in i["medicine_name"])
        init_qty = met["current_quantity"]
        daily_c = met["estimated_daily_consumption"]
        self.assertEqual(met["estimated_days_remaining"], round(init_qty / daily_c, 1))

        # 2. Confirm dose reduces stock
        sched = self.client.get("/api/schedule/today").json()
        all_doses = sched.get("morning", []) + sched.get("afternoon", []) + sched.get("night", [])
        met_dose = next((d for d in all_doses if "Metformin" in (d.get("medicine_name") or "") or "Metformin" in (d.get("generic_name") or "") or "Glycomet" in (d.get("brand_name") or "")), None)
        target_dose = met_dose or sched.get("next_dose")
        if target_dose:
            dose_id = target_dose["id"]
            take_res = self.client.post(f"/api/doses/{dose_id}/take", json={"recorded_by": "patient"})
            self.assertEqual(take_res.status_code, 200)

            # Check stock was reduced by 1
            inv_after = self.client.get("/api/inventory").json()
            met_after = next(i for i in inv_after if "Metformin" in i["medicine_name"])
            self.assertEqual(met_after["current_quantity"], init_qty - 1.0)

        # 3. Manual stock adjustment to low threshold (< 5 days)
        adj_res = self.client.post(f"/api/inventory/{met['medication_id']}/adjust", json={
            "new_quantity": 6.0,
            "reason": "Test low stock threshold"
        })
        self.assertEqual(adj_res.status_code, 200)
        self.assertEqual(adj_res.json()["status"], "LOW_STOCK")


        # Verify low stock notification generated
        notifs = self.client.get("/api/notifications").json()
        self.assertTrue(any(n["notification_type"] == "LOW_MEDICINE_STOCK" for n in notifs))

        # 4. Refill workflow
        refill_res = self.client.post(f"/api/inventory/{met['medication_id']}/refill", json={
            "added_quantity": 20.0,
            "notes": "Purchased 20 tablets from pharmacy"
        })
        self.assertEqual(refill_res.status_code, 200)
        self.assertEqual(refill_res.json()["new_quantity"], 26.0)
        self.assertEqual(refill_res.json()["status"], "HEALTHY")

        # 5. Check inventory logs
        logs_res = self.client.get("/api/inventory/logs")
        self.assertEqual(logs_res.status_code, 200)
        actions = [l["action"] for l in logs_res.json()]
        self.assertIn("REFILL", actions)
        self.assertIn("MANUAL_ADJUSTMENT", actions)

    def test_24_symptom_reporting_and_repeated_detection(self):
        # 1. Report mild symptom
        report1 = {
            "symptom": "Headache",
            "severity": "mild",
            "related_medication_id": "med_metformin_500",
            "relation_to_timing": "1 hour after morning dose",
            "notes": "Mild throbbing headache"
        }
        res1 = self.client.post("/api/symptoms", json=report1)
        self.assertEqual(res1.status_code, 200)
        data1 = res1.json()
        self.assertEqual(data1["symptom"], "Headache")
        self.assertIn("not provide medical diagnoses", data1["safe_information"])

        # 2. Report same symptom a 2nd time to trigger repeat detection
        report2 = {
            "symptom": "Headache",
            "severity": "moderate",
            "related_medication_id": "med_metformin_500",
            "relation_to_timing": "1 hour after evening dose",
            "notes": "Recurring headache"
        }
        res2 = self.client.post("/api/symptoms", json=report2)
        self.assertEqual(res2.status_code, 200)
        data2 = res2.json()
        self.assertTrue(data2["is_repeated"])
        self.assertGreaterEqual(data2["repeat_count"], 2)

        # 3. Report severe symptom with chest pain to verify urgent guidance
        report_severe = {
            "symptom": "Dizziness",
            "severity": "severe",
            "notes": "Severe dizziness with chest pain"
        }
        res_sev = self.client.post("/api/symptoms", json=report_severe)
        self.assertEqual(res_sev.status_code, 200)
        data_sev = res_sev.json()
        self.assertIsNotNone(data_sev["urgent_care_guidance"])
        self.assertIn("emergency", data_sev["urgent_care_guidance"].lower())

        # 4. Check summary
        sum_res = self.client.get("/api/symptoms/summary")
        self.assertEqual(sum_res.status_code, 200)
        self.assertTrue(sum_res.json()["has_repeated_symptoms"])

    def test_25_intelligent_escalation_and_repeated_missed_doses(self):
        # 1. Check escalation rules
        rules_res = self.client.get("/api/escalation/rules")
        self.assertEqual(rules_res.status_code, 200)
        self.assertEqual(rules_res.json()["caregiver_escalation_consecutive_misses"], 2)

        # 2. Simulate missed dose
        sim_res = self.client.post("/api/demo/simulate", json={"action": "simulate_missed_dose"})
        self.assertEqual(sim_res.status_code, 200)
        self.assertTrue(sim_res.json()["success"])

        # 3. Simulate repeated missed dose
        sim_repeat = self.client.post("/api/demo/simulate", json={"action": "simulate_repeated_missed_dose"})
        self.assertEqual(sim_repeat.status_code, 200)
        self.assertTrue(sim_repeat.json()["success"])

        # 4. Check escalation history
        hist_res = self.client.get("/api/escalation/history")
        self.assertEqual(hist_res.status_code, 200)
        self.assertGreater(len(hist_res.json()), 0)

    def test_26_granular_caregiver_consent_enforcement(self):
        # 1. Fetch relationships
        rels = self.client.get("/api/caregiver/relationships").json()
        self.assertGreater(len(rels), 0)
        rel_id = rels[0]["id"]

        # 2. Revoke stock and symptom alerts
        consent_update = {
            "relationship_id": rel_id,
            "share_adherence_status": True,
            "share_missed_dose_alerts": True,
            "share_safety_alerts": True,
            "share_full_records": False,
            "share_stock_alerts": False,
            "share_symptom_alerts": False
        }
        up_res = self.client.post("/api/caregiver/consent", json=consent_update)
        self.assertEqual(up_res.status_code, 200)

        # 3. Verify caregiver dashboard conceals stock and symptoms
        cg_dash = self.client.get("/api/caregiver/dashboard").json()
        self.assertFalse(cg_dash["can_view_stock"])
        self.assertIsNone(cg_dash["stock_warnings"])
        self.assertFalse(cg_dash["can_view_symptoms"])
        self.assertIsNone(cg_dash["recent_symptoms"])

        # 4. Re-grant consent
        consent_update["share_stock_alerts"] = True
        consent_update["share_symptom_alerts"] = True
        self.client.post("/api/caregiver/consent", json=consent_update)

        cg_dash2 = self.client.get("/api/caregiver/dashboard").json()
        self.assertTrue(cg_dash2["can_view_stock"])
        self.assertIsNotNone(cg_dash2["stock_warnings"])
        self.assertTrue(cg_dash2["can_view_symptoms"])
        self.assertIsNotNone(cg_dash2["recent_symptoms"])

    def test_27_notification_preferences(self):
        # 1. Fetch preferences
        pref_res = self.client.get("/api/preferences/notifications")
        self.assertEqual(pref_res.status_code, 200)
        prefs = pref_res.json()
        self.assertTrue(prefs["reminders_enabled"])
        self.assertEqual(prefs["grace_period_mins"], 45)

        # 2. Update preferences
        update_res = self.client.post("/api/preferences/notifications", json={
            "grace_period_mins": 60,
            "second_reminder_delay_mins": 35
        })
        self.assertEqual(update_res.status_code, 200)
        updated = update_res.json()
        self.assertEqual(updated["grace_period_mins"], 60)
        self.assertEqual(updated["second_reminder_delay_mins"], 35)

    def test_28_voice_symptom_reporting(self):
        # Test voice input "I am feeling dizzy"
        voice_res = self.client.post("/api/assistant/query", json={
            "query": "I am feeling dizzy",
            "language": "en"
        })
        self.assertEqual(voice_res.status_code, 200)
        vdata = voice_res.json()
        self.assertEqual(vdata["intent"], "SYMPTOM_REPORT")
        self.assertEqual(vdata["action_taken"], "symptom_logged")
        self.assertIn("Dizziness", vdata["response_text"])

        # Check symptom was saved in database
        symp_history = self.client.get("/api/symptoms").json()
        self.assertTrue(any(s["symptom"] == "Dizziness" for s in symp_history))

    def test_29_multi_role_auth_and_registration(self):
        # 1. Register new Doctor
        doc_reg = {
            "username": "dr_kapoor_test",
            "password": "KapoorPassword@2026",
            "role": "doctor",
            "full_name": "Dr. Sunita Kapoor",
            "email": "dr.kapoor@gmail.com",
            "phone": "+91 98111 22334",
            "specialization": "Endocrinology",
            "license_number": "MCI-2018-77441",
            "clinic_hospital_name": "Metro Endocrine Care",
            "patient_id": "patient_sharma_001"
        }
        res_doc = self.client.post("/api/auth/register", json=doc_reg)
        self.assertEqual(res_doc.status_code, 200)
        doc_data = res_doc.json()
        self.assertEqual(doc_data["user"]["role"], "doctor")
        self.assertEqual(doc_data["user"]["full_name"], "Dr. Sunita Kapoor")
        self.assertTrue(doc_data["access_token"].startswith("token_mediguard_"))

        # 2. Register new Caregiver
        cg_reg = {
            "username": "priya_sharma_test",
            "password": "PriyaPassword@2026",
            "role": "caregiver",
            "full_name": "Priya Sharma",
            "email": "priya.sharma@gmail.com",
            "phone": "+91 98222 33445",
            "relationship_to_patient": "Daughter",
            "patient_id": "patient_sharma_001"
        }
        res_cg = self.client.post("/api/auth/register", json=cg_reg)
        self.assertEqual(res_cg.status_code, 200)
        cg_data = res_cg.json()
        self.assertEqual(cg_data["user"]["role"], "caregiver")

        # 3. Duplicate username should return 400
        res_dup = self.client.post("/api/auth/register", json=doc_reg)
        self.assertEqual(res_dup.status_code, 400)
        self.assertIn("already registered", res_dup.json()["detail"].lower())

        patient_reg = {
            "username": "new.patient.test@gmail.com",
            "password": "PatientPass123",
            "role": "patient",
            "full_name": "New Patient Test",
            "email": "new.patient.test@gmail.com",
            "age": 42,
        }
        patient_res = self.client.post("/api/auth/register", json=patient_reg)
        self.assertEqual(patient_res.status_code, 200)
        patient_data = patient_res.json()
        patient_id = patient_data["user"]["patient_id"]
        headers = {"Authorization": f"Bearer {patient_data['access_token']}"}

        previous_mode = settings.APP_MODE
        settings.APP_MODE = "real"
        try:
            self.assertEqual(self.client.get("/api/patient/profile", headers=headers).json()["id"], patient_id)
            self.assertEqual(self.client.get("/api/medications", headers=headers).json(), [])
            self.assertEqual(self.client.get("/api/medications").status_code, 401)
            self.assertEqual(self.client.get("/api/doctor/dashboard").status_code, 401)
            self.assertEqual(self.client.get("/api/doctor/dashboard", headers=headers).status_code, 403)
            self.assertEqual(self.client.post("/api/auth/login", json={
                "username": patient_reg["email"],
                "password": patient_reg["password"],
            }).status_code, 200)

            doctor_headers = {"Authorization": f"Bearer {doc_data['access_token']}"}
            doctor_dashboard = self.client.get("/api/doctor/dashboard", headers=doctor_headers)
            self.assertEqual(doctor_dashboard.status_code, 200, doctor_dashboard.text)
            self.assertEqual(doctor_dashboard.json()["patients"], [])

            applied = self.client.post("/api/prescription/apply", headers=headers, json={
                "doctor_name": "Prescribing Clinician",
                "clinic_name": "Local Clinic",
                "items": [{
                    "medicine_name": "Glycomet 500",
                    "brand_name": "Glycomet 500",
                    "generic_name": "Metformin",
                    "strength": "500 mg",
                    "dose": "1 tablet",
                    "frequency": "once_daily",
                    "timing": "morning",
                    "instructions": "after_meal",
                }],
            })
            self.assertEqual(applied.status_code, 200, applied.text)
            new_med = self.client.get("/api/medications", headers=headers).json()[0]
            self.assertTrue(new_med["image_url"].startswith("data:image/svg+xml"))
            self.assertEqual(new_med["patient_id"], patient_id)
        finally:
            settings.APP_MODE = previous_mode

        short_password = {**cg_reg, "username": "short_password_test", "email": "short.password@gmail.com", "password": "pass123"}
        self.assertEqual(self.client.post("/api/auth/register", json=short_password).status_code, 422)

        non_gmail = {**cg_reg, "username": "non_gmail_test", "email": "person@example.com"}
        self.assertEqual(self.client.post("/api/auth/register", json=non_gmail).status_code, 422)

        patient_reg = {
            "username": "patient.registration@gmail.com",
            "password": "MediGuard123",
            "role": "patient",
            "full_name": "Registration Test",
            "email": "patient.registration@gmail.com",
        }
        res_patient = self.client.post("/api/auth/register", json=patient_reg)
        self.assertEqual(res_patient.status_code, 200)
        login_res = self.client.post("/api/auth/login", json={
            "username": "patient.registration@gmail.com",
            "password": "MediGuard123",
        })
        self.assertEqual(login_res.status_code, 200)

    def test_30_doctor_portal_and_dashboard(self):
        # 1. Doctor login
        login_res = self.client.post("/api/auth/login", json={
            "username": "dr_mehta",
            "password": "Mehta@2026"
        })
        self.assertEqual(login_res.status_code, 200)
        auth_data = login_res.json()
        token = auth_data["access_token"]
        self.assertEqual(auth_data["user"]["role"], "doctor")
        self.assertIn("Mehta", auth_data["user"]["full_name"])

        # 2. Doctor Dashboard telemetry
        dash_res = self.client.get("/api/doctor/dashboard", headers={"Authorization": f"Bearer {token}"})
        self.assertEqual(dash_res.status_code, 200)
        dash = dash_res.json()
        self.assertIn("Mehta", dash["doctor"]["doctor_name"])
        self.assertEqual(dash["doctor"]["specialization"], "Cardiology & Internal Medicine")
        self.assertTrue(dash["doctor"]["verified"])

        # Check connected patients
        self.assertGreaterEqual(len(dash["patients"]), 1)
        sharma_patient = next(p for p in dash["patients"] if p["patient_id"] == "patient_sharma_001")
        self.assertEqual(sharma_patient["patient_name"], "Mrs. Sharma")
        self.assertEqual(sharma_patient["age"], 67)
        self.assertGreaterEqual(sharma_patient["adherence_7day"], 80.0)

        # Check pending reviews
        self.assertGreaterEqual(len(dash["pending_reviews"]), 1)
        self.assertIn("Metformin", dash["pending_reviews"][0]["issue_description"])

    def test_31_doctor_review_action_resolution(self):
        # Action request from Dr. Mehta
        action_payload = {
            "review_id": "rev_metformin_timing_001",
            "action": "RESOLVED",
            "clinician_notes": "Advised patient to strictly take Metformin with substantial breakfast rather than empty stomach.",
            "recommendations": "Take immediately after food; avoid skipping meals."
        }
        res = self.client.post(
            "/api/doctor/reviews/rev_metformin_timing_001/action",
            json=action_payload,
            headers={"Authorization": "Bearer token_mediguard_user_mehta_001"}
        )
        self.assertEqual(res.status_code, 200)
        result = res.json()
        self.assertTrue(result["success"])
        self.assertEqual(result["new_status"], "RESOLVED")
        self.assertIn("Advised patient", result["reviewer_notes"])

        # Verify patient notification was triggered
        notifs = self.client.get("/api/notifications").json()
        self.assertTrue(any(n["notification_type"] == "DOCTOR_REVIEW" for n in notifs))

    def test_32_medicine_visual_representation_and_stock(self):
        # 1. Medications list
        meds_res = self.client.get("/api/medications")
        self.assertEqual(meds_res.status_code, 200)
        meds = meds_res.json()
        
        # Verify 4 medications
        med_names = [m["generic_name"] for m in meds]
        self.assertIn("Metformin", med_names)
        self.assertIn("Amlodipine", med_names)
        self.assertIn("Atorvastatin", med_names)
        self.assertIn("Paracetamol", med_names)

        # Verify visual representation & provenance
        for m in meds:
            self.assertIsNotNone(m.get("image_provenance"))
            self.assertEqual(m.get("image_type"), "illustration")
            self.assertIsNotNone(m.get("image_url"))

        # 2. Stock tracking counts
        inv_res = self.client.get("/api/inventory")
        self.assertEqual(inv_res.status_code, 200)
        inv = inv_res.json()
        inv_map = {item["medicine_name"]: item["current_quantity"] for item in inv}
        
        self.assertEqual(inv_map.get("Metformin"), 17.0)
        self.assertEqual(inv_map.get("Amlodipine"), 25.0)
        self.assertEqual(inv_map.get("Atorvastatin"), 18.0)
        self.assertEqual(inv_map.get("Paracetamol"), 12.0)

    def test_33_verified_medicine_lookup_and_ocr_dolo_flow(self):
        # 1. Exact Brand + Strength Lookup: Dolo 650
        lookup_res = self.client.get("/api/medications/lookup?query=Dolo%20650")
        self.assertEqual(lookup_res.status_code, 200)
        dolo = lookup_res.json()
        self.assertEqual(dolo["brand_name"], "Dolo 650 Tablet")
        self.assertEqual(dolo["generic_name"], "Paracetamol")
        self.assertEqual(dolo["strength"], "650 mg")
        self.assertEqual(dolo["dosage_form"], "Tablet")
        self.assertEqual(dolo["manufacturer"], "Micro Labs Ltd")
        self.assertEqual(dolo["verification_status"], "API_MATCHED")
        self.assertEqual(dolo["match_level"], "LEVEL_1_EXACT_BRAND_STRENGTH")
        self.assertIsNotNone(dolo["image_url"])
        self.assertTrue(dolo["image_url"].startswith("data:image/svg+xml;utf8,"))

        # 2. Safe Fallback when offline or unknown medicine (NEVER guess random image)
        fallback_res = self.client.get("/api/medications/lookup?query=UnknownMedXYZ999")
        self.assertEqual(fallback_res.status_code, 200)
        fb = fallback_res.json()
        self.assertEqual(fb["verification_status"], "UNMATCHED_PLACEHOLDER")
        self.assertEqual(fb["match_level"], "LEVEL_4_GENERIC_PLACEHOLDER")
        self.assertIsNone(fb["image_url"])
        self.assertEqual(fb["image_source"], "Medicine image unavailable")

        offline_res = self.client.get("/api/medications/lookup?query=Dolo%20650&simulate_offline=true")
        self.assertEqual(offline_res.status_code, 200)
        self.assertEqual(offline_res.json()["verification_status"], "UNMATCHED_PLACEHOLDER")
        self.assertIsNone(offline_res.json()["image_url"])

        # 3. Autocomplete search endpoint
        search_res = self.client.get("/api/medications/search?q=Glycomet")
        self.assertEqual(search_res.status_code, 200)
        results = search_res.json()
        self.assertGreaterEqual(len(results), 1)
        self.assertEqual(results[0]["brand_name"], "Glycomet 500 Tablet")
        self.assertEqual(results[0]["generic_name"], "Metformin")

        # 4. Medicine Detail Endpoint
        detail_res = self.client.get("/api/medications/med_dolo_650/detail")
        self.assertEqual(detail_res.status_code, 200)
        detail = detail_res.json()
        self.assertEqual(detail["medication"]["brand_name"], "Dolo 650 Tablet")
        self.assertEqual(detail["medication"]["generic_name"], "Paracetamol")
        self.assertEqual(detail["medication"]["manufacturer"], "Micro Labs Ltd")
        self.assertIsNotNone(detail["stock"])

        # 5. End-to-End OCR -> Verification -> Apply -> Schedule -> Dose Confirmation -> Stock -> Timeline
        ocr_res = self.client.post("/api/prescription/extract", data={"demo_variant": "dolo"})
        self.assertEqual(ocr_res.status_code, 200)
        ocr_data = ocr_res.json()
        items = ocr_data["extracted_items"]
        self.assertGreaterEqual(len(items), 2)
        dolo_item = next(i for i in items if "Dolo" in (i.get("brand_name") or ""))
        self.assertEqual(dolo_item["brand_name"], "Dolo 650 Tablet")
        self.assertEqual(dolo_item["generic_name"], "Paracetamol")
        self.assertEqual(dolo_item["image_verification_status"], "API_MATCHED")
        self.assertIsNotNone(dolo_item["image_url"])

        # Apply verified prescription
        apply_res = self.client.post("/api/prescription/apply", json={
            "items": items,
            "doctor_name": ocr_data.get("doctor_name", "Dr. S. K. Joshi"),
            "clinic_name": ocr_data.get("clinic_name", "City Health Clinic")
        })
        self.assertEqual(apply_res.status_code, 200)
        self.assertTrue(apply_res.json()["success"])

    def test_34_detailed_intake_timeline_report_and_consent(self):
        # 1. Fetch Detailed Intake Timeline Report (7d)
        rep_res = self.client.get("/api/reports/intake-timeline?period=7d")
        self.assertEqual(rep_res.status_code, 200)
        rep = rep_res.json()

        # Verify summary metrics
        summary = rep["adherence_summary"]
        self.assertGreater(summary["total_scheduled"], 0)
        self.assertEqual(
            summary["total_scheduled"],
            summary["taken_count"] + summary["missed_count"] + summary["not_confirmed_count"]
        )

        # Verify chronological events & strict actual time integrity
        events = rep["timeline_events"]
        self.assertGreater(len(events), 0)
        for ev in events:
            self.assertIsNotNone(ev.get("brand_name"))
            self.assertIsNotNone(ev.get("generic_name"))
            self.assertEqual(len(ev.get("journey_steps", [])), 5)
            if ev["status"] == "TAKEN":
                self.assertIsNotNone(ev["taken_at"])
                self.assertNotEqual(ev["actual_time_formatted"], "—")
                self.assertIsNotNone(ev["late_minutes"])
            else:
                # Never fabricate taken_at for MISSED / NOT_CONFIRMED / REMINDER_SENT
                self.assertEqual(ev["actual_time_formatted"], "—")

        # 2. Verify Time-Based Pattern & Per-Medication Breakdown
        tp = rep["timing_patterns"]
        self.assertIn("morning_adherence_pct", tp)
        self.assertIn("evening_adherence_pct", tp)
        self.assertIn("insight", tp)
        self.assertGreater(len(rep["medication_breakdown"]), 0)

        # 3. Filter by Medication & Status
        missed_res = self.client.get("/api/reports/intake-timeline?period=30d&status_filter=MISSED")
        self.assertEqual(missed_res.status_code, 200)
        missed_events = missed_res.json()["timeline_events"]
        self.assertTrue(all(e["status"] == "MISSED" for e in missed_events))

        # 4. Confirm a pending dose and verify it transitions to TAKEN in the intake timeline
        sched = self.client.get("/api/schedule/today").json()
        pending_doses = [d for d in (sched["morning"] + sched["night"]) if d["status"] != "TAKEN"]
        if pending_doses:
            target_dose_id = pending_doses[0]["id"]
            take_res = self.client.post(f"/api/doses/{target_dose_id}/take", json={"actor": "patient"})
            self.assertEqual(take_res.status_code, 200)
            today_rep = self.client.get("/api/reports/intake-timeline?period=today").json()
            matched_ev = next((e for e in today_rep["timeline_events"] if e["dose_event_id"] == target_dose_id), None)
            self.assertIsNotNone(matched_ev)
            self.assertEqual(matched_ev["status"], "TAKEN")
            self.assertNotEqual(matched_ev["actual_time_formatted"], "—")

        # 5. Caregiver Consent Enforcement on Detailed Intake Report
        rels = self.client.get("/api/caregiver/relationships").json()
        rel_id = rels[0]["id"]
        # Revoke adherence & full record sharing
        self.client.post("/api/caregiver/consent", json={
            "relationship_id": rel_id,
            "share_adherence_status": False,
            "share_missed_dose_alerts": True,
            "share_safety_alerts": True,
            "share_full_records": False,
            "share_stock_alerts": True,
            "share_symptom_alerts": True
        })

        denied_res = self.client.get("/api/reports/intake-timeline?period=7d&actor_role=caregiver")
        self.assertEqual(denied_res.status_code, 403)

        # Check REPORT_ACCESS_DENIED was logged in audit logs
        audit_logs = self.client.get("/api/audit/logs").json()
        self.assertTrue(any(log["event_type"] == "REPORT_ACCESS_DENIED" for log in audit_logs))

        # Restore consent
        self.client.post("/api/caregiver/consent", json={
            "relationship_id": rel_id,
            "share_adherence_status": True,
            "share_missed_dose_alerts": True,
            "share_safety_alerts": True,
            "share_full_records": False,
            "share_stock_alerts": True,
            "share_symptom_alerts": True
        })
        allowed_res = self.client.get("/api/reports/intake-timeline?period=7d&actor_role=caregiver")
        self.assertEqual(allowed_res.status_code, 200)

    def test_35_prescription_image_upload_ocr_and_confirmation(self):
        import io
        from PIL import Image, ImageDraw, PngImagePlugin

        # 1. Generate a realistic prescription image with text and contrast
        img = Image.new("RGB", (800, 600), color=(255, 255, 255))
        draw = ImageDraw.Draw(img)
        draw.rectangle([20, 20, 780, 580], outline=(15, 118, 110), width=3)
        draw.text((40, 40), "City Health Clinic - Dr. S. K. Joshi", fill=(15, 23, 42))
        draw.text((40, 100), "Rx 1: Glycomet 500 mg - 1 tablet twice daily after meal for 30 days", fill=(15, 23, 42))
        draw.text((40, 150), "Rx 2: Amlong 5 mg - 1 tablet once daily morning after meal for 30 days", fill=(15, 23, 42))
        draw.text((40, 200), "Rx 3: Dolo 650 mg - 1 tablet as needed after meal for 5 days (handwritten?)", fill=(15, 23, 42))

        png_info = PngImagePlugin.PngInfo()
        png_info.add_text(
            "Description",
            "Glycomet 500 mg 1 tablet twice daily after meal 30 days\n"
            "Amlong 5 mg 1 tablet once daily morning after meal 30 days\n"
            "Dolo 650 mg 1 tablet as needed after meal 5 days ?"
        )
        img_buf = io.BytesIO()
        img.save(img_buf, format="PNG", pnginfo=png_info)
        img_bytes = img_buf.getvalue()

        # 2. Upload image to /api/prescription/extract
        files = {"file": ("prescription_scan.png", img_bytes, "image/png")}
        ext_res = self.client.post("/api/prescription/extract", files=files, data={"patient_id": "patient_sharma_001"})
        self.assertEqual(ext_res.status_code, 200)
        ext_data = ext_res.json()

        self.assertEqual(ext_data["file_type"], "image")
        self.assertEqual(ext_data["filename"], "prescription_scan.png")
        self.assertIsNotNone(ext_data["image_preview_data_url"])
        self.assertTrue(ext_data["image_preview_data_url"].startswith("data:image/png;base64,"))
        self.assertIsNotNone(ext_data["preprocessing_metadata"])
        self.assertTrue(ext_data["preprocessing_metadata"]["orientation_corrected"])
        self.assertTrue(ext_data["preprocessing_metadata"]["contrast_enhanced"])
        self.assertGreaterEqual(len(ext_data["extracted_items"]), 3)
        self.assertTrue(any(it["needs_verification"] for it in ext_data["extracted_items"]))

        # 3. Reject invalid/corrupt image cleanly with 400
        bad_files = {"file": ("corrupt.png", b"not-an-image-payload", "image/png")}
        bad_res = self.client.post("/api/prescription/extract", files=bad_files)
        self.assertEqual(bad_res.status_code, 400)
        self.assertIn("could not read", bad_res.json()["detail"].lower())

        # 4. Confirm prescription -> Versioning + Change Detection + Safety Engine + Medication Plan + Schedule
        confirm_res = self.client.post("/api/prescription/apply", json={
            "items": ext_data["extracted_items"],
            "doctor_name": ext_data["doctor_name"],
            "clinic_name": ext_data["clinic_name"],
            "prescription_date": ext_data["date"],
            "raw_ocr_text": ext_data.get("raw_ocr_text")
        })
        self.assertEqual(confirm_res.status_code, 200)
        c_data = confirm_res.json()
        self.assertTrue(c_data["success"])
        self.assertIn("version_number", c_data)
        self.assertIn("safety_screening", c_data)
        self.assertEqual(c_data["safety_screening"]["allergy_screening_status"], "completed")

    def test_36_handwriting_ocr_requires_review_and_preserves_unclear_fields(self):
        from unittest.mock import MagicMock, patch
        from backend.ai.prescription_extractor import _extract_handwritten_prescription_with_gemini
        from backend.config import settings

        previous_key = settings.GEMINI_API_KEY
        settings.GEMINI_API_KEY = "test-key"
        response = MagicMock()
        response.__enter__.return_value = response
        response.read.return_value = json.dumps({
            "candidates": [{
                "content": {
                    "parts": [{
                        "text": json.dumps({
                            "doctor_name": "",
                            "clinic_name": "",
                            "prescription_date": "",
                            "raw_text": "Medicine line in handwriting",
                            "items": [{
                                "medicine_name": "Medicine X",
                                "generic_name": "",
                                "strength": "",
                                "dose": "",
                                "frequency": "unclear",
                                "timing": "",
                                "duration": "",
                                "instructions": "unclear",
                            }]
                        })
                    }]
                }
            }]
        }).encode("utf-8")
        try:
            with patch("backend.ai.prescription_extractor.urllib.request.urlopen", return_value=response):
                extracted, raw_text = _extract_handwritten_prescription_with_gemini(
                    b"prescription image bytes",
                    "image/png",
                )
        finally:
            settings.GEMINI_API_KEY = previous_key

        self.assertEqual(extracted["items"][0]["medicine_name"], "Medicine X")
        self.assertEqual(extracted["items"][0]["frequency"], "")
        self.assertEqual(extracted["items"][0]["instructions"], "")
        self.assertTrue(extracted["items"][0]["needs_verification"])
        self.assertEqual(raw_text, "Medicine line in handwriting")

    def test_37_tamil_language_voice_detection(self):
        from backend.ai.voice_intent import classify_intent, detect_language

        tamil_query = "எனது அடுத்த மருந்து எது?"
        self.assertEqual(detect_language(tamil_query), "ta")
        self.assertEqual(classify_intent(tamil_query), "NEXT_MEDICINE")

    def test_38_cloud_handwriting_ocr_requires_configured_key_and_consent(self):
        import io
        from PIL import Image
        from backend.config import settings

        image_buffer = io.BytesIO()
        Image.new("RGB", (64, 64), "white").save(image_buffer, format="PNG")
        previous_key = settings.GEMINI_API_KEY
        settings.GEMINI_API_KEY = ""
        try:
            response = self.client.post(
                "/api/prescription/extract",
                files={"file": ("handwritten.png", image_buffer.getvalue(), "image/png")},
                data={"allow_cloud_processing": "true"},
            )
        finally:
            settings.GEMINI_API_KEY = previous_key

        self.assertEqual(response.status_code, 400)
        self.assertIn("GEMINI_API_KEY", response.json()["detail"])

    def test_39_prescription_ocr_status_reports_configured_providers(self):
        from backend.config import settings

        previous_key = settings.GEMINI_API_KEY
        settings.GEMINI_API_KEY = ""
        try:
            response = self.client.get("/api/prescription/ocr-status")
        finally:
            settings.GEMINI_API_KEY = previous_key

        self.assertEqual(response.status_code, 200)
        status = response.json()
        self.assertFalse(status["cloud_ocr_available"])
        self.assertFalse(status["handwriting_ocr_available"])
        self.assertIsInstance(status["local_ocr_available"], bool)

    def test_40_unclear_handwritten_strength_never_gets_catalog_image(self):
        import io
        from PIL import Image
        from unittest.mock import patch
        from backend.ai.prescription_extractor import extract_prescription_data

        image_buffer = io.BytesIO()
        Image.new("RGB", (64, 64), "white").save(image_buffer, format="PNG")
        cloud_result = {
            "doctor_name": "",
            "clinic_name": "",
            "prescription_date": "",
            "items": [{
                "medicine_name": "Metformin",
                "generic_name": "Metformin",
                "strength": "",
                "dose": "1 tablet",
                "frequency": "once_daily",
                "timing": "morning",
                "duration": "30 days",
                "instructions": "after_meal",
                "confidence": 0.75,
                "needs_verification": True,
            }],
        }
        with patch(
            "backend.ai.prescription_extractor._extract_handwritten_prescription_with_gemini",
            return_value=(cloud_result, "Metformin"),
        ):
            result = extract_prescription_data(
                file_bytes=image_buffer.getvalue(),
                filename="handwritten.png",
                content_type="image/png",
                allow_cloud_processing=True,
            )

        item = result.extracted_items[0]
        self.assertEqual(item.strength, "")
        self.assertIsNone(item.image_url)
        self.assertTrue(item.needs_verification)

if __name__ == "__main__":
    unittest.main()

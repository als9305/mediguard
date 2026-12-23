# MEDIGUARD AI
### *Personalized Medication Safety, Adherence & Caregiver Support*

> **"Understand. Remember. Stay Safe. Stay Connected."**
> AI-powered clinical medication management platform designed for patients, caregivers, and senior citizens.

---

## 🏆 Clinical Overview & Key Capabilities

Misunderstanding prescriptions and managing complex medication regimens lead to missed doses, adverse drug interactions, and poor treatment adherence. Patients struggle with multi-drug regimens, unrecognized contraindications, and confusing instructions.

**MediGuard AI** transforms medication management through an industry-grade, safety-first platform:

1. **Deterministic Medication Safety Engine:**
   - Pre-administration automated screenings for drug-drug interactions, allergy cross-reactivities (e.g. sulfa contraindications), duplicate therapies, and food/meal timing conflicts.
   - Grounded in deterministic clinical pharmacology rules. AI is strictly partitioned for explanation and patient communication, never for uncontrolled diagnostic or dosing decisions.

2. **Dose State Machine & Scheduling:**
   - Complete clinical lifecycle: `SCHEDULED` ➔ `REMINDER_SENT` ➔ `PATIENT_ACKNOWLEDGED` ➔ `TAKEN` / `MISSED` / `SNOOZED`.
   - Time-of-day slots (Morning, Afternoon, Night) with meal relations (*after meal*, *before meal*, *with food*).

3. **Provenanced Medication Records:**
   - Every medication tracks data provenance (`VERIFIED_PRESCRIPTION`, `PATIENT_ENTERED`, `DOCTOR_ORDER`, `PHARMACY_IMPORT`) and explicit clinical verification status (`verified`, `unverified`).

4. **Caregiver Coordination & Server-Side RBAC:**
   - Server-enforced consent checks: Unauthorized access attempts to full medication records return HTTP 403 Forbidden unless patient consent is explicitly granted.
   - Missed-dose escalation notifications and priority alert routing.

5. **Notification Center:**
   - Priority triage: `NORMAL`, `IMPORTANT`, `REVIEW_REQUIRED`.
   - Read/unread status tracking and batch clearance.

6. **Comprehensive System Audit Trail:**
   - Immutable relational logging (`audit_events`) capturing logins, dose state transitions, consent updates, safety evaluations, medication creation/verification, and clinical report generation.

7. **Clinical Reports Generation & Printable Summaries:**
   - Standardized patient clinical summary (`GET /api/reports/summary`) aggregating 7-day adherence metrics, active medications, screened safety alerts, regimen complexity, and emergency contacts.
   - Built-in printable report layout (`window.print()`).

8. **Senior Citizen Mode & Multilingual Accessibility:**
   - High-contrast, tactile UI with simplified single-action workflows (**HEAR**, **TAKE**, **TALK**).
   - Native multilingual support for **English**, **Hindi (हिंदी)**, **Marathi (मराठी)**, and **Tamil (தமிழ்)** with browser Web Speech API voice synthesis and speech recognition.

9. **Prescription Scanner & Change Detection:**
   - OCR/AI extraction comparing new prescriptions against existing regimens to highlight dosage/frequency modifications before clinician or patient confirmation.

10. **Developer Tools & Simulation Controls:**
    - Hackathon simulation controls (missed dose simulation, evening lapse simulation, baseline reset, audit log inspector) are cleanly isolated in a dedicated **Developer Tools** panel under Settings. Normal patients see a clean, distraction-free clinical interface.

### Handwritten Prescription Recognition

Handwriting recognition is optional and requires a Gemini API key. Copy `.env.example` to `.env`, set `GEMINI_API_KEY` in that file (and optionally set `GEMINI_VISION_MODEL`, default `gemini-2.5-flash`), then restart the backend. The backend loads the project-root `.env` on startup. You can also set `GEMINI_API_KEY` in the backend process environment. For example, in PowerShell:

```powershell
$env:GEMINI_API_KEY = "your-key"
python -m uvicorn backend.main:app --host 0.0.0.0 --port 8000 --reload
```

The prescription screen asks for separate consent before sending an uploaded image or PDF to Google Gemini. Extracted fields are marked for review; unclear fields must be completed and the prescription explicitly confirmed before medicines are added. Without a configured OCR engine or Gemini key, the app reports that extraction is unavailable rather than inventing medication details.

---

## 🛠 Tech Stack

- **Backend:** Python 3.13, FastAPI, SQLite3 (atomic relational storage, schema migrations, and seed data), Pydantic v2.
- **Frontend:** React 19, Vite, Tailwind CSS (with Senior Citizen accessibility layer), Lucide React icons, Recharts.
- **Voice:** Browser Web Speech API (`SpeechRecognition` & `SpeechSynthesis`) with speech-to-text and voice-to-text fallbacks.
- **AI & Safety:** Deterministic clinical rules knowledge base + Grounded explanation and voice intent engine.

---

## 🚀 Quick Start (Running Locally on One PC)

### Prerequisites
- Python 3.10+ (tested on Python 3.13)
- Node.js 18+ (tested on Node v22)

---

### One-Click Startup (Windows)

Simply double-click:
```bat
run_all.bat
```
This starts both the FastAPI backend and Vite frontend automatically in separate windows.

---

### Manual Startup

#### Step 1: Start Backend (FastAPI)
```bash
# From project root (d:\projects\mediguard):
python -m uvicorn backend.main:app --host 0.0.0.0 --port 8000 --reload
```
- Backend API: `http://localhost:8000`
- Interactive API Docs (Swagger): `http://localhost:8000/docs`

#### Step 2: Start Frontend (React + Vite)
```bash
cd frontend
npm run dev
```
- Frontend Web App: `http://localhost:5173`

---

## 🧪 Running Automated Tests

Run the complete 22-test automated regression and productization test suite:
```bash
python tests/test_mediguard.py
```

### Verified Test Suites:
1. `test_01_health_check`: API liveness and database connection.
2. `test_02_get_medications`: Medication retrieval with structured fields.
3. `test_03_add_medication_and_schedule`: Medication creation, provenance, and automated dose scheduling.
4. `test_04_today_schedule`: Schedule retrieval and next-dose determination.
5. `test_05_take_dose_and_adherence`: Dose state transition to TAKEN and real-time adherence calculation.
6. `test_06_evening_lapse_pattern_and_intelligence`: Detection of evening dose delays and adaptive reminder recommendations.
7. `test_07_deterministic_safety_engine`: Drug interactions, allergy cross-reactivity (sulfa), duplicate therapy, and MRCI complexity.
8. `test_08_caregiver_consent_enforcement`: Granular consent toggling and permissions.
9. `test_09_caregiver_alerts_on_missed_dose`: Caregiver notification escalation on simulated missed doses.
10. `test_10_multilingual_voice_intents`: Voice intent parsing across Marathi, Hindi, and English.
11. `test_11_voice_guardrail_dosage_change`: Strict rejection of unauthorized dosing modifications via voice.
12. `test_12_prescription_ocr_and_change_detection`: OCR extraction and change detection against active regimens.
13. `test_13_demo_simulate_missed_dose`: Simulation controls for dose escalation.
14. `test_14_demo_reset_baseline`: Database reset to Mrs. Sharma's clinical baseline.
15. `test_15_emergency_card_data`: Emergency profile, medical contacts, and active prescriptions.
16. `test_16_medicine_grounded_explainer`: Structured WHY / WHEN / HOW clinical explanations.
17. `test_17_authentication_and_roles`: User login, password verification, profile lookup, and logout.
18. `test_18_caregiver_server_side_rbac_403`: Strict server-side HTTP 403 Forbidden enforcement on caregiver API without consent.
19. `test_19_clinical_reports_summary`: Structured clinical reports generation and data aggregation.
20. `test_20_audit_trail_and_event_logging`: Relational audit log capture and retrieval.
21. `test_21_notification_center_lifecycle`: Notification priorities (`NORMAL`, `IMPORTANT`, `REVIEW_REQUIRED`) and mark-all-read.
22. `test_22_medication_provenance_and_state_machine`: Dose state machine (`ACKNOWLEDGE`, `SNOOZE`, `TAKEN`) and medication verification.

---

## 👤 Clinical Demo Profile: Mrs. Sharma

- **Name:** Mrs. Shailaja Sharma
- **Age:** 67
- **Preferred Languages:** Marathi (`mr`), Hindi (`hi`), English (`en`)
- **Default Mode:** Senior Citizen Mode Enabled
- **Clinical Allergies:** Sulfa drugs (Sulfonamides)
- **Active Regimen:**
  1. **Metformin 500 mg:** Twice daily (Morning & Night, after meals) — Provenance: `VERIFIED_PRESCRIPTION`
  2. **Amlodipine 5 mg:** Once daily (Morning, after breakfast) — Provenance: `VERIFIED_PRESCRIPTION`
  3. **Atorvastatin 20 mg:** Once daily (Night, after dinner) — Provenance: `VERIFIED_PRESCRIPTION`
- **Caregiver:** Rahul Sharma (Son, `+91 98220 12345`) — Relationship: Primary Family Caregiver

---

## 🔒 Medical Safety Boundary

> **MediGuard AI provides medication organization, adherence tracking, patient education, and deterministic safety screening. It is designed to assist patients, families, and healthcare providers. It does not replace professional medical judgment, provide medical diagnoses, or independently prescribe or alter medications.**

from typing import Optional, List, Dict, Any
import json
import re
from pydantic import BaseModel, Field, field_validator

# --- Auth ---
class UserLogin(BaseModel):
    username: str
    password: str

class UserRegisterRequest(BaseModel):
    username: str
    password: str
    role: str = "patient"  # 'patient', 'caregiver', 'doctor', 'admin'
    full_name: str
    email: str
    phone: Optional[str] = None
    specialization: Optional[str] = None
    license_number: Optional[str] = None
    clinic_hospital_name: Optional[str] = None
    relationship_to_patient: Optional[str] = None
    patient_id: Optional[str] = None
    age: int = Field(default=65, ge=1, le=120)

    @field_validator("email")
    @classmethod
    def require_gmail_address(cls, value: str) -> str:
        normalized = value.strip().lower()
        if not re.fullmatch(r"[a-z0-9._%+-]+@gmail\.com", normalized):
            raise ValueError("Please enter a valid Gmail address ending in @gmail.com")
        return normalized

    @field_validator("password")
    @classmethod
    def require_minimum_password_length(cls, value: str) -> str:
        if len(value) < 8:
            raise ValueError("Password must be at least 8 characters long")
        return value

class UserResponse(BaseModel):
    id: str
    username: str
    role: str
    full_name: str
    patient_id: Optional[str] = None

class TokenResponse(BaseModel):
    access_token: str
    token_type: str = "bearer"
    user: UserResponse

# --- Patient Profile ---
class PatientProfileBase(BaseModel):
    name: str
    age: int
    gender: Optional[str] = "Female"
    preferred_language: str = "mr"  # 'en', 'hi', 'mr'
    allergies: List[str] = []
    conditions: List[str] = []
    reminder_preference: str = "moderate"
    senior_mode: bool = True
    voice_enabled: bool = True
    emergency_contact: Optional[str] = "+91 98765 43210"

class PatientProfileUpdate(BaseModel):
    name: Optional[str] = None
    age: Optional[int] = None
    preferred_language: Optional[str] = None
    allergies: Optional[List[str]] = None
    conditions: Optional[List[str]] = None
    reminder_preference: Optional[str] = None
    senior_mode: Optional[bool] = None
    voice_enabled: Optional[bool] = None
    emergency_contact: Optional[str] = None

class PatientProfileResponse(PatientProfileBase):
    id: str
    user_id: str
    created_at: str

# --- Medication ---
class MedicationBase(BaseModel):
    generic_name: str
    brand_name: Optional[str] = None
    strength: str
    dosage: str = "1 tablet"
    frequency: str  # 'once_daily', 'twice_daily', 'thrice_daily', 'weekly_once', 'as_needed'
    route: str = "oral"
    timing: str  # 'morning', 'night', 'morning_night', 'afternoon'
    instructions: str = "after_meal"  # 'after_meal', 'before_meal', 'with_water'
    purpose: Optional[str] = None
    side_effects: Optional[str] = None
    precautions: Optional[str] = None
    start_date: Optional[str] = None
    end_date: Optional[str] = None
    status: str = "active"
    strength_value: Optional[float] = 500.0
    strength_unit: Optional[str] = "mg"
    form: Optional[str] = "tablet"
    dose_amount: Optional[float] = 1.0
    dose_unit: Optional[str] = "tablet"
    administration_times: Optional[List[str]] = []
    meal_relation: Optional[str] = "after_meal"
    source: Optional[str] = "VERIFIED_PRESCRIPTION"
    verification_status: Optional[str] = "verified"
    image_url: Optional[str] = None
    image_thumbnail_url: Optional[str] = None
    image_provenance: Optional[str] = "MediGuard Verified Drug Index"
    image_type: Optional[str] = "product"
    image_source: Optional[str] = "MediGuard Verified Drug Index"
    image_retrieved_at: Optional[str] = None
    image_verification_status: Optional[str] = "API_MATCHED"
    dosage_form: Optional[str] = "Tablet"
    manufacturer: Optional[str] = None
    medicine_identifier: Optional[str] = None
    pack_type: Optional[str] = "blister_strip"

    @field_validator("administration_times", mode="before")
    @classmethod
    def parse_admin_times(cls, v):
        if isinstance(v, str):
            try:
                return json.loads(v)
            except Exception:
                return [v] if v else []
        return v or []

class MedicationCreate(MedicationBase):
    pass

class MedicationResponse(MedicationBase):
    id: str
    patient_id: str
    created_at: str

# --- Schedule & Doses ---
class DoseEventResponse(BaseModel):
    id: str
    schedule_id: str
    medication_id: str
    medicine_name: str
    brand_name: Optional[str] = None
    generic_name: Optional[str] = None
    strength: str
    scheduled_date: str
    scheduled_time: str
    time_of_day: str  # 'morning', 'afternoon', 'night'
    meal_relation: str  # 'after_meal', 'before_meal'
    status: str  # 'PENDING', 'TAKEN', 'MISSED', 'SNOOZED', 'REMINDER_SENT'
    taken_at: Optional[str] = None
    reminder_sent_at: Optional[str] = None
    second_reminder_sent_at: Optional[str] = None
    acknowledged_at: Optional[str] = None
    instructions: Optional[str] = None
    purpose: Optional[str] = None

class TodayScheduleResponse(BaseModel):
    date: str
    next_dose: Optional[DoseEventResponse] = None
    morning: List[DoseEventResponse] = []
    afternoon: List[DoseEventResponse] = []
    night: List[DoseEventResponse] = []
    total_doses: int = 0
    taken_doses: int = 0
    pending_doses: int = 0
    missed_doses: int = 0

class DoseConfirmRequest(BaseModel):
    recorded_by: str = "patient"
    notes: Optional[str] = None

# --- Adherence ---
class AdherenceStatsResponse(BaseModel):
    today_percentage: float
    weekly_percentage: float
    monthly_percentage: float
    expected_doses: int
    taken_doses: int
    missed_doses: int
    pending_doses: int
    streak_days: int
    weekly_history: List[Dict[str, Any]]  # day, expected, taken, missed, percentage
    pattern_insight: Optional[str] = None
    pattern_action: Optional[str] = None

# --- Safety & Risks ---
class RiskAlert(BaseModel):
    id: str
    patient_id: str
    risk_type: str  # 'interaction', 'allergy', 'duplicate', 'timing', 'complexity'
    severity: str  # 'low', 'medium', 'high', 'critical'
    title: str
    description: str
    recommendation: str
    related_medications: List[str] = []
    status: str = "active"
    created_at: str

class MedicationComplexity(BaseModel):
    score: int
    level: str  # 'Low', 'Moderate', 'High', 'Very High'
    total_medicines: int
    daily_doses_count: int
    distinct_times_count: int
    complexity_factors: List[str]

class SafetyAnalysisResponse(BaseModel):
    allergy_screening_status: str = "completed"
    duplicate_therapy_status: str = "completed"
    interaction_screening_status: str = "completed"
    timing_conflict_status: str = "completed"
    total_issues: int
    requires_review: bool
    alerts: List[RiskAlert]
    complexity: MedicationComplexity
    disclaimer: str

# --- Caregiver ---
class CaregiverRelationshipResponse(BaseModel):
    id: str
    caregiver_name: str
    caregiver_phone: str
    relationship: str
    status: str
    share_adherence_status: bool
    share_missed_dose_alerts: bool
    share_safety_alerts: bool
    share_full_records: bool
    share_stock_alerts: bool = True
    share_symptom_alerts: bool = True

class CaregiverInviteRequest(BaseModel):
    caregiver_name: str
    caregiver_phone: str
    relationship: str
    share_adherence_status: bool = True
    share_missed_dose_alerts: bool = True
    share_safety_alerts: bool = True
    share_full_records: bool = False
    share_stock_alerts: bool = True
    share_symptom_alerts: bool = True

class CaregiverConsentUpdate(BaseModel):
    relationship_id: str
    share_adherence_status: bool
    share_missed_dose_alerts: bool
    share_safety_alerts: bool
    share_full_records: bool
    share_stock_alerts: bool = True
    share_symptom_alerts: bool = True

class LinkPatientRequest(BaseModel):
    patient_identifier: str  # Email, username, full name, phone, or patient ID
    relationship: str = "Caregiver"
    notes: Optional[str] = None

class CaregiverNudgeRequest(BaseModel):
    patient_id: Optional[str] = None
    custom_message: Optional[str] = None

class CaregiverDashboardResponse(BaseModel):
    patient_name: str
    patient_age: int
    relationship: str
    can_view_adherence: bool
    today_adherence: Optional[float] = None
    weekly_adherence: Optional[float] = None
    period_summary: Optional[Dict[str, str]] = None  # morning: 'Completed', afternoon: 'Completed', evening: 'Not confirmed'
    can_view_missed_alerts: bool
    missed_doses_count: Optional[int] = None
    can_view_safety: bool
    active_safety_alerts: Optional[List[RiskAlert]] = None
    can_view_full_records: bool
    medications: Optional[List[MedicationResponse]] = None
    can_view_stock: bool = True
    stock_warnings: Optional[List[Dict[str, Any]]] = None
    can_view_symptoms: bool = True
    recent_symptoms: Optional[List[Dict[str, Any]]] = None
    has_active_relationship: bool = True
    relationship_status: str = "active"
    notifications: List[Dict[str, Any]] = []


# --- Prescription & OCR ---
class PrescriptionItemExtract(BaseModel):
    medicine_name: str
    brand_name: Optional[str] = None
    generic_name: Optional[str] = None
    strength: Optional[str] = "500 mg"
    dose: Optional[str] = "1 tablet"
    frequency: Optional[str] = "once_daily"
    timing: Optional[str] = "morning"
    duration: Optional[str] = "30 days"
    start_date: Optional[str] = None
    end_date: Optional[str] = None
    instructions: Optional[str] = "after_meal"
    confidence: float = 0.95
    needs_verification: Optional[bool] = False
    dosage_form: Optional[str] = "Tablet"
    manufacturer: Optional[str] = None
    medicine_identifier: Optional[str] = None
    image_url: Optional[str] = None
    image_thumbnail_url: Optional[str] = None
    image_source: Optional[str] = None
    image_verification_status: Optional[str] = "API_MATCHED"
    matched_product: Optional[Dict[str, Any]] = None
    route: Optional[str] = "oral"
    active_ingredients: Optional[List[str]] = []
    raw_ocr_name: Optional[str] = None
    raw_ocr_strength: Optional[str] = None
    normalized_name: Optional[str] = None
    normalized_strength: Optional[str] = None
    verification_status: Optional[str] = "VERIFIED"
    verification_confidence: Optional[float] = None
    confidence_factors: Optional[Dict[str, Any]] = None
    verification_message: Optional[str] = None
    candidate_matches: Optional[List[Dict[str, Any]]] = []
    source: Optional[str] = None

class PrescriptionChangeComparison(BaseModel):
    medicine_name: str
    is_new: bool
    has_change: bool
    previous_value: Optional[str] = None
    current_value: Optional[str] = None
    change_type: Optional[str] = None  # 'frequency_changed', 'dosage_changed', 'new_medicine'
    description: str

class PrescriptionExtractResponse(BaseModel):
    prescription_id: Optional[str] = None
    doctor_name: Optional[str] = "Dr. S. K. Joshi (MD Medicine)"
    clinic_name: Optional[str] = "City Health Clinic, Pune"
    date: Optional[str] = None
    extracted_items: List[PrescriptionItemExtract]
    changes_detected: List[PrescriptionChangeComparison]
    verification_required: bool = True
    ocr_confidence: Optional[float] = 0.96
    low_confidence_warning: Optional[str] = None
    image_preview_data_url: Optional[str] = None
    preprocessing_metadata: Optional[Dict[str, Any]] = None
    raw_ocr_text: Optional[str] = None
    normalized_ocr_text: Optional[str] = None
    file_type: Optional[str] = None
    filename: Optional[str] = None
    message: str

# --- Assistant / Voice ---
class VoiceQueryRequest(BaseModel):
    query: str
    language: str = "mr"  # 'mr', 'hi', 'en'
    context: Optional[Dict[str, Any]] = None

class VoiceQueryResponse(BaseModel):
    intent: str
    response_text: str
    action_taken: Optional[str] = None
    payload: Optional[Dict[str, Any]] = None
    speak_text: str
    language: str

# --- Explanations ---
class MedicineExplanationRequest(BaseModel):
    medication_id: str
    aspect: str = "ALL"  # 'WHY', 'WHEN', 'HOW', 'ALL'
    language: str = "mr"

class MedicineExplanationResponse(BaseModel):
    medication_id: str
    medicine_name: str
    why: str
    when: str
    how: str
    precautions: str
    language: str

# --- Notifications ---
class NotificationResponse(BaseModel):
    id: str
    recipient_type: str
    type: str
    title: str
    message: str
    is_read: bool
    created_at: str

# --- Demo Simulation ---
class DemoSimulationRequest(BaseModel):
    action: str  # 'simulate_missed_dose', 'simulate_safety_alert', 'simulate_caregiver_alert', 'simulate_evening_pattern', 'simulate_prescription_change', 'simulate_professional_review', 'reset_demo'

# --- Feature 1: Risk & Complexity Score ---
class RiskScoreResponse(BaseModel):
    score: int
    label: str
    status_text: str
    components: Dict[str, int]
    deductions: List[Dict[str, Any]] = []
    reasons: List[str]
    active_medications_count: int = 3
    active_alerts_count: int = 0
    requires_review: bool = False
    disclaimer: str

# --- Feature 2: Adaptive Reminder Intelligence ---
class ReminderIntelligenceResponse(BaseModel):
    morning_adherence: float
    afternoon_adherence: float
    evening_adherence: float
    pattern_detected: bool
    evening_lapse_pattern: bool = False
    time_slot: Optional[str] = None
    description: Optional[str] = None
    suggested_action: Optional[str] = None
    recommended_action: Optional[str] = None
    preferred_time: Optional[str] = "20:00"
    grace_period_minutes: Optional[int] = 30
    preferences: List[Dict[str, Any]] = []

class ReminderPreferenceRequest(BaseModel):
    time_slot: Optional[str] = "evening"
    reminder_level: Optional[str] = "standard"
    enabled: Optional[bool] = True
    patient_id: Optional[str] = None
    preferred_evening_time: Optional[str] = None
    grace_period_minutes: Optional[int] = None
    notification_sound: Optional[str] = None

# --- Feature 3: Prescription Timeline ---
class PrescriptionVersionItem(BaseModel):
    id: str
    version: int = 1
    version_number: int = 1
    doctor_name: str
    clinic_name: str
    date: Optional[str] = None
    prescription_date: Optional[str] = None
    items: List[Dict[str, Any]]
    changes: List[Dict[str, Any]] = []
    detected_changes: List[Dict[str, Any]] = []
    verification_status: str = "applied"
    status: str = "applied"
    created_at: str

class PrescriptionTimelineResponse(BaseModel):
    current_version: int
    total_versions: int = 0
    versions: List[PrescriptionVersionItem]
    has_unverified_changes: bool = False

# --- Feature 4: Professional Review ---
class ProfessionalReviewCreate(BaseModel):
    patient_id: Optional[str] = None
    category: Optional[str] = None
    issue_type: Optional[str] = None
    priority: Optional[str] = "Routine"
    concern_description: Optional[str] = None
    issue_description: Optional[str] = None
    medications_involved: List[str] = []
    notes: Optional[str] = None

class ProfessionalReviewResponse(BaseModel):
    id: str
    patient_id: str
    patient_name: str
    issue_type: str
    category: Optional[str] = None
    issue_description: str
    concern_description: Optional[str] = None
    priority: Optional[str] = "Routine"
    medications_involved: List[str] = []
    status: str  # 'PENDING REVIEW', 'UNDER REVIEW', 'REVIEWED'
    patient_action: str
    requested_action: str
    notes: Optional[str] = None
    reviewer_notes: Optional[str] = None
    created_at: str

# --- Feature 5: Emergency Medication Card ---
class EmergencyMedicationCardResponse(BaseModel):
    patient_name: str
    age: int
    gender: Optional[str] = "Female"
    blood_group: Optional[str] = "O+"
    emergency_contact: str = ""
    emergency_contacts: List[Dict[str, Any]] = []
    emergency_notes: Optional[str] = None
    allergies: List[str]
    conditions: List[str] = []
    active_medications: List[Dict[str, Any]]
    caregiver: Optional[Dict[str, Any]] = None
    caregiver_contact: Optional[Dict[str, Any]] = None
    last_updated: Optional[str] = None
    generated_at: Optional[str] = None
    disclaimer: str

# --- Feature 6: Privacy & Consent ---
class PrivacyConsentResponse(BaseModel):
    relationship_id: str
    caregiver_name: str
    relationship: str
    caregiver_phone: str
    caregiver_status: str
    share_adherence_status: bool
    share_missed_dose_alerts: bool
    share_safety_alerts: bool
    share_full_records: bool
    share_stock_alerts: bool = True
    share_symptom_alerts: bool = True
    caregivers: List[Dict[str, Any]] = []
    audit_events: List[Dict[str, Any]] = []
    audit_trail: List[Dict[str, Any]] = []

class PrivacyRevokeRequest(BaseModel):
    relationship_id: Optional[str] = None
    caregiver_id: Optional[str] = None
    reason: Optional[str] = "Patient requested revocation"

# --- Notification Item ---
class NotificationItem(BaseModel):
    id: str
    recipient_type: str = "patient"
    recipient_id: Optional[str] = None
    recipient_user_id: Optional[str] = None
    patient_id: Optional[str] = None
    type: str = "SYSTEM"
    notification_type: Optional[str] = "MEDICATION_DUE"
    title: str
    message: str
    priority: str = "NORMAL"
    severity: Optional[str] = "NORMAL"
    related_medication_id: Optional[str] = None
    is_read: bool = False
    read_at: Optional[str] = None
    action_required: bool = False
    action_url: Optional[str] = None
    escalation_status: Optional[str] = "NONE"
    created_at: str

# --- Inventory & Stock ---
class InventoryItemResponse(BaseModel):
    id: str
    medication_id: str
    medicine_name: str
    strength: str
    current_quantity: float
    tablets_per_dose: float
    doses_per_day: float
    estimated_daily_consumption: float
    refill_threshold_days: float
    estimated_days_remaining: float
    expected_run_out_date: str
    status: str  # 'HEALTHY', 'LOW_STOCK', 'REFILL_DUE', 'OUT_OF_STOCK'
    last_updated: str

class InventoryAdjustRequest(BaseModel):
    new_quantity: float
    reason: Optional[str] = "Manual patient count correction"

class InventoryRefillRequest(BaseModel):
    added_quantity: float
    notes: Optional[str] = "Prescription refill completed"

class InventoryLogResponse(BaseModel):
    id: str
    medication_id: str
    medicine_name: Optional[str] = None
    action: str
    quantity_change: float
    new_quantity: float
    notes: Optional[str] = None
    timestamp: str

# --- Symptom Reporting ---
class SymptomReportRequest(BaseModel):
    symptom: str
    severity: str  # 'mild', 'moderate', 'severe'
    related_medication_id: Optional[str] = None
    relation_to_timing: Optional[str] = "30 mins after dose"
    notes: Optional[str] = None

class SymptomReportResponse(BaseModel):
    id: str
    patient_id: str
    symptom: str
    severity: str
    related_medication_id: Optional[str] = None
    medicine_name: Optional[str] = None
    relation_to_timing: Optional[str] = None
    reported_at: str
    notes: Optional[str] = None
    is_repeated: bool = False
    repeat_count: int = 1
    safe_information: str
    urgent_care_guidance: Optional[str] = None
    status: str = "RECORDED"

class SymptomSummaryResponse(BaseModel):
    total_reported: int
    has_repeated_symptoms: bool = False
    repeated_symptoms_count: int = 0
    recent_symptoms: List[SymptomReportResponse] = []
    advisory: str

# --- Notification Preferences ---
class NotificationPreferencesResponse(BaseModel):
    patient_id: str
    reminders_enabled: bool
    second_reminder_enabled: bool
    second_reminder_delay_mins: int
    grace_period_mins: int
    low_stock_alerts_enabled: bool
    caregiver_escalation_enabled: bool
    voice_reminders_enabled: bool
    preferred_language: str
    delivery_channel: str
    updated_at: str

class NotificationPreferencesUpdate(BaseModel):
    reminders_enabled: Optional[bool] = None
    second_reminder_enabled: Optional[bool] = None
    second_reminder_delay_mins: Optional[int] = None
    grace_period_mins: Optional[int] = None
    low_stock_alerts_enabled: Optional[bool] = None
    caregiver_escalation_enabled: Optional[bool] = None
    voice_reminders_enabled: Optional[bool] = None
    preferred_language: Optional[str] = None
    delivery_channel: Optional[str] = None

# --- Escalation ---
class EscalationHistoryItem(BaseModel):
    id: str
    patient_id: str
    dose_event_id: Optional[str] = None
    stage: str
    target_recipient: str
    details: Dict[str, Any] = {}
    created_at: str

class EscalationRulesResponse(BaseModel):
    first_missed_delay_mins: int = 30
    second_missed_delay_mins: int = 60
    caregiver_escalation_consecutive_misses: int = 2
    professional_review_misses_threshold: int = 3
    caregiver_consent_required: bool = True


# --- Audit Event ---
class AuditEventItem(BaseModel):
    id: str
    patient_id: str
    event_type: str
    actor: str
    actor_role: str = "patient"
    resource_type: Optional[str] = None
    resource_id: Optional[str] = None
    details_json: Optional[str] = "{}"
    timestamp: str

# --- Reports Summary ---
class ReportSummaryResponse(BaseModel):
    patient_name: str
    age: int
    gender: Optional[str] = "Female"
    allergies: List[str] = []
    conditions: List[str] = []
    generated_at: str
    active_medications: List[MedicationResponse] = []
    regimen_complexity: Dict[str, Any] = {}
    adherence_7day: float = 0.0
    adherence_30day: float = 0.0
    missed_doses_count: int = 0
    safety_summary: Dict[str, Any] = {}
    active_safety_alerts: List[RiskAlert] = []
    prescription_versions_count: int = 0
    caregiver_name: Optional[str] = None
    caregiver_relationship: Optional[str] = None
    caregiver_consent: Dict[str, bool] = {}
    pending_reviews: List[Dict[str, Any]] = []
    disclaimer: str

# --- Doctor & Healthcare Professional ---
class DoctorProfileResponse(BaseModel):
    id: str
    user_id: str
    doctor_name: str
    specialization: str
    license_number: Optional[str] = None
    clinic_hospital_name: Optional[str] = None
    phone: Optional[str] = None
    email: Optional[str] = None
    verified: bool = True
    created_at: str

class DoctorPatientItem(BaseModel):
    patient_id: str
    patient_name: str
    age: int
    gender: Optional[str] = "Female"
    conditions: List[str] = []
    allergies: List[str] = []
    adherence_7day: float = 0.0
    active_medications_count: int = 0
    active_alerts_count: int = 0
    pending_reviews_count: int = 0
    relationship_status: str = "active"

class DoctorReviewActionRequest(BaseModel):
    review_id: str
    action: str  # 'UNDER_REVIEW', 'RESOLVED', 'DISMISSED'
    clinician_notes: str
    recommendations: Optional[str] = None

class DoctorLinkPatientRequest(BaseModel):
    patient_identifier: str

class DoctorLinkBatchRequest(BaseModel):
    patient_identifiers: List[str]

class DoctorNudgeRequest(BaseModel):
    patient_id: str
    message: str

class DoctorAvailablePatientItem(BaseModel):
    patient_id: str
    user_id: Optional[str] = None
    name: str
    age: Optional[int] = None
    gender: Optional[str] = "Female"
    email: Optional[str] = ""
    phone: Optional[str] = ""
    username: Optional[str] = ""
    conditions: List[str] = []
    allergies: List[str] = []
    is_connected: bool = False

class DoctorDashboardResponse(BaseModel):
    doctor: DoctorProfileResponse
    patients: List[DoctorPatientItem] = []
    pending_reviews: List[Dict[str, Any]] = []
    recent_symptoms: List[Dict[str, Any]] = []
    safety_alerts_summary: Dict[str, Any] = {}
    medication_intake_summary: List[Dict[str, Any]] = []

# --- Verified Medicine Lookup & Image System ---
class MedicineLookupItem(BaseModel):
    medicine_identifier: str
    medicine_name: str
    brand_name: str
    generic_name: str
    strength: str
    strength_value: float = 500.0
    strength_unit: str = "mg"
    dosage_form: str = "Tablet"
    manufacturer: str
    image_url: Optional[str] = None
    image_thumbnail_url: Optional[str] = None
    image_source: str = "MediGuard Verified Drug Index"
    provider: str = "eVitalRx / MediGuard Index"
    retrieved_at: str
    verification_status: str = "API_MATCHED"
    match_confidence: float = 1.0
    match_level: str = "LEVEL_1_EXACT_BRAND_STRENGTH"
    purpose: Optional[str] = None
    instructions: Optional[str] = "after_meal"
    precautions: Optional[str] = None

# --- Detailed Medication Intake Timeline Report ---
class IntakeTimelineEvent(BaseModel):
    dose_event_id: str
    patient_id: Optional[str] = None
    medication_id: str
    brand_name: str
    generic_name: str
    medicine_name: Optional[str] = None
    strength: str
    dosage: str = "1 tablet"
    scheduled_date: str
    scheduled_time: str
    scheduled_time_formatted: str = "—"
    scheduled_at: Optional[str] = None
    time_of_day: str = "morning"
    meal_relation: Optional[str] = "after_meal"
    reminder_sent_at: Optional[str] = None
    second_reminder_sent_at: Optional[str] = None
    acknowledged_at: Optional[str] = None
    taken_at: Optional[str] = None
    actual_time_formatted: str = "—"
    actual_time_display: str = "—"
    status: str  # 'TAKEN', 'MISSED', 'NOT_CONFIRMED', 'REMINDER_SENT'
    status_label: Optional[str] = None
    late_minutes: Optional[int] = None
    late_description: Optional[str] = None
    recorded_by: Optional[str] = None
    journey_steps: List[Dict[str, Any]] = []
    notes: Optional[str] = None

class DetailedIntakeReportResponse(BaseModel):
    patient_id: str
    patient_name: str
    period_label: str
    start_date: str
    end_date: str
    generated_at: str
    summary: Dict[str, Any]
    adherence_summary: Dict[str, Any] = {}
    timing_patterns: Dict[str, Any]
    medication_breakdown: List[Dict[str, Any]] = []
    timeline: List[IntakeTimelineEvent] = []
    timeline_events: List[IntakeTimelineEvent] = []
    grouped_by_date: Dict[str, List[Dict[str, Any]]] = {}
    current_medications: List[Dict[str, Any]] = []
    missed_dose_history: List[Dict[str, Any]] = []
    stock_summary: List[Dict[str, Any]] = []
    safety_summary: List[Dict[str, Any]] = []
    symptom_reports: List[Dict[str, Any]] = []
    prescription_changes: List[Dict[str, Any]] = []
    disclaimer: str


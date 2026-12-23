const API_BASE = (import.meta.env.VITE_API_BASE_URL || "http://localhost:8000/api").replace(/\/$/, "");

function getAuthHeaders(extraHeaders = {}) {
  const token = typeof localStorage !== "undefined" ? localStorage.getItem("mediguard_token") : null;
  const activePatientId = typeof localStorage !== "undefined" ? localStorage.getItem("mediguard_selected_patient_id") : null;
  return {
    ...(token ? { Authorization: `Bearer ${token}` } : {}),
    ...(activePatientId ? { "X-Patient-Id": activePatientId } : {}),
    ...extraHeaders,
  };
}

async function request(endpoint, options = {}) {
  try {
    const res = await fetch(`${API_BASE}${endpoint}`, {
      ...options,
      headers: {
        "Content-Type": "application/json",
        ...getAuthHeaders(),
        ...(options.headers || {}),
      },
    });

    if (!res.ok) {
      const err = await res.json().catch(() => ({ detail: res.statusText || "Request failed" }));
      const detail = typeof err.detail === "string"
        ? err.detail
        : Array.isArray(err.detail)
          ? err.detail.map((item) => item.msg).filter(Boolean).join(". ")
          : "Unable to complete the request.";
      throw new Error(detail);
    }

    return await res.json();
  } catch (error) {
    throw error;
  }
}

export const api = {
  // Auth
  login: (creds) => request("/auth/login", { method: "POST", body: JSON.stringify(creds) }),
  register: (data) => request("/auth/register", { method: "POST", body: JSON.stringify(data) }),
  logout: () => request("/auth/logout", { method: "POST" }),
  getCurrentUser: () => request("/auth/me"),

  // Doctor & Clinician
  getDoctorProfile: () => request("/doctor/profile"),
  getDoctorDashboard: (patientId = null) => request(`/doctor/dashboard${patientId ? `?patient_id=${encodeURIComponent(patientId)}` : ""}`),
  getDoctorPatients: () => request("/doctor/patients"),
  getDoctorAvailablePatients: () => request("/doctor/available-patients"),
  linkDoctorPatient: (identifier) => request("/doctor/link-patient", { method: "POST", body: JSON.stringify({ patient_identifier: identifier }) }),
  linkDoctorPatientsBatch: (identifiers) => request("/doctor/link-patients-batch", { method: "POST", body: JSON.stringify({ patient_identifiers: identifiers }) }),
  unlinkDoctorPatient: (patientId) => request(`/doctor/patients/${patientId}`, { method: "DELETE" }),
  sendDoctorNudge: (patientId, message) => request("/doctor/nudge", { method: "POST", body: JSON.stringify({ patient_id: patientId, message }) }),
  submitDoctorReviewAction: (reviewId, action, notes, recommendations = "") =>
    request(`/doctor/reviews/${reviewId}/action`, {
      method: "POST",
      body: JSON.stringify({ review_id: reviewId, action, clinician_notes: notes, recommendations })
    }),

  // Profile
  getProfile: () => request("/patient/profile"),
  updateProfile: (data) => request("/patient/profile", { method: "PUT", body: JSON.stringify(data) }),

  // Medications
  getMedications: () => request("/medications"),
  searchMedicines: (q = "") => request(`/medications/search?q=${encodeURIComponent(q)}`),
  lookupMedicine: (query, strength = "", genericName = "", simulateOffline = false) =>
    request(`/medications/lookup?query=${encodeURIComponent(query)}&strength=${encodeURIComponent(strength || "")}&generic_name=${encodeURIComponent(genericName || "")}&simulate_offline=${simulateOffline}`),
  getMedicationDetail: (medId) => request(`/medications/${medId}/detail`),
  addMedication: (data) => request("/medications", { method: "POST", body: JSON.stringify(data) }),
  verifyMedication: (medId) => request(`/medications/${medId}/verify`, { method: "POST" }),
  deactivateMedication: (medId) => request(`/medications/${medId}`, { method: "DELETE" }),
  explainMedication: (medId, lang = "mr") => request(`/medications/${medId}/explain?lang=${lang}`),

  // Schedule & Doses
  getTodaySchedule: () => request("/schedule/today"),
  takeDose: (doseId, recordedBy = "patient") =>
    request(`/doses/${doseId}/take`, { method: "POST", body: JSON.stringify({ recorded_by: recordedBy }) }),
  acknowledgeDose: (doseId) => request(`/doses/${doseId}/acknowledge`, { method: "POST" }),
  snoozeDose: (doseId, minutes = 15) => request(`/doses/${doseId}/snooze?minutes=${minutes}`, { method: "POST" }),
  missDose: (doseId) => request(`/doses/${doseId}/miss`, { method: "POST" }),

  // Adherence
  getAdherence: () => request("/adherence"),

  // Safety
  getSafetyAlerts: () => request("/safety/alerts"),
  analyzeSafety: () => request("/safety/analyze", { method: "POST" }),

  // Caregiver
  getCaregiverDashboard: () => request("/caregiver/dashboard"),
  getCaregiverRelationships: () => request("/caregiver/relationships"),
  getCaregiverMedications: () => request("/caregiver/medications"),
  updateCaregiverConsent: (data) => request("/caregiver/consent", { method: "POST", body: JSON.stringify(data) }),
  inviteCaregiver: (data) => request("/caregiver/invite", { method: "POST", body: JSON.stringify(data) }),
  linkPatient: (data) => request("/caregiver/link-patient", { method: "POST", body: JSON.stringify(data) }),
  getLinkedPatients: () => request("/caregiver/patients"),
  sendDoseNudge: (data) => request("/caregiver/nudge", { method: "POST", body: JSON.stringify(data || {}) }),
  searchPatients: (q) => request(`/caregiver/search-patients?q=${encodeURIComponent(q)}`),

  // Prescription
  getPrescriptionOcrStatus: () => request("/prescription/ocr-status"),
  extractPrescription: async (formData) => {
    const token = typeof localStorage !== "undefined" ? localStorage.getItem("mediguard_token") : null;
    const res = await fetch(`${API_BASE}/prescription/extract`, {
      method: "POST",
      headers: token ? { Authorization: `Bearer ${token}` } : {},
      body: formData,
    });

    if (!res.ok) {
      const err = await res.json().catch(() => ({
        detail: "Could not read this prescription image. Please upload a clearer image."
      }));
      throw new Error(
        typeof err.detail === "string"
          ? err.detail
          : "Could not read this prescription image. Please upload a clearer image."
      );
    }
    return await res.json();
  },
  verifyPrescriptionItem: (data) => request("/prescription/verify", { method: "POST", body: JSON.stringify(data) }),
  applyPrescription: (data) => request("/prescription/apply", { method: "POST", body: JSON.stringify(data) }),

  // Assistant & Voice
  queryAssistant: (query, language = "mr") =>
    request("/assistant/query", { method: "POST", body: JSON.stringify({ query, language }) }),

  // Notifications
  getNotifications: (status = "all") => request(`/notifications?status=${status}`),
  markNotificationRead: (id) => request(`/notifications/${id}/read`, { method: "POST" }),
  markAllNotificationsRead: () => request("/notifications/mark-all-read", { method: "POST" }),

  // Reports
  getReportsSummary: () => request("/reports/summary"),
  getIntakeTimelineReport: ({
    patientId = "",
    period = "7days",
    startDate = "",
    endDate = "",
    medicationId = "ALL",
    statusFilter = "ALL",
    actorRole = "patient",
    actorName = "Patient"
  } = {}) =>
    request(
      `/reports/intake-timeline?${patientId ? `patient_id=${encodeURIComponent(patientId)}&` : ""}period=${encodeURIComponent(period)}` +
      `${startDate ? `&start_date=${encodeURIComponent(startDate)}` : ""}` +
      `${endDate ? `&end_date=${encodeURIComponent(endDate)}` : ""}` +
      `&medication_id=${encodeURIComponent(medicationId)}&status_filter=${encodeURIComponent(statusFilter)}` +
      `&actor_role=${encodeURIComponent(actorRole)}&actor_name=${encodeURIComponent(actorName)}`
    ),
  getIntakeHistoryReport: (params) => api.getIntakeTimelineReport(params || {}),
  logReportAuditAction: (data) => request("/reports/audit-action", { method: "POST", body: JSON.stringify(data) }),

  // Audit Logs
  getAuditLogs: (limit = 50, eventType = "") =>
    request(`/audit/logs?limit=${limit}${eventType ? `&event_type=${eventType}` : ""}`),

  // Risk Score & Complexity
  getRiskScore: () => request("/risk-score"),

  // Adaptive Reminder Intelligence
  getReminderIntelligence: () => request("/reminders/intelligence"),
  saveReminderPreferences: (data) => request("/reminders/preferences", { method: "POST", body: JSON.stringify(data) }),

  // Prescription Timeline & Changes
  getPrescriptionTimeline: () => request("/prescriptions/timeline"),
  applyPrescriptionVersion: (id) => request(`/prescriptions/timeline/${id}/apply`, { method: "POST" }),

  // Professional Review Request
  getProfessionalReviews: () => request("/professional-review"),
  submitProfessionalReview: (data) => request("/professional-review", { method: "POST", body: JSON.stringify(data) }),
  updateProfessionalReviewStatus: (id, status, notes = "") =>
    request(`/professional-review/${id}/status`, { method: "POST", body: JSON.stringify({ status, reviewer_notes: notes }) }),

  // Emergency Medication Card
  getMedicationCard: () => request("/medication-card"),

  // Inventory & Stock Tracking
  getInventory: () => request("/inventory"),
  adjustInventory: (medId, newQuantity, reason) =>
    request(`/inventory/${medId}/adjust`, { method: "POST", body: JSON.stringify({ new_quantity: newQuantity, reason }) }),
  refillInventory: (medId, addedQuantity, notes = "") =>
    request(`/inventory/${medId}/refill`, { method: "POST", body: JSON.stringify({ added_quantity: addedQuantity, notes }) }),
  getInventoryLogs: (medId = "") =>
    request(`/inventory/logs${medId ? `?medication_id=${medId}` : ""}`),

  // Symptom Reporting & Timeline
  getSymptoms: () => request("/symptoms"),
  reportSymptom: (data) => request("/symptoms", { method: "POST", body: JSON.stringify(data) }),
  getSymptomSummary: () => request("/symptoms/summary"),

  // Escalation & Preferences
  getEscalationHistory: () => request("/escalation/history"),
  getEscalationRules: () => request("/escalation/rules"),
  getNotificationPreferences: () => request("/preferences/notifications"),
  updateNotificationPreferences: (data) => request("/preferences/notifications", { method: "PUT", body: JSON.stringify(data) }),

  // Privacy & Consent Center
  getPrivacyConsent: () => request("/privacy/consent"),
  updatePrivacyConsent: (data) => request("/privacy/consent", { method: "PUT", body: JSON.stringify(data) }),
  revokeCaregiverAccess: (caregiverId) =>
    request("/privacy/revoke", { method: "POST", body: JSON.stringify({ caregiver_id: caregiverId }) }),

  // Demo / Developer Controls
  simulateDemo: (action) => request("/demo/simulate", { method: "POST", body: JSON.stringify({ action }) }),
  resetDemo: () => request("/demo/reset", { method: "POST" })
};
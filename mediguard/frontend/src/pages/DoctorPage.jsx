import React, { useState, useEffect } from "react";
import { api } from "../services/api";
import { useDemo } from "../context/DemoContext";
import { useLanguage } from "../context/LanguageContext";
import { MedicineImage } from "../components/MedicineImage";
import { BatchConnectPatientsModal } from "../components/BatchConnectPatientsModal";
import { ReadAloudButton } from "../components/ReadAloudButton";
import {
  Stethoscope,
  UserCheck,
  ShieldCheck,
  AlertTriangle,
  Clock,
  Pill,
  Activity,
  FileText,
  CheckCircle2,
  FileCheck,
  Send,
  Building,
  RefreshCw,
  Phone,
  Mail,
  TrendingUp,
  UserPlus,
  Users,
  UserMinus,
  Search,
  MessageSquare,
  Sparkles,
  ChevronRight,
  AlertCircle,
  X
} from "lucide-react";

export const DoctorPage = ({ currentUser, onNavigate }) => {
  const { t, tr } = useLanguage();
  const { refreshKey, triggerRefresh } = useDemo();

  const [loading, setLoading] = useState(true);
  const [dashboardData, setDashboardData] = useState(null);
  const [linkedPatients, setLinkedPatients] = useState([]);
  const [selectedPatientId, setSelectedPatientId] = useState(null);
  const [medications, setMedications] = useState([]);
  const [searchPatientQuery, setSearchPatientQuery] = useState("");

  // Modal states
  const [isBatchModalOpen, setIsBatchModalOpen] = useState(false);
  const [isAdvisoryModalOpen, setIsAdvisoryModalOpen] = useState(false);
  const [advisoryMessage, setAdvisoryMessage] = useState("");
  const [advisoryLoading, setAdvisoryLoading] = useState(false);
  const [advisorySuccess, setAdvisorySuccess] = useState("");
  const [unlinkLoadingId, setUnlinkLoadingId] = useState(null);

  // Review action form state
  const [selectedReview, setSelectedReview] = useState(null);
  const [actionStatus, setActionStatus] = useState("RESOLVED");
  const [clinicianNotes, setClinicianNotes] = useState(
    "Advised patient to strictly take Metformin with substantial breakfast rather than empty stomach."
  );
  const [recommendations, setRecommendations] = useState(
    "Take immediately after breakfast. Ensure adequate hydration."
  );
  const [actionLoading, setActionLoading] = useState(false);
  const [actionSuccess, setActionSuccess] = useState("");

  const loadDoctorData = async () => {
    try {
      setLoading(true);
      const [dash, patientsList] = await Promise.all([
        api.getDoctorDashboard().catch(() => null),
        api.getDoctorPatients().catch(() => [])
      ]);

      setDashboardData(dash);
      const patients = Array.isArray(patientsList) ? patientsList : (dash?.patients || []);
      setLinkedPatients(patients);

      // Determine active patient
      let activeId = selectedPatientId;
      if (!activeId || !patients.some((p) => p.patient_id === activeId)) {
        activeId = patients.length > 0 ? patients[0].patient_id : null;
        setSelectedPatientId(activeId);
      }

      // Load medications for active patient or general medications
      if (activeId) {
        const meds = await api.getMedications().catch(() => []);
        setMedications(Array.isArray(meds) ? meds : []);
      } else {
        setMedications([]);
      }

      if (dash?.pending_reviews && dash.pending_reviews.length > 0) {
        setSelectedReview(dash.pending_reviews[0]);
      }
    } catch (err) {
      console.error("Failed to load doctor portal data:", err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadDoctorData();
  }, [refreshKey, selectedPatientId]);

  const handleSelectPatient = (patientId) => {
    setSelectedPatientId(patientId);
  };

  const handleUnlinkPatient = async (e, patientId, patientName) => {
    e.stopPropagation();
    if (!window.confirm(tr(
      `Are you sure you want to disconnect patient ${patientName}?`,
      `क्या आप वाकई मरीज ${patientName} को डिस्कनेक्ट करना चाहते हैं?`,
      `तुम्हाला नक्की रुग्ण ${patientName} डिस्कनेक्ट करायचा आहे का?`
    ))) {
      return;
    }

    try {
      setUnlinkLoadingId(patientId);
      await api.unlinkDoctorPatient(patientId);
      triggerRefresh();
      await loadDoctorData();
    } catch (err) {
      console.error("Failed to unlink patient:", err);
    } finally {
      setUnlinkLoadingId(null);
    }
  };

  const handleSendAdvisory = async (e) => {
    e.preventDefault();
    if (!selectedPatientId || !advisoryMessage.trim()) return;

    try {
      setAdvisoryLoading(true);
      await api.sendDoctorNudge(selectedPatientId, advisoryMessage.trim());
      setAdvisorySuccess(tr(
        "Clinical advisory sent to patient successfully!",
        "मरीज़ को क्लिनिकल परामर्श सफलतापूर्वक भेजा गया!",
        "रुग्णाला क्लिनिकल सल्ला यशस्वीरित्या पाठवला!"
      ));
      setAdvisoryMessage("");
      setTimeout(() => {
        setIsAdvisoryModalOpen(false);
        setAdvisorySuccess("");
      }, 1600);
    } catch (err) {
      console.error("Failed to send advisory:", err);
    } finally {
      setAdvisoryLoading(false);
    }
  };

  const handleSubmitReviewAction = async (e) => {
    e.preventDefault();
    if (!selectedReview) return;
    try {
      setActionLoading(true);
      await api.submitDoctorReviewAction(
        selectedReview.id,
        actionStatus,
        clinicianNotes,
        recommendations
      );
      setActionSuccess(
        tr(
          `Review request marked as ${actionStatus.replace("_", " ")}.`,
          `समीक्षा अनुरोध को ${actionStatus} के रूप में चिह्नित किया गया।`,
          `पुनरावलोकन विनंती ${actionStatus} म्हणून चिन्हांकित केली.`
        )
      );
      triggerRefresh();
      setTimeout(() => setActionSuccess(""), 4000);
      await loadDoctorData();
    } catch (err) {
      console.error("Failed to submit review action:", err);
    } finally {
      setActionLoading(false);
    }
  };

  const doctor = dashboardData?.doctor || {
    doctor_name: currentUser?.full_name || "Dr. Professional",
    specialization: "General Medicine / Healthcare Professional",
    clinic_hospital_name: "MediGuard Clinical Network",
    verified: true
  };

  // Find active patient or fallback
  const activePatient =
    linkedPatients.find((p) => p.patient_id === selectedPatientId) ||
    linkedPatients[0] ||
    null;

  const pendingReviews = dashboardData?.pending_reviews || [];
  const recentSymptoms = dashboardData?.recent_symptoms || [];
  const medicationIntakeSummary = dashboardData?.medication_intake_summary || [];

  // Filter linked patients by search query
  const filteredLinkedPatients = linkedPatients.filter((p) => {
    const q = searchPatientQuery.toLowerCase().trim();
    if (!q) return true;
    return (
      p.patient_name?.toLowerCase().includes(q) ||
      p.patient_id?.toLowerCase().includes(q) ||
      p.conditions?.some((c) => c.toLowerCase().includes(q))
    );
  });

  // Calculate cohort stats
  const totalPatients = linkedPatients.length;
  const avgAdherence =
    totalPatients > 0
      ? Math.round(
          linkedPatients.reduce((sum, p) => sum + (p.adherence_7day || 0), 0) / totalPatients
        )
      : 0;
  const totalAlerts = dashboardData?.safety_alerts_summary?.total_active || 0;

  return (
    <div className="w-full max-w-[1440px] mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-8 animate-fadeIn">
      {/* Clinician Portal Header */}
      <div className="bg-gradient-to-r from-slate-950 via-teal-950 to-slate-900 rounded-3xl p-6 sm:p-8 text-white shadow-xl border border-teal-800/40 relative overflow-hidden">
        <div className="relative z-10 flex flex-col md:flex-row md:items-center justify-between gap-6">
          <div className="flex items-start sm:items-center space-x-4">
            <div className="w-16 h-16 rounded-2xl bg-teal-500/20 border border-teal-400/40 flex items-center justify-center text-teal-300 shadow-inner shrink-0">
              <Stethoscope className="w-9 h-9 stroke-[2.2]" />
            </div>
            <div>
              <div className="flex items-center space-x-2">
                <h1 className="text-2xl sm:text-3xl font-black tracking-tight">
                  {doctor.doctor_name || t("doctor.verified_clinician")}
                </h1>
                <span className="inline-flex items-center space-x-1 px-2.5 py-0.5 rounded-full bg-emerald-500/20 border border-emerald-400/40 text-emerald-300 text-xs font-bold">
                  <ShieldCheck className="w-3.5 h-3.5 inline mr-1" />
                  {t("doctor.verified_clinician")}
                </span>
              </div>
              <p className="text-sm font-semibold text-teal-200/90 mt-0.5">
                {doctor.specialization || "Clinical Physician"}
                {doctor.license_number ? ` • ${doctor.license_number}` : ""}
              </p>
              <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-slate-300 mt-2 font-medium">
                {doctor.clinic_hospital_name && (
                  <span className="flex items-center gap-1">
                    <Building className="w-3.5 h-3.5 text-teal-400" />
                    {doctor.clinic_hospital_name}
                  </span>
                )}
                {doctor.phone && (
                  <span className="flex items-center gap-1">
                    <Phone className="w-3.5 h-3.5 text-teal-400" />
                    {doctor.phone}
                  </span>
                )}
                {doctor.email && (
                  <span className="flex items-center gap-1">
                    <Mail className="w-3.5 h-3.5 text-teal-400" />
                    {doctor.email}
                  </span>
                )}
              </div>
            </div>
          </div>

          {/* Clinician Action Buttons */}
          <div className="flex flex-wrap items-center gap-2.5 self-start md:self-auto">
            {/* Primary Multi-Patient Connect Button */}
            <button
              type="button"
              onClick={() => setIsBatchModalOpen(true)}
              className="flex items-center space-x-2 px-4 py-2.5 rounded-xl bg-teal-500 hover:bg-teal-400 text-slate-950 text-xs font-black shadow-lg shadow-teal-500/25 transition active:scale-95 cursor-pointer"
            >
              <UserPlus className="w-4 h-4 stroke-[2.5]" />
              <span>{tr("Connect Patients", "मरीज़ जोड़ें", "रुग्ण जोडा")}</span>
              <span className="ml-1 px-1.5 py-0.2 rounded-md bg-teal-900/30 text-[10px] font-extrabold uppercase">
                {tr("Batch", "बैच", "बॅच")}
              </span>
            </button>

            {onNavigate && (
              <button
                type="button"
                onClick={() => onNavigate("reports")}
                className="flex items-center space-x-1.5 px-3.5 py-2.5 rounded-xl bg-slate-800/80 hover:bg-slate-700/80 text-teal-200 border border-teal-700/40 text-xs font-bold transition cursor-pointer"
              >
                <FileText className="w-3.5 h-3.5" />
                <span>{t("doctor.view_full_intake_timeline")}</span>
              </button>
            )}

            <button
              type="button"
              onClick={loadDoctorData}
              className="flex items-center space-x-1.5 px-3 py-2.5 rounded-xl bg-slate-800/80 hover:bg-slate-700/80 text-teal-300 border border-teal-700/40 text-xs font-bold transition cursor-pointer"
              title={t("doctor.refresh_records")}
            >
              <RefreshCw className={`w-3.5 h-3.5 ${loading ? "animate-spin" : ""}`} />
            </button>
          </div>
        </div>
      </div>

      {/* Cohort Level Metrics Bar */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="p-4 sm:p-5 rounded-3xl bg-white border border-slate-200/90 shadow-xs flex items-center justify-between">
          <div>
            <span className="text-xs font-bold uppercase tracking-wider text-slate-500 block mb-1">
              {tr("Connected Patients", "जुड़े हुए मरीज़", "जोडलेले रुग्ण")}
            </span>
            <div className="text-2xl font-black text-slate-900">{totalPatients}</div>
            <span className="text-[11px] text-teal-700 font-bold">
              {totalPatients > 0
                ? tr("Active clinical panel", "सक्रिय क्लिनिकल पैनल", "सक्रिय क्लिनिकल पॅनेल")
                : tr("No patients linked yet", "कोई मरीज़ अभी नहीं जुड़ा", "कोणताही रुग्ण जोडलेला नाही")}
            </span>
          </div>
          <div className="w-12 h-12 rounded-2xl bg-teal-50 border border-teal-100 flex items-center justify-center text-teal-700">
            <Users className="w-6 h-6" />
          </div>
        </div>

        <div className="p-4 sm:p-5 rounded-3xl bg-white border border-slate-200/90 shadow-xs flex items-center justify-between">
          <div>
            <span className="text-xs font-bold uppercase tracking-wider text-slate-500 block mb-1">
              {tr("Avg. Regimen Adherence", "औसत दवा अनुपालन", "सरासरी औषध पालन")}
            </span>
            <div className="text-2xl font-black text-teal-800">{avgAdherence}%</div>
            <span className="text-[11px] text-slate-500 font-semibold">
              {tr("7-day cohort average", "7-दिवसीय समूह औसत", "७-दिवसीय समूह सरासरी")}
            </span>
          </div>
          <div className="w-12 h-12 rounded-2xl bg-emerald-50 border border-emerald-100 flex items-center justify-center text-emerald-700">
            <TrendingUp className="w-6 h-6" />
          </div>
        </div>

        <div className="p-4 sm:p-5 rounded-3xl bg-white border border-slate-200/90 shadow-xs flex items-center justify-between">
          <div>
            <span className="text-xs font-bold uppercase tracking-wider text-slate-500 block mb-1">
              {tr("Pending Case Reviews", "लंबित केस समीक्षाएं", "प्रलंबित केस पुनरावलोकने")}
            </span>
            <div className="text-2xl font-black text-indigo-900">{pendingReviews.length}</div>
            <span className="text-[11px] text-slate-500 font-semibold">
              {pendingReviews.length > 0
                ? tr("Requires clinical action", "क्लिनिकल कार्रवाई आवश्यक", "क्लिनिकल कृती आवश्यक")
                : tr("All reviews up to date", "सभी समीक्षाएं अद्यतित", "सर्व पुनरावलोकने अद्ययावत")}
            </span>
          </div>
          <div className="w-12 h-12 rounded-2xl bg-indigo-50 border border-indigo-100 flex items-center justify-center text-indigo-700">
            <FileCheck className="w-6 h-6" />
          </div>
        </div>

        <div className="p-4 sm:p-5 rounded-3xl bg-white border border-slate-200/90 shadow-xs flex items-center justify-between">
          <div>
            <span className="text-xs font-bold uppercase tracking-wider text-slate-500 block mb-1">
              {tr("Active Risk Alerts", "सक्रिय जोखिम अलर्ट", "सक्रिय जोखीम सूचना")}
            </span>
            <div className="text-2xl font-black text-amber-900">{totalAlerts}</div>
            <span className="text-[11px] text-slate-500 font-semibold">
              {totalAlerts > 0
                ? tr("Interactions / missed doses", "इंटरैक्शन / छूटी खुराक", "परस्पर परिणाम / चुकलेला डोस")
                : tr("Zero active safety alerts", "शून्य सक्रिय सुरक्षा अलर्ट", "शून्य सक्रिय सुरक्षितता सूचना")}
            </span>
          </div>
          <div className="w-12 h-12 rounded-2xl bg-amber-50 border border-amber-100 flex items-center justify-center text-amber-700">
            <AlertTriangle className="w-6 h-6" />
          </div>
        </div>
      </div>

      {/* Multi-Patient Roster & Selector Bar */}
      <div className="bg-white rounded-3xl p-6 sm:p-7 border border-slate-200/90 shadow-xs space-y-5">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-3 border-b border-slate-100">
          <div className="flex items-center space-x-3">
            <div className="w-10 h-10 rounded-xl bg-teal-100 text-teal-800 flex items-center justify-center">
              <Users className="w-5 h-5" />
            </div>
            <div>
              <h2 className="text-xl font-black text-slate-900">
                {tr("Connected Patient Roster", "जुड़े हुए मरीज़ों की सूची", "जोडलेल्या रुग्णांची यादी")}
              </h2>
              <p className="text-xs text-slate-500 font-medium">
                {tr(
                  "Select a patient to inspect their daily regimen, triage interactions, or send clinical advisories.",
                  "उनकी दैनिक खुराक, इंटरैक्शन की जांच करने या क्लिनिकल परामर्श भेजने के लिए एक मरीज़ चुनें।",
                  "त्यांचे दैनंदिन पथ्य, परस्पर परिणामांचे वर्गीकरण करण्यासाठी किंवा क्लिनिकल सल्ला देण्यासाठी रुग्ण निवडा."
                )}
              </p>
            </div>
          </div>

          <div className="flex items-center space-x-2.5">
            {linkedPatients.length > 3 && (
              <div className="relative">
                <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-2.5" />
                <input
                  type="text"
                  value={searchPatientQuery}
                  onChange={(e) => setSearchPatientQuery(e.target.value)}
                  placeholder={tr("Filter patients...", "मरीज़ फ़िल्टर करें...", "रुग्ण फिल्टर करा...")}
                  className="pl-8 pr-2.5 py-1.5 text-xs rounded-xl border border-slate-200 bg-slate-50 focus:outline-teal-600 w-40"
                />
              </div>
            )}

            <button
              type="button"
              onClick={() => setIsBatchModalOpen(true)}
              className="flex items-center space-x-1.5 px-3.5 py-2 rounded-xl bg-teal-50 hover:bg-teal-100 text-teal-800 border border-teal-200 text-xs font-bold transition cursor-pointer"
            >
              <UserPlus className="w-3.5 h-3.5" />
              <span>{tr("+ Connect More", "+ और जोड़ें", "+ आणखी जोडा")}</span>
            </button>
          </div>
        </div>

        {/* Patient Cards / Switcher List */}
        {linkedPatients.length === 0 ? (
          /* Empty State: No Patients Connected */
          <div className="p-8 sm:p-12 text-center rounded-2xl bg-gradient-to-b from-teal-50/40 to-slate-50 border-2 border-dashed border-teal-200/80 space-y-4">
            <div className="w-16 h-16 rounded-3xl bg-teal-100 text-teal-700 flex items-center justify-center mx-auto shadow-inner">
              <Users className="w-8 h-8" />
            </div>
            <div className="max-w-md mx-auto">
              <h3 className="text-lg font-black text-slate-900">
                {tr("No Patients Connected Yet", "कोई मरीज़ अभी जुड़ा नहीं है", "अद्याप कोणताही रुग्ण जोडलेला नाही")}
              </h3>
              <p className="text-xs text-slate-500 font-medium mt-1">
                {tr(
                  "As a verified clinician, you can connect multiple patients at the same time to manage medications, monitor adherence, and review safety alerts.",
                  "एक सत्यापित चिकित्सक के रूप में, आप दवाओं का प्रबंधन करने, अनुपालन की निगरानी करने और सुरक्षा अलर्ट की समीक्षा करने के लिए एक साथ कई मरीज़ों को जोड़ सकते हैं।",
                  "सत्यापित डॉक्टर म्हणून, आपण औषधे व्यवस्थापित करण्यासाठी, पालनाचे निरीक्षण करण्यासाठी आणि सुरक्षितता सूचनांचे पुनरावलोकन करण्यासाठी एकाच वेळी अनेक रुग्ण जोडू शकता."
                )}
              </p>
            </div>
            <button
              type="button"
              onClick={() => setIsBatchModalOpen(true)}
              className="inline-flex items-center space-x-2 px-6 py-3 rounded-2xl bg-teal-700 hover:bg-teal-800 text-white text-xs font-black shadow-lg transition active:scale-95 cursor-pointer"
            >
              <UserPlus className="w-4 h-4" />
              <span>{tr("Connect Multiple Patients at Once", "एक साथ कई मरीज़ जोड़ें", "एकाच वेळी अनेक रुग्ण जोडा")}</span>
            </button>
          </div>
        ) : (
          /* Populated Patient Grid */
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3.5">
            {filteredLinkedPatients.map((p) => {
              const isSelected = p.patient_id === selectedPatientId;
              const isUnlinking = unlinkLoadingId === p.patient_id;

              return (
                <div
                  key={p.patient_id}
                  onClick={() => handleSelectPatient(p.patient_id)}
                  className={`p-4 rounded-2xl border transition relative flex flex-col justify-between cursor-pointer ${
                    isSelected
                      ? "bg-teal-50/90 border-teal-500 shadow-md ring-2 ring-teal-500/20"
                      : "bg-white hover:bg-slate-50 border-slate-200 shadow-2xs"
                  }`}
                >
                  <div className="space-y-2">
                    <div className="flex items-start justify-between gap-2">
                      <div className="flex items-center space-x-2.5 min-w-0">
                        <div
                          className={`w-9 h-9 rounded-xl flex items-center justify-center font-black text-xs shrink-0 ${
                            isSelected
                              ? "bg-teal-700 text-white"
                              : "bg-teal-100 text-teal-800"
                          }`}
                        >
                          {p.patient_name?.[0] || "P"}
                        </div>
                        <div className="min-w-0">
                          <h4 className="text-xs font-black text-slate-900 truncate">
                            {p.patient_name}
                          </h4>
                          <span className="text-[10px] text-slate-500 font-bold block">
                            {p.age ? `${p.age}y` : ""} {p.gender ? `• ${p.gender}` : ""}
                          </span>
                        </div>
                      </div>

                      {/* Disconnect button */}
                      <button
                        type="button"
                        onClick={(e) => handleUnlinkPatient(e, p.patient_id, p.patient_name)}
                        disabled={isUnlinking}
                        title={tr("Disconnect Patient", "मरीज़ डिस्कनेक्ट करें", "रुग्ण डिस्कनेक्ट करा")}
                        className="text-slate-400 hover:text-rose-600 p-1 rounded-lg hover:bg-rose-50 transition cursor-pointer"
                      >
                        <UserMinus className="w-3.5 h-3.5" />
                      </button>
                    </div>

                    {/* Conditions pills */}
                    {p.conditions && p.conditions.length > 0 && (
                      <div className="flex flex-wrap gap-1">
                        {p.conditions.slice(0, 2).map((c, i) => (
                          <span
                            key={i}
                            className="px-1.5 py-0.5 rounded-md bg-slate-100 text-slate-700 text-[10px] font-semibold"
                          >
                            {c}
                          </span>
                        ))}
                      </div>
                    )}
                  </div>

                  {/* Bottom stats pill */}
                  <div className="mt-3 pt-2.5 border-t border-slate-100 flex items-center justify-between text-[11px]">
                    <span
                      className={`font-black px-2 py-0.5 rounded-full ${
                        (p.adherence_7day || 0) >= 80
                          ? "bg-emerald-100 text-emerald-800"
                          : (p.adherence_7day || 0) >= 50
                          ? "bg-amber-100 text-amber-800"
                          : "bg-rose-100 text-rose-800"
                      }`}
                    >
                      {p.adherence_7day || 0}% {tr("Adherence", "अनुपालन", "पालन")}
                    </span>

                    {isSelected ? (
                      <span className="text-[10px] font-black text-teal-800 uppercase tracking-wider flex items-center gap-0.5">
                        <CheckCircle2 className="w-3 h-3 text-teal-600 inline" />
                        {tr("Active", "सक्रिय", "सक्रिय")}
                      </span>
                    ) : (
                      <span className="text-[10px] font-bold text-slate-400 hover:text-teal-700">
                        {tr("View details →", "विवरण देखें →", "तपशील पहा →")}
                      </span>
                    )}
                  </div>
                </div>
              );
            })}

            {/* Quick Card: Add More Patients */}
            <div
              onClick={() => setIsBatchModalOpen(true)}
              className="p-4 rounded-2xl border-2 border-dashed border-teal-200 hover:border-teal-400 bg-teal-50/20 hover:bg-teal-50/50 transition flex flex-col items-center justify-center text-center space-y-2 cursor-pointer min-h-[120px]"
            >
              <div className="w-8 h-8 rounded-xl bg-teal-100 text-teal-700 flex items-center justify-center">
                <UserPlus className="w-4 h-4" />
              </div>
              <div>
                <span className="text-xs font-black text-teal-900 block">
                  {tr("Connect More Patients", "और मरीज़ जोड़ें", "आणखी रुग्ण जोडा")}
                </span>
                <span className="text-[10px] text-slate-500 font-semibold">
                  {tr("Batch link in 1 click", "1 क्लिक में बैच लिंक", "१ क्लिकमध्ये बॅच लिंक")}
                </span>
              </div>
            </div>
          </div>
        )}
      </div>

      {/* Active Patient Consultation Workspace */}
      {activePatient && (
        <div className="space-y-8 animate-fadeIn">
          {/* Active Patient Header Banner */}
          <div className="bg-white rounded-3xl p-6 sm:p-7 border border-slate-200/90 shadow-xs space-y-6">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-4 border-b border-slate-100">
              <div>
                <span className="text-xs font-black uppercase tracking-wider text-teal-700">
                  {t("doctor.active_patient_consultation")}
                </span>
                <div className="flex items-center space-x-3 mt-1">
                  <h2 className="text-2xl font-black text-slate-900">
                    {activePatient.patient_name}
                  </h2>
                  <span className="px-2.5 py-0.5 rounded-full bg-slate-100 border border-slate-200 text-slate-700 text-xs font-bold">
                    {activePatient.age ? `${activePatient.age}y` : ""} • {activePatient.gender || "Patient"}
                  </span>
                  <span className="px-2.5 py-0.5 rounded-full bg-teal-50 border border-teal-200 text-teal-800 text-xs font-bold">
                    {t("doctor.connected_patient")}
                  </span>
                </div>
              </div>

              {/* Action buttons for active patient */}
              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={() => setIsAdvisoryModalOpen(true)}
                  className="flex items-center space-x-1.5 px-3.5 py-2 rounded-xl bg-teal-700 hover:bg-teal-800 text-white text-xs font-black shadow-xs transition cursor-pointer"
                >
                  <MessageSquare className="w-3.5 h-3.5" />
                  <span>{tr("Send Clinical Advisory", "क्लिनिकल परामर्श भेजें", "क्लिनिकल सल्ला पाठवा")}</span>
                </button>

                <ReadAloudButton
                  getText={() =>
                    `${doctor.doctor_name || t("doctor.verified_clinician")}. ${t("doctor.connected_patient")}: ${
                      activePatient.patient_name
                    }. ${t("dashboard.seven_day_adherence")}: ${activePatient.adherence_7day}%. ${t(
                      "doctor.professional_notice"
                    )}`
                  }
                />
              </div>
            </div>

            {/* Conditions & Allergies pills */}
            <div className="flex flex-wrap items-center gap-2">
              <span className="text-xs font-bold text-slate-500 mr-1">
                {tr("Diagnoses & Allergies:", "निदान और एलर्जी:", "निदान आणि ऍलर्जी:")}
              </span>
              {activePatient.conditions?.map((c, i) => (
                <span
                  key={i}
                  className="px-2.5 py-1 rounded-lg bg-slate-100 text-slate-800 text-xs font-semibold"
                >
                  {c}
                </span>
              ))}
              {activePatient.allergies?.map((a, i) => (
                <span
                  key={i}
                  className="px-2.5 py-1 rounded-lg bg-rose-50 text-rose-800 border border-rose-200 text-xs font-bold flex items-center gap-1"
                >
                  <AlertCircle className="w-3 h-3 text-rose-600 inline" />
                  {tr("Allergy", "एलर्जी", "ऍलर्जी")}: {a}
                </span>
              ))}
              {(!activePatient.conditions || activePatient.conditions.length === 0) &&
                (!activePatient.allergies || activePatient.allergies.length === 0) && (
                  <span className="text-xs text-slate-400 font-medium">
                    {tr("No specific chronic conditions listed", "कोई विशेष पुरानी बीमारी सूचीबद्ध नहीं है", "कोणताही विशिष्ट जुनाट आजार सूचीबद्ध नाही")}
                  </span>
                )}
            </div>

            {/* 4 Clinical Stat Cards for Selected Patient */}
            <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
              <div className="p-4 rounded-2xl bg-teal-50/60 border border-teal-100">
                <div className="flex items-center justify-between text-teal-800 mb-1">
                  <span className="text-xs font-bold uppercase tracking-wider">{t("dashboard.seven_day_adherence")}</span>
                  <TrendingUp className="w-4 h-4 text-teal-600" />
                </div>
                <div className="text-2xl font-black text-teal-900">{activePatient.adherence_7day || 0}%</div>
              </div>

              <div className="p-4 rounded-2xl bg-blue-50/60 border border-blue-100">
                <div className="flex items-center justify-between text-blue-800 mb-1">
                  <span className="text-xs font-bold uppercase tracking-wider">{t("inventory.active_medicines")}</span>
                  <Pill className="w-4 h-4 text-blue-600" />
                </div>
                <div className="text-2xl font-black text-blue-900">{medications.length}</div>
              </div>

              <div className="p-4 rounded-2xl bg-amber-50/60 border border-amber-100">
                <div className="flex items-center justify-between text-amber-800 mb-1">
                  <span className="text-xs font-bold uppercase tracking-wider">{t("dashboard.safety_review")}</span>
                  <AlertTriangle className="w-4 h-4 text-amber-600" />
                </div>
                <div className="text-2xl font-black text-amber-900">
                  {dashboardData?.safety_alerts_summary?.total_active || 0}
                </div>
              </div>

              <div className="p-4 rounded-2xl bg-indigo-50/60 border border-indigo-100">
                <div className="flex items-center justify-between text-indigo-800 mb-1">
                  <span className="text-xs font-bold uppercase tracking-wider">{t("doctor.clinical_case_review")}</span>
                  <FileCheck className="w-4 h-4 text-indigo-600" />
                </div>
                <div className="text-2xl font-black text-indigo-900">{pendingReviews.length}</div>
              </div>
            </div>
          </div>

          {/* Main Grid: Per-Medicine Intake Summary, Prescribed Regimen & Clinical Review Form */}
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
            <div className="lg:col-span-2 space-y-6">
              {/* Doctor View: Per-Medication Intake Summary */}
              <div className="bg-white rounded-3xl p-6 sm:p-7 border border-slate-200/90 shadow-xs space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <h3 className="text-xl font-black text-slate-900 flex items-center gap-2">
                      <Clock className="w-5 h-5 text-teal-600" />
                      {t("doctor.per_med_intake_summary")}
                    </h3>
                  </div>
                  {onNavigate && (
                    <button
                      type="button"
                      onClick={() => onNavigate("reports")}
                      className="px-3.5 py-2 rounded-xl bg-teal-700 hover:bg-teal-800 text-white text-xs font-black shadow-xs transition cursor-pointer"
                    >
                      {t("doctor.view_full_intake_timeline")}
                    </button>
                  )}
                </div>

                {medicationIntakeSummary.length === 0 ? (
                  <div className="p-6 rounded-2xl bg-slate-50 border border-slate-200 text-center text-slate-500 text-xs">
                    {tr("No dose intake records logged for this period.", "इस अवधि के लिए कोई खुराक सेवन रिकॉर्ड दर्ज नहीं है।", "या कालावधीसाठी कोणताही डोस सेवन रेकॉर्ड नोंदवलेला नाही.")}
                  </div>
                ) : (
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                    {medicationIntakeSummary.map((item) => (
                      <div
                        key={item.medication_id}
                        className="p-4 rounded-2xl bg-slate-50 border border-slate-200 flex flex-col justify-between"
                      >
                        <div>
                          <span className="text-sm font-black text-slate-900 block">{item.brand_name}</span>
                          <span className="text-xs font-bold text-teal-700">
                            {item.generic_name} • {item.strength}
                          </span>
                        </div>
                        <div className="mt-3 pt-2 border-t border-slate-200 flex items-center justify-between">
                          <span className="text-xs font-extrabold text-slate-800">
                            {item.taken} / {item.total_scheduled} {t("dashboard.taken")}
                          </span>
                          <span
                            className={`px-2 py-0.5 rounded-full text-[11px] font-black ${
                              item.adherence_percentage >= 85
                                ? "bg-emerald-100 text-emerald-800"
                                : "bg-amber-100 text-amber-800"
                            }`}
                          >
                            {item.adherence_percentage}%
                          </span>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              {/* Active Medication Regimen */}
              <div className="bg-white rounded-3xl p-6 sm:p-7 border border-slate-200/90 shadow-xs">
                <div className="flex items-center justify-between mb-4">
                  <div>
                    <h3 className="text-xl font-black text-slate-900 flex items-center gap-2">
                      <Pill className="w-5 h-5 text-teal-600" />
                      {t("doctor.prescribed_regimen")}
                    </h3>
                  </div>
                  <span className="text-xs font-bold px-2.5 py-1 bg-slate-100 text-slate-700 rounded-lg">
                    {medications.length} {tr("Medicines", "दवाएं", "औषधे")}
                  </span>
                </div>

                {medications.length === 0 ? (
                  <div className="p-8 text-center bg-slate-50 rounded-2xl border border-slate-200 text-slate-500 text-xs">
                    {tr("No active medications found for this patient.", "इस मरीज के लिए कोई सक्रिय दवा नहीं मिली।", "या रुग्णासाठी कोणतीही सक्रिय औषधे आढळली नाहीत.")}
                  </div>
                ) : (
                  <div className="space-y-4">
                    {medications.map((med) => (
                      <div
                        key={med.id}
                        className="p-4 rounded-2xl border border-slate-200/80 bg-slate-50/40 hover:bg-slate-50 transition flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4"
                      >
                        <div className="flex items-center space-x-4">
                          <MedicineImage medication={med} size="sm" showProvenance={false} />

                          <div>
                            <div className="flex flex-wrap items-center gap-2">
                              <span className="text-base font-black text-slate-900">
                                {med.brand_name || med.generic_name}
                              </span>
                              <span className="text-xs font-bold text-teal-700">({med.generic_name})</span>
                              <span className="px-2 py-0.5 rounded-full bg-teal-50 border border-teal-200 text-teal-800 text-[11px] font-black">
                                {med.strength}
                              </span>
                            </div>
                            <p className="text-xs font-semibold text-slate-600 mt-1">
                              💊 {med.dosage} • {t(med.frequency || "once_daily")} • 🕐 {t(med.timing || "morning")}
                            </p>
                            <p className="text-xs text-slate-500 mt-0.5">
                              {t(`instruction_${med.instructions || "after_meal"}`)}
                              {med.manufacturer ? ` • ${med.manufacturer}` : ""}
                            </p>
                          </div>
                        </div>

                        <div className="flex sm:flex-col items-end gap-1.5 shrink-0 self-end sm:self-center">
                          <span className="inline-flex items-center space-x-1 px-2.5 py-0.5 rounded-md text-[10px] font-black uppercase bg-emerald-50 text-emerald-800 border border-emerald-200">
                            <ShieldCheck className="w-3 h-3 text-emerald-600 inline mr-1" />
                            {t("medications.verified")}
                          </span>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>

            {/* Right Column: Case Review Action & Symptoms */}
            <div className="space-y-6">
              {actionSuccess && (
                <div className="bg-emerald-600 text-white font-bold p-4 rounded-2xl shadow-lg flex items-center space-x-2">
                  <CheckCircle2 className="w-5 h-5 shrink-0" />
                  <span className="text-xs sm:text-sm">{actionSuccess}</span>
                </div>
              )}

              {/* Pending Professional Review Action Form */}
              <div className="bg-white rounded-3xl p-6 sm:p-7 border border-slate-200/90 shadow-xs space-y-4">
                <div>
                  <h3 className="text-xl font-black text-slate-900 flex items-center gap-2">
                    <UserCheck className="w-5 h-5 text-teal-600" />
                    {t("doctor.clinical_case_review")}
                  </h3>
                </div>

                {pendingReviews.length === 0 ? (
                  <div className="p-6 rounded-2xl bg-slate-50 border border-slate-200 text-center text-slate-500 text-xs">
                    <CheckCircle2 className="w-8 h-8 text-emerald-600 mx-auto mb-2" />
                    {t("safety.all_clear")}
                  </div>
                ) : (
                  <form onSubmit={handleSubmitReviewAction} className="space-y-4">
                    <div className="p-3.5 rounded-2xl bg-teal-50/70 border border-teal-200/80 text-xs space-y-1.5">
                      <span className="font-bold text-teal-900 uppercase tracking-wider text-[10px]">
                        {pendingReviews[0].id}
                      </span>
                      <p className="font-bold text-slate-900">{pendingReviews[0].issue_description}</p>
                    </div>

                    <div>
                      <label className="block text-xs font-bold text-slate-700 mb-1.5">
                        {tr("Review Status Action", "समीक्षा स्थिति", "पुनरावलोकन स्थिती")}
                      </label>
                      <select
                        value={actionStatus}
                        onChange={(e) => setActionStatus(e.target.value)}
                        className="w-full text-xs font-bold p-2.5 rounded-xl border border-slate-200 bg-slate-50 text-slate-800 focus:outline-teal-600"
                      >
                        <option value="RESOLVED">{tr("RESOLVED (Advice provided)", "हल किया गया", "निराकरण केले")}</option>
                        <option value="UNDER_REVIEW">{tr("UNDER REVIEW", "समीक्षाधीन", "पुनरावलोकनाखाली")}</option>
                        <option value="DISMISSED">{tr("DISMISSED", "खारिज", "निकाली काढले")}</option>
                      </select>
                    </div>

                    <div>
                      <label className="block text-xs font-bold text-slate-700 mb-1.5">
                        {tr("Clinician Evaluation & Notes", "चिकित्सक मूल्यांकन और नोट्स", "डॉक्टरांचे मूल्यांकन आणि टिपा")}
                      </label>
                      <textarea
                        rows={3}
                        value={clinicianNotes}
                        onChange={(e) => setClinicianNotes(e.target.value)}
                        className="w-full text-xs p-3 rounded-xl border border-slate-200 bg-slate-50 text-slate-800 focus:outline-teal-600 leading-relaxed font-medium"
                      />
                    </div>

                    <div>
                      <label className="block text-xs font-bold text-slate-700 mb-1.5">
                        {tr("Specific Patient Recommendations", "रोगी के लिए सिफारिशें", "रुग्णासाठी शिफारसी")}
                      </label>
                      <input
                        type="text"
                        value={recommendations}
                        onChange={(e) => setRecommendations(e.target.value)}
                        className="w-full text-xs p-2.5 rounded-xl border border-slate-200 bg-slate-50 text-slate-800 focus:outline-teal-600 font-medium"
                      />
                    </div>

                    <button
                      type="submit"
                      disabled={actionLoading}
                      className="w-full py-2.5 px-4 rounded-xl bg-teal-700 hover:bg-teal-800 text-white font-bold text-xs shadow-md transition flex items-center justify-center space-x-2 active:scale-95 disabled:opacity-50 cursor-pointer"
                    >
                      <Send className="w-3.5 h-3.5" />
                      <span>{actionLoading ? t("common.loading") : t("doctor.submit_resolution")}</span>
                    </button>
                  </form>
                )}
              </div>

              {/* Patient Reported Symptoms Timeline */}
              <div className="bg-white rounded-3xl p-6 sm:p-7 border border-slate-200/90 shadow-xs space-y-4">
                <div>
                  <h3 className="text-xl font-black text-slate-900 flex items-center gap-2">
                    <Activity className="w-5 h-5 text-teal-600" />
                    {t("doctor.reported_symptoms")}
                  </h3>
                </div>

                <div className="space-y-3">
                  {recentSymptoms.length === 0 ? (
                    <p className="text-xs text-slate-400 py-4 text-center">{t("symptoms.no_symptoms")}</p>
                  ) : (
                    recentSymptoms.map((symp) => (
                      <div
                        key={symp.id}
                        className="p-3 rounded-xl bg-slate-50 border border-slate-200 text-xs space-y-1"
                      >
                        <div className="flex items-center justify-between">
                          <span className="font-bold text-slate-900">{symp.symptom}</span>
                          <span className="px-2 py-0.5 rounded-md bg-amber-100 text-amber-900 text-[10px] font-bold uppercase">
                            {t(symp.severity || "mild")}
                          </span>
                        </div>
                        <p className="text-slate-600 text-[11px]">{symp.notes}</p>
                      </div>
                    ))
                  )}
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Non-Diagnostic Clinical Safety Notice Banner */}
      <div className="p-4 rounded-2xl bg-slate-100 border border-slate-200 text-slate-600 text-xs flex items-center space-x-3">
        <ShieldCheck className="w-5 h-5 text-teal-700 shrink-0" />
        <p className="font-medium leading-relaxed">{t("doctor.professional_notice")}</p>
      </div>

      {/* Batch Connect Multiple Patients Modal */}
      <BatchConnectPatientsModal
        isOpen={isBatchModalOpen}
        onClose={() => setIsBatchModalOpen(false)}
        onLinked={() => {
          loadDoctorData();
        }}
      />

      {/* Send Clinical Advisory Modal */}
      {isAdvisoryModalOpen && activePatient && (
        <div className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-4 animate-fadeIn">
          <div className="bg-white rounded-3xl shadow-2xl border border-slate-200 max-w-lg w-full overflow-hidden">
            <div className="bg-gradient-to-r from-teal-800 to-slate-900 text-white p-6 relative">
              <button
                type="button"
                onClick={() => setIsAdvisoryModalOpen(false)}
                className="absolute top-5 right-5 text-white/80 hover:text-white bg-white/10 hover:bg-white/20 p-2 rounded-full transition cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
              <div className="w-10 h-10 rounded-xl bg-white/20 flex items-center justify-center mb-2">
                <MessageSquare className="w-5 h-5" />
              </div>
              <h3 className="text-lg font-black">
                {tr("Send Clinical Advisory", "क्लिनिकल परामर्श भेजें", "क्लिनिकल सल्ला पाठवा")}
              </h3>
              <p className="text-xs text-teal-100 font-medium">
                {tr(
                  `Send a real-time advisory note directly to ${activePatient.patient_name}'s MediGuard dashboard.`,
                  `${activePatient.patient_name} के मेडिगार्ड डैशबोर्ड पर सीधे एक रीयल-टाइम परामर्श नोट भेजें।`,
                  `${activePatient.patient_name} च्या मेडीगार्ड डॅशबोर्डवर थेट रिअल-टाइम सल्ला नोंद पाठवा.`
                )}
              </p>
            </div>

            <form onSubmit={handleSendAdvisory} className="p-6 space-y-4">
              {advisorySuccess && (
                <div className="p-3 rounded-2xl bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs font-bold flex items-center gap-2">
                  <CheckCircle2 className="w-4 h-4 shrink-0 text-emerald-600" />
                  <span>{advisorySuccess}</span>
                </div>
              )}

              <div>
                <label className="block text-xs font-black uppercase tracking-wider text-slate-700 mb-1.5">
                  {tr("Advisory / Dosage Instructions", "परामर्श / खुराक निर्देश", "सल्ला / डोस सूचना")}
                </label>
                <textarea
                  rows={4}
                  value={advisoryMessage}
                  onChange={(e) => setAdvisoryMessage(e.target.value)}
                  placeholder={tr(
                    "e.g. Please strictly take Metformin after breakfast to minimize gastric discomfort.",
                    "उदा. गैस्ट्रिक परेशानी को कम करने के लिए कृपया नाश्ते के बाद मेटफॉर्मिन लें।",
                    "उदा. गॅस्ट्रिक अस्वस्थता कमी करण्यासाठी कृपया नाश्त्यानंतर मेटफॉर्मिन घ्या."
                  )}
                  className="w-full text-xs font-medium p-3 rounded-2xl border border-slate-200 bg-slate-50 focus:outline-teal-600 leading-relaxed"
                  required
                />
              </div>

              <div className="flex items-center justify-end space-x-2 pt-2">
                <button
                  type="button"
                  onClick={() => setIsAdvisoryModalOpen(false)}
                  className="px-4 py-2.5 rounded-xl border border-slate-200 text-slate-700 hover:bg-slate-100 text-xs font-bold transition cursor-pointer"
                >
                  {t("common.cancel")}
                </button>
                <button
                  type="submit"
                  disabled={advisoryLoading || !advisoryMessage.trim()}
                  className="px-5 py-2.5 rounded-xl bg-teal-700 hover:bg-teal-800 text-white text-xs font-black shadow-md transition flex items-center space-x-2 active:scale-95 disabled:opacity-50 cursor-pointer"
                >
                  <Send className="w-3.5 h-3.5" />
                  <span>{advisoryLoading ? t("common.loading") : tr("Send Advisory", "परामर्श भेजें", "सल्ला पाठवा")}</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};

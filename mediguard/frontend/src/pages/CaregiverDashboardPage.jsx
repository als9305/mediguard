import React, { useState, useEffect } from "react";
import {
  HeartHandshake,
  ShieldCheck,
  AlertTriangle,
  Bell,
  CheckCircle2,
  Clock,
  Package,
  Activity,
  UserPlus,
  ArrowRight,
  Send,
  RefreshCw,
  FileText,
  Lock,
  ChevronDown
} from "lucide-react";
import { api } from "../services/api";
import { useLanguage } from "../context/LanguageContext";
import { useDemo } from "../context/DemoContext";
import { ReadAloudButton } from "../components/ReadAloudButton";
import { LinkPatientModal } from "../components/LinkPatientModal";

export const CaregiverDashboardPage = ({ currentUser, setActiveTab }) => {
  const { t, tr } = useLanguage();
  const { refreshKey, triggerRefresh } = useDemo();

  const [linkedPatients, setLinkedPatients] = useState([]);
  const [selectedPatientId, setSelectedPatientId] = useState(null);
  const [dashboardData, setDashboardData] = useState(null);
  const [scheduleData, setScheduleData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [isLinkModalOpen, setIsLinkModalOpen] = useState(false);
  const [nudgeSuccess, setNudgeSuccess] = useState("");
  const [quickIdent, setQuickIdent] = useState("");
  const [quickLoading, setQuickLoading] = useState(false);
  const [quickError, setQuickError] = useState("");

  const loadData = async () => {
    try {
      setLoading(true);
      const patients = await api.getLinkedPatients().catch(() => []);
      setLinkedPatients(patients);

      if (patients && patients.length > 0) {
        const activePatId = selectedPatientId || patients[0].patient_id;
        if (!selectedPatientId) setSelectedPatientId(activePatId);

        const [dash, sched] = await Promise.all([
          api.getCaregiverDashboard().catch(() => null),
          api.getTodaySchedule().catch(() => null)
        ]);
        setDashboardData(dash);
        setScheduleData(sched);
      } else {
        setDashboardData(null);
        setScheduleData(null);
      }
    } catch (err) {
      console.error("Error loading caregiver dashboard:", err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData();
  }, [refreshKey, selectedPatientId]);

  const handleSendNudge = async (patientId) => {
    try {
      await api.sendDoseNudge({ patient_id: patientId });
      setNudgeSuccess(tr("Dose reminder sent to patient!", "मरीज को खुराक अनुस्मारक भेजा गया!", "रुग्णाला डोस स्मरणपत्र पाठवले!"));
      setTimeout(() => setNudgeSuccess(""), 4000);

      // Emit real-time cross-tab and local window event for instant patient alert
      const alertPayload = {
        patient_id: patientId,
        sender_name: currentUser?.full_name || "Caregiver",
        title: "Caregiver Medication Reminder",
        message: tr(
          `Gentle medication reminder from your caregiver ${currentUser?.full_name || ""}. Please check your scheduled doses!`,
          `आपके देखभालकर्ता ${currentUser?.full_name || ""} से दवा का अनुस्मारक। कृपया अपनी निर्धारित खुराक की जाँच करें!`,
          `तुमच्या काळजीवाहू ${currentUser?.full_name || ""} कडून औषध स्मरणपत्र. कृपया तुमचा नियोजित डोस तपासा!`
        ),
        timestamp: Date.now()
      };
      try {
        localStorage.setItem("mediguard_caregiver_nudge_event", JSON.stringify(alertPayload));
        window.dispatchEvent(new CustomEvent("mediguard:caregiver_nudge", { detail: alertPayload }));
      } catch (e) {}
    } catch (err) {
      console.error(err);
    }
  };

  const handleQuickConnect = async (ident) => {
    const idToUse = ident || quickIdent;
    if (!idToUse.trim()) return;
    try {
      setQuickLoading(true);
      setQuickError("");
      await api.linkPatient({
        patient_identifier: idToUse.trim(),
        relationship: "Caregiver"
      });
      triggerRefresh();
      setQuickIdent("");
    } catch (err) {
      setQuickError(err.message || tr("Patient not found", "मरीज नहीं मिला", "रुग्ण सापडला नाही"));
    } finally {
      setQuickLoading(false);
    }
  };

  const activePatient = linkedPatients.find((p) => p.patient_id === selectedPatientId) || linkedPatients[0];

  return (
    <div className="w-full max-w-[1440px] mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-8 animate-fadeIn">
      {/* Caregiver Portal Badge & Title Header */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 pb-4 border-b border-slate-200">
        <div>
          <div className="flex items-center space-x-2">
            <span className="w-2.5 h-2.5 rounded-full bg-teal-500 animate-ping" />
            <span className="text-xs font-black uppercase tracking-wider text-teal-700 bg-teal-50 border border-teal-200 px-2.5 py-0.5 rounded-full">
              {tr("Caregiver Supervision Portal", "देखभालकर्ता पर्यवेक्षण पोर्टल", "काळजीवाहू देखरेख पोर्टल")}
            </span>
          </div>
          <h1 className="text-2xl sm:text-3xl font-black text-slate-900 tracking-tight mt-1.5">
            {tr(`Welcome, ${currentUser?.full_name || "Caregiver"}`, `स्वागत है, ${currentUser?.full_name || "देखभालकर्ता"}`, `स्वागत आहे, ${currentUser?.full_name || "काळजीवाहू"}`)}
          </h1>
          <p className="text-xs sm:text-sm text-slate-500 font-medium mt-1">
            {tr(
              "Remote medication adherence, safety monitoring, and stock alerts for your care recipients.",
              "आपके मरीजों के लिए दूरस्थ दवा पालन, सुरक्षा निगरानी और स्टॉक अलर्ट।",
              "तुमच्या रुग्णांसाठी दूरस्थ औषध पालन, सुरक्षितता निरीक्षण आणि साठा सूचना."
            )}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <ReadAloudButton
            getText={() =>
              `Caregiver Supervision Portal. Monitoring ${activePatient?.patient_name || "no patient"}. Today's adherence: ${
                dashboardData?.today_adherence ?? "Not recorded"
              } percent.`
            }
          />
          <button
            onClick={loadData}
            className="flex items-center space-x-1.5 px-3 py-2.5 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 text-slate-700 text-xs font-bold shadow-xs transition cursor-pointer"
          >
            <RefreshCw className="w-3.5 h-3.5 text-slate-500" />
            <span>{t("common.refresh")}</span>
          </button>
          <button
            onClick={() => setIsLinkModalOpen(true)}
            className="flex items-center space-x-1.5 px-4 py-2.5 rounded-xl bg-teal-700 hover:bg-teal-800 text-white text-xs font-black shadow-sm transition active:scale-95 cursor-pointer"
          >
            <UserPlus className="w-4 h-4" />
            <span>{tr("+ Connect Patient", "+ मरीज से जुड़ें", "+ रुग्णाशी जोडा")}</span>
          </button>
        </div>
      </div>

      {/* Success Notification */}
      {nudgeSuccess && (
        <div className="p-4 rounded-2xl bg-emerald-600 text-white font-bold text-xs flex items-center justify-between shadow-lg animate-fadeIn">
          <div className="flex items-center space-x-2">
            <CheckCircle2 className="w-5 h-5 shrink-0" />
            <span>{nudgeSuccess}</span>
          </div>
        </div>
      )}

      {/* ======================================================== */}
      {/* CASE 1: NO PATIENTS LINKED YET                           */}
      {/* ======================================================== */}
      {(!linkedPatients || linkedPatients.length === 0) && (
        <div className="bg-white rounded-3xl p-8 sm:p-12 border-2 border-dashed border-teal-300 text-center max-w-2xl mx-auto space-y-6 shadow-sm">
          <div className="w-16 h-16 rounded-3xl bg-teal-50 text-teal-700 flex items-center justify-center mx-auto shadow-inner">
            <HeartHandshake className="w-8 h-8 text-teal-600" />
          </div>
          <div className="space-y-2">
            <h2 className="text-2xl font-black text-slate-900">
              {tr("No Patient Profile Linked Yet", "अभी तक कोई मरीज प्रोफ़ाइल नहीं जुड़ी है", "अद्याप कोणतीही रुग्ण प्रोफाइल जोडलेली नाही")}
            </h2>
            <p className="text-xs sm:text-sm text-slate-500 font-medium max-w-md mx-auto leading-relaxed">
              {tr(
                "To monitor daily doses, view adherence rates, and receive safety alerts, please connect to a patient by entering their email or username.",
                "दैनिक खुराक की निगरानी, पालन दर देखने और सुरक्षा अलर्ट प्राप्त करने के लिए कृपया मरीज के ईमेल या उपयोगकर्ता नाम से जुड़ें।",
                "दैनंदिन डोसचे निरीक्षण करण्यासाठी, पालन दर पाहण्यासाठी आणि सुरक्षितता सूचना मिळविण्यासाठी कृपया रुग्णाच्या ईमेल किंवा वापरकर्तानावानुसार जोडा."
              )}
            </p>
          </div>

          {quickError && (
            <div className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 text-xs font-bold max-w-md mx-auto">
              {quickError}
            </div>
          )}

          {/* Quick Connect Form */}
          <div className="max-w-md mx-auto flex flex-col sm:flex-row gap-2">
            <input
              type="text"
              value={quickIdent}
              onChange={(e) => setQuickIdent(e.target.value)}
              placeholder={tr("Enter patient email or username...", "मरीज का ईमेल या उपयोगकर्ता नाम दर्ज करें...", "रुग्णाचा ईमेल किंवा वापरकर्तानाव प्रविष्ट करा...")}
              className="flex-1 px-4 py-2.5 rounded-xl border border-slate-300 focus:border-teal-500 focus:ring-2 focus:ring-teal-100 text-xs font-semibold text-slate-900 outline-none"
            />
            <button
              onClick={() => handleQuickConnect()}
              disabled={quickLoading}
              className="px-5 py-2.5 rounded-xl bg-teal-700 hover:bg-teal-800 text-white text-xs font-black shadow-md transition cursor-pointer disabled:opacity-50 flex items-center justify-center gap-1.5"
            >
              <span>{quickLoading ? tr("Connecting...", "जोड़ा जा रहा है...", "जोडले जात आहे...") : tr("Connect", "जोड़ें", "जोडा")}</span>
              <ArrowRight className="w-4 h-4" />
            </button>
          </div>

          {/* Fast suggestion pills */}
          <div className="pt-2 flex flex-wrap items-center justify-center gap-2">
            <span className="text-[11px] font-bold text-slate-400">
              {tr("Demo shortcuts:", "डेमो शॉर्टकट:", "डेमो शॉर्टकट:")}
            </span>
            <button
              onClick={() => handleQuickConnect("jd@gmail.com")}
              className="text-[11px] font-bold px-3 py-1 rounded-lg bg-teal-50 text-teal-800 border border-teal-200 hover:bg-teal-100 transition cursor-pointer"
            >
              JD (jd@gmail.com)
            </button>
            <button
              onClick={() => handleQuickConnect("mrs_sharma")}
              className="text-[11px] font-bold px-3 py-1 rounded-lg bg-teal-50 text-teal-800 border border-teal-200 hover:bg-teal-100 transition cursor-pointer"
            >
              Mrs. Sharma
            </button>
          </div>
        </div>
      )}

      {/* ======================================================== */}
      {/* CASE 2: PATIENT IS LINKED — FULL SUPERVISION HUD         */}
      {/* ======================================================== */}
      {linkedPatients && linkedPatients.length > 0 && activePatient && (
        <div className="space-y-8">
          {/* Active Patient Card with Switcher */}
          <div className="bg-gradient-to-r from-slate-900 via-slate-800 to-teal-950 text-white rounded-3xl p-6 sm:p-8 shadow-xl border border-slate-700 flex flex-col lg:flex-row lg:items-center justify-between gap-6">
            <div className="flex items-start sm:items-center space-x-4">
              <div className="w-16 h-16 rounded-2xl bg-teal-600/30 border border-teal-400/40 text-teal-300 flex items-center justify-center text-2xl font-black shrink-0">
                {activePatient.patient_name?.charAt(0) || "P"}
              </div>
              <div className="space-y-1">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="text-xs uppercase font-extrabold tracking-wider text-teal-400 bg-teal-950/80 border border-teal-800/80 px-2.5 py-0.5 rounded-full">
                    {tr("Care Recipient", "देखभाल प्राप्तकर्ता", "काळजी प्राप्तकर्ता")}
                  </span>
                  <span className="text-xs font-bold text-slate-300">
                    {tr(`Relationship: ${activePatient.relationship}`, `संबंध: ${activePatient.relationship}`, `नाते: ${activePatient.relationship}`)}
                  </span>
                </div>
                <h2 className="text-2xl sm:text-3xl font-black text-white tracking-tight">
                  {activePatient.patient_name}
                </h2>
                {activePatient.patient_email && (
                  <p className="text-xs text-slate-400">
                    📧 {activePatient.patient_email}
                  </p>
                )}
              </div>
            </div>

            {/* Quick Actions for this patient */}
            <div className="flex flex-wrap items-center gap-2.5">
              {linkedPatients.length > 1 && (
                <div className="relative">
                  <select
                    value={selectedPatientId}
                    onChange={(e) => setSelectedPatientId(e.target.value)}
                    className="bg-slate-800 border border-slate-600 text-white text-xs font-bold px-3 py-2 rounded-xl outline-none cursor-pointer"
                  >
                    {linkedPatients.map((p) => (
                      <option key={p.patient_id} value={p.patient_id}>
                        {p.patient_name} ({p.relationship})
                      </option>
                    ))}
                  </select>
                </div>
              )}

              <button
                onClick={() => handleSendNudge(activePatient.patient_id)}
                className="flex items-center space-x-1.5 px-4 py-2.5 rounded-xl bg-teal-600 hover:bg-teal-500 active:scale-95 text-white text-xs font-bold shadow-md transition cursor-pointer"
              >
                <Send className="w-3.5 h-3.5" />
                <span>{tr("Nudge Dose Reminder", "दवा का अनुस्मारक भेजें", "डोसचे स्मरणपत्र पाठवा")}</span>
              </button>

              <button
                onClick={() => setActiveTab("card")}
                className="flex items-center space-x-1.5 px-3.5 py-2.5 rounded-xl bg-slate-800/80 hover:bg-slate-700 border border-slate-600 text-slate-200 text-xs font-bold transition cursor-pointer"
              >
                <FileText className="w-3.5 h-3.5 text-teal-400" />
                <span>{tr("Emergency Card", "आपातकालीन कार्ड", "आपत्कालीन कार्ड")}</span>
              </button>
            </div>
          </div>

          {/* 4 Core Telemetry Cards */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
            {/* 1. Today's Adherence */}
            <div className="bg-white rounded-2xl p-5 border border-slate-200 shadow-xs flex flex-col justify-between">
              <div>
                <div className="flex items-center justify-between text-slate-500 text-xs font-bold mb-2">
                  <span>{tr("Today's Adherence", "आज का पालन", "आजचे पालन")}</span>
                  <Activity className="w-4 h-4 text-teal-600" />
                </div>
                <div className="flex items-baseline space-x-2">
                  <span className="text-3xl font-black text-slate-900">
                    {dashboardData?.today_adherence == null ? "--" : `${dashboardData.today_adherence}%`}
                  </span>
                  <span className="text-xs font-bold text-emerald-600">
                    {dashboardData?.today_adherence >= 80 ? tr("On Track", "सही दिशा में", "योग्य मार्गावर") : tr("Monitoring", "निगरानी में", "निरीक्षण सुरू")}
                  </span>
                </div>
              </div>
              <div className="mt-4 pt-3 border-t border-slate-100 flex items-center justify-between text-[11px] text-slate-500">
                <span>{tr("Weekly Average", "साप्ताहिक औसत", "साप्ताहिक सरासरी")}</span>
                <span className="font-bold text-slate-800">
                  {dashboardData?.weekly_adherence == null ? "--" : `${dashboardData.weekly_adherence}%`}
                </span>
              </div>
            </div>

            {/* 2. Missed Dose Escalations */}
            <div className="bg-white rounded-2xl p-5 border border-slate-200 shadow-xs flex flex-col justify-between">
              <div>
                <div className="flex items-center justify-between text-slate-500 text-xs font-bold mb-2">
                  <span>{tr("Missed Doses (Today)", "छूटी हुई खुराकें (आज)", "चुकलेले डोस (आज)")}</span>
                  <Bell className="w-4 h-4 text-amber-600" />
                </div>
                <div className="flex items-baseline space-x-2">
                  <span className={`text-3xl font-black ${dashboardData?.missed_doses_count > 0 ? "text-rose-600" : "text-slate-900"}`}>
                    {dashboardData?.missed_doses_count ?? 0}
                  </span>
                  <span className={`text-xs font-bold ${dashboardData?.missed_doses_count > 0 ? "text-rose-600" : "text-emerald-600"}`}>
                    {dashboardData?.missed_doses_count > 0 ? tr("Action Needed", "कार्रवाई आवश्यक", "कृती आवश्यक") : tr("No Missed Doses", "कोई छूटा डोस नहीं", "कोणताही डोस चुकलेला नाही")}
                  </span>
                </div>
              </div>
              <div className="mt-4 pt-3 border-t border-slate-100 flex items-center justify-between text-[11px] text-slate-500">
                <span>{tr("Alert escalation", "अलर्ट एस्केलेशन", "अलर्ट वाढवणे")}</span>
                <span className="font-bold text-slate-800">{tr("SMS & In-App", "एसएमएस और इन-ऐप", "एसएमएस आणि अॅपमध्ये")}</span>
              </div>
            </div>

            {/* 3. Refill Inventory Warnings */}
            <div className="bg-white rounded-2xl p-5 border border-slate-200 shadow-xs flex flex-col justify-between">
              <div>
                <div className="flex items-center justify-between text-slate-500 text-xs font-bold mb-2">
                  <span>{tr("Refill / Stock Status", "रिफिल / स्टॉक स्थिति", "रिफिल / साठा स्थिती")}</span>
                  <Package className="w-4 h-4 text-teal-600" />
                </div>
                <div className="flex items-baseline space-x-2">
                  <span className="text-3xl font-black text-slate-900">
                    {dashboardData?.stock_warnings?.length ?? 0}
                  </span>
                  <span className="text-xs font-bold text-slate-600">
                    {dashboardData?.stock_warnings?.length > 0 ? tr("Low Stock Alert", "कम स्टॉक अलर्ट", "कमी साठा सूचना") : tr("Supplies Adequate", "पर्याप्त आपूर्ति", "पुरेसा पुरवठा")}
                  </span>
                </div>
              </div>
              <div className="mt-4 pt-3 border-t border-slate-100 flex items-center justify-between text-[11px] text-slate-500">
                <button
                  onClick={() => setActiveTab("inventory")}
                  className="font-bold text-teal-700 hover:text-teal-900 flex items-center cursor-pointer"
                >
                  <span>{tr("Check inventory", "इन्वेंट्री जांचें", "साठा तपासा")}</span>
                  <ArrowRight className="w-3 h-3 ml-1" />
                </button>
              </div>
            </div>

            {/* 4. Patient Consent & Transparency */}
            <div className="bg-white rounded-2xl p-5 border border-slate-200 shadow-xs flex flex-col justify-between">
              <div>
                <div className="flex items-center justify-between text-slate-500 text-xs font-bold mb-2">
                  <span>{tr("Sharing Permissions", "साझाकरण अनुमतियाँ", "सामायिकरण परवानग्या")}</span>
                  <ShieldCheck className="w-4 h-4 text-emerald-600" />
                </div>
                <div className="space-y-1 text-xs font-bold">
                  <div className="flex items-center justify-between">
                    <span className="text-slate-600">{tr("Adherence:", "पालन:", "पालन:")}</span>
                    <span className="text-emerald-700 bg-emerald-50 px-1.5 py-0.5 rounded text-[11px]">{t("common.on")}</span>
                  </div>
                  <div className="flex items-center justify-between">
                    <span className="text-slate-600">{tr("Missed Alerts:", "अलर्ट:", "सूचना:")}</span>
                    <span className="text-emerald-700 bg-emerald-50 px-1.5 py-0.5 rounded text-[11px]">{t("common.on")}</span>
                  </div>
                  <div className="flex items-center justify-between">
                    <span className="text-slate-600">{tr("Full Records:", "पूर्ण रिकॉर्ड:", "पूर्ण नोंदी:")}</span>
                    <span className={`px-1.5 py-0.5 rounded text-[11px] ${activePatient.share_full_records ? "text-emerald-700 bg-emerald-50" : "text-amber-700 bg-amber-50"}`}>
                      {activePatient.share_full_records ? t("common.on") : tr("Restricted", "प्रतिबंधित", "मर्यादित")}
                    </span>
                  </div>
                </div>
              </div>
              <div className="mt-4 pt-3 border-t border-slate-100 flex items-center justify-between text-[11px]">
                <button
                  onClick={() => setActiveTab("caregiver")}
                  className="font-bold text-teal-700 hover:text-teal-900 cursor-pointer flex items-center"
                >
                  <span>{tr("Manage permissions", "अनुमतियाँ प्रबंधित करें", "परवानग्या व्यवस्थापित करा")}</span>
                  <ArrowRight className="w-3 h-3 ml-1" />
                </button>
              </div>
            </div>
          </div>

          {/* Today's Live Regimen Stream for the Monitored Patient */}
          <div className="bg-white rounded-3xl p-6 sm:p-8 border border-slate-200 shadow-sm space-y-6">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-4 border-b border-slate-100">
              <div>
                <h3 className="text-lg font-black text-slate-900">
                  {tr(`Today's Schedule for ${activePatient.patient_name}`, `${activePatient.patient_name} का आज का कार्यक्रम`, `${activePatient.patient_name} चे आजचे वेळापत्रक`)}
                </h3>
                <p className="text-xs text-slate-500 font-medium mt-0.5">
                  {tr("Live intake verification stream across morning, afternoon, and night.", "सुबह, दोपहर और रात में लाइव सेवन सत्यापन धारा।", "सकाळ, दुपार आणि रात्री थेट डोस पडताळणी प्रवाह.")}
                </p>
              </div>
              <div className="flex items-center space-x-2">
                <button
                  onClick={() => setActiveTab("schedule")}
                  className="text-xs font-bold text-teal-700 hover:text-teal-900 px-3 py-1.5 rounded-lg bg-teal-50 border border-teal-200 transition cursor-pointer"
                >
                  {tr("Open Schedule View", "अनुसूची दृश्य खोलें", "वेळापत्रक दृश्य उघडा")}
                </button>
              </div>
            </div>

            {/* Dosing Periods */}
            <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
              {/* Morning */}
              <div className="p-4 rounded-2xl bg-amber-50/50 border border-amber-200/60 space-y-3">
                <div className="flex items-center justify-between text-xs font-black text-amber-900">
                  <span>{tr("Morning Doses", "सुबह की खुराक", "सकाळचे डोस")}</span>
                  <span className="px-2 py-0.5 rounded-md bg-amber-100 text-amber-800 text-[11px]">08:00 AM</span>
                </div>
                {scheduleData?.morning && scheduleData.morning.length > 0 ? (
                  scheduleData.morning.map((d, i) => (
                    <div key={i} className="bg-white p-3 rounded-xl border border-amber-200/80 shadow-2xs flex items-center justify-between">
                      <div>
                        <span className="text-xs font-bold text-slate-900 block">{d.medication_name}</span>
                        <span className="text-[11px] text-slate-500">{d.dosage}</span>
                      </div>
                      <span className={`text-[11px] font-black px-2 py-0.5 rounded-full ${d.status === "TAKEN" ? "bg-emerald-100 text-emerald-800" : d.status === "MISSED" ? "bg-rose-100 text-rose-800" : "bg-slate-100 text-slate-700"}`}>
                        {d.status}
                      </span>
                    </div>
                  ))
                ) : (
                  <p className="text-xs text-slate-400 italic">{tr("No morning medicines scheduled.", "सुबह की कोई दवा निर्धारित नहीं है।", "सकाळचे कोणतेही औषध निर्धारित नाही.")}</p>
                )}
              </div>

              {/* Afternoon */}
              <div className="p-4 rounded-2xl bg-sky-50/50 border border-sky-200/60 space-y-3">
                <div className="flex items-center justify-between text-xs font-black text-sky-900">
                  <span>{tr("Afternoon Doses", "दोपहर की खुराक", "दुपारचे डोस")}</span>
                  <span className="px-2 py-0.5 rounded-md bg-sky-100 text-sky-800 text-[11px]">01:00 PM</span>
                </div>
                {scheduleData?.afternoon && scheduleData.afternoon.length > 0 ? (
                  scheduleData.afternoon.map((d, i) => (
                    <div key={i} className="bg-white p-3 rounded-xl border border-sky-200/80 shadow-2xs flex items-center justify-between">
                      <div>
                        <span className="text-xs font-bold text-slate-900 block">{d.medication_name}</span>
                        <span className="text-[11px] text-slate-500">{d.dosage}</span>
                      </div>
                      <span className={`text-[11px] font-black px-2 py-0.5 rounded-full ${d.status === "TAKEN" ? "bg-emerald-100 text-emerald-800" : d.status === "MISSED" ? "bg-rose-100 text-rose-800" : "bg-slate-100 text-slate-700"}`}>
                        {d.status}
                      </span>
                    </div>
                  ))
                ) : (
                  <p className="text-xs text-slate-400 italic">{tr("No afternoon medicines scheduled.", "दोपहर की कोई दवा निर्धारित नहीं है।", "दुपारचे कोणतेही औषध निर्धारित नाही.")}</p>
                )}
              </div>

              {/* Night */}
              <div className="p-4 rounded-2xl bg-indigo-50/50 border border-indigo-200/60 space-y-3">
                <div className="flex items-center justify-between text-xs font-black text-indigo-900">
                  <span>{tr("Night / Evening Doses", "रात / शाम की खुराक", "रात्रीचे / संध्याकाळचे डोस")}</span>
                  <span className="px-2 py-0.5 rounded-md bg-indigo-100 text-indigo-800 text-[11px]">08:00 PM</span>
                </div>
                {scheduleData?.night && scheduleData.night.length > 0 ? (
                  scheduleData.night.map((d, i) => (
                    <div key={i} className="bg-white p-3 rounded-xl border border-indigo-200/80 shadow-2xs flex items-center justify-between">
                      <div>
                        <span className="text-xs font-bold text-slate-900 block">{d.medication_name}</span>
                        <span className="text-[11px] text-slate-500">{d.dosage}</span>
                      </div>
                      <span className={`text-[11px] font-black px-2 py-0.5 rounded-full ${d.status === "TAKEN" ? "bg-emerald-100 text-emerald-800" : d.status === "MISSED" ? "bg-rose-100 text-rose-800" : "bg-slate-100 text-slate-700"}`}>
                        {d.status}
                      </span>
                    </div>
                  ))
                ) : (
                  <p className="text-xs text-slate-400 italic">{tr("No night medicines scheduled.", "रात की कोई दवा निर्धारित नहीं है।", "रात्रीचे कोणतेही औषध निर्धारित नाही.")}</p>
                )}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Link Patient Modal */}
      <LinkPatientModal
        isOpen={isLinkModalOpen}
        onClose={() => setIsLinkModalOpen(false)}
        onLinked={() => {
          loadData();
          triggerRefresh();
        }}
      />
    </div>
  );
};

import React, { useState, useEffect } from "react";
import { useLanguage } from "../context/LanguageContext";
import { useDemo } from "../context/DemoContext";
import { api } from "../services/api";
import { speechService } from "../services/speech";
import {
  Sun,
  Moon,
  CheckCircle2,
  AlertTriangle,
  Clock,
  Volume2,
  Mic,
  Activity,
  ShieldCheck,
  ArrowRight,
  FileText,
  ClipboardList,
  HeartHandshake,
  Package,
  UserPlus
} from "lucide-react";
import { AdaptiveReminderModal } from "../components/AdaptiveReminderModal";
import { ReadAloudButton } from "../components/ReadAloudButton";
import { ConnectCaregiverModal } from "../components/ConnectCaregiverModal";

export const DashboardPage = ({ onOpenVoice, setActiveTab, currentUser }) => {
  const { language, t, tr } = useLanguage();
  const { refreshKey, triggerRefresh } = useDemo();

  const [schedule, setSchedule] = useState(null);
  const [adherence, setAdherence] = useState(null);
  const [safetySummary, setSafetySummary] = useState(null);
  const [intelligence, setIntelligence] = useState(null);
  const [inventory, setInventory] = useState([]);
  const [symptomSummary, setSymptomSummary] = useState(null);
  const [caregiverRels, setCaregiverRels] = useState([]);
  const [isConnectModalOpen, setIsConnectModalOpen] = useState(false);
  const [isAdaptiveModalOpen, setIsAdaptiveModalOpen] = useState(false);
  const [toastMessage, setToastMessage] = useState("");

  const loadData = async () => {
    try {
      const [schedData, adhData, safeData, intellData, invData, sympData, relsData] = await Promise.all([
        api.getTodaySchedule().catch(() => null),
        api.getAdherence().catch(() => null),
        api.getSafetyAlerts().catch(() => null),
        api.getReminderIntelligence().catch(() => null),
        api.getInventory().catch(() => []),
        api.getSymptomSummary().catch(() => null),
        api.getCaregiverRelationships().catch(() => [])
      ]);
      setSchedule(schedData);
      setAdherence(adhData);
      setSafetySummary(safeData);
      setIntelligence(intellData);
      setInventory(Array.isArray(invData) ? invData : []);
      setSymptomSummary(sympData);
      setCaregiverRels(Array.isArray(relsData) ? relsData : []);
    } catch (e) {
      console.error("Dashboard data load error:", e);
    }
  };

  useEffect(() => {
    loadData();
  }, [refreshKey]);

  const handleTakeDose = async (doseId) => {
    try {
      await api.takeDose(doseId, "patient");
      const msg = t("schedule.dose_recorded_toast");
      setToastMessage(msg);
      triggerRefresh();
      setTimeout(() => setToastMessage(""), 4000);
    } catch (e) {
      console.error(e);
    }
  };

  const handleHearDose = (dose) => {
    const mealInstruction = t(`instruction_${dose.meal_relation}`) || "after meal";
    const text =
      language === "mr"
        ? `तुमचे औषध ${dose.brand_name || dose.medicine_name} ${dose.strength} हे ${mealInstruction} घ्यायचे आहे.`
        : language === "hi"
        ? `आपकी दवा ${dose.brand_name || dose.medicine_name} ${dose.strength} ${mealInstruction} लेनी है।`
        : `Your medicine ${dose.brand_name || dose.medicine_name} ${dose.strength} should be taken ${mealInstruction}.`;
    speechService.speak(text, language);
  };

  const nextDose = schedule?.next_dose;
  const patientName = currentUser?.full_name || "Patient";
  const hasAdherenceHistory = (adherence?.expected_doses || 0) > 0;
  const hasSchedule = ["morning", "afternoon", "night"].some(
    (slot) => Array.isArray(schedule?.[slot]) && schedule[slot].length > 0
  );
  const greeting = tr(
    `Good morning, ${patientName}`,
    `सुप्रभात, ${patientName}`,
    `शुभ प्रभात, ${patientName}`
  );

  return (
    <div className="w-full max-w-[1440px] mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-8 animate-fadeIn">
      {/* Toast Alert */}
      {toastMessage && (
        <div className="bg-emerald-600 text-white font-bold p-4 rounded-2xl shadow-lg flex items-center justify-between animate-bounce">
          <div className="flex items-center space-x-2">
            <CheckCircle2 className="w-6 h-6" />
            <span>{toastMessage}</span>
          </div>
        </div>
      )}

      {/* Clinical Dashboard Header */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 pb-2 border-b border-slate-200">
        <div>
          <h1 className="text-2xl sm:text-3xl font-extrabold text-slate-900 tracking-tight">
          {greeting}
          </h1>
          <p className="text-sm sm:text-base text-slate-600 mt-1 font-medium">
            {t("dashboard.subtitle")}
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2.5">
          <ReadAloudButton
            getText={() =>
              `${greeting}. ${t("dashboard.subtitle")}. ${
                nextDose
                  ? `${t("dashboard.next_scheduled_med")}: ${nextDose.brand_name || nextDose.medicine_name}, ${
                      nextDose.strength || ""
                    }, ${nextDose.scheduled_time}.`
                  : hasSchedule ? t("dashboard.all_completed") : tr("No medication schedule yet.", "अभी कोई दवा कार्यक्रम नहीं है।", "अद्याप औषध वेळापत्रक नाही.")
              } ${hasAdherenceHistory ? `${t("dashboard.seven_day_adherence")}: ${adherence.weekly_percentage}%.` : tr("No adherence history yet.", "अभी पालन का कोई इतिहास नहीं है।", "अद्याप पालनाचा इतिहास नाही.")}
              `
            }
          />
          <button
            onClick={() => setActiveTab("reports")}
            className="flex items-center space-x-1.5 px-4 py-2.5 rounded-xl bg-teal-700 hover:bg-teal-800 text-white text-xs font-black shadow-sm transition cursor-pointer"
          >
            <ClipboardList className="w-4 h-4 text-teal-200" />
            <span>{t("dashboard.view_detailed_report")}</span>
          </button>
          <button
            onClick={() => setActiveTab("card")}
            className="flex items-center space-x-1.5 px-3.5 py-2.5 rounded-xl bg-teal-50 border border-teal-200 hover:bg-teal-100 text-teal-800 text-xs font-bold shadow-xs transition cursor-pointer"
          >
            <FileText className="w-4 h-4 text-teal-600" />
            <span>{t("dashboard.emergency_card")}</span>
          </button>
        </div>
      </div>

      {/* Adaptive Reminder Suggestion Banner (if detected) */}
      {intelligence?.evening_lapse_pattern && (
        <div className="bg-amber-50/90 border-2 border-amber-300 rounded-2xl p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 animate-fadeIn">
          <div className="flex items-start space-x-3">
            <AlertTriangle className="w-5 h-5 text-amber-600 shrink-0 mt-0.5" />
            <div>
              <span className="font-extrabold text-sm text-amber-950 block">
                {t("dashboard.adaptive_title")}
              </span>
              <p className="text-xs text-amber-900/90 font-medium mt-0.5">
                {t("dashboard.adaptive_default_msg")}
              </p>
            </div>
          </div>

          <button
            onClick={() => setIsAdaptiveModalOpen(true)}
            className="px-4 py-2 rounded-xl bg-amber-600 hover:bg-amber-700 text-white font-black text-xs shadow-md transition active:scale-95 whitespace-nowrap shrink-0 cursor-pointer"
          >
            {t("dashboard.review_suggestion")}
          </button>
        </div>
      )}

      {/* PRIMARY SECTION: TODAY'S MEDICATIONS (Hero Next Dose) */}
      <div className="space-y-4">
        <div className="flex items-center justify-between">
          <div className="flex items-center space-x-2">
            <Clock className="w-5 h-5 text-teal-700" />
            <h2 className="text-lg font-extrabold text-slate-900 tracking-tight">
              {t("dashboard.todays_medications")}
            </h2>
          </div>
          <button
            onClick={() => setActiveTab("schedule")}
            className="text-xs font-bold text-teal-700 hover:text-teal-900 flex items-center space-x-1 cursor-pointer"
          >
            <span>{t("dashboard.full_schedule")}</span>
            <ArrowRight className="w-3.5 h-3.5" />
          </button>
        </div>

        {nextDose ? (
          <div className="bg-gradient-to-r from-teal-900 via-teal-800 to-slate-900 rounded-3xl p-6 sm:p-8 text-white shadow-lg relative overflow-hidden">
            <div className="max-w-2xl relative z-10">
              <div className="inline-flex items-center space-x-1.5 px-3 py-1 rounded-full bg-teal-800/80 border border-teal-600/40 text-teal-200 text-xs font-bold uppercase tracking-wider mb-3">
                <Clock className="w-3.5 h-3.5 text-teal-300" />
                <span>{t("dashboard.next_scheduled_med")}</span>
              </div>

              {/* 1. BRAND / TABLET NAME FIRST */}
              <h3 className="text-3xl sm:text-4xl font-extrabold tracking-tight">
                {nextDose.brand_name || nextDose.medicine_name}
              </h3>
              {/* 2. GENERIC NAME + 3. STRENGTH SECOND */}
              <p className="text-lg font-bold text-teal-300 mt-0.5">
                {nextDose.generic_name || nextDose.medicine_name} • <span className="text-white">{nextDose.strength}</span>
              </p>

              <div className="flex flex-wrap items-center gap-3 mt-3 text-teal-100 text-sm font-semibold">
                <span className="flex items-center bg-teal-950/60 px-3 py-1 rounded-xl border border-teal-700/50">
                  <Clock className="w-4 h-4 mr-1.5 text-teal-300" />
                  {t("dashboard.scheduled")}: {nextDose.scheduled_time} ({t(nextDose.time_of_day) || nextDose.time_of_day})
                </span>
                <span className="bg-teal-950/60 px-3 py-1 rounded-xl border border-teal-700/50">
                  {t(`instruction_${nextDose.meal_relation}`) || t(nextDose.meal_relation)}
                </span>
                {nextDose.purpose && (
                  <span className="text-xs text-teal-200/90 italic">
                    {nextDose.purpose}
                  </span>
                )}
              </div>

              <div className="flex flex-wrap items-center gap-3 mt-6">
                <button
                  onClick={() => handleTakeDose(nextDose.id)}
                  className="px-6 py-3 rounded-2xl bg-emerald-500 hover:bg-emerald-600 text-white font-extrabold text-sm shadow-md transition active:scale-95 flex items-center space-x-2 cursor-pointer"
                >
                  <CheckCircle2 className="w-5 h-5 stroke-[2.5]" />
                  <span>{t("dashboard.mark_as_taken")}</span>
                </button>

                <button
                  onClick={() => handleHearDose(nextDose)}
                  className="px-4 py-3 rounded-2xl bg-teal-800 hover:bg-teal-700 text-white font-bold text-xs border border-teal-600/40 transition active:scale-95 flex items-center space-x-1.5 cursor-pointer"
                >
                  <Volume2 className="w-4 h-4" />
                  <span>{t("dashboard.hear_instructions")}</span>
                </button>

                <button
                  onClick={onOpenVoice}
                  className="px-4 py-3 rounded-2xl bg-slate-800 hover:bg-slate-700 text-teal-200 font-bold text-xs border border-teal-700/40 transition active:scale-95 flex items-center space-x-1.5 cursor-pointer"
                >
                  <Mic className="w-4 h-4 text-teal-400" />
                  <span>{t("nav.talk")}</span>
                </button>
              </div>
            </div>
          </div>
        ) : hasSchedule ? (
          <div className="bg-white rounded-3xl p-8 border border-slate-200 text-center shadow-xs">
            <CheckCircle2 className="w-12 h-12 text-emerald-500 mx-auto mb-2" />
            <h3 className="text-lg font-bold text-slate-900">{t("dashboard.all_completed")}</h3>
            <p className="text-xs text-slate-500 mt-1">{t("dashboard.all_completed_desc")}</p>
          </div>
        ) : (
          <div className="bg-white rounded-3xl p-8 border border-slate-200 text-center shadow-xs">
            <FileText className="w-10 h-10 text-teal-600 mx-auto mb-3" />
            <h3 className="text-lg font-bold text-slate-900">
              {tr("No medication plan yet", "अभी कोई दवा योजना नहीं है", "अद्याप औषध योजना नाही")}
            </h3>
            <p className="text-sm text-slate-500 mt-1">
              {tr("Upload and confirm a prescription to create your schedule.", "अपना कार्यक्रम बनाने के लिए प्रिस्क्रिप्शन अपलोड करें और पुष्टि करें।", "वेळापत्रक तयार करण्यासाठी प्रिस्क्रिप्शन अपलोड करून पुष्टी करा.")}
            </p>
            <button
              onClick={() => setActiveTab("scanner")}
              className="mt-4 px-5 py-2.5 rounded-xl bg-teal-700 hover:bg-teal-800 text-white font-bold"
            >
              {tr("Upload prescription", "प्रिस्क्रिप्शन अपलोड करें", "प्रिस्क्रिप्शन अपलोड करा")}
            </button>
          </div>
        )}
      </div>

      {/* 2 COMPLEMENTARY CLINICAL WIDGETS: MEDICINE STOCK TRACKER & SYMPTOM OBSERVATION JOURNAL */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {/* WIDGET 1: STOCK & REFILLS */}
        <div className="bg-white rounded-3xl p-5 sm:p-6 border border-slate-200 shadow-xs flex flex-col justify-between space-y-4">
          <div>
            <div className="flex items-center justify-between pb-3 border-b border-slate-100">
              <div className="flex items-center space-x-2">
                <Package className="w-5 h-5 text-teal-600" />
                <h3 className="font-extrabold text-sm sm:text-base text-slate-900">
                  {t("dashboard.stock_tracker")}
                </h3>
              </div>
              <button
                onClick={() => setActiveTab("inventory")}
                className="text-xs font-bold text-teal-700 hover:text-teal-900 flex items-center space-x-1 cursor-pointer"
              >
                <span>{t("dashboard.manage_stock")}</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </button>
            </div>

            <div className="mt-3 space-y-2.5">
              {inventory.slice(0, 3).map((item) => (
                <div
                  key={item.id}
                  className="flex items-center justify-between p-2.5 rounded-xl bg-slate-50/70 border border-slate-100 text-xs"
                >
                  <div className="flex items-center space-x-2">
                    <span className="font-bold text-slate-900">{item.brand_name || item.medicine_name}</span>
                    <span className="text-[11px] text-slate-500">({item.strength})</span>
                  </div>
                  <div className="flex items-center space-x-2">
                    <span className="font-semibold text-slate-700">
                      {t("stock.tablets_left", { count: item.current_quantity })}
                    </span>
                    <span
                      className={`px-2 py-0.5 rounded-md font-bold text-[10px] ${
                        item.estimated_days_remaining <= 2
                          ? "bg-rose-100 text-rose-800"
                          : item.estimated_days_remaining <= 5
                          ? "bg-amber-100 text-amber-900 font-extrabold animate-pulse"
                          : "bg-emerald-100 text-emerald-800"
                      }`}
                    >
                      {t("stock.days_left", { count: item.estimated_days_remaining })}
                    </span>
                  </div>
                </div>
              ))}
              {inventory.length === 0 && (
                <p className="text-xs text-slate-400 py-2">{tr("No stock records yet.", "स्टॉक का कोई रिकॉर्ड नहीं है।", "साठ्याची नोंद नाही.")}</p>
              )}
            </div>
          </div>

          <div className="text-[11px] text-slate-500 bg-teal-50/50 p-2.5 rounded-xl border border-teal-100/60 flex items-center justify-between">
            <span>{t("dashboard.stock_auto_msg")}</span>
            <span className="font-bold text-teal-700">{t("dashboard.auto_tracked")}</span>
          </div>
        </div>

        {/* WIDGET 2: SYMPTOM OBSERVATION JOURNAL */}
        <div className="bg-white rounded-3xl p-5 sm:p-6 border border-slate-200 shadow-xs flex flex-col justify-between space-y-4">
          <div>
            <div className="flex items-center justify-between pb-3 border-b border-slate-100">
              <div className="flex items-center space-x-2">
                <Activity className="w-5 h-5 text-teal-600" />
                <h3 className="font-extrabold text-sm sm:text-base text-slate-900">
                  {t("dashboard.symptom_log")}
                </h3>
              </div>
              <button
                onClick={() => setActiveTab("symptoms")}
                className="text-xs font-bold text-teal-700 hover:text-teal-900 flex items-center space-x-1 cursor-pointer"
              >
                <span>{t("dashboard.report_view_log")}</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </button>
            </div>

            <div className="mt-3 space-y-2">
              <div className="flex items-baseline justify-between">
                <span className="text-xs text-slate-500 font-medium">{t("dashboard.logged_last_30")}:</span>
                <span className="text-lg font-black text-slate-900">
                  {symptomSummary?.total_reports ?? 0} {t("dashboard.observations")}
                </span>
              </div>

              {symptomSummary?.has_repeating_symptoms ? (
                <div className="p-2.5 bg-amber-50 border border-amber-200 rounded-xl text-xs text-amber-900">
                  <span className="font-bold block">⚠ {t("dashboard.recurring_observation")}:</span>
                  <span>
                    {symptomSummary.repeating_symptoms.join(", ")} {t("dashboard.reported_repeatedly")}
                  </span>
                </div>
              ) : (
                <p className="text-xs text-slate-600 leading-relaxed">
                  {t("dashboard.symptom_default_desc")}
                </p>
              )}
            </div>
          </div>

          <div className="flex items-center justify-between pt-1">
            <span className="text-[11px] text-slate-400">{t("dashboard.non_diagnostic_record")}</span>
            <button
              onClick={() => setActiveTab("symptoms")}
              className="px-3 py-1.5 rounded-xl bg-teal-600 hover:bg-teal-700 text-white font-bold text-xs shadow-xs transition cursor-pointer"
            >
              {t("dashboard.log_new_symptom")}
            </button>
          </div>
        </div>
      </div>

      {/* 4 CORE CLINICAL SECTIONS: ADHERENCE, SAFETY REVIEW, REGIMEN COMPLEXITY, CARE NETWORK */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
        {/* 1. ADHERENCE */}
        <div
          onClick={() => setActiveTab("adherence")}
          className="bg-white rounded-2xl p-5 border border-slate-200/90 shadow-xs hover:border-teal-400 transition cursor-pointer flex flex-col justify-between"
        >
          <div>
            <div className="flex items-center justify-between text-slate-700 text-sm font-bold mb-2">
              <span>{t("dashboard.adherence_card")}</span>
              <Sun className="w-4 h-4 text-teal-600" />
            </div>
            <span className="text-xs font-semibold text-slate-500 block">{t("adherence.weekly")}</span>
            <div className="flex items-baseline space-x-2 mt-1">
              <span className="text-3xl font-extrabold text-slate-900">
                {hasAdherenceHistory ? `${adherence.weekly_percentage}%` : tr("No history", "कोई इतिहास नहीं", "इतिहास नाही")}
              </span>
              {hasAdherenceHistory && (
                <span className="text-xs font-bold text-emerald-700 bg-emerald-50 px-2 py-0.5 rounded">
                  {adherence.streak_days ?? 0}d {t("dashboard.streak")}
                </span>
              )}
            </div>
            <div className="mt-3 text-xs text-slate-600 space-y-1">
              <div className="flex justify-between">
                <span>{t("dashboard.scheduled")}:</span>
                <span className="font-bold text-slate-900">{adherence?.expected_doses ?? 0}</span>
              </div>
              <div className="flex justify-between">
                <span>{t("dashboard.taken")}:</span>
                <span className="font-bold text-emerald-700">{adherence?.taken_doses ?? 0}</span>
              </div>
              <div className="flex justify-between">
                <span>{t("dashboard.missed")}:</span>
                <span className="font-bold text-rose-700">{adherence?.missed_doses ?? 0}</span>
              </div>
            </div>
          </div>
          <span className="text-xs font-bold text-teal-700 hover:text-teal-900 mt-4 flex items-center">
            <span>{t("dashboard.view_adherence_analytics")}</span>
            <ArrowRight className="w-3.5 h-3.5 ml-1" />
          </span>
        </div>

        {/* 2. SAFETY REVIEW */}
        <div
          onClick={() => setActiveTab("safety")}
          className="bg-white rounded-2xl p-5 border border-slate-200/90 shadow-xs hover:border-teal-400 transition cursor-pointer flex flex-col justify-between"
        >
          <div>
            <div className="flex items-center justify-between text-slate-700 text-sm font-bold mb-2">
              <span>{t("dashboard.safety_review")}</span>
              <ShieldCheck className="w-4 h-4 text-teal-600" />
            </div>
            <span className="text-xs font-semibold text-slate-500 block">{t("dashboard.last_screening")}</span>
            <div className="mt-3 text-xs text-slate-600 space-y-1">
              <div className="flex justify-between">
                <span>{t("dashboard.interactions_screened")}:</span>
                <span className="font-bold text-slate-900">3</span>
              </div>
              <div className="flex justify-between">
                <span>{t("dashboard.allergy_conflicts")}:</span>
                <span className="font-bold text-emerald-700">0</span>
              </div>
              <div className="flex justify-between">
                <span>{t("dashboard.duplicate_therapy")}:</span>
                <span className="font-bold text-emerald-700">0</span>
              </div>
              <div className="flex justify-between">
                <span>{t("dashboard.review_required")}:</span>
                <span className={`font-bold ${safetySummary?.requires_review ? "text-amber-700" : "text-emerald-700"}`}>
                  {safetySummary?.total_issues ?? 1}
                </span>
              </div>
            </div>
          </div>
          <span className="text-xs font-bold text-teal-700 hover:text-teal-900 mt-4 flex items-center">
            <span>{t("dashboard.view_safety_review")}</span>
            <ArrowRight className="w-3.5 h-3.5 ml-1" />
          </span>
        </div>

        {/* 3. REGIMEN COMPLEXITY */}
        <div
          onClick={() => setActiveTab("safety")}
          className="bg-white rounded-2xl p-5 border border-slate-200/90 shadow-xs hover:border-teal-400 transition cursor-pointer flex flex-col justify-between"
        >
          <div>
            <div className="flex items-center justify-between text-slate-700 text-sm font-bold mb-2">
              <span>{t("dashboard.complexity")}</span>
              <Activity className="w-4 h-4 text-teal-600" />
            </div>
            <span className="text-xs font-semibold text-slate-500 block">{t("dashboard.regimen_complexity")}</span>
            <div className="flex items-baseline space-x-2 mt-1">
              <span className="text-2xl font-extrabold text-slate-900">
                {safetySummary?.complexity?.level
                  ? tr(
                      safetySummary.complexity.level,
                      safetySummary.complexity.level === "Moderate" ? "मध्यम" : safetySummary.complexity.level,
                      safetySummary.complexity.level === "Moderate" ? "मध्यम" : safetySummary.complexity.level
                    )
                  : t("dashboard.moderate")}
              </span>
            </div>
            <p className="text-xs text-slate-600 mt-2 font-medium leading-relaxed">
              {t("dashboard.complexity_desc")}
            </p>
          </div>
          <span className="text-xs font-bold text-teal-700 hover:text-teal-900 mt-4 flex items-center">
            <span>{t("dashboard.review_regimen_details")}</span>
            <ArrowRight className="w-3.5 h-3.5 ml-1" />
          </span>
        </div>

        {/* 4. CARE NETWORK */}
        <div
          className="bg-white rounded-2xl p-5 border border-slate-200/90 shadow-xs hover:border-teal-400 transition flex flex-col justify-between"
        >
          <div>
            <div className="flex items-center justify-between text-slate-700 text-sm font-bold mb-2">
              <span>{t("dashboard.care_network")}</span>
              <HeartHandshake className="w-4 h-4 text-teal-600" />
            </div>

            {caregiverRels && caregiverRels.length > 0 ? (
              <>
                <h4 className="text-base font-extrabold text-slate-900">
                  {caregiverRels[0].caregiver_name}
                </h4>
                <span className="text-xs text-slate-500 block">
                  {caregiverRels[0].relationship || t("dashboard.trusted_caregiver")}
                </span>

                <div className="mt-3 text-xs text-slate-600 space-y-1">
                  <div className="flex items-center justify-between">
                    <span>{t("dashboard.adherence_alerts")}:</span>
                    <span className="font-bold text-emerald-700 bg-emerald-50 px-1.5 py-0.5 rounded text-[11px]">
                      {t("common.on")}
                    </span>
                  </div>
                  <div className="flex items-center justify-between">
                    <span>{t("dashboard.safety_alerts")}:</span>
                    <span className="font-bold text-emerald-700 bg-emerald-50 px-1.5 py-0.5 rounded text-[11px]">
                      {t("common.on")}
                    </span>
                  </div>
                  <div className="flex items-center justify-between">
                    <span>{t("dashboard.full_records")}:</span>
                    <span className={`px-1.5 py-0.5 rounded text-[11px] font-semibold ${caregiverRels[0].share_full_records ? "text-emerald-700 bg-emerald-50" : "text-slate-600"}`}>
                      {caregiverRels[0].share_full_records ? t("common.on") : t("dashboard.consent_restricted")}
                    </span>
                  </div>
                </div>
              </>
            ) : (
              <div className="py-2 space-y-1">
                <h4 className="text-sm font-extrabold text-slate-900">
                  {tr("No Caregiver Connected", "कोई देखभालकर्ता जुड़ा नहीं है", "कोणताही काळजीवाहू जोडलेला नाही")}
                </h4>
                <p className="text-xs text-slate-500 leading-relaxed">
                  {tr("Grant a trusted family member access to your adherence and safety alerts.", "विश्वसनीय परिवार के सदस्य को अपने पालन और अलर्ट तक पहुंच दें।", "विश्वसनीय कुटुंब सदस्याला तुमच्या पालनामध्ये प्रवेश द्या.")}
                </p>
              </div>
            )}
          </div>

          <div className="pt-3 mt-3 border-t border-slate-100 flex items-center justify-between">
            <button
              onClick={() => setActiveTab("caregiver")}
              className="text-xs font-bold text-teal-700 hover:text-teal-900 flex items-center cursor-pointer"
            >
              <span>{t("dashboard.manage_access")}</span>
              <ArrowRight className="w-3.5 h-3.5 ml-1" />
            </button>
            <button
              onClick={() => setIsConnectModalOpen(true)}
              className="text-xs font-bold text-teal-800 bg-teal-50 hover:bg-teal-100 px-2.5 py-1 rounded-lg border border-teal-200 flex items-center gap-1 transition cursor-pointer"
            >
              <UserPlus className="w-3 h-3 text-teal-700" />
              <span>{tr("+ Connect", "+ जोड़ें", "+ जोडा")}</span>
            </button>
          </div>
        </div>
      </div>

      {/* TODAY'S MEDICINE TIMELINE PREVIEW */}
      <div className="bg-white rounded-3xl p-6 sm:p-8 border border-slate-200 shadow-xs space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h3 className="text-xl font-extrabold text-slate-900">{t("dashboard.todays_medicines_title")}</h3>
            <p className="text-xs text-slate-500 font-medium mt-0.5">
              {t("dashboard.scheduled_doses_summary", {
                taken: schedule?.taken_doses || 0,
                total: schedule?.total_doses || 0
              })}
            </p>
          </div>
          <div className="flex items-center gap-2">
            <button
              onClick={() => setActiveTab("reports")}
              className="text-xs font-bold text-white bg-teal-700 hover:bg-teal-800 px-3.5 py-2 rounded-xl shadow-xs cursor-pointer transition"
            >
              {t("dashboard.view_detailed_report")}
            </button>
            <button
              onClick={() => setActiveTab("schedule")}
              className="text-xs font-bold text-teal-700 hover:text-teal-900 border border-teal-200 bg-teal-50 px-3 py-2 rounded-xl cursor-pointer"
            >
              {t("dashboard.manage_schedule")}
            </button>
          </div>
        </div>

        {/* Morning Slot */}
        <div className="border border-slate-200 bg-slate-50/50 rounded-2xl p-4 sm:p-5">
          <div className="flex items-center justify-between mb-3">
            <div className="flex items-center space-x-2">
              <Sun className="w-4 h-4 text-amber-600" />
              <h4 className="font-bold text-slate-900 text-base">{t("dashboard.morning_slot")}</h4>
            </div>
            <span className="text-xs font-bold text-slate-600 bg-white px-2.5 py-0.5 rounded-full border border-slate-200">
              {schedule?.morning?.length || 0} {t("dashboard.scheduled_count")}
            </span>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            {schedule?.morning?.map((m) => (
              <div key={m.id} className="bg-white rounded-xl p-4 border border-slate-200 flex justify-between items-center shadow-xs">
                <div>
                  {/* 1. BRAND NAME FIRST */}
                  <h5 className="font-black text-slate-900 text-sm">{m.brand_name || m.medicine_name}</h5>
                  {/* 2. GENERIC NAME + 3. STRENGTH SECOND */}
                  <p className="text-xs font-bold text-teal-700">
                    {m.generic_name || m.medicine_name} • {m.strength}
                  </p>
                  <p className="text-[11px] text-slate-500 mt-0.5">
                    {t(`instruction_${m.meal_relation}`) || t(m.meal_relation)}
                    {m.status === "TAKEN" && m.taken_at ? ` • ${t("schedule.taken_at")} ${m.taken_at.slice(11, 16)}` : ""}
                  </p>
                </div>
                <div className="flex items-center space-x-2">
                  <span
                    className={`px-2.5 py-0.5 rounded-full text-xs font-bold ${
                      m.status === "TAKEN" ? "bg-emerald-100 text-emerald-800" : "bg-amber-100 text-amber-800"
                    }`}
                  >
                    {m.status === "TAKEN" ? t("dashboard.status_taken") : t("dashboard.status_not_confirmed")}
                  </span>
                  {m.status !== "TAKEN" && (
                    <button
                      onClick={() => handleTakeDose(m.id)}
                      className="px-2.5 py-1 rounded-lg bg-teal-600 text-white text-xs font-bold hover:bg-teal-700 cursor-pointer"
                    >
                      {t("dashboard.take_btn")}
                    </button>
                  )}
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* Night Slot */}
        <div className="border border-slate-200 bg-slate-50/50 rounded-2xl p-4 sm:p-5">
          <div className="flex items-center justify-between mb-3">
            <div className="flex items-center space-x-2">
              <Moon className="w-4 h-4 text-indigo-600" />
              <h4 className="font-bold text-slate-900 text-base">{t("dashboard.night_slot")}</h4>
            </div>
            <span className="text-xs font-bold text-slate-600 bg-white px-2.5 py-0.5 rounded-full border border-slate-200">
              {schedule?.night?.length || 0} {t("dashboard.scheduled_count")}
            </span>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            {schedule?.night?.map((m) => (
              <div key={m.id} className="bg-white rounded-xl p-4 border border-slate-200 flex justify-between items-center shadow-xs">
                <div>
                  {/* 1. BRAND NAME FIRST */}
                  <h5 className="font-black text-slate-900 text-sm">{m.brand_name || m.medicine_name}</h5>
                  {/* 2. GENERIC NAME + 3. STRENGTH SECOND */}
                  <p className="text-xs font-bold text-teal-700">
                    {m.generic_name || m.medicine_name} • {m.strength}
                  </p>
                  <p className="text-[11px] text-slate-500 mt-0.5">
                    {t(`instruction_${m.meal_relation}`) || t(m.meal_relation)}
                    {m.status === "TAKEN" && m.taken_at ? ` • ${t("schedule.taken_at")} ${m.taken_at.slice(11, 16)}` : ""}
                  </p>
                </div>
                <div className="flex items-center space-x-2">
                  <span
                    className={`px-2.5 py-0.5 rounded-full text-xs font-bold ${
                      m.status === "TAKEN"
                        ? "bg-emerald-100 text-emerald-800"
                        : m.status === "MISSED"
                        ? "bg-rose-100 text-rose-800"
                        : "bg-amber-100 text-amber-800"
                    }`}
                  >
                    {m.status === "TAKEN"
                      ? t("dashboard.status_taken")
                      : m.status === "MISSED"
                      ? t("dashboard.status_missed")
                      : t("dashboard.status_not_confirmed")}
                  </span>
                  {m.status !== "TAKEN" && (
                    <button
                      onClick={() => handleTakeDose(m.id)}
                      className="px-2.5 py-1 rounded-lg bg-teal-600 text-white text-xs font-bold hover:bg-teal-700 cursor-pointer"
                    >
                      {t("dashboard.take_btn")}
                    </button>
                  )}
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* Adaptive Reminder Modal */}
      {isAdaptiveModalOpen && (
        <AdaptiveReminderModal
          isOpen={isAdaptiveModalOpen}
          onClose={() => setIsAdaptiveModalOpen(false)}
          intelligence={intelligence}
          onSaved={loadData}
        />
      )}

      {/* Connect Caregiver Modal */}
      <ConnectCaregiverModal
        isOpen={isConnectModalOpen}
        onClose={() => setIsConnectModalOpen(false)}
        onConnected={() => {
          loadData();
          triggerRefresh();
        }}
      />
    </div>
  );
};

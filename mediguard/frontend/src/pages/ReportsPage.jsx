import React, { useState, useEffect } from "react";
import { api } from "../services/api";
import { useDemo } from "../context/DemoContext";
import { useLanguage } from "../context/LanguageContext";
import {
  Printer,
  FileText,
  AlertTriangle,
  CheckCircle2,
  Download,
  Calendar,
  RefreshCw,
  Filter,
  ChevronDown,
  ChevronUp,
  Share2,
  UserPlus,
  HeartHandshake,
  ArrowRight,
  UserCheck
} from "lucide-react";
import { ReadAloudButton } from "../components/ReadAloudButton";

export const ReportsPage = ({ currentUser }) => {
  const { language, t, tr } = useLanguage();
  const { refreshKey, triggerRefresh } = useDemo();

  const [intakeReport, setIntakeReport] = useState(null);
  const [clinicalSummary, setClinicalSummary] = useState(null);
  const [medications, setMedications] = useState([]);
  const [loading, setLoading] = useState(true);
  const [accessError, setAccessError] = useState("");

  // Linked patients (for doctor/caregiver)
  const [linkedPatients, setLinkedPatients] = useState([]);
  const [selectedPatientId, setSelectedPatientId] = useState(() => {
    return typeof localStorage !== "undefined" ? localStorage.getItem("mediguard_selected_patient_id") || "" : "";
  });
  const [connectIdent, setConnectIdent] = useState("");
  const [connectLoading, setConnectLoading] = useState(false);
  const [connectError, setConnectError] = useState("");

  // Filters
  const [period, setPeriod] = useState("7days");
  const [startDate, setStartDate] = useState("");
  const [endDate, setEndDate] = useState("");
  const [selectedMedId, setSelectedMedId] = useState("ALL");
  const [statusFilter, setStatusFilter] = useState("ALL");

  // Expanded dose journey rows
  const [expandedDoseId, setExpandedDoseId] = useState(null);
  const [toastMsg, setToastMsg] = useState("");

  const actorRole = currentUser?.role || "patient";
  const actorName = currentUser?.full_name || "Patient";

  // Load linked patients list for doctor or caregiver
  useEffect(() => {
    const fetchPatients = async () => {
      try {
        if (actorRole === "doctor") {
          const list = await api.getDoctorPatients().catch(() => []);
          const pats = Array.isArray(list) ? list : [];
          setLinkedPatients(pats);
          if (pats.length > 0 && !selectedPatientId) {
            const firstId = pats[0].patient_id;
            setSelectedPatientId(firstId);
            localStorage.setItem("mediguard_selected_patient_id", firstId);
          }
        } else if (actorRole === "caregiver") {
          const list = await api.getLinkedPatients().catch(() => []);
          const pats = Array.isArray(list) ? list : [];
          setLinkedPatients(pats);
          if (pats.length > 0 && !selectedPatientId) {
            const firstId = pats[0].patient_id;
            setSelectedPatientId(firstId);
            localStorage.setItem("mediguard_selected_patient_id", firstId);
          }
        }
      } catch (err) {
        console.error("Error fetching linked patients:", err);
      }
    };
    fetchPatients();
  }, [actorRole, refreshKey]);

  const fetchAllReports = async () => {
    try {
      setLoading(true);
      setAccessError("");
      const [intakeData, summaryData, medsList] = await Promise.all([
        api.getIntakeTimelineReport({
          patientId: selectedPatientId || "",
          period,
          startDate: period === "custom" ? startDate : "",
          endDate: period === "custom" ? endDate : "",
          medicationId: selectedMedId,
          statusFilter,
          actorRole,
          actorName
        }),
        api.getReportsSummary().catch(() => null),
        api.getMedications().catch(() => [])
      ]);
      setIntakeReport(intakeData);
      setClinicalSummary(summaryData);
      setMedications(Array.isArray(medsList) ? medsList : []);
      if (intakeData?.timeline?.length > 0 && !expandedDoseId) {
        setExpandedDoseId(intakeData.timeline[0].dose_event_id);
      }
    } catch (e) {
      console.error("Failed to load detailed intake report:", e);
      setAccessError(e.message || t("reports.access_restricted"));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchAllReports();
  }, [period, selectedMedId, statusFilter, refreshKey, actorRole, selectedPatientId]);

  const handleSelectPatient = (pId) => {
    setSelectedPatientId(pId);
    if (typeof localStorage !== "undefined") {
      if (pId) localStorage.setItem("mediguard_selected_patient_id", pId);
      else localStorage.removeItem("mediguard_selected_patient_id");
    }
  };

  const handleQuickConnectPatient = async (ident) => {
    const toConnect = (ident || connectIdent).trim();
    if (!toConnect) return;
    try {
      setConnectLoading(true);
      setConnectError("");
      if (actorRole === "doctor") {
        await api.linkDoctorPatient(toConnect);
      } else {
        await api.linkPatient({ patient_identifier: toConnect, relationship: "Caregiver" });
      }
      setToastMsg(tr("Patient connected successfully!", "मरीज सफलतापूर्वक जुड़ गया!", "रुग्ण यशस्वीरित्या जोडला गेला!"));
      setTimeout(() => setToastMsg(""), 4000);
      setConnectIdent("");
      triggerRefresh();
      setAccessError("");
      fetchAllReports();
    } catch (err) {
      setConnectError(err.message || tr("Failed to connect patient.", "मरीज को जोड़ने में विफल।", "रुग्ण जोडण्यात अयशस्वी."));
    } finally {
      setConnectLoading(false);
    }
  };

  const handleApplyCustomDates = (e) => {
    e.preventDefault();
    if (startDate && endDate) {
      fetchAllReports();
    }
  };

  const handleDownloadReport = async () => {
    try {
      await api.logReportAuditAction({
        event_type: "REPORT_DOWNLOADED",
        actor: actorName,
        actor_role: actorRole,
        details: { period, medication_id: selectedMedId, status_filter: statusFilter }
      });

      if (intakeReport) {
        const lines = [
          "====================================================================",
          "MEDIGUARD AI — DETAILED MEDICATION INTAKE REPORT (TIMELINE)",
          "====================================================================",
          `Patient Name: ${intakeReport.patient_name}`,
          `Generated At: ${intakeReport.generated_at}`,
          `Date Range:   ${intakeReport.start_date} to ${intakeReport.end_date} (${intakeReport.period_label})`,
          "",
          "--- ADHERENCE SUMMARY ---",
          `Total Scheduled Doses: ${intakeReport.summary?.total_scheduled}`,
          `Taken:                 ${intakeReport.summary?.taken}`,
          `Missed:                ${intakeReport.summary?.missed}`,
          `Not Confirmed:         ${intakeReport.summary?.not_confirmed}`,
          `Adherence Percentage:  ${intakeReport.summary?.adherence_percentage}%`,
          "",
          "--- TIME-BASED PATTERN ---",
          `Morning Adherence:     ${intakeReport.timing_patterns?.morning_pct}%`,
          `Afternoon Adherence:   ${intakeReport.timing_patterns?.afternoon_pct}%`,
          `Evening Adherence:     ${intakeReport.timing_patterns?.evening_pct}%`,
          `Observation:           ${intakeReport.timing_patterns?.observation}`,
          "",
          "--- PER-MEDICATION SUMMARY ---",
          ...(intakeReport.medication_breakdown || []).map((m) => `• ${m.summary_text}`),
          "",
          "--- CHRONOLOGICAL MEDICATION INTAKE TIMELINE ---",
          "Date       | Scheduled | Medicine (Brand / Generic)              | Reminder | Actual   | Status",
          "----------------------------------------------------------------------------------------------------",
          ...(intakeReport.timeline || []).map(
            (ev) =>
              `${ev.scheduled_date} | ${ev.scheduled_time_formatted.padEnd(9)} | ${(
                ev.brand_name +
                " (" +
                ev.generic_name +
                " " +
                ev.strength +
                ")"
              ).padEnd(39)} | ${(ev.reminder_sent_at || "—").padEnd(8)} | ${(
                ev.actual_time_formatted || "—"
              ).padEnd(8)} | ${ev.status}${ev.late_description ? " (" + ev.late_description + ")" : ""}`
          ),
          "",
          `Disclaimer: ${intakeReport.disclaimer}`
        ];

        const blob = new Blob([lines.join("\n")], { type: "text/plain;charset=utf-8" });
        const url = URL.createObjectURL(blob);
        const a = document.createElement("a");
        a.href = url;
        a.download = `MediGuard_Detailed_Intake_Report_${intakeReport.start_date}_to_${intakeReport.end_date}.txt`;
        document.body.appendChild(a);
        a.click();
        document.body.removeChild(a);
        URL.revokeObjectURL(url);
      }

      setToastMsg(
        tr(
          "Detailed Medication Intake Report downloaded & logged in audit trail.",
          "विस्तृत दवा सेवन रिपोर्ट डाउनलोड की गई और ऑडिट ट्रेल में दर्ज की गई।",
          "सविस्तर औषध सेवन अहवाल डाउनलोड केला आणि ऑडिट ट्रेलमध्ये नोंदवला."
        )
      );
      setTimeout(() => setToastMsg(""), 4000);
    } catch (err) {
      console.error("Download error:", err);
    }
  };

  const handleShareReport = async () => {
    try {
      await api.logReportAuditAction({
        event_type: "REPORT_SHARED",
        actor: actorName,
        actor_role: actorRole,
        details: { action: "sharing_requested", period }
      });
      setToastMsg(
        tr(
          "Report sharing request recorded in the audit trail.",
          "रिपोर्ट साझा करने का अनुरोध ऑडिट ट्रेल में दर्ज किया गया।",
          "अहवाल शेअर करण्याची विनंती ऑडिट ट्रेलमध्ये नोंदवली."
        )
      );
      setTimeout(() => setToastMsg(""), 4000);
    } catch (err) {
      console.error("Share error:", err);
    }
  };

  const handlePrint = async () => {
    await api
      .logReportAuditAction({
        event_type: "REPORT_DOWNLOADED",
        actor: actorName,
        actor_role: actorRole,
        details: { method: "print", period }
      })
      .catch(() => {});
    window.print();
  };

  // Group timeline events by scheduled_date
  const groupedTimeline = {};
  (intakeReport?.timeline || []).forEach((ev) => {
    if (!groupedTimeline[ev.scheduled_date]) {
      groupedTimeline[ev.scheduled_date] = [];
    }
    groupedTimeline[ev.scheduled_date].push(ev);
  });

  const formatDateHeader = (dateStr) => {
    try {
      const d = new Date(dateStr + "T00:00:00");
      const localeMap = { en: "en-IN", hi: "hi-IN", mr: "mr-IN" };
      return d.toLocaleDateString(localeMap[language] || "en-IN", {
        day: "numeric",
        month: "long",
        year: "numeric"
      });
    } catch {
      return dateStr;
    }
  };

  const renderStatusBadge = (ev) => {
    if (ev.status === "TAKEN") {
      return (
        <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-emerald-100 text-emerald-800 font-black text-xs">
          {t("reports.status_taken")}
        </span>
      );
    }
    if (ev.status === "MISSED") {
      return (
        <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-rose-100 text-rose-800 font-black text-xs">
          {t("reports.status_missed")}
        </span>
      );
    }
    if (ev.status === "REMINDER_SENT") {
      return (
        <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-sky-100 text-sky-800 font-black text-xs">
          {t("reports.status_reminder_sent")}
        </span>
      );
    }
    return (
      <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-amber-100 text-amber-800 font-black text-xs">
        {t("reports.status_not_confirmed")}
      </span>
    );
  };

  if (accessError) {
    return (
      <div className="w-full max-w-[1440px] mx-auto px-4 py-12 text-center animate-fadeIn">
        <div className="bg-white border-2 border-dashed border-teal-300 rounded-3xl p-8 sm:p-12 max-w-xl mx-auto space-y-6 shadow-sm">
          <div className="w-16 h-16 rounded-3xl bg-teal-50 text-teal-700 flex items-center justify-center mx-auto shadow-inner">
            <HeartHandshake className="w-8 h-8 text-teal-600" />
          </div>
          <div className="space-y-2">
            <h2 className="text-2xl font-black text-slate-900">
              {tr("Connect Patient Profile", "मरीज प्रोफ़ाइल जोड़ें", "रुग्ण प्रोफाइल जोडा")}
            </h2>
            <p className="text-xs sm:text-sm text-slate-500 font-medium max-w-md mx-auto leading-relaxed">
              {tr(
                "Link a patient profile to view detailed medication intake history, adherence metrics, and clinical audit records.",
                "विस्तृत दवा सेवन इतिहास, पालन मेट्रिक्स और नैदानिक ऑडिट रिकॉर्ड देखने के लिए मरीज प्रोफ़ाइल जोड़ें।",
                "सविस्तर औषध सेवन इतिहास, पालन मेट्रिक्स आणि क्लिनिकल ऑडिट रेकॉर्ड पाहण्यासाठी रुग्ण प्रोफाइल जोडा."
              )}
            </p>
          </div>

          {connectError && (
            <div className="p-3 rounded-2xl bg-rose-50 border border-rose-200 text-rose-700 text-xs font-bold max-w-md mx-auto">
              {connectError}
            </div>
          )}

          {/* Quick Connect Form */}
          <div className="max-w-md mx-auto flex flex-col sm:flex-row gap-2">
            <input
              type="text"
              value={connectIdent}
              onChange={(e) => setConnectIdent(e.target.value)}
              placeholder={tr("Enter patient email or username...", "मरीज का ईमेल या उपयोगकर्ता नाम दर्ज करें...", "रुग्णाचा ईमेल किंवा वापरकर्तानाव प्रविष्ट करा...")}
              className="flex-1 px-4 py-2.5 rounded-xl border border-slate-300 focus:border-teal-500 focus:ring-2 focus:ring-teal-100 text-xs font-semibold text-slate-900 outline-none"
            />
            <button
              onClick={() => handleQuickConnectPatient()}
              disabled={connectLoading}
              className="px-5 py-2.5 rounded-xl bg-teal-700 hover:bg-teal-800 text-white text-xs font-black shadow-md transition cursor-pointer disabled:opacity-50 flex items-center justify-center gap-1.5"
            >
              <span>{connectLoading ? tr("Connecting...", "जोड़ा जा रहा है...", "जोडले जात आहे...") : tr("Connect", "जोड़ें", "जोडा")}</span>
              <ArrowRight className="w-4 h-4" />
            </button>
          </div>

          {/* Fast suggestion pills */}
          <div className="pt-2 flex flex-wrap items-center justify-center gap-2">
            <span className="text-[11px] font-bold text-slate-400">
              {tr("Demo shortcuts:", "डेमो शॉर्टकट:", "डेमो शॉर्टकट:")}
            </span>
            <button
              type="button"
              onClick={() => handleQuickConnectPatient("mrs_sharma")}
              className="text-[11px] font-bold px-3 py-1 rounded-lg bg-teal-50 text-teal-800 border border-teal-200 hover:bg-teal-100 transition cursor-pointer"
            >
              Mrs. Sharma
            </button>
            <button
              type="button"
              onClick={() => handleQuickConnectPatient("jd@gmail.com")}
              className="text-[11px] font-bold px-3 py-1 rounded-lg bg-teal-50 text-teal-800 border border-teal-200 hover:bg-teal-100 transition cursor-pointer"
            >
              JD (jd@gmail.com)
            </button>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="w-full max-w-[1440px] mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-8 animate-fadeIn">
      {toastMsg && (
        <div className="bg-emerald-600 text-white font-bold p-4 rounded-2xl shadow-lg flex items-center justify-between print:hidden">
          <div className="flex items-center space-x-2">
            <CheckCircle2 className="w-5 h-5" />
            <span>{toastMsg}</span>
          </div>
        </div>
      )}

      {/* Header and Action Controls */}
      <div className="print:hidden flex flex-col md:flex-row md:items-center justify-between gap-4 pb-4 border-b border-slate-200">
        <div>
          <span className="text-xs font-black uppercase tracking-widest text-teal-700 block">
            {t("reports.audit_badge")}
          </span>
          <h1 className="text-2xl sm:text-3xl font-black text-slate-900 tracking-tight flex items-center mt-0.5">
            <FileText className="w-7 h-7 text-teal-600 mr-2.5" />
            {t("reports.title")}
          </h1>
          <p className="text-xs sm:text-sm text-slate-500 mt-1">
            {t("reports.subtitle")}
          </p>

          {/* Patient Selector for Doctor/Caregiver */}
          {linkedPatients.length > 0 && (
            <div className="mt-2.5 flex items-center gap-2 flex-wrap">
              <span className="text-xs font-bold text-slate-600 flex items-center gap-1.5 bg-slate-100 px-2.5 py-1 rounded-lg border border-slate-200">
                <UserCheck className="w-3.5 h-3.5 text-teal-600" />
                <span>{tr("Patient:", "मरीज:", "रुग्ण:")}</span>
              </span>
              <select
                value={selectedPatientId}
                onChange={(e) => handleSelectPatient(e.target.value)}
                className="px-3 py-1 rounded-lg border border-slate-300 bg-white text-xs font-bold text-slate-800 shadow-2xs focus:border-teal-500 outline-none cursor-pointer"
              >
                {linkedPatients.map((p) => (
                  <option key={p.patient_id} value={p.patient_id}>
                    {p.patient_name || p.name} {p.age ? `(${p.age}y)` : ""}
                  </option>
                ))}
              </select>
            </div>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <ReadAloudButton
            getText={() =>
              `${t("reports.title")}. ${t("reports.overall_adherence")}: ${
                intakeReport?.summary?.adherence_percentage ?? tr("No history", "कोई इतिहास नहीं", "इतिहास नाही")
              }${intakeReport?.summary?.adherence_percentage == null ? "" : "%"}. ${t("reports.total_scheduled")}: ${
                intakeReport?.summary?.total_scheduled ?? 0
              }. ${t("reports.status_taken")}: ${
                intakeReport?.summary?.total_taken ?? 0
              }. ${t("reports.status_missed")}: ${intakeReport?.summary?.total_missed ?? 0}.`
            }
          />
          <button
            onClick={fetchAllReports}
            className="flex items-center space-x-1.5 px-3 py-2.5 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 text-slate-700 text-xs font-bold shadow-xs transition cursor-pointer"
          >
            <RefreshCw className="w-3.5 h-3.5 text-slate-500" />
            <span>{t("common.refresh")}</span>
          </button>

          <button
            onClick={handleShareReport}
            className="flex items-center space-x-1.5 px-3.5 py-2.5 rounded-xl border border-teal-200 bg-teal-50 hover:bg-teal-100 text-teal-800 text-xs font-bold shadow-xs transition cursor-pointer"
          >
            <Share2 className="w-3.5 h-3.5 text-teal-700" />
            <span>{t("reports.share_with_doctor")}</span>
          </button>

          <button
            onClick={handleDownloadReport}
            className="flex items-center space-x-1.5 px-4 py-2.5 rounded-xl bg-teal-700 hover:bg-teal-800 text-white text-xs font-black shadow-sm transition active:scale-95 cursor-pointer"
          >
            <Download className="w-4 h-4" />
            <span>{t("reports.download_report")}</span>
          </button>

          <button
            onClick={handlePrint}
            className="flex items-center space-x-1.5 px-3.5 py-2.5 rounded-xl bg-slate-900 hover:bg-slate-800 text-white text-xs font-bold shadow-sm transition cursor-pointer"
          >
            <Printer className="w-4 h-4" />
            <span>{t("common.print")}</span>
          </button>
        </div>
      </div>

      {/* INTERACTIVE FILTER BAR */}
      <div className="print:hidden bg-white rounded-3xl p-5 border border-slate-200 shadow-xs space-y-4">
        <div className="flex items-center gap-2 text-xs font-black uppercase tracking-wider text-slate-500">
          <Filter className="w-4 h-4 text-teal-600" />
          <span>{t("reports.filter_title")}</span>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          {/* 1. Filter by Medication */}
          <div>
            <label className="block text-xs font-bold text-slate-700 mb-1">
              {t("reports.filter_medication")}
            </label>
            <select
              value={selectedMedId}
              onChange={(e) => setSelectedMedId(e.target.value)}
              className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 bg-slate-50 text-xs font-bold text-slate-900 focus:outline-none focus:ring-2 focus:ring-teal-500"
            >
              <option value="ALL">{t("reports.all_medicines")}</option>
              {medications.map((m) => (
                <option key={m.id} value={m.id}>
                  {m.brand_name || m.generic_name} ({m.generic_name} {m.strength})
                </option>
              ))}
            </select>
          </div>

          {/* 2. Filter by Date Range */}
          <div>
            <label className="block text-xs font-bold text-slate-700 mb-1">
              {t("reports.filter_date_range")}
            </label>
            <select
              value={period}
              onChange={(e) => setPeriod(e.target.value)}
              className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 bg-slate-50 text-xs font-bold text-slate-900 focus:outline-none focus:ring-2 focus:ring-teal-500"
            >
              <option value="today">{t("reports.period_today")}</option>
              <option value="7days">{t("reports.period_7days")}</option>
              <option value="30days">{t("reports.period_30days")}</option>
              <option value="90days">{t("reports.period_90days")}</option>
              <option value="custom">{t("reports.period_custom")}</option>
            </select>
          </div>

          {/* 3. Filter by Status */}
          <div>
            <label className="block text-xs font-bold text-slate-700 mb-1">
              {t("reports.filter_status")}
            </label>
            <select
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
              className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 bg-slate-50 text-xs font-bold text-slate-900 focus:outline-none focus:ring-2 focus:ring-teal-500"
            >
              <option value="ALL">{t("reports.all_statuses")}</option>
              <option value="TAKEN">{t("reports.status_taken")}</option>
              <option value="MISSED">{t("reports.status_missed")}</option>
              <option value="NOT_CONFIRMED">{t("reports.status_not_confirmed")}</option>
              <option value="REMINDER_SENT">{t("reports.status_reminder_sent")}</option>
            </select>
          </div>
        </div>

        {/* Custom Date Range Pickers */}
        {period === "custom" && (
          <form
            onSubmit={handleApplyCustomDates}
            className="pt-2 flex flex-wrap items-end gap-3 border-t border-slate-100"
          >
            <div>
              <label className="block text-[11px] font-bold text-slate-600 mb-1">
                {tr("Start Date", "प्रारंभ तिथि", "प्रारंभ तारीख")}
              </label>
              <input
                type="date"
                value={startDate}
                onChange={(e) => setStartDate(e.target.value)}
                className="px-3 py-2 rounded-xl border border-slate-300 text-xs font-semibold"
              />
            </div>
            <div>
              <label className="block text-[11px] font-bold text-slate-600 mb-1">
                {tr("End Date", "समाप्ति तिथि", "शेवटची तारीख")}
              </label>
              <input
                type="date"
                value={endDate}
                onChange={(e) => setEndDate(e.target.value)}
                className="px-3 py-2 rounded-xl border border-slate-300 text-xs font-semibold"
              />
            </div>
            <button
              type="submit"
              className="px-4 py-2 rounded-xl bg-teal-700 text-white text-xs font-bold hover:bg-teal-800 cursor-pointer"
            >
              {t("common.apply")}
            </button>
          </form>
        )}
      </div>

      {loading ? (
        <div className="py-12 text-center text-slate-500">
          <RefreshCw className="w-8 h-8 animate-spin mx-auto text-teal-600 mb-3" />
          <p className="text-sm font-semibold">{t("common.loading")}</p>
        </div>
      ) : intakeReport ? (
        <>
          {/* ADHERENCE SUMMARY & TIME-BASED PATTERN */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
            {/* Adherence Summary Card */}
            <div className="lg:col-span-7 bg-white rounded-3xl p-6 border border-slate-200 shadow-xs space-y-4">
              <div className="flex items-center justify-between">
                <div>
                  <span className="text-[11px] font-black uppercase tracking-wider text-teal-700 block">
                    {t("reports.adherence_summary_title")} ({intakeReport.start_date} →{" "}
                    {intakeReport.end_date})
                  </span>
                  <h2 className="text-lg font-black text-slate-900">
                    {t("reports.recorded_dose_outcomes")}
                  </h2>
                </div>
                <div className="text-right">
                  <span className="text-3xl font-black text-teal-700">
                    {intakeReport.summary?.adherence_percentage}%
                  </span>
                  <span className="block text-[10px] font-bold uppercase text-slate-400">
                    {t("reports.overall_adherence")}
                  </span>
                </div>
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                <div className="p-3.5 rounded-2xl bg-slate-50 border border-slate-200">
                  <span className="text-[11px] font-bold text-slate-500 block">
                    {t("reports.total_scheduled")}
                  </span>
                  <strong className="text-2xl font-black text-slate-900">
                    {intakeReport.summary?.total_scheduled ?? 0}
                  </strong>
                </div>
                <div className="p-3.5 rounded-2xl bg-emerald-50/70 border border-emerald-200">
                  <span className="text-[11px] font-bold text-emerald-700 block">
                    {t("reports.status_taken")}
                  </span>
                  <strong className="text-2xl font-black text-emerald-800">
                    {intakeReport.summary?.taken ?? 0}
                  </strong>
                </div>
                <div className="p-3.5 rounded-2xl bg-rose-50/70 border border-rose-200">
                  <span className="text-[11px] font-bold text-rose-700 block">
                    {t("reports.status_missed")}
                  </span>
                  <strong className="text-2xl font-black text-rose-800">
                    {intakeReport.summary?.missed ?? 0}
                  </strong>
                </div>
                <div className="p-3.5 rounded-2xl bg-amber-50/70 border border-amber-200">
                  <span className="text-[11px] font-bold text-amber-800 block">
                    {t("reports.status_not_confirmed")}
                  </span>
                  <strong className="text-2xl font-black text-amber-900">
                    {intakeReport.summary?.not_confirmed ?? 0}
                  </strong>
                </div>
              </div>

              {/* Per-Medication Breakdown */}
              <div className="pt-2 border-t border-slate-100 space-y-2">
                <span className="text-xs font-extrabold uppercase tracking-wider text-slate-500 block">
                  {t("reports.per_medication_breakdown")}
                </span>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  {(intakeReport.medication_breakdown || []).map((mb) => (
                    <div
                      key={mb.medication_id}
                      className="p-2.5 rounded-xl bg-slate-50 border border-slate-200/80 flex items-center justify-between text-xs"
                    >
                      <div>
                        <span className="font-black text-slate-900 block">{mb.brand_name}</span>
                        <span className="text-[11px] font-bold text-teal-700">
                          {mb.generic_name} • {mb.strength}
                        </span>
                      </div>
                      <div className="text-right">
                        <span className="font-black text-slate-900">
                          {mb.taken} / {mb.total_scheduled}
                        </span>
                        <span className="block text-[10px] font-bold text-emerald-700">
                          {mb.adherence_percentage}%
                        </span>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            </div>

            {/* Time-Based Pattern Card */}
            <div className="lg:col-span-5 bg-white rounded-3xl p-6 border border-slate-200 shadow-xs flex flex-col justify-between space-y-4">
              <div className="space-y-3">
                <span className="text-[11px] font-black uppercase tracking-wider text-indigo-700 block">
                  {t("reports.time_based_pattern")}
                </span>
                <h2 className="text-lg font-black text-slate-900">
                  {t("reports.window_adherence_analysis")}
                </h2>

                <div className="space-y-3 pt-1">
                  {/* Morning */}
                  <div>
                    <div className="flex justify-between text-xs font-bold mb-1">
                      <span className="text-slate-700">🌅 {t("reports.morning_adherence")}</span>
                      <span className="text-emerald-700 font-black">
                        {intakeReport.timing_patterns?.morning_pct}% (
                        {intakeReport.timing_patterns?.morning_taken}/
                        {intakeReport.timing_patterns?.morning_total})
                      </span>
                    </div>
                    <div className="w-full h-2.5 bg-slate-100 rounded-full overflow-hidden">
                      <div
                        className="h-full bg-emerald-500 rounded-full"
                        style={{
                          width: `${Math.min(intakeReport.timing_patterns?.morning_pct || 0, 100)}%`
                        }}
                      />
                    </div>
                  </div>

                  {/* Afternoon */}
                  <div>
                    <div className="flex justify-between text-xs font-bold mb-1">
                      <span className="text-slate-700">☀️ {t("reports.afternoon_adherence")}</span>
                      <span className="text-teal-700 font-black">
                        {intakeReport.timing_patterns?.afternoon_pct}% (
                        {intakeReport.timing_patterns?.afternoon_taken}/
                        {intakeReport.timing_patterns?.afternoon_total})
                      </span>
                    </div>
                    <div className="w-full h-2.5 bg-slate-100 rounded-full overflow-hidden">
                      <div
                        className="h-full bg-teal-500 rounded-full"
                        style={{
                          width: `${Math.min(intakeReport.timing_patterns?.afternoon_pct || 0, 100)}%`
                        }}
                      />
                    </div>
                  </div>

                  {/* Evening */}
                  <div>
                    <div className="flex justify-between text-xs font-bold mb-1">
                      <span className="text-slate-700">🌙 {t("reports.evening_adherence")}</span>
                      <span className="text-amber-700 font-black">
                        {intakeReport.timing_patterns?.evening_pct}% (
                        {intakeReport.timing_patterns?.evening_taken}/
                        {intakeReport.timing_patterns?.evening_total})
                      </span>
                    </div>
                    <div className="w-full h-2.5 bg-slate-100 rounded-full overflow-hidden">
                      <div
                        className="h-full bg-amber-500 rounded-full"
                        style={{
                          width: `${Math.min(intakeReport.timing_patterns?.evening_pct || 0, 100)}%`
                        }}
                      />
                    </div>
                  </div>
                </div>
              </div>

              <div className="p-3.5 rounded-2xl bg-amber-50 border border-amber-200 text-xs text-amber-950">
                <span className="font-black uppercase text-[10px] text-amber-800 block mb-0.5">
                  {t("reports.clinical_pattern_observation")}:
                </span>
                <p className="font-semibold">{intakeReport.timing_patterns?.observation}</p>
              </div>
            </div>
          </div>

          {/* PRIMARY SECTION: CHRONOLOGICAL MEDICATION INTAKE TIMELINE */}
          <div className="bg-white rounded-3xl p-6 sm:p-8 border border-slate-200 shadow-xs space-y-6">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 pb-4">
              <div>
                <h2 className="text-xl font-black text-slate-900">
                  {t("reports.timeline_section_title")}
                </h2>
                <p className="text-xs text-slate-500 mt-0.5">
                  {t("reports.timeline_section_desc")}
                </p>
              </div>
              <span className="text-xs font-bold text-teal-800 bg-teal-50 px-3 py-1 rounded-full border border-teal-200">
                {t("reports.recorded_dose_events", {
                  count: intakeReport.timeline?.length || 0
                })}
              </span>
            </div>

            {Object.keys(groupedTimeline).length === 0 ? (
              <div className="py-12 text-center text-slate-400 text-sm font-semibold">
                {t("reports.no_records")}
              </div>
            ) : (
              <div className="space-y-8">
                {Object.entries(groupedTimeline).map(([dateStr, events]) => (
                  <div key={dateStr} className="space-y-3">
                    <div className="flex items-center space-x-2">
                      <Calendar className="w-4 h-4 text-teal-700" />
                      <h3 className="text-base font-black text-slate-900">
                        {formatDateHeader(dateStr)}
                      </h3>
                      <span className="text-xs font-semibold text-slate-400">({dateStr})</span>
                    </div>

                    <div className="border border-slate-200 rounded-2xl overflow-hidden overflow-x-auto">
                      <table className="w-full text-left border-collapse text-xs sm:text-sm">
                        <thead>
                          <tr className="bg-slate-100 text-slate-600 font-extrabold text-[11px] uppercase tracking-wider border-b border-slate-200">
                            <th className="py-3 px-4">{t("reports.col_time")}</th>
                            <th className="py-3 px-4">{t("reports.col_medicine")}</th>
                            <th className="py-3 px-4">{t("reports.col_scheduled")}</th>
                            <th className="py-3 px-4">{t("reports.col_reminder")}</th>
                            <th className="py-3 px-4">{t("reports.col_actual")}</th>
                            <th className="py-3 px-4">{t("reports.col_status")}</th>
                            <th className="py-3 px-4 text-right print:hidden">
                              {t("reports.col_journey")}
                            </th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-200">
                          {events.map((ev) => {
                            const isExpanded = expandedDoseId === ev.dose_event_id;
                            return (
                              <React.Fragment key={ev.dose_event_id}>
                                <tr
                                  onClick={() =>
                                    setExpandedDoseId(isExpanded ? null : ev.dose_event_id)
                                  }
                                  className="hover:bg-slate-50/90 cursor-pointer transition"
                                >
                                  <td className="py-3.5 px-4 font-black text-slate-900 whitespace-nowrap">
                                    {ev.scheduled_time_formatted}
                                  </td>
                                  <td className="py-3.5 px-4">
                                    {/* 1. BRAND / TABLET NAME FIRST */}
                                    <span className="font-black text-slate-900 block">
                                      {ev.brand_name}
                                    </span>
                                    {/* 2. GENERIC NAME + 3. STRENGTH SECOND */}
                                    <span className="text-xs font-bold text-teal-700">
                                      {ev.generic_name} • {ev.strength}
                                    </span>
                                  </td>
                                  <td className="py-3.5 px-4 font-semibold text-slate-700 whitespace-nowrap">
                                    {ev.scheduled_time_formatted}
                                  </td>
                                  <td className="py-3.5 px-4 text-slate-600 whitespace-nowrap">
                                    <div className="flex flex-col">
                                      <span className="font-semibold">
                                        1st: {ev.reminder_sent_at || "—"}
                                      </span>
                                      {ev.second_reminder_sent_at && (
                                        <span className="text-[11px] text-amber-700 font-bold">
                                          2nd: {ev.second_reminder_sent_at}
                                        </span>
                                      )}
                                    </div>
                                  </td>
                                  <td className="py-3.5 px-4 whitespace-nowrap">
                                    <span className="font-black text-slate-900 block">
                                      {ev.actual_time_formatted}
                                    </span>
                                    {ev.late_description && (
                                      <span className="text-[11px] font-semibold text-teal-700">
                                        {ev.late_description}
                                      </span>
                                    )}
                                  </td>
                                  <td className="py-3.5 px-4 whitespace-nowrap">
                                    {renderStatusBadge(ev)}
                                  </td>
                                  <td className="py-3.5 px-4 text-right print:hidden">
                                    <button
                                      type="button"
                                      className="p-1.5 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-700 inline-flex items-center gap-1 text-xs font-bold cursor-pointer"
                                    >
                                      <span>{t("reports.steps_btn")}</span>
                                      {isExpanded ? (
                                        <ChevronUp className="w-3.5 h-3.5" />
                                      ) : (
                                        <ChevronDown className="w-3.5 h-3.5" />
                                      )}
                                    </button>
                                  </td>
                                </tr>

                                {/* Expandable 5-Step Complete Dose Journey */}
                                {isExpanded && (
                                  <tr className="bg-slate-50/90 border-b border-slate-200">
                                    <td colSpan={7} className="p-4 sm:p-5">
                                      <div className="space-y-3">
                                        <div className="flex flex-wrap items-center justify-between gap-2">
                                          <span className="text-xs font-black uppercase tracking-wider text-teal-800">
                                            {t("reports.complete_dose_journey")} — {ev.brand_name} (
                                            {ev.generic_name} {ev.strength})
                                          </span>
                                          {ev.late_description && (
                                            <span className="px-2.5 py-0.5 rounded-full bg-teal-100 text-teal-900 text-xs font-bold">
                                              ⏱ {ev.late_description}
                                            </span>
                                          )}
                                        </div>

                                        <div className="grid grid-cols-1 sm:grid-cols-5 gap-3">
                                          {(ev.journey_steps || []).map((st) => (
                                            <div
                                              key={st.step}
                                              className={`p-3 rounded-2xl border text-xs ${
                                                st.state === "completed"
                                                  ? "bg-white border-emerald-300"
                                                  : st.state === "missed"
                                                  ? "bg-rose-50/70 border-rose-200"
                                                  : st.state === "warning"
                                                  ? "bg-amber-50/70 border-amber-200"
                                                  : "bg-white border-slate-200"
                                              }`}
                                            >
                                              <div className="flex items-center justify-between mb-1">
                                                <span className="text-[10px] font-black uppercase text-slate-400">
                                                  Step {st.step}
                                                </span>
                                                <span
                                                  className={`font-black text-[11px] ${
                                                    st.state === "completed"
                                                      ? "text-emerald-700"
                                                      : st.state === "missed"
                                                      ? "text-rose-700"
                                                      : "text-amber-700"
                                                  }`}
                                                >
                                                  {st.time}
                                                </span>
                                              </div>
                                              <p className="font-black text-slate-900">{st.label}</p>
                                              <p className="text-[11px] text-slate-600 mt-0.5 leading-snug">
                                                {st.detail}
                                              </p>
                                            </div>
                                          ))}
                                        </div>
                                      </div>
                                    </td>
                                  </tr>
                                )}
                              </React.Fragment>
                            );
                          })}
                        </tbody>
                      </table>
                    </div>
                  </div>
                ))}
              </div>
            )}

            <div className="p-4 rounded-2xl bg-slate-50 border border-slate-200 text-xs text-slate-600">
              <strong>{t("reports.data_integrity")}:</strong> {intakeReport.disclaimer}
            </div>
          </div>
        </>
      ) : null}

      {/* CLINICAL PROFILE & SAFETY SUMMARY APPENDIX */}
      {clinicalSummary && (
        <div className="bg-white border border-slate-300 rounded-3xl p-6 sm:p-8 shadow-xs space-y-6 text-slate-900">
          <div className="flex items-start justify-between border-b border-slate-200 pb-4">
            <div>
              <span className="text-xs font-bold text-teal-700 uppercase tracking-widest block">
                {t("reports.clinical_appendix")}
              </span>
              <h2 className="text-xl font-black text-slate-950 mt-0.5">
                {t("reports.patient_profile_title")}
              </h2>
            </div>
            <span className="text-xs font-bold px-2.5 py-1 rounded bg-slate-100 text-slate-700 border border-slate-300">
              {t("reports.official_record")}
            </span>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 bg-slate-50 p-4 rounded-2xl border border-slate-200 text-xs">
            <div>
              <span className="text-slate-500 block">{tr("Patient Name", "रोगी का नाम", "रुग्णाचे नाव")}:</span>
              <strong className="text-slate-900 text-sm">{clinicalSummary.patient_name}</strong>
            </div>
            <div>
              <span className="text-slate-500 block">{tr("Age / Gender", "आयु / लिंग", "वय / लिंग")}:</span>
              <strong className="text-slate-900 text-sm">
                {clinicalSummary.age} • {clinicalSummary.gender}
              </strong>
            </div>
            <div>
              <span className="text-slate-500 block">
                {tr("Primary Conditions", "प्राथमिक स्थितियां", "प्रमुख आजार")}:
              </span>
              <strong className="text-slate-900">
                {clinicalSummary.conditions?.join(", ") || "—"}
              </strong>
            </div>
            <div>
              <span className="text-slate-500 block">
                {tr("Drug Allergies", "दवा एलर्जी", "औषध ऍलर्जी")}:
              </span>
              <strong className="text-rose-700 font-black">
                {clinicalSummary.allergies?.join(", ") || "—"}
              </strong>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

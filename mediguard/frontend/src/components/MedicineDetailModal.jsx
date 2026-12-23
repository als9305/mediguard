import React, { useEffect, useState } from "react";
import {
  X, CheckCircle, Pill, FileText, ShieldAlert, Building2, Clock
} from "lucide-react";
import { api } from "../services/api";
import { MedicineImage } from "./MedicineImage";
import { useLanguage } from "../context/LanguageContext";

export const MedicineDetailModal = ({ medication, isOpen, onClose, seniorMode = false }) => {
  const { t, tr } = useLanguage();
  const [detailData, setDetailData] = useState(null);
  const [loading, setLoading] = useState(false);
  const [activeTab, setActiveTab] = useState("overview");

  useEffect(() => {
    if (isOpen && medication?.id) {
      setLoading(true);
      api
        .getMedicationDetail(medication.id)
        .then((res) => setDetailData(res))
        .catch((err) => console.error("Failed to load medicine detail:", err))
        .finally(() => setLoading(false));
    }
  }, [isOpen, medication?.id]);

  if (!isOpen || !medication) return null;

  const med = detailData?.medication || medication;
  const inv = detailData?.inventory;
  const daysRemaining = detailData?.days_remaining ?? null;
  const nextDose = detailData?.next_dose;
  const intakeHistory = detailData?.intake_history || [];
  const prescriptionHistory = detailData?.prescription_history || [];
  const symptoms = detailData?.reported_symptoms || [];
  const safetyAlerts = detailData?.safety_alerts || [];

  const brandTitle = med.brand_name || `${med.generic_name} ${med.strength} Tablet`;
  const genericName = med.generic_name;

  return (
    <div className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-4 overflow-y-auto">
      <div className="bg-white rounded-3xl max-w-3xl w-full border border-slate-200 shadow-2xl overflow-hidden animate-fadeIn my-8">
        {/* Top Header with strict 1-2-3 Hierarchy */}
        <div className="bg-gradient-to-r from-teal-900 via-teal-800 to-slate-900 text-white p-6 relative">
          <button
            onClick={onClose}
            className="absolute top-5 right-5 p-2 rounded-full bg-white/10 hover:bg-white/20 text-white transition cursor-pointer"
            aria-label={t("common.close")}
          >
            <X className="w-5 h-5" />
          </button>

          <div className="flex flex-col md:flex-row md:items-center gap-6">
            {/* Verified Medicine Image */}
            <div className="bg-white/95 p-2.5 rounded-2xl shadow-lg shrink-0 self-start">
              <MedicineImage medication={med} size="lg" showProvenance={false} />
            </div>

            <div className="flex-1">
              <div className="flex flex-wrap items-center gap-2 mb-1.5">
                <span className="px-2.5 py-0.5 rounded-full text-[11px] font-bold uppercase tracking-wider bg-emerald-500/20 text-emerald-200 border border-emerald-400/30 flex items-center gap-1">
                  <CheckCircle className="w-3 h-3" />
                  {med.image_verification_status || "API_MATCHED"}
                </span>
                <span className="px-2.5 py-0.5 rounded-full text-[11px] font-bold uppercase tracking-wider bg-white/10 text-teal-100">
                  {t(med.dosage_form || "Tablet")}
                </span>
                {med.medicine_identifier && (
                  <span className="text-[11px] text-teal-200/80 font-mono">
                    ID: {med.medicine_identifier}
                  </span>
                )}
              </div>

              {/* 1. BRAND / TABLET NAME — FIRST */}
              <h2 className={`${seniorMode ? "text-3xl" : "text-2xl"} font-extrabold tracking-tight text-white`}>
                {brandTitle}
              </h2>

              {/* 2. ACTIVE INGREDIENT / GENERIC NAME — SECOND */}
              <p className={`${seniorMode ? "text-xl" : "text-lg"} font-bold text-teal-200 mt-0.5`}>
                {genericName}
              </p>

              {/* 3. STRENGTH & MANUFACTURER */}
              <div className="flex flex-wrap items-center gap-3 mt-2 text-sm text-teal-100">
                <span className="px-2.5 py-0.5 rounded-lg bg-white/15 font-extrabold text-white">
                  {med.strength}
                </span>
                {med.manufacturer && (
                  <span className="flex items-center gap-1.5 text-xs font-medium text-teal-100">
                    <Building2 className="w-3.5 h-3.5 text-teal-300" />
                    {med.manufacturer}
                  </span>
                )}
              </div>
            </div>
          </div>
        </div>

        {/* Navigation Tabs */}
        <div className="flex border-b border-slate-200 bg-slate-50 px-6 overflow-x-auto">
          {[
            { id: "overview", label: t("medications.detail_tab_overview"), icon: Pill },
            { id: "intake", label: `${t("medications.detail_tab_intake")} (${intakeHistory.length})`, icon: Clock },
            { id: "prescriptions", label: `${t("medications.detail_tab_prescriptions")} (${prescriptionHistory.length})`, icon: FileText },
            { id: "safety", label: t("medications.detail_tab_safety"), icon: ShieldAlert }
          ].map((tab) => {
            const Icon = tab.icon;
            return (
              <button
                key={tab.id}
                onClick={() => setActiveTab(tab.id)}
                className={`flex items-center gap-2 px-4 py-3.5 text-xs font-bold border-b-2 transition whitespace-nowrap cursor-pointer ${
                  activeTab === tab.id
                    ? "border-teal-600 text-teal-700 bg-white"
                    : "border-transparent text-slate-600 hover:text-slate-900"
                }`}
              >
                <Icon className="w-4 h-4" />
                <span>{tab.label}</span>
              </button>
            );
          })}
        </div>

        {/* Modal Body */}
        <div className="p-6 max-h-[65vh] overflow-y-auto space-y-5">
          {loading ? (
            <div className="py-12 text-center text-slate-500 font-medium">
              {t("common.loading")}
            </div>
          ) : activeTab === "overview" ? (
            <div className="space-y-5">
              {/* Hierarchy Items 4, 5, 6, 7 */}
              <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-4 gap-3">
                <div className="p-3.5 rounded-2xl bg-slate-50 border border-slate-200">
                  <span className="text-[11px] font-bold uppercase text-slate-400 block">
                    4. {tr("Dosage & Frequency", "खुराक और आवृत्ति", "डोस आणि वारंवारता")}
                  </span>
                  <p className="text-sm font-extrabold text-slate-800 mt-1">
                    💊 {med.dosage} • {t(med.frequency || "once_daily")}
                  </p>
                </div>
                <div className="p-3.5 rounded-2xl bg-slate-50 border border-slate-200">
                  <span className="text-[11px] font-bold uppercase text-slate-400 block">
                    5. {tr("Meal / Timing", "भोजन / समय", "जेवण / वेळ")}
                  </span>
                  <p className="text-sm font-extrabold text-slate-800 mt-1 capitalize">
                    🕐 {t(`instruction_${med.instructions || "after_meal"}`)} ({t(med.timing || "morning")})
                  </p>
                </div>
                <div className="p-3.5 rounded-2xl bg-teal-50/70 border border-teal-200">
                  <span className="text-[11px] font-bold uppercase text-teal-700 block">
                    6. {t("medications.next_dose")}
                  </span>
                  <p className="text-sm font-extrabold text-teal-900 mt-1">
                    ⏰ {nextDose ? `${nextDose.scheduled_time} (${t(nextDose.status)})` : t("medications.next_dose_completed")}
                  </p>
                </div>
                <div className="p-3.5 rounded-2xl bg-indigo-50/70 border border-indigo-200">
                  <span className="text-[11px] font-bold uppercase text-indigo-700 block">
                    7. {tr("Stock & Supply", "स्टॉक और आपूर्ति", "साठा आणि पुरवठा")}
                  </span>
                  <p className="text-sm font-extrabold text-indigo-900 mt-1">
                    📦 {inv ? t("medications.tablets_remaining", { count: inv.current_quantity }) : t("dashboard.auto_tracked")}
                    {daysRemaining !== null ? ` (~${t("medications.days_remaining", { count: daysRemaining })})` : ""}
                  </p>
                </div>
              </div>

              {/* Clinical Purpose & Precautions */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div className="p-4 rounded-2xl bg-teal-50/50 border border-teal-100">
                  <h4 className="text-xs font-extrabold uppercase tracking-wider text-teal-800 mb-1">
                    {t("medications.therapeutic_purpose")}
                  </h4>
                  <p className="text-sm font-medium text-slate-800">
                    {med.purpose || t("medications.prescribed_therapy")}
                  </p>
                </div>
                <div className="p-4 rounded-2xl bg-amber-50/60 border border-amber-200/80">
                  <h4 className="text-xs font-extrabold uppercase tracking-wider text-amber-900 mb-1">
                    {t("medications.precautions_side_effects")}
                  </h4>
                  <p className="text-xs font-medium text-slate-700">
                    <strong>{tr("Precautions", "सावधानियां", "काळजी")}:</strong>{" "}
                    {med.precautions || tr("Take as directed by physician.", "चिकित्सक के निर्देशानुसार लें।", "डॉक्टरांच्या सल्ल्यानुसार घ्या.")}
                  </p>
                  {med.side_effects && (
                    <p className="text-xs font-medium text-slate-600 mt-1">
                      <strong>{tr("Watch for", "ध्यान रखें", "लक्ष ठेवा")}:</strong> {med.side_effects}
                    </p>
                  )}
                </div>
              </div>

              {/* Image & API Provenance Metadata */}
              <div className="p-4 rounded-2xl bg-slate-50 border border-slate-200 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div>
                  <span className="text-[11px] font-bold uppercase tracking-wider text-slate-400 block">
                    {t("medications.provenance_title")}
                  </span>
                  <p className="text-xs font-bold text-slate-700 mt-0.5">
                    {tr("Source", "स्रोत", "स्रोत")}: {med.image_source || med.image_provenance || "eVitalRx Medicine API"} •{" "}
                    <span className="text-teal-700">{med.image_verification_status || "API_MATCHED"}</span>
                  </p>
                </div>
                <span className="px-3 py-1.5 rounded-xl bg-teal-100 text-teal-800 text-xs font-bold self-start sm:self-center">
                  {t("medications.matched_badge")}
                </span>
              </div>
            </div>
          ) : activeTab === "intake" ? (
            <div className="space-y-3">
              <h4 className="text-sm font-bold text-slate-800">
                {t("medications.detail_tab_intake")} ({brandTitle})
              </h4>
              {intakeHistory.length === 0 ? (
                <p className="text-sm text-slate-500 py-6 text-center">{t("reports.no_records")}</p>
              ) : (
                <div className="border border-slate-200 rounded-2xl overflow-hidden">
                  <table className="w-full text-left border-collapse text-xs">
                    <thead>
                      <tr className="bg-slate-100 text-slate-600 font-bold border-b border-slate-200">
                        <th className="py-2.5 px-3">{tr("Date", "तारीख", "तारीख")}</th>
                        <th className="py-2.5 px-3">{t("reports.col_scheduled")}</th>
                        <th className="py-2.5 px-3">{t("reports.col_reminder")}</th>
                        <th className="py-2.5 px-3">{t("reports.col_actual")}</th>
                        <th className="py-2.5 px-3">{t("reports.col_status")}</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-200">
                      {intakeHistory.map((ev) => (
                        <tr key={ev.id} className="hover:bg-slate-50">
                          <td className="py-2.5 px-3 font-semibold text-slate-800">{ev.scheduled_date}</td>
                          <td className="py-2.5 px-3 text-slate-600">{ev.scheduled_time}</td>
                          <td className="py-2.5 px-3 text-slate-500">
                            {ev.reminder_sent_at ? ev.reminder_sent_at.slice(11, 16) : "—"}
                          </td>
                          <td className="py-2.5 px-3 font-semibold text-slate-800">
                            {ev.status === "TAKEN" && ev.taken_at ? ev.taken_at.slice(11, 16) : "—"}
                          </td>
                          <td className="py-2.5 px-3">
                            <span
                              className={`px-2 py-0.5 rounded-full text-[10px] font-bold uppercase ${
                                ev.status === "TAKEN"
                                  ? "bg-emerald-100 text-emerald-800"
                                  : ev.status === "MISSED"
                                  ? "bg-rose-100 text-rose-800"
                                  : "bg-amber-100 text-amber-800"
                              }`}
                            >
                              {t(ev.status)}
                            </span>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          ) : activeTab === "prescriptions" ? (
            <div className="space-y-3">
              <h4 className="text-sm font-bold text-slate-800">{t("medications.detail_tab_prescriptions")}</h4>
              {prescriptionHistory.length === 0 ? (
                <div className="p-4 rounded-2xl bg-slate-50 border border-slate-200 text-xs text-slate-600">
                  {t(med.source || "VERIFIED_PRESCRIPTION")}
                </div>
              ) : (
                prescriptionHistory.map((pr) => (
                  <div key={pr.id} className="p-4 rounded-2xl bg-slate-50 border border-slate-200 flex justify-between items-center">
                    <div>
                      <p className="text-sm font-bold text-slate-900">
                        {pr.doctor_name} • {pr.clinic_name}
                      </p>
                      <p className="text-xs text-slate-600 mt-0.5">
                        {pr.medicine_name} {pr.strength} ({pr.dose}, {t(pr.frequency || "once_daily")})
                      </p>
                    </div>
                    <span className="text-xs font-bold text-teal-700 bg-teal-50 px-2.5 py-1 rounded-lg border border-teal-200">
                      {String(pr.prescription_date || "").slice(0, 10)}
                    </span>
                  </div>
                ))
              )}
            </div>
          ) : (
            <div className="space-y-4">
              <h4 className="text-sm font-bold text-slate-800">{t("medications.detail_tab_safety")}</h4>
              {safetyAlerts.length === 0 ? (
                <div className="p-3.5 rounded-2xl bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs font-semibold flex items-center gap-2">
                  <CheckCircle className="w-4 h-4 shrink-0" />
                  <span>
                    {tr(
                      `No active drug-drug or allergy interactions flagged for ${brandTitle}.`,
                      `${brandTitle} के लिए कोई सक्रिय दवा-इंटरैक्शन या एलर्जी टकराव नहीं मिला।`,
                      `${brandTitle} साठी कोणताही सक्रिय औषध-परस्परसंवाद किंवा ऍलर्जी आढळली नाही.`
                    )}
                  </span>
                </div>
              ) : (
                safetyAlerts.map((al) => (
                  <div key={al.id} className="p-3.5 rounded-2xl bg-amber-50 border border-amber-200 text-amber-900 text-xs">
                    <p className="font-bold">{al.title}</p>
                    <p className="mt-1">{al.description}</p>
                  </div>
                ))
              )}

              <h4 className="text-sm font-bold text-slate-800 pt-2">{t("symptoms.recent_logs")}</h4>
              {symptoms.length === 0 ? (
                <p className="text-xs text-slate-500">{t("symptoms.no_symptoms")}</p>
              ) : (
                symptoms.map((sym) => (
                  <div key={sym.id} className="p-3.5 rounded-2xl bg-rose-50/60 border border-rose-200 text-xs">
                    <span className="font-bold text-rose-900">{sym.symptom}</span> ({t(sym.severity)}) —{" "}
                    <span className="text-slate-600">{sym.notes || ""}</span>
                  </div>
                ))
              )}
            </div>
          )}
        </div>

        <div className="px-6 py-4 bg-slate-50 border-t border-slate-200 flex justify-end">
          <button
            onClick={onClose}
            className="px-5 py-2 rounded-xl bg-slate-900 hover:bg-slate-800 text-white text-xs font-bold transition cursor-pointer"
          >
            {t("medications.close_profile")}
          </button>
        </div>
      </div>
    </div>
  );
};

import React, { useState, useEffect } from "react";
import { api } from "../services/api";
import { useLanguage } from "../context/LanguageContext";
import { useDemo } from "../context/DemoContext";
import {
  HeartHandshake,
  Bell,
  Lock,
  CheckCircle2,
  AlertTriangle,
  Package,
  Activity,
  UserPlus
} from "lucide-react";
import { ReadAloudButton } from "../components/ReadAloudButton";
import { ConnectCaregiverModal } from "../components/ConnectCaregiverModal";

export const CaregiverPage = ({ onNavigate }) => {
  const { t, tr } = useLanguage();
  const { refreshKey, triggerRefresh } = useDemo();

  const [relationships, setRelationships] = useState([]);
  const [caregiverDashboard, setCaregiverDashboard] = useState(null);
  const [saveSuccess, setSaveSuccess] = useState(false);
  const [isConnectModalOpen, setIsConnectModalOpen] = useState(false);

  const loadData = async () => {
    try {
      const [rels, dash] = await Promise.all([
        api.getCaregiverRelationships(),
        api.getCaregiverDashboard()
      ]);
      setRelationships(rels);
      setCaregiverDashboard(dash);
    } catch (e) {
      console.error(e);
    }
  };

  useEffect(() => {
    loadData();
  }, [refreshKey]);

  const currentRel = relationships[0];

  const handleConsentToggle = async (key) => {
    if (!currentRel) return;
    const updated = {
      relationship_id: currentRel.id,
      share_adherence_status: currentRel.share_adherence_status,
      share_missed_dose_alerts: currentRel.share_missed_dose_alerts,
      share_safety_alerts: currentRel.share_safety_alerts,
      share_full_records: currentRel.share_full_records,
      share_stock_alerts: currentRel.share_stock_alerts ?? true,
      share_symptom_alerts: currentRel.share_symptom_alerts ?? true,
      [key]: !currentRel[key]
    };

    try {
      await api.updateCaregiverConsent(updated);
      setSaveSuccess(true);
      triggerRefresh();
      setTimeout(() => setSaveSuccess(false), 3000);
    } catch (e) {
      console.error(e);
    }
  };

  return (
    <div className="w-full max-w-[1440px] mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-8 animate-fadeIn">
      {/* Title */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h2 className="text-3xl font-black text-slate-900 tracking-tight">{t("caregiver.title")}</h2>
          <p className="text-xs sm:text-sm text-slate-500 font-medium mt-1">
            {t("caregiver.subtitle")}
          </p>
        </div>
        <div className="flex items-center space-x-2">
          <ReadAloudButton
            getText={() =>
              `${t("caregiver.title")}. ${t("caregiver.subtitle")}. ${t(
                "caregiver.todays_adherence_rate"
              )}: ${caregiverDashboard?.today_adherence == null
                ? tr("No adherence history yet.", "अभी पालन का कोई इतिहास नहीं है।", "अद्याप पालनाचा इतिहास नाही.")
                : `${caregiverDashboard.today_adherence}%.`}`
            }
          />
          <button
            onClick={() => setIsConnectModalOpen(true)}
            className="flex items-center space-x-1.5 px-4 py-2.5 rounded-xl bg-teal-700 hover:bg-teal-800 text-white text-xs font-black shadow-sm transition active:scale-95 cursor-pointer"
          >
            <UserPlus className="w-4 h-4" />
            <span>{tr("+ Connect Caregiver", "+ देखभालकर्ता जोड़ें", "+ काळजीवाहू जोडा")}</span>
          </button>
        </div>
      </div>

      {/* Grid: Patient Consent Controls + Caregiver Live View */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
        {/* Left: Patient Consent Manager */}
        <div className="bg-white rounded-3xl p-6 sm:p-8 border border-slate-200 shadow-sm space-y-6">
          <div className="flex items-center justify-between pb-4 border-b border-slate-100">
            <div className="flex items-center space-x-3">
              <div className="w-10 h-10 rounded-2xl bg-teal-50 text-teal-800 flex items-center justify-center font-bold">
                <HeartHandshake className="w-6 h-6 text-teal-600" />
              </div>
              <div>
                <h3 className="text-lg font-black text-slate-900">{t("caregiver.connected_as")}</h3>
                <p className="text-xs text-slate-500 font-medium">
                  {currentRel
                    ? `${currentRel.caregiver_name} (${currentRel.relationship})${currentRel.caregiver_phone ? ` • ${currentRel.caregiver_phone}` : ""}`
                    : tr("No caregiver linked", "कोई देखभालकर्ता जुड़ा नहीं है", "काळजीवाहू जोडलेला नाही")}
                </p>
              </div>
            </div>
            {currentRel ? (
              <span className="px-3 py-1 bg-emerald-50 text-emerald-800 border border-emerald-200 rounded-full text-xs font-black">
                {t("caregiver.connected")}
              </span>
            ) : (
              <button
                onClick={() => setIsConnectModalOpen(true)}
                className="px-3.5 py-1.5 bg-teal-700 hover:bg-teal-800 text-white rounded-full text-xs font-black cursor-pointer shadow-xs"
              >
                {tr("+ Connect", "+ जोड़ें", "+ जोडा")}
              </button>
            )}
          </div>

          <div>
            <h4 className="text-base font-extrabold text-slate-900 mb-1">{t("caregiver.consent_title")}</h4>
            <p className="text-xs text-slate-500 mb-4">{t("caregiver.consent_desc")}</p>

            {saveSuccess && (
              <div className="text-xs text-emerald-700 bg-emerald-50 p-2.5 rounded-xl border border-emerald-200 font-bold mb-3 animate-fadeIn">
                {t("caregiver.consent_updated")}
              </div>
            )}

            <div className="space-y-3">
              {/* Permission 1: Adherence */}
              <label className="flex items-center justify-between p-3.5 rounded-2xl border border-slate-200 hover:bg-slate-50/80 cursor-pointer transition">
                <div className="flex items-center space-x-3">
                  <CheckCircle2 className="w-5 h-5 text-teal-600 shrink-0" />
                  <div>
                    <span className="text-sm font-bold text-slate-900 block">{t("caregiver.share_adherence")}</span>
                  </div>
                </div>
                <input
                  type="checkbox"
                  checked={currentRel?.share_adherence_status || false}
                  onChange={() => handleConsentToggle("share_adherence_status")}
                  className="w-5 h-5 accent-teal-600 rounded cursor-pointer"
                />
              </label>

              {/* Permission 2: Missed Dose Alerts */}
              <label className="flex items-center justify-between p-3.5 rounded-2xl border border-slate-200 hover:bg-slate-50/80 cursor-pointer transition">
                <div className="flex items-center space-x-3">
                  <Bell className="w-5 h-5 text-teal-600 shrink-0" />
                  <div>
                    <span className="text-sm font-bold text-slate-900 block">{t("caregiver.share_missed")}</span>
                  </div>
                </div>
                <input
                  type="checkbox"
                  checked={currentRel?.share_missed_dose_alerts || false}
                  onChange={() => handleConsentToggle("share_missed_dose_alerts")}
                  className="w-5 h-5 accent-teal-600 rounded cursor-pointer"
                />
              </label>

              {/* Permission 3: Safety Alerts */}
              <label className="flex items-center justify-between p-3.5 rounded-2xl border border-slate-200 hover:bg-slate-50/80 cursor-pointer transition">
                <div className="flex items-center space-x-3">
                  <AlertTriangle className="w-5 h-5 text-amber-600 shrink-0" />
                  <div>
                    <span className="text-sm font-bold text-slate-900 block">{t("caregiver.share_safety")}</span>
                  </div>
                </div>
                <input
                  type="checkbox"
                  checked={currentRel?.share_safety_alerts || false}
                  onChange={() => handleConsentToggle("share_safety_alerts")}
                  className="w-5 h-5 accent-teal-600 rounded cursor-pointer"
                />
              </label>

              {/* Permission 4: Full Records */}
              <label className="flex items-center justify-between p-3.5 rounded-2xl border border-slate-200 hover:bg-slate-50/80 cursor-pointer transition">
                <div className="flex items-center space-x-3">
                  <Lock className="w-5 h-5 text-slate-400 shrink-0" />
                  <div>
                    <span className="text-sm font-bold text-slate-900 block">{t("caregiver.share_records")}</span>
                  </div>
                </div>
                <input
                  type="checkbox"
                  checked={currentRel?.share_full_records || false}
                  onChange={() => handleConsentToggle("share_full_records")}
                  className="w-5 h-5 accent-teal-600 rounded cursor-pointer"
                />
              </label>

              {/* Permission 5: Stock & Refill Alerts */}
              <label className="flex items-center justify-between p-3.5 rounded-2xl border border-slate-200 hover:bg-slate-50/80 cursor-pointer transition">
                <div className="flex items-center space-x-3">
                  <Package className="w-5 h-5 text-teal-600 shrink-0" />
                  <div>
                    <span className="text-sm font-bold text-slate-900 block">{t("caregiver.share_stock")}</span>
                  </div>
                </div>
                <input
                  type="checkbox"
                  checked={currentRel?.share_stock_alerts ?? true}
                  onChange={() => handleConsentToggle("share_stock_alerts")}
                  className="w-5 h-5 accent-teal-600 rounded cursor-pointer"
                />
              </label>

              {/* Permission 6: Symptom Observations */}
              <label className="flex items-center justify-between p-3.5 rounded-2xl border border-slate-200 hover:bg-slate-50/80 cursor-pointer transition">
                <div className="flex items-center space-x-3">
                  <Activity className="w-5 h-5 text-teal-600 shrink-0" />
                  <div>
                    <span className="text-sm font-bold text-slate-900 block">{t("caregiver.share_symptoms")}</span>
                  </div>
                </div>
                <input
                  type="checkbox"
                  checked={currentRel?.share_symptom_alerts ?? true}
                  onChange={() => handleConsentToggle("share_symptom_alerts")}
                  className="w-5 h-5 accent-teal-600 rounded cursor-pointer"
                />
              </label>
            </div>
          </div>
        </div>

        {/* Right: Rahul Sharma's Caregiver Portal View */}
        <div className="bg-slate-900 text-white rounded-3xl p-6 sm:p-8 shadow-xl border border-slate-800 space-y-6">
          <div className="flex items-center justify-between pb-4 border-b border-slate-800">
            <div className="flex items-center space-x-2">
              <span className="w-2.5 h-2.5 rounded-full bg-emerald-400 animate-ping" />
              <h3 className="text-base font-extrabold text-teal-300">{t("caregiver.view_title")}</h3>
            </div>
            <span className="text-xs text-slate-400 font-medium">{t("caregiver.restricted_by_consent")}</span>
          </div>

          <div className="flex items-center justify-between">
            <div>
              <span className="text-xs uppercase font-extrabold tracking-wider text-slate-400">
                {t("caregiver.care_recipient")}:
              </span>
              <h4 className="text-2xl font-black text-white mt-0.5">
                {caregiverDashboard?.patient_name || tr("No linked patient", "कोई जुड़ा हुआ मरीज नहीं", "जोडलेला रुग्ण नाही")}
              </h4>
            </div>
            {caregiverDashboard?.can_view_adherence && onNavigate && (
              <button
                onClick={() => onNavigate("reports")}
                className="px-3.5 py-2 rounded-xl bg-teal-600 hover:bg-teal-500 text-white text-xs font-black shadow-md transition cursor-pointer"
              >
                {t("dashboard.view_detailed_report")}
              </button>
            )}
          </div>

          {/* Adherence Summary Section (Protected) */}
          {caregiverDashboard?.can_view_adherence ? (
            <div className="bg-slate-800/80 rounded-2xl p-5 border border-slate-700/80 space-y-4">
              <div className="flex items-center justify-between">
                <span className="text-xs font-bold text-slate-400">{t("caregiver.todays_adherence_rate")}</span>
                <span className="text-2xl font-black text-emerald-400">
                  {caregiverDashboard.today_adherence !== null ? `${caregiverDashboard.today_adherence}%` : "--"}
                </span>
              </div>

              {/* Time Slots Status */}
              <div className="space-y-2 pt-2 border-t border-slate-700 text-xs">
                <div className="flex items-center justify-between py-1">
                  <span className="text-slate-300">{t("caregiver.morning_dose")}:</span>
                  <span className="font-bold text-emerald-400">
                    {caregiverDashboard.period_summary?.morning === "Completed"
                      ? `✓ ${t("schedule.taken_badge")}`
                      : caregiverDashboard.period_summary?.morning}
                  </span>
                </div>

                <div className="flex items-center justify-between py-1">
                  <span className="text-slate-300">{t("caregiver.afternoon_dose")}:</span>
                  <span className="font-semibold text-slate-400">
                    {caregiverDashboard.period_summary?.afternoon || "—"}
                  </span>
                </div>

                <div className="flex items-center justify-between py-1">
                  <span className="text-slate-300">{t("caregiver.evening_dose")}:</span>
                  <span
                    className={`font-bold ${
                      caregiverDashboard.period_summary?.evening === "Completed"
                        ? "text-emerald-400"
                        : "text-amber-400 flex items-center"
                    }`}
                  >
                    {caregiverDashboard.period_summary?.evening === "Completed"
                      ? `✓ ${t("schedule.taken_badge")}`
                      : t("dashboard.status_not_confirmed")}
                  </span>
                </div>
              </div>
            </div>
          ) : (
            <div className="bg-slate-800/40 rounded-2xl p-4 border border-slate-800 text-center text-xs text-slate-500">
              <Lock className="w-5 h-5 mx-auto mb-1 opacity-50" />
              {t("caregiver.restricted_by_consent")}
            </div>
          )}

          {/* Safety Alerts (Protected) */}
          {caregiverDashboard?.can_view_safety ? (
            <div className="bg-slate-800/80 rounded-2xl p-5 border border-slate-700/80">
              <span className="text-xs font-bold text-slate-400 block mb-2">{t("dashboard.safety_alerts")}</span>
              {caregiverDashboard.active_safety_alerts?.length > 0 ? (
                <div className="bg-amber-950/60 border border-amber-600/40 rounded-xl p-3 text-xs text-amber-200">
                  <span className="font-bold block mb-1">
                    ⚠ {caregiverDashboard.active_safety_alerts[0].title}
                  </span>
                  <p className="text-amber-300/80 leading-relaxed">
                    {caregiverDashboard.active_safety_alerts[0].recommendation}
                  </p>
                </div>
              ) : (
                <p className="text-xs text-slate-400">{t("safety.all_clear")}</p>
              )}
            </div>
          ) : (
            <div className="bg-slate-800/40 rounded-2xl p-4 border border-slate-800 text-center text-xs text-slate-500">
              <Lock className="w-5 h-5 mx-auto mb-1 opacity-50" />
              {t("caregiver.restricted_by_consent")}
            </div>
          )}

          {/* Stock Warnings (Protected) */}
          {caregiverDashboard?.can_view_stock ? (
            <div className="bg-slate-800/80 rounded-2xl p-5 border border-slate-700/80 space-y-3">
              <div className="flex items-center justify-between">
                <span className="text-xs font-bold text-slate-400">{t("dashboard.stock_tracker")}</span>
              </div>
              {caregiverDashboard.stock_warnings?.length > 0 ? (
                caregiverDashboard.stock_warnings.map((w, idx) => (
                  <div
                    key={idx}
                    className="bg-amber-950/60 border border-amber-600/40 rounded-xl p-3 text-xs text-amber-200"
                  >
                    <span className="font-bold block mb-0.5">
                      ⚠ {w.brand_name || w.medicine_name}
                    </span>
                    <p className="text-amber-300/80">
                      {t("medications.tablets_remaining", { count: w.current_quantity })} (~
                      {t("medications.days_remaining", { count: w.estimated_days_remaining })})
                    </p>
                  </div>
                ))
              ) : (
                <p className="text-xs text-slate-400">{t("inventory.healthy_stock")}</p>
              )}
            </div>
          ) : (
            <div className="bg-slate-800/40 rounded-2xl p-4 border border-slate-800 text-center text-xs text-slate-500">
              <Lock className="w-5 h-5 mx-auto mb-1 opacity-50" />
              {t("caregiver.restricted_by_consent")}
            </div>
          )}
        </div>
      </div>

      <ConnectCaregiverModal
        isOpen={isConnectModalOpen}
        onClose={() => setIsConnectModalOpen(false)}
        onConnected={loadData}
      />
    </div>
  );
};

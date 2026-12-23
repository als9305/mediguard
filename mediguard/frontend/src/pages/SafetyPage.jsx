import React, { useState, useEffect } from "react";
import { api } from "../services/api";
import { useLanguage } from "../context/LanguageContext";
import { useDemo } from "../context/DemoContext";
import {
  ShieldCheck,
  AlertTriangle,
  CheckCircle2,
  Info,
  Stethoscope
} from "lucide-react";
import { ProfessionalReviewModal } from "../components/ProfessionalReviewModal";
import { ReadAloudButton } from "../components/ReadAloudButton";

export const SafetyPage = () => {
  const { t, tr } = useLanguage();
  const { refreshKey } = useDemo();

  const [safety, setSafety] = useState(null);
  const [riskScore, setRiskScore] = useState(null);
  const [reviews, setReviews] = useState([]);
  const [isReviewModalOpen, setIsReviewModalOpen] = useState(false);
  const [loading, setLoading] = useState(true);

  const loadSafety = async () => {
    try {
      setLoading(true);
      const [safeData, riskData, revData] = await Promise.all([
        api.getSafetyAlerts().catch(() => null),
        api.getRiskScore().catch(() => null),
        api.getProfessionalReviews().catch(() => [])
      ]);
      setSafety(safeData);
      setRiskScore(riskData);
      setReviews(revData || []);
    } catch (e) {
      console.error(e);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadSafety();
  }, [refreshKey]);

  return (
    <div className="w-full max-w-[1440px] mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-8 animate-fadeIn">
      {/* Page Title & Action */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h2 className="text-3xl font-black text-slate-900 tracking-tight">{t("safety.title")}</h2>
          <p className="text-xs sm:text-sm text-slate-500 font-medium mt-1">
            {t("safety.subtitle")}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <ReadAloudButton
            getText={() =>
              `${t("safety.title")}. ${t("safety.subtitle")}. ${t("safety.risk_score_title")}: ${
                riskScore?.score ?? tr("No score available", "स्कोर उपलब्ध नहीं है", "गुण उपलब्ध नाहीत")
              }. ${
                safety?.alerts?.length > 0
                  ? safety.alerts.map((a) => `${a.title}. ${a.recommendation || ""}`).join(". ")
                  : t("safety.all_clear")
              }`
            }
          />
          <button
            onClick={() => setIsReviewModalOpen(true)}
            className="flex items-center space-x-2 px-5 py-2.5 rounded-2xl bg-teal-800 hover:bg-teal-900 text-white font-extrabold text-sm shadow-md transition active:scale-95 cursor-pointer"
          >
            <Stethoscope className="w-4 h-4" />
            <span>{t("safety.request_review_btn")}</span>
          </button>
        </div>
      </div>

      {/* Screenings Checklist Status Card */}
      <div className="bg-white rounded-3xl p-6 sm:p-8 border border-slate-200 shadow-sm space-y-4">
        <h3 className="text-lg font-black text-slate-900 flex items-center space-x-2">
          <ShieldCheck className="w-5 h-5 text-teal-600" />
          <span>{t("safety.automated_screenings")}</span>
        </h3>

        <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-4 gap-4 pt-2">
          <div className="bg-emerald-50/70 border border-emerald-200 rounded-2xl p-4 flex items-center space-x-3">
            <CheckCircle2 className="w-5 h-5 text-emerald-600 shrink-0" />
            <span className="text-xs font-bold text-emerald-950">{t("safety.allergy_screening")}</span>
          </div>

          <div className="bg-emerald-50/70 border border-emerald-200 rounded-2xl p-4 flex items-center space-x-3">
            <CheckCircle2 className="w-5 h-5 text-emerald-600 shrink-0" />
            <span className="text-xs font-bold text-emerald-950">{t("safety.duplicate_screening")}</span>
          </div>

          <div className="bg-emerald-50/70 border border-emerald-200 rounded-2xl p-4 flex items-center space-x-3">
            <CheckCircle2 className="w-5 h-5 text-emerald-600 shrink-0" />
            <span className="text-xs font-bold text-emerald-950">{t("safety.interaction_screening")}</span>
          </div>

          <div className="bg-emerald-50/70 border border-emerald-200 rounded-2xl p-4 flex items-center space-x-3">
            <CheckCircle2 className="w-5 h-5 text-emerald-600 shrink-0" />
            <span className="text-xs font-bold text-emerald-950">{t("safety.timing_screening")}</span>
          </div>
        </div>
      </div>

      {/* Medication Risk & Complexity Score Card */}
      {riskScore && (
        <div className="bg-white rounded-3xl p-6 sm:p-8 border border-slate-200 shadow-sm space-y-6">
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div>
              <span className="text-xs font-black uppercase tracking-widest text-teal-700 block mb-1">
                {tr("Deterministic Clinical Engine", "निर्धारणात्मक क्लिनिकल इंजन", "क्लिनिकल तपासणी इंजिन")}
              </span>
              <h3 className="text-2xl font-black text-slate-900">{t("safety.risk_score_title")}</h3>
            </div>

            <div className="flex items-center space-x-3">
              <div className="text-right">
                <span className="text-3xl sm:text-4xl font-black text-slate-900 block leading-none">
                  {riskScore.score}
                  <span className="text-slate-400 text-lg">/100</span>
                </span>
                <span className="text-[11px] font-bold text-slate-500 uppercase">
                  {tr("Screening Score", "स्क्रीनिंग स्कोर", "तपासणी गुण")}
                </span>
              </div>
              <span
                className={`px-4 py-2 rounded-2xl text-xs font-black uppercase tracking-wider ${
                  riskScore.label?.includes("HIGH")
                    ? "bg-rose-100 text-rose-800 border border-rose-300"
                    : riskScore.label?.includes("MODERATE")
                    ? "bg-amber-100 text-amber-900 border border-amber-300"
                    : "bg-emerald-100 text-emerald-800 border border-emerald-300"
                }`}
              >
                {riskScore.label?.replace(/_/g, " ")}
              </span>
            </div>
          </div>

          {/* Progress Bar */}
          <div className="w-full bg-slate-100 h-3 rounded-full overflow-hidden">
            <div
              className={`h-full rounded-full transition-all duration-500 ${
                riskScore.score >= 80
                  ? "bg-emerald-500"
                  : riskScore.score >= 60
                  ? "bg-amber-500"
                  : "bg-rose-500"
              }`}
              style={{ width: `${riskScore.score}%` }}
            />
          </div>

          {/* Deductions Breakdown */}
          {riskScore.deductions?.length > 0 && (
            <div className="space-y-2 pt-1">
              <span className="text-xs font-extrabold text-slate-700 uppercase tracking-wider block">
                {t("safety.risk_score_deductions")}:
              </span>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                {riskScore.deductions.map((d, idx) => (
                  <div
                    key={idx}
                    className="p-3 rounded-xl bg-slate-50 border border-slate-200 flex items-center justify-between text-xs"
                  >
                    <div>
                      <span className="font-bold text-slate-900 block">{d.category}</span>
                      <span className="text-slate-500 text-[11px]">{d.reason}</span>
                    </div>
                    <span className="px-2 py-0.5 rounded bg-rose-50 text-rose-700 border border-rose-200 font-black text-xs shrink-0 ml-2">
                      -{d.deduction} pts
                    </span>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Screening Disclaimer */}
          <div className="text-[11px] text-slate-500 italic border-t border-slate-100 pt-3">
            {riskScore.disclaimer}
          </div>
        </div>
      )}

      {/* Screening Results Section */}
      <div className="space-y-4">
        <div className="flex items-center justify-between">
          <h3 className="text-xl font-black text-slate-900">
            {safety?.requires_review ? (
              <span className="text-amber-800 flex items-center space-x-2">
                <AlertTriangle className="w-5 h-5 text-amber-600" />
                <span>
                  ⚠ {safety.total_issues} {t("safety.issues_found")}
                </span>
              </span>
            ) : (
              <span className="text-emerald-700 flex items-center space-x-2">
                <CheckCircle2 className="w-5 h-5 text-emerald-600" />
                <span>{t("safety.all_clear")}</span>
              </span>
            )}
          </h3>
        </div>

        {loading ? (
          <p className="text-slate-400 py-6 text-sm">{t("common.loading")}</p>
        ) : safety?.alerts?.length > 0 ? (
          <div className="space-y-4">
            {safety.alerts.map((alert) => (
              <div
                key={alert.id}
                className="bg-white rounded-3xl p-6 border-2 border-amber-200 shadow-sm relative overflow-hidden space-y-4"
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center space-x-2">
                    <span className="px-3 py-1 bg-amber-100 text-amber-900 font-extrabold text-xs rounded-full uppercase tracking-wider">
                      {alert.risk_type}
                    </span>
                    <span
                      className={`px-2.5 py-0.5 text-[11px] font-black rounded-full uppercase ${
                        alert.severity === "high" || alert.severity === "critical"
                          ? "bg-rose-100 text-rose-800"
                          : "bg-slate-100 text-slate-700"
                      }`}
                    >
                      {t(alert.severity)}
                    </span>
                  </div>

                  {alert.related_medications?.length > 0 && (
                    <span className="text-xs font-bold text-slate-600">
                      <strong>{alert.related_medications.join(" + ")}</strong>
                    </span>
                  )}
                </div>

                <div>
                  <h4 className="text-lg font-black text-slate-950">{alert.title}</h4>
                  <p className="text-sm text-slate-700 mt-1 leading-relaxed">{alert.description}</p>
                </div>

                {/* Safe Doctor Consultation Advisory */}
                <div className="bg-amber-50 rounded-2xl p-4 border border-amber-300 flex items-start space-x-3 text-amber-950 text-xs sm:text-sm font-semibold">
                  <Stethoscope className="w-5 h-5 text-amber-700 shrink-0 mt-0.5" />
                  <div>
                    <span className="font-extrabold block text-amber-900 mb-0.5">
                      {tr("Recommended Next Step", "अनुशंसित अगला कदम", "पुढील शिफारस केलेले पाऊल")}:
                    </span>
                    {alert.recommendation || t("safety.action_consult")}
                  </div>
                </div>
              </div>
            ))}
          </div>
        ) : (
          <div className="bg-white rounded-3xl p-8 border border-slate-200 text-center py-10">
            <CheckCircle2 className="w-12 h-12 text-emerald-500 mx-auto mb-3" />
            <h4 className="text-lg font-black text-slate-900">{t("safety.all_clear")}</h4>
          </div>
        )}
      </div>

      {/* Medication Complexity Indicator */}
      {safety?.complexity && (
        <div className="bg-white rounded-3xl p-6 sm:p-8 border border-slate-200 shadow-sm space-y-6">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h3 className="text-xl font-black text-slate-900">{t("safety.complexity_title")}</h3>
            </div>

            <div className="flex items-center space-x-3">
              <span
                className={`px-4 py-1.5 rounded-full font-black text-sm ${
                  safety.complexity.level === "High" || safety.complexity.level === "Very High"
                    ? "bg-amber-100 text-amber-900 border border-amber-300"
                    : "bg-teal-100 text-teal-900 border border-teal-300"
                }`}
              >
                {safety.complexity.level} ({safety.complexity.score}/100)
              </span>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div className="bg-slate-50 rounded-2xl p-4 border border-slate-200/80">
              <span className="text-xs font-bold text-slate-500 block">{t("inventory.active_medicines")}</span>
              <span className="text-2xl font-black text-slate-900 mt-1 block">
                {safety.complexity.total_medicines}
              </span>
            </div>

            <div className="bg-slate-50 rounded-2xl p-4 border border-slate-200/80">
              <span className="text-xs font-bold text-slate-500 block">
                {tr("Daily Doses Required", "दैनिक खुराक", "दैनिक डोस")}
              </span>
              <span className="text-2xl font-black text-slate-900 mt-1 block">
                {safety.complexity.daily_doses_count}
              </span>
            </div>

            <div className="bg-slate-50 rounded-2xl p-4 border border-slate-200/80">
              <span className="text-xs font-bold text-slate-500 block">
                {tr("Distinct Administration Times", "अलग-अलग समय स्लॉट", "वेगवेगळ्या वेळा")}
              </span>
              <span className="text-2xl font-black text-slate-900 mt-1 block">
                {safety.complexity.distinct_times_count}
              </span>
            </div>
          </div>
        </div>
      )}

      {/* Professional Review Requests History */}
      <div className="bg-white rounded-3xl p-6 sm:p-8 border border-slate-200 shadow-sm space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h3 className="text-xl font-black text-slate-900">{t("safety.professional_review_title")}</h3>
          </div>

          <button
            onClick={() => setIsReviewModalOpen(true)}
            className="flex items-center space-x-1.5 px-4 py-2 rounded-xl bg-teal-50 hover:bg-teal-100 text-teal-800 text-xs font-bold border border-teal-200 cursor-pointer"
          >
            <Stethoscope className="w-3.5 h-3.5 text-teal-600" />
            <span>{t("safety.request_review_btn")}</span>
          </button>
        </div>

        {reviews.length > 0 ? (
          <div className="space-y-3">
            {reviews.map((rev) => (
              <div
                key={rev.id}
                className="bg-slate-50 rounded-2xl p-5 border border-slate-200 space-y-2 text-xs"
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center space-x-2">
                    <span className="font-black text-slate-900 text-sm">{rev.category}</span>
                    <span className="px-2 py-0.5 rounded text-[10px] font-black uppercase bg-slate-200 text-slate-700">
                      {rev.priority}
                    </span>
                  </div>

                  <div className="flex items-center space-x-2">
                    <span className="text-slate-400 text-[11px]">
                      {new Date(rev.created_at).toLocaleDateString()}
                    </span>
                    <span
                      className={`px-3 py-1 rounded-full text-xs font-black uppercase tracking-wider ${
                        rev.status === "REVIEWED"
                          ? "bg-emerald-100 text-emerald-800 border border-emerald-300"
                          : rev.status === "UNDER REVIEW"
                          ? "bg-sky-100 text-sky-800 border border-sky-300"
                          : "bg-amber-100 text-amber-900 border border-amber-300 animate-pulse"
                      }`}
                    >
                      {rev.status}
                    </span>
                  </div>
                </div>

                <p className="text-slate-700 font-medium">"{rev.concern_description}"</p>

                {rev.reviewer_notes && (
                  <div className="mt-2 pt-2 border-t border-slate-200 bg-white p-3 rounded-xl border">
                    <span className="font-extrabold text-teal-800 block text-[11px]">
                      {tr("Clinician Response:", "चिकित्सक की प्रतिक्रिया:", "डॉक्टरांचा प्रतिसाद:")}
                    </span>
                    <p className="text-slate-800 italic mt-0.5">{rev.reviewer_notes}</p>
                  </div>
                )}
              </div>
            ))}
          </div>
        ) : (
          <div className="text-center py-6 text-slate-400 text-xs">{t("common.no_data")}</div>
        )}
      </div>

      {/* Mandatory Medical Safety Boundary Notice */}
      <div className="bg-teal-950 text-teal-100 rounded-3xl p-6 sm:p-8 border border-teal-900 flex items-start space-x-4">
        <Info className="w-6 h-6 text-teal-400 shrink-0 mt-1" />
        <div className="space-y-2 text-xs sm:text-sm leading-relaxed text-teal-200">
          <h4 className="font-extrabold text-white text-base">{t("safety.boundary_title")}</h4>
          <p>{t("safety.disclaimer")}</p>
          <p className="font-semibold text-teal-300">{t("safety.boundary_warning")}</p>
        </div>
      </div>

      <ProfessionalReviewModal
        isOpen={isReviewModalOpen}
        onClose={() => setIsReviewModalOpen(false)}
        onSubmitted={loadSafety}
      />
    </div>
  );
};

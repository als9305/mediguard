import React, { useState, useEffect } from "react";
import { api } from "../services/api";
import { useLanguage } from "../context/LanguageContext";
import { useDemo } from "../context/DemoContext";
import {
  Activity,
  AlertTriangle,
  AlertCircle,
  CheckCircle2,
  Clock,
  Pill,
  Send,
  PhoneCall,
  UserCheck
} from "lucide-react";
import { ReadAloudButton } from "../components/ReadAloudButton";

export const SymptomsPage = () => {
  const { t, tr } = useLanguage();
  const { refreshKey, triggerRefresh } = useDemo();

  const [symptoms, setSymptoms] = useState([]);
  const [summary, setSummary] = useState(null);
  const [medications, setMedications] = useState([]);
  const [loading, setLoading] = useState(true);

  // Form State
  const [symptomName, setSymptomName] = useState("");
  const [severity, setSeverity] = useState("mild");
  const [relatedMedId, setRelatedMedId] = useState("med_metformin_500");
  const [relationToTiming, setRelationToTiming] = useState("1 hour after morning dose");
  const [notes, setNotes] = useState("");
  const [submitting, setSubmitting] = useState(false);

  // Feedback State
  const [lastSubmissionResult, setLastSubmissionResult] = useState(null);
  const [formError, setFormError] = useState("");

  const commonSymptomChips = [
    tr("Dizziness / Lightheadedness", "चक्कर आना", "चक्कर येणे"),
    tr("Headache", "सिरदर्द", "डोकेदुखी"),
    tr("Nausea", "जी मिचलाना", "मळमळ"),
    tr("Stomach Upset", "पेट खराब", "पोट बिघडणे"),
    tr("Fatigue / Lethargy", "थकान / सुस्ती", "थकवा / अशक्तपणा"),
    tr("Muscle Cramps", "मांसपेशियों में ऐंठन", "स्नायूंमध्ये गोळे येणे"),
    tr("Dry Cough", "सूखी खांसी", "कोरडा खोकला"),
    tr("Swelling in Ankles", "टखनों में सूजन", "घोट्याला सूज येणे"),
    tr("Skin Rash", "त्वचा पर चकत्ते", "त्वचेवर पुरळ")
  ];

  const timingOptions = [
    tr("Within 30 minutes of taking medication", "दवा लेने के 30 मिनट के भीतर", "औषध घेतल्यानंतर 30 मिनिटांच्या आत"),
    tr("1 hour after morning dose", "सुबह की खुराक के 1 घंटे बाद", "सकाळच्या डोसनंतर 1 तासाने"),
    tr("1-2 hours after dose", "खुराक के 1-2 घंटे बाद", "डोसनंतर 1-2 तासांनी"),
    tr("Evening before dinner", "रात के खाने से पहले शाम को", "रात्रीच्या जेवणापूर्वी संध्याकाळी"),
    tr("Night after bedtime dose", "सोने की खुराक के बाद रात में", "रात्रीच्या डोसनंतर"),
    tr("Continuous throughout the day", "पूरे दिन लगातार", "दिवसभर सतत"),
    tr("Unsure / sporadic", "अनिश्चित / कभी-कभार", "निश्चित नाही / अधूनमधून")
  ];

  const loadData = async () => {
    try {
      setLoading(true);
      const [sympList, sympSum, medsList] = await Promise.all([
        api.getSymptoms().catch(() => []),
        api.getSymptomSummary().catch(() => null),
        api.getMedications().catch(() => [])
      ]);
      setSymptoms(Array.isArray(sympList) ? sympList : []);
      setSummary(sympSum);
      setMedications(Array.isArray(medsList) ? medsList : []);
      if (Array.isArray(medsList) && medsList.length > 0 && !relatedMedId) {
        setRelatedMedId(medsList[0].id);
      }
    } catch (e) {
      console.error("Failed to load symptoms data:", e);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData();
  }, [refreshKey]);

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!symptomName.trim()) {
      setFormError(
        tr(
          "Please enter or select a symptom.",
          "कृपया कोई लक्षण दर्ज करें या चुनें।",
          "कृपया लक्षण प्रविष्ट करा किंवा निवडा."
        )
      );
      return;
    }

    try {
      setSubmitting(true);
      setFormError("");
      const payload = {
        symptom: symptomName.trim(),
        severity,
        related_medication_id: relatedMedId || null,
        relation_to_timing: relationToTiming,
        notes: notes.trim()
      };

      const result = await api.reportSymptom(payload);
      setLastSubmissionResult(result);
      setSymptomName("");
      setNotes("");
      triggerRefresh();
    } catch (err) {
      setFormError(err.message);
    } finally {
      setSubmitting(false);
    }
  };

  const getSeverityBadge = (sev) => {
    switch (sev?.toLowerCase()) {
      case "severe":
        return (
          <span className="px-2.5 py-0.5 rounded-full text-xs font-black bg-rose-100 text-rose-800 border border-rose-300 animate-pulse">
            {t("symptoms.severe")}
          </span>
        );
      case "moderate":
        return (
          <span className="px-2.5 py-0.5 rounded-full text-xs font-bold bg-amber-100 text-amber-800 border border-amber-300">
            {t("symptoms.moderate")}
          </span>
        );
      case "mild":
      default:
        return (
          <span className="px-2.5 py-0.5 rounded-full text-xs font-semibold bg-emerald-100 text-emerald-800 border border-emerald-200">
            {t("symptoms.mild")}
          </span>
        );
    }
  };

  return (
    <div className="w-full max-w-[1440px] mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-8 animate-fadeIn">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-2 border-b border-slate-200">
        <div>
          <h1 className="text-2xl sm:text-3xl font-extrabold text-slate-900 tracking-tight flex items-center">
            <Activity className="w-8 h-8 text-teal-600 mr-2.5" />
            {t("symptoms.title")}
          </h1>
          <p className="text-sm text-slate-600 mt-1 font-medium">
            {t("symptoms.subtitle")}
          </p>
        </div>
        <ReadAloudButton
          getText={() =>
            `${t("symptoms.title")}. ${t("symptoms.subtitle")}. ${t("symptoms.total_reports")}: ${
              summary?.total_logged_30d ?? symptoms.length
            }. ${symptoms
              .slice(0, 3)
              .map((s) => `${s.symptom}, ${t(`symptoms.${(s.severity || "mild").toLowerCase()}`)}`)
              .join(". ")}`
          }
        />
      </div>

      {/* Immediate Clinical Response Banner after submission */}
      {lastSubmissionResult && (
        <div
          className={`p-6 rounded-3xl border-2 shadow-md animate-fadeIn space-y-3 ${
            lastSubmissionResult.severity === "severe"
              ? "bg-rose-50 border-rose-300 text-rose-950"
              : lastSubmissionResult.is_repeat
              ? "bg-amber-50 border-amber-300 text-amber-950"
              : "bg-teal-50 border-teal-300 text-teal-950"
          }`}
        >
          <div className="flex items-start justify-between gap-4">
            <div className="flex items-start space-x-3">
              {lastSubmissionResult.severity === "severe" ? (
                <AlertCircle className="w-7 h-7 text-rose-600 shrink-0 mt-0.5" />
              ) : lastSubmissionResult.is_repeat ? (
                <AlertTriangle className="w-7 h-7 text-amber-600 shrink-0 mt-0.5" />
              ) : (
                <CheckCircle2 className="w-7 h-7 text-teal-600 shrink-0 mt-0.5" />
              )}
              <div>
                <h3 className="text-base font-extrabold">
                  {lastSubmissionResult.severity === "severe"
                    ? tr(
                        "Severe Symptom Logged — Clinical Caution Required",
                        "गंभीर लक्षण दर्ज — चिकित्सकीय सावधानी आवश्यक",
                        "गंभीर लक्षण नोंदवले — वैद्यकीय दक्षता आवश्यक"
                      )
                    : tr(
                        "Symptom Observation Recorded",
                        "लक्षण अवलोकन दर्ज किया गया",
                        "लक्षण निरीक्षण नोंदवले गेले"
                      )}
                </h3>
                <p className="text-xs mt-1 font-bold">{lastSubmissionResult.non_diagnostic_statement}</p>
                <p className="text-xs mt-1 font-medium leading-relaxed">
                  {lastSubmissionResult.recommended_action}
                </p>

                {lastSubmissionResult.severity === "severe" && (
                  <div className="mt-3 p-3 bg-rose-100/80 border border-rose-300 rounded-xl text-xs font-bold text-rose-900 flex items-center justify-between flex-wrap gap-2">
                    <span>
                      {tr(
                        "Immediate attention: Call Emergency Medical Services (112 / 108).",
                        "तत्काल ध्यान दें: आपातकालीन चिकित्सा सेवाओं (112 / 108) पर कॉल करें।",
                        "तात्काळ लक्ष द्या: आपत्कालीन वैद्यकीय सेवेला (112 / 108) कॉल करा."
                      )}
                    </span>
                    <a
                      href="tel:112"
                      className="px-3 py-1.5 rounded-lg bg-rose-700 text-white font-extrabold text-xs inline-flex items-center space-x-1"
                    >
                      <PhoneCall className="w-3.5 h-3.5" />
                      <span>112</span>
                    </a>
                  </div>
                )}

                {lastSubmissionResult.caregiver_notified && (
                  <div className="mt-2 text-xs font-semibold text-emerald-800 flex items-center space-x-1.5">
                    <UserCheck className="w-4 h-4 text-emerald-600" />
                    <span>
                      {tr(
                        "Rahul Sharma (Caregiver) was notified under patient consent settings.",
                        "राहुल शर्मा (देखभालकर्ता) को रोगी सहमति के तहत सूचित किया गया।",
                        "राहुल शर्मा (काळजीवाहक) यांना रुग्णाच्या संमतीनुसार सूचित केले गेले."
                      )}
                    </span>
                  </div>
                )}
              </div>
            </div>

            <button
              onClick={() => setLastSubmissionResult(null)}
              className="text-xs font-bold text-slate-400 hover:text-slate-600 cursor-pointer"
            >
              {t("common.close")}
            </button>
          </div>
        </div>
      )}

      {/* Grid: Reporting Form + Timeline */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
        {/* Left Column: Symptom Reporting Form (5 cols) */}
        <div className="lg:col-span-5 bg-white rounded-3xl p-6 sm:p-7 border border-slate-200 shadow-xs space-y-6">
          <div className="pb-3 border-b border-slate-100">
            <h2 className="text-lg font-extrabold text-slate-900">{t("symptoms.record_title")}</h2>
          </div>

          {formError && (
            <div className="text-xs text-rose-700 bg-rose-50 p-3 rounded-xl border border-rose-200 font-bold">
              {formError}
            </div>
          )}

          <form onSubmit={handleSubmit} className="space-y-4">
            {/* Quick chips */}
            <div>
              <span className="text-xs font-bold text-slate-700 block mb-2">
                {t("symptoms.common_observations")}
              </span>
              <div className="flex flex-wrap gap-1.5">
                {commonSymptomChips.map((chip) => (
                  <button
                    key={chip}
                    type="button"
                    onClick={() => setSymptomName(chip)}
                    className={`px-2.5 py-1 rounded-full text-xs font-semibold transition border cursor-pointer ${
                      symptomName === chip
                        ? "bg-teal-600 text-white border-teal-600 shadow-xs"
                        : "bg-slate-50 text-slate-700 border-slate-200 hover:bg-slate-100"
                    }`}
                  >
                    {chip}
                  </button>
                ))}
              </div>
            </div>

            {/* Custom input */}
            <div>
              <label className="text-xs font-bold text-slate-700 block mb-1">
                {t("symptoms.symptom_name_label")}
              </label>
              <input
                type="text"
                value={symptomName}
                onChange={(e) => setSymptomName(e.target.value)}
                placeholder={tr(
                  "e.g. Mild morning dizziness",
                  "उदा. सुबह हल्का चक्कर आना",
                  "उदा. सकाळी हलकी चक्कर येणे"
                )}
                className="w-full px-3 py-2 border border-slate-300 rounded-xl text-sm font-semibold text-slate-900 focus:outline-teal-600"
                required
              />
            </div>

            {/* Severity Radio */}
            <div>
              <label className="text-xs font-bold text-slate-700 block mb-1.5">
                {t("symptoms.severity_label")}
              </label>
              <div className="grid grid-cols-3 gap-2">
                {[
                  {
                    id: "mild",
                    label: t("symptoms.mild"),
                    color:
                      "peer-checked:bg-emerald-50 peer-checked:border-emerald-500 peer-checked:text-emerald-900"
                  },
                  {
                    id: "moderate",
                    label: t("symptoms.moderate"),
                    color:
                      "peer-checked:bg-amber-50 peer-checked:border-amber-500 peer-checked:text-amber-900"
                  },
                  {
                    id: "severe",
                    label: t("symptoms.severe"),
                    color:
                      "peer-checked:bg-rose-50 peer-checked:border-rose-500 peer-checked:text-rose-900"
                  }
                ].map((s) => (
                  <label key={s.id} className="relative cursor-pointer">
                    <input
                      type="radio"
                      name="severity"
                      value={s.id}
                      checked={severity === s.id}
                      onChange={(e) => setSeverity(e.target.value)}
                      className="sr-only peer"
                    />
                    <div
                      className={`p-2.5 rounded-xl border border-slate-200 hover:bg-slate-50 text-center transition ${s.color}`}
                    >
                      <span className="block text-xs font-extrabold">{s.label}</span>
                    </div>
                  </label>
                ))}
              </div>
            </div>

            {/* Related Medication */}
            <div>
              <label className="text-xs font-bold text-slate-700 block mb-1">
                {t("symptoms.related_med_label")}
              </label>
              <select
                value={relatedMedId}
                onChange={(e) => setRelatedMedId(e.target.value)}
                className="w-full px-3 py-2 border border-slate-300 rounded-xl text-xs font-semibold text-slate-800 focus:outline-teal-600 bg-white"
              >
                <option value="">{tr("General observation / Not sure", "सामान्य अवलोकन / निश्चित नहीं", "सामान्य निरीक्षण / निश्चित नाही")}</option>
                {medications.map((m) => (
                  <option key={m.id} value={m.id}>
                    {m.brand_name || m.name} ({m.strength})
                  </option>
                ))}
              </select>
            </div>

            {/* Timing Relation */}
            <div>
              <label className="text-xs font-bold text-slate-700 block mb-1">
                {t("symptoms.timing_relation_label")}
              </label>
              <select
                value={relationToTiming}
                onChange={(e) => setRelationToTiming(e.target.value)}
                className="w-full px-3 py-2 border border-slate-300 rounded-xl text-xs font-semibold text-slate-800 focus:outline-teal-600 bg-white"
              >
                {timingOptions.map((opt) => (
                  <option key={opt} value={opt}>
                    {opt}
                  </option>
                ))}
              </select>
            </div>

            {/* Additional notes */}
            <div>
              <label className="text-xs font-bold text-slate-700 block mb-1">
                {t("symptoms.notes_label")}
              </label>
              <textarea
                rows={2}
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                className="w-full px-3 py-2 border border-slate-300 rounded-xl text-xs text-slate-800 focus:outline-teal-600"
              />
            </div>

            {/* Non-Diagnostic Clinical Safety Notice */}
            <div className="bg-slate-50 border border-slate-200 rounded-2xl p-3 text-[11px] text-slate-600 leading-relaxed">
              <strong className="text-slate-800 block mb-0.5">{t("symptoms.disclaimer_title")}</strong>
              {t("symptoms.disclaimer_desc")}
            </div>

            <button
              type="submit"
              disabled={submitting}
              className="w-full py-3 rounded-2xl bg-teal-600 hover:bg-teal-700 text-white font-extrabold text-sm shadow-md transition active:scale-95 disabled:opacity-50 flex items-center justify-center space-x-2 cursor-pointer"
            >
              <Send className="w-4 h-4" />
              <span>{t("symptoms.submit_btn")}</span>
            </button>
          </form>
        </div>

        {/* Right Column: Historical Observations & Timeline (7 cols) */}
        <div className="lg:col-span-7 space-y-6">
          {/* Summary Box */}
          {summary && (
            <div className="bg-gradient-to-br from-slate-900 to-teal-950 text-white rounded-3xl p-6 shadow-sm space-y-4">
              <div className="flex items-center justify-between">
                <span className="text-xs uppercase font-extrabold tracking-wider text-teal-300">
                  {t("symptoms.summary_title")}
                </span>
                <span className="text-xs bg-teal-800/60 px-2.5 py-0.5 rounded-full border border-teal-600/40">
                  {tr("Last 30 Days", "पिछले 30 दिन", "मागील 30 दिवस")}
                </span>
              </div>

              <div className="grid grid-cols-3 gap-4 pt-1">
                <div>
                  <span className="text-xs text-slate-300 block">{t("symptoms.total_reports")}</span>
                  <span className="text-2xl font-black text-white">{summary.total_reports}</span>
                </div>
                <div>
                  <span className="text-xs text-slate-300 block">{t("symptoms.repeat_symptoms")}</span>
                  <span
                    className={`text-2xl font-black ${
                      summary.has_repeating_symptoms ? "text-amber-300" : "text-emerald-300"
                    }`}
                  >
                    {summary.repeating_symptoms?.length || 0}
                  </span>
                </div>
                <div>
                  <span className="text-xs text-slate-300 block">{t("symptoms.severe_cases")}</span>
                  <span
                    className={`text-2xl font-black ${
                      summary.severe_count > 0 ? "text-rose-400" : "text-emerald-400"
                    }`}
                  >
                    {summary.severe_count}
                  </span>
                </div>
              </div>
            </div>
          )}

          {/* Timeline of Logs */}
          <div className="bg-white rounded-3xl border border-slate-200 shadow-xs p-6 sm:p-7 space-y-4">
            <div className="flex items-center justify-between pb-3 border-b border-slate-100">
              <div className="flex items-center space-x-2">
                <Clock className="w-5 h-5 text-teal-700" />
                <h2 className="text-base font-extrabold text-slate-900">{t("symptoms.recent_logs")}</h2>
              </div>
              <span className="text-xs font-semibold text-slate-400">{symptoms.length}</span>
            </div>

            {loading ? (
              <div className="py-12 text-center text-slate-400 font-medium">{t("common.loading")}</div>
            ) : symptoms.length === 0 ? (
              <div className="py-12 text-center text-slate-400 space-y-2">
                <CheckCircle2 className="w-10 h-10 mx-auto text-emerald-500 opacity-60" />
                <p className="text-sm font-semibold text-slate-700">{t("symptoms.no_symptoms")}</p>
              </div>
            ) : (
              <div className="space-y-3">
                {symptoms.map((s) => (
                  <div
                    key={s.id}
                    className="p-4 rounded-2xl border border-slate-200/90 hover:border-slate-300 bg-slate-50/40 transition space-y-2"
                  >
                    <div className="flex items-start justify-between">
                      <div className="flex items-center space-x-2.5">
                        <span className="font-extrabold text-slate-900 text-sm">{s.symptom}</span>
                        {getSeverityBadge(s.severity)}
                      </div>
                      <span className="text-[11px] font-mono text-slate-400">{s.created_at}</span>
                    </div>

                    <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-slate-600">
                      {s.related_medication_name && (
                        <span className="flex items-center text-teal-800 font-semibold">
                          <Pill className="w-3.5 h-3.5 mr-1 text-teal-600" />
                          {s.related_medication_name}
                        </span>
                      )}
                      {s.relation_to_timing && (
                        <span className="flex items-center text-slate-500">
                          <Clock className="w-3.5 h-3.5 mr-1 text-slate-400" />
                          {s.relation_to_timing}
                        </span>
                      )}
                    </div>

                    {s.notes && (
                      <p className="text-xs text-slate-600 bg-white p-2.5 rounded-xl border border-slate-100 italic">
                        "{s.notes}"
                      </p>
                    )}

                    <div className="pt-1 flex items-center justify-between text-[11px] text-slate-500">
                      <span>{t("dashboard.non_diagnostic_record")}</span>
                      {s.caregiver_notified && (
                        <span className="text-emerald-700 font-bold flex items-center">
                          <UserCheck className="w-3 h-3 mr-1" />
                          {t("inventory.caregiver_alerted")}
                        </span>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};

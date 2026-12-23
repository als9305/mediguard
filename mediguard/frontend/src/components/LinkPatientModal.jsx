import React, { useState } from "react";
import { X, HeartHandshake, UserPlus, CheckCircle2, AlertCircle, Search, ArrowRight } from "lucide-react";
import { api } from "../services/api";
import { useLanguage } from "../context/LanguageContext";
import { useDemo } from "../context/DemoContext";

export const LinkPatientModal = ({ isOpen, onClose, onLinked }) => {
  const { t, tr } = useLanguage();
  const { triggerRefresh } = useDemo();

  const [patientIdentifier, setPatientIdentifier] = useState("");
  const [relationship, setRelationship] = useState("Son");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [successMsg, setSuccessMsg] = useState("");

  if (!isOpen) return null;

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!patientIdentifier.trim()) {
      setError(tr("Please enter a patient email, username, or phone.", "कृपया मरीज का ईमेल, उपयोगकर्ता नाम या फोन दर्ज करें।", "कृपया रुग्णाचा ईमेल, वापरकर्तानाव किंवा फोन प्रविष्ट करा."));
      return;
    }

    try {
      setLoading(true);
      setError("");
      setSuccessMsg("");
      const res = await api.linkPatient({
        patient_identifier: patientIdentifier.trim(),
        relationship
      });
      setSuccessMsg(res.message || tr("Patient linked successfully!", "मरीज सफलतापूर्वक जुड़ गया!", "रुग्ण यशस्वीरित्या जोडला गेला!"));
      triggerRefresh();
      if (onLinked) onLinked(res);
      setTimeout(() => {
        onClose();
        setSuccessMsg("");
        setPatientIdentifier("");
      }, 1500);
    } catch (err) {
      setError(err.message || tr("Failed to link patient. Please check the details.", "मरीज को जोड़ने में विफल। कृपया विवरण जांचें।", "रुग्ण जोडण्यात अयशस्वी. कृपया तपशील तपासा."));
    } finally {
      setLoading(false);
    }
  };

  const handleQuickPick = (ident) => {
    setPatientIdentifier(ident);
    setError("");
  };

  return (
    <div className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-4 animate-fadeIn">
      <div className="bg-white rounded-3xl shadow-2xl border border-slate-200 max-w-md w-full overflow-hidden">
        {/* Header */}
        <div className="bg-gradient-to-r from-teal-700 to-emerald-700 text-white p-6 relative">
          <button
            onClick={onClose}
            className="absolute top-5 right-5 text-white/80 hover:text-white bg-white/10 hover:bg-white/20 p-2 rounded-full transition cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
          <div className="w-12 h-12 rounded-2xl bg-white/20 flex items-center justify-center mb-3">
            <UserPlus className="w-6 h-6 text-white" />
          </div>
          <h3 className="text-xl font-black">
            {tr("Connect with a Patient", "मरीज से जुड़ें", "रुग्णाशी जोडा")}
          </h3>
          <p className="text-xs text-teal-100 font-medium mt-1">
            {tr(
              "Monitor their daily medication intake, adherence, and receive safety alerts.",
              "उनकी दैनिक दवा का सेवन, पालन देखें और सुरक्षा अलर्ट प्राप्त करें।",
              "त्यांचे दैनंदिन औषध सेवन, पालन पहा आणि सुरक्षितता सूचना मिळवा."
            )}
          </p>
        </div>

        {/* Form Body */}
        <form onSubmit={handleSubmit} className="p-6 space-y-4">
          {error && (
            <div className="p-3 rounded-2xl bg-rose-50 border border-rose-200 text-rose-700 text-xs font-bold flex items-center gap-2">
              <AlertCircle className="w-4 h-4 shrink-0 text-rose-600" />
              <span>{error}</span>
            </div>
          )}

          {successMsg && (
            <div className="p-3 rounded-2xl bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs font-bold flex items-center gap-2">
              <CheckCircle2 className="w-4 h-4 shrink-0 text-emerald-600" />
              <span>{successMsg}</span>
            </div>
          )}

          <div>
            <label className="block text-xs font-black uppercase tracking-wider text-slate-700 mb-1.5">
              {tr("Patient Email, Username, or ID", "मरीज का ईमेल, उपयोगकर्ता नाम या आईडी", "रुग्णाचा ईमेल, वापरकर्तानाव किंवा आयडी")}
            </label>
            <div className="relative">
              <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-3.5" />
              <input
                type="text"
                value={patientIdentifier}
                onChange={(e) => setPatientIdentifier(e.target.value)}
                placeholder={tr("e.g. jd@gmail.com, mrs_sharma", "उदा. jd@gmail.com, mrs_sharma", "उदा. jd@gmail.com, mrs_sharma")}
                className="w-full pl-10 pr-4 py-2.5 rounded-xl border border-slate-200 focus:border-teal-500 focus:ring-2 focus:ring-teal-100 text-sm font-semibold text-slate-900 outline-none transition"
              />
            </div>
            {/* Quick Suggestions */}
            <div className="flex flex-wrap items-center gap-1.5 mt-2">
              <span className="text-[11px] font-bold text-slate-400">
                {tr("Quick connect:", "त्वरित जोड़ें:", "त्वरित जोडा:")}
              </span>
              <button
                type="button"
                onClick={() => handleQuickPick("jd@gmail.com")}
                className="text-[11px] font-bold px-2 py-0.5 rounded-lg bg-teal-50 text-teal-700 border border-teal-200 hover:bg-teal-100 transition cursor-pointer"
              >
                JD (jd@gmail.com)
              </button>
              <button
                type="button"
                onClick={() => handleQuickPick("mrs_sharma")}
                className="text-[11px] font-bold px-2 py-0.5 rounded-lg bg-teal-50 text-teal-700 border border-teal-200 hover:bg-teal-100 transition cursor-pointer"
              >
                Mrs. Sharma
              </button>
            </div>
          </div>

          <div>
            <label className="block text-xs font-black uppercase tracking-wider text-slate-700 mb-1.5">
              {tr("Your Relationship to Patient", "मरीज के साथ आपका संबंध", "रुग्णाशी तुमचे नाते")}
            </label>
            <select
              value={relationship}
              onChange={(e) => setRelationship(e.target.value)}
              className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 focus:border-teal-500 focus:ring-2 focus:ring-teal-100 text-sm font-semibold text-slate-900 outline-none transition bg-white"
            >
              <option value="Son">{tr("Son", "बेटा", "मुलगा")}</option>
              <option value="Daughter">{tr("Daughter", "बेटी", "मुलगी")}</option>
              <option value="Spouse">{tr("Spouse / Partner", "जीवनसाथी", "जोडीदार")}</option>
              <option value="Parent">{tr("Parent", "माता-पिता", "पालक")}</option>
              <option value="Sibling">{tr("Sibling", "भाई / बहन", "भाऊ / बहीण")}</option>
              <option value="Nurse / Professional Caregiver">{tr("Nurse / Professional Caregiver", "नर्स / पेशेवर देखभालकर्ता", "परिचारिका / व्यावसायिक काळजीवाहू")}</option>
              <option value="Legal Guardian">{tr("Legal Guardian", "कानूनी अभिभावक", "कायदेशीर पालक")}</option>
              <option value="Caregiver">{tr("Other Caregiver", "अन्य देखभालकर्ता", "इतर काळजीवाहू")}</option>
            </select>
          </div>

          <div className="pt-2 flex items-center justify-end space-x-3">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2.5 rounded-xl text-xs font-bold text-slate-600 hover:bg-slate-100 transition cursor-pointer"
            >
              {t("common.cancel")}
            </button>
            <button
              type="submit"
              disabled={loading}
              className="px-5 py-2.5 rounded-xl bg-teal-700 hover:bg-teal-800 active:scale-95 text-white text-xs font-black shadow-md transition flex items-center gap-2 cursor-pointer disabled:opacity-50"
            >
              <span>{loading ? tr("Connecting...", "जोड़ा जा रहा है...", "जोडले जात आहे...") : tr("Connect Patient", "मरीज से जुड़ें", "रुग्णाशी जोडा")}</span>
              <ArrowRight className="w-4 h-4" />
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};

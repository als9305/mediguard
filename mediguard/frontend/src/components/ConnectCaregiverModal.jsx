import React, { useState } from "react";
import { X, HeartHandshake, CheckCircle2, AlertCircle, ArrowRight, ShieldCheck } from "lucide-react";
import { api } from "../services/api";
import { useLanguage } from "../context/LanguageContext";
import { useDemo } from "../context/DemoContext";

export const ConnectCaregiverModal = ({ isOpen, onClose, onConnected }) => {
  const { t, tr } = useLanguage();
  const { triggerRefresh } = useDemo();

  const [name, setName] = useState("");
  const [phone, setPhone] = useState("");
  const [relationship, setRelationship] = useState("Son");
  const [shareRecords, setShareRecords] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [successMsg, setSuccessMsg] = useState("");

  if (!isOpen) return null;

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!name.trim()) {
      setError(tr("Please enter caregiver name or username.", "कृपया देखभालकर्ता का नाम या उपयोगकर्ता नाम दर्ज करें।", "कृपया काळजीवाहूचे नाव किंवा वापरकर्तानाव प्रविष्ट करा."));
      return;
    }

    try {
      setLoading(true);
      setError("");
      setSuccessMsg("");
      const res = await api.inviteCaregiver({
        caregiver_name: name.trim(),
        caregiver_phone: phone.trim() || "+91 98000 00000",
        relationship,
        share_adherence_status: true,
        share_missed_dose_alerts: true,
        share_safety_alerts: true,
        share_full_records: shareRecords,
        share_stock_alerts: true,
        share_symptom_alerts: true
      });
      setSuccessMsg(res.message || tr("Caregiver connected successfully!", "देखभालकर्ता सफलतापूर्वक जुड़ गया!", "काळजीवाहू यशस्वीरित्या जोडला गेला!"));
      triggerRefresh();
      if (onConnected) onConnected(res);
      setTimeout(() => {
        onClose();
        setSuccessMsg("");
        setName("");
        setPhone("");
      }, 1500);
    } catch (err) {
      setError(err.message || tr("Failed to connect caregiver.", "देखभालकर्ता को जोड़ने में विफल।", "काळजीवाहू जोडण्यात अयशस्वी."));
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-4 animate-fadeIn">
      <div className="bg-white rounded-3xl shadow-2xl border border-slate-200 max-w-md w-full overflow-hidden">
        {/* Header */}
        <div className="bg-gradient-to-r from-emerald-700 to-teal-700 text-white p-6 relative">
          <button
            onClick={onClose}
            className="absolute top-5 right-5 text-white/80 hover:text-white bg-white/10 hover:bg-white/20 p-2 rounded-full transition cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
          <div className="w-12 h-12 rounded-2xl bg-white/20 flex items-center justify-center mb-3">
            <HeartHandshake className="w-6 h-6 text-white" />
          </div>
          <h3 className="text-xl font-black">
            {tr("Connect a Trusted Caregiver", "विश्वसनीय देखभालकर्ता को जोड़ें", "विश्वासू काळजीवाहूला जोडा")}
          </h3>
          <p className="text-xs text-teal-100 font-medium mt-1">
            {tr(
              "Grant a family member or nurse access to your daily medication adherence and alerts.",
              "परिवार के किसी सदस्य या नर्स को अपनी दैनिक दवा और अलर्ट तक पहुंच दें।",
              "कुटुंबातील सदस्याला किंवा परिचारिकेला तुमच्या दैनंदिन औषध आणि सूचनांमध्ये प्रवेश द्या."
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
              {tr("Caregiver Name, Username, or Email", "देखभालकर्ता का नाम, उपयोगकर्ता नाम या ईमेल", "काळजीवाहूचे नाव, वापरकर्तानाव किंवा ईमेल")}
            </label>
            <input
              type="text"
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder={tr("e.g. Rahul Sharma, me@gmail.com", "उदा. राहुल शर्मा, me@gmail.com", "उदा. राहुल शर्मा, me@gmail.com")}
              className="w-full px-4 py-2.5 rounded-xl border border-slate-200 focus:border-teal-500 focus:ring-2 focus:ring-teal-100 text-sm font-semibold text-slate-900 outline-none transition"
            />
          </div>

          <div>
            <label className="block text-xs font-black uppercase tracking-wider text-slate-700 mb-1.5">
              {tr("Phone Number (Optional)", "फ़ोन नंबर (वैकल्पिक)", "फोन नंबर (पर्यायी)")}
            </label>
            <input
              type="tel"
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
              placeholder="+91 98765 43210"
              className="w-full px-4 py-2.5 rounded-xl border border-slate-200 focus:border-teal-500 focus:ring-2 focus:ring-teal-100 text-sm font-semibold text-slate-900 outline-none transition"
            />
          </div>

          <div>
            <label className="block text-xs font-black uppercase tracking-wider text-slate-700 mb-1.5">
              {tr("Relationship", "संबंध", "नाते")}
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
              <option value="Nurse">{tr("Nurse / Professional Caregiver", "नर्स / पेशेवर देखभालकर्ता", "परिचारिका / व्यावसायिक काळजीवाहू")}</option>
              <option value="Legal Guardian">{tr("Legal Guardian", "कानूनी अभिभावक", "कायदेशीर पालक")}</option>
              <option value="Caregiver">{tr("Other", "अन्य", "इतर")}</option>
            </select>
          </div>

          {/* Consent Checkbox */}
          <div className="p-3.5 rounded-2xl bg-teal-50/60 border border-teal-200">
            <label className="flex items-start space-x-3 cursor-pointer">
              <input
                type="checkbox"
                checked={shareRecords}
                onChange={(e) => setShareRecords(e.target.checked)}
                className="w-5 h-5 accent-teal-600 rounded mt-0.5 cursor-pointer shrink-0"
              />
              <div>
                <span className="text-xs font-bold text-teal-950 block">
                  {tr("Share Full Health & Medication Records", "पूर्ण स्वास्थ्य और दवा रिकॉर्ड साझा करें", "संपूर्ण आरोग्य आणि औषध नोंदी सामायिक करा")}
                </span>
                <span className="text-[11px] text-teal-700 font-medium">
                  {tr("Allows caregiver to view prescription history & clinical reports.", "देखभालकर्ता को नुस्खे का इतिहास और रिपोर्ट देखने की अनुमति देता है।", "काळजीवाहूला प्रिस्क्रिप्शन इतिहास आणि अहवाल पाहण्याची परवानगी देतो.")}
                </span>
              </div>
            </label>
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
              <span>{loading ? tr("Connecting...", "जोड़ा जा रहा है...", "जोडले जात आहे...") : tr("Connect Caregiver", "देखभालकर्ता को जोड़ें", "काळजीवाहूला जोडा")}</span>
              <ArrowRight className="w-4 h-4" />
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};

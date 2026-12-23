import React, { useState, useEffect } from "react";
import { api } from "../services/api";
import { speechService } from "../services/speech";
import { useLanguage } from "../context/LanguageContext";
import {
  Volume2,
  VolumeX,
  X,
  Sparkles,
  AlertCircle,
  HelpCircle,
  Clock,
  Droplets,
  ShieldAlert,
  HeartHandshake
} from "lucide-react";

export const MedicineExplainerModal = ({ isOpen, onClose, medication }) => {
  const { language, t, tr } = useLanguage();
  const [activeTab, setActiveTab] = useState("why");
  const [explanation, setExplanation] = useState(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);
  const [isSpeaking, setIsSpeaking] = useState(false);

  useEffect(() => {
    if (isOpen && medication) {
      loadExplanation();
      setIsSpeaking(false);
      speechService.stopSpeaking();
    }
  }, [isOpen, medication, language]);

  const loadExplanation = async () => {
    setLoading(true);
    setError(null);
    try {
      const data = await api.explainMedication(medication.id, language);
      setExplanation(data);
    } catch (e) {
      setError(
        tr(
          "Failed to load explanation: " + e.message,
          "दवा की जानकारी लोड नहीं हो सकी: " + e.message,
          "माहिती लोड करण्यात अडचण आली: " + e.message
        )
      );
    } finally {
      setLoading(false);
    }
  };

  if (!isOpen || !medication) return null;

  const tabs = [
    {
      id: "why",
      icon: <HelpCircle className="w-4 h-4 sm:w-5 sm:h-5 text-teal-600" />,
      label: tr("Why?", "क्यों लें?", "कशासाठी?"),
      subtitle: tr("Purpose", "फायदा", "उद्देश"),
      badgeColor: "bg-teal-600 text-white"
    },
    {
      id: "when",
      icon: <Clock className="w-4 h-4 sm:w-5 sm:h-5 text-sky-600" />,
      label: tr("When?", "कब लें?", "केव्हा?"),
      subtitle: tr("Timing", "समय", "वेळ"),
      badgeColor: "bg-sky-600 text-white"
    },
    {
      id: "how",
      icon: <Droplets className="w-4 h-4 sm:w-5 sm:h-5 text-amber-600" />,
      label: tr("How?", "कैसे लें?", "कसे?"),
      subtitle: tr("Directions", "तरीका", "पद्धत"),
      badgeColor: "bg-amber-600 text-white"
    },
    {
      id: "precautions",
      icon: <ShieldAlert className="w-4 h-4 sm:w-5 sm:h-5 text-rose-600" />,
      label: tr("Care", "सावधानी", "काळजी"),
      subtitle: tr("Safety", "सुरक्षा", "सुरक्षा"),
      badgeColor: "bg-rose-600 text-white"
    }
  ];

  const getActiveText = () => {
    if (!explanation) return "";
    return explanation[activeTab] || "";
  };

  const handleSpeak = () => {
    const text = getActiveText();
    if (!text) return;

    if (isSpeaking) {
      speechService.stopSpeaking();
      setIsSpeaking(false);
    } else {
      setIsSpeaking(true);
      speechService.speak(text, language);
      // Fallback reset speaking state after rough duration
      const wordCount = text.split(" ").length;
      const estimatedMs = Math.max(3000, wordCount * 450);
      setTimeout(() => {
        setIsSpeaking(false);
      }, estimatedMs);
    }
  };

  const brandName = medication.brand_name || medication.medicine_name || medication.generic_name;
  const genericName = medication.generic_name;
  const strength = medication.strength || "";

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-slate-900/70 backdrop-blur-md animate-fadeIn">
      <div className="bg-white rounded-3xl max-w-xl w-full p-5 sm:p-7 shadow-2xl border-2 border-teal-100 flex flex-col max-h-[92vh] overflow-y-auto">
        {/* Header with Large Friendly Medicine Name */}
        <div className="flex items-start justify-between pb-4 border-b border-slate-100">
          <div className="flex items-center space-x-3">
            <div className="w-12 h-12 rounded-2xl bg-teal-50 border border-teal-200 flex items-center justify-center text-teal-700 shrink-0">
              <Sparkles className="w-7 h-7" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h3 className="text-xl sm:text-2xl font-black text-slate-900 leading-tight">
                  {brandName}
                </h3>
                {strength && (
                  <span className="px-2 py-0.5 rounded-lg bg-teal-100 text-teal-800 text-xs font-black">
                    {strength}
                  </span>
                )}
              </div>
              <p className="text-xs sm:text-sm font-bold text-teal-700 mt-0.5">
                {genericName}
              </p>
            </div>
          </div>
          <button
            onClick={() => {
              speechService.stopSpeaking();
              onClose();
            }}
            className="p-2 text-slate-400 hover:text-slate-700 rounded-full hover:bg-slate-100 transition"
            aria-label="Close"
          >
            <X className="w-6 h-6" />
          </button>
        </div>

        {/* Big Audio Readout Button — Highly accessible for elderly & uneducated users */}
        <div className="mt-4">
          <button
            onClick={handleSpeak}
            className={`w-full py-3.5 px-4 rounded-2xl font-black text-sm sm:text-base flex items-center justify-center space-x-2.5 transition shadow-sm cursor-pointer border-2 ${
              isSpeaking
                ? "bg-rose-600 text-white border-rose-700 animate-pulse"
                : "bg-teal-700 hover:bg-teal-800 text-white border-teal-800 hover:shadow-md"
            }`}
          >
            {isSpeaking ? (
              <>
                <VolumeX className="w-5 h-5 sm:w-6 sm:h-6" />
                <span>{tr("Stop Listening", "आवाज रोकें", "आवाज थांबवा")}</span>
              </>
            ) : (
              <>
                <Volume2 className="w-5 h-5 sm:w-6 sm:h-6" />
                <span>
                  {tr(
                    "🔊 Tap to Listen Aloud in Simple Words",
                    "🔊 आसान आवाज में सुनने के लिए यहाँ दबाएं",
                    "🔊 सोप्या भाषेत ऐकण्यासाठी येथे दाबा"
                  )}
                </span>
              </>
            )}
          </button>
        </div>

        {/* Tabs: WHY, WHEN, HOW, PRECAUTIONS with clear icons */}
        <div className="grid grid-cols-4 gap-1.5 sm:gap-2 my-4">
          {tabs.map((tab) => {
            const isSelected = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                onClick={() => {
                  setActiveTab(tab.id);
                  speechService.stopSpeaking();
                  setIsSpeaking(false);
                }}
                className={`py-2 px-1 rounded-2xl text-center border-2 transition cursor-pointer flex flex-col items-center justify-center ${
                  isSelected
                    ? "bg-teal-50 border-teal-700 text-teal-900 shadow-sm scale-[1.02]"
                    : "bg-slate-50 border-slate-200 text-slate-600 hover:bg-slate-100"
                }`}
              >
                <div className="mb-0.5">{tab.icon}</div>
                <span className="text-xs sm:text-sm font-black">{tab.label}</span>
                <span className="text-[10px] text-slate-500 font-semibold hidden sm:inline">
                  {tab.subtitle}
                </span>
              </button>
            );
          })}
        </div>

        {/* Content Box — Large, warm, easily readable for senior citizens */}
        <div className="bg-slate-50/90 rounded-2xl p-5 sm:p-6 border-2 border-slate-200 flex flex-col justify-between min-h-[160px]">
          {loading ? (
            <div className="py-8 text-center my-auto space-y-2">
              <div className="w-8 h-8 border-4 border-teal-600 border-t-transparent rounded-full animate-spin mx-auto" />
              <p className="text-slate-500 text-sm font-bold">
                {tr("Finding simple explanation...", "सरल भाषा में जानकारी तैयार हो रही है...", "माहिती तयार करत आहे...")}
              </p>
            </div>
          ) : error ? (
            <div className="text-rose-700 text-sm font-semibold flex items-center p-3 bg-rose-50 rounded-xl border border-rose-200">
              <AlertCircle className="w-5 h-5 mr-2 shrink-0 text-rose-600" />
              {error}
            </div>
          ) : (
            <div className="space-y-4">
              {/* Category Highlight Pill */}
              <div className="flex items-center gap-2">
                <span className="px-3 py-1 rounded-full bg-teal-100 border border-teal-200 text-teal-900 font-black text-xs inline-flex items-center gap-1.5">
                  <HeartHandshake className="w-3.5 h-3.5 text-teal-700" />
                  {activeTab === "why" && tr("Why It Helps You", "यह आपको कैसे फायदा पहुँचाती है", "हे तुम्हाला कशी मदत करते")}
                  {activeTab === "when" && tr("When To Take", "लेने का सही समय", "घेण्याची योग्य वेळ")}
                  {activeTab === "how" && tr("How To Take", "लेने का सही तरीका", "कशी घ्यावी")}
                  {activeTab === "precautions" && tr("Things To Keep in Mind", "ध्यान रखने योग्य बातें", "लक्षात ठेवायच्या गोष्टी")}
                </span>
              </div>

              {/* Big, legible explanation text */}
              <p className="text-base sm:text-xl text-slate-900 font-bold leading-relaxed tracking-wide">
                {getActiveText()}
              </p>
            </div>
          )}
        </div>

        {/* Reassuring Footnote */}
        <div className="mt-4 pt-3 border-t border-slate-100 flex items-center justify-between text-xs text-slate-500">
          <span className="flex items-center gap-1 font-medium">
            🛡️ {tr("Verified for safe patient understanding", "मरीजों की आसान समझ के लिए प्रमाणित", "रुग्णांच्या सोप्या समजुतीसाठी प्रमाणित")}
          </span>
          <span className="text-[11px] text-slate-400">
            {tr("Always follow doctor's advice", "डॉक्टर की सलाह का पालन करें", "डॉक्टरांच्या सल्ल्याचे पालन करा")}
          </span>
        </div>
      </div>
    </div>
  );
};

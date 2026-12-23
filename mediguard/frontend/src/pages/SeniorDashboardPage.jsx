import React, { useState, useEffect } from "react";
import { useLanguage } from "../context/LanguageContext";
import { useDemo } from "../context/DemoContext";
import { api } from "../services/api";
import { speechService } from "../services/speech";
import { Volume2, CheckCircle2, Mic, Sun, Moon, Sparkles, Check, AlertCircle } from "lucide-react";
import { ReadAloudButton } from "../components/ReadAloudButton";

export const SeniorDashboardPage = ({ onOpenVoice, onOpenHelp, currentUser, setActiveTab }) => {
  const { language, t, tr } = useLanguage();
  const { refreshKey, triggerRefresh } = useDemo();

  const [schedule, setSchedule] = useState(null);
  const [loading, setLoading] = useState(true);
  const [successToast, setSuccessToast] = useState("");
  const [isSpeaking, setIsSpeaking] = useState(false);

  const loadSchedule = async () => {
    try {
      setLoading(true);
      const data = await api.getTodaySchedule();
      setSchedule(data);
    } catch (e) {
      console.error(e);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadSchedule();
  }, [refreshKey]);

  const nextDose = schedule?.next_dose;
  const patientName = currentUser?.full_name || tr("Patient", "मरीज़", "रुग्ण");

  const handleTakeDose = async () => {
    if (!nextDose) return;
    try {
      await api.takeDose(nextDose.id, "patient");
      const msg = t("take_action_recorded");
      setSuccessToast(msg);
      triggerRefresh();
      // Speak confirmation
      await speechService.speak(msg, language);
      setTimeout(() => setSuccessToast(""), 5000);
    } catch (e) {
      console.error(e);
    }
  };

  const handleHearInstructions = async () => {
    if (!nextDose) {
      const msg = t("no_pending_medicine");
      speechService.speak(msg, language);
      return;
    }

    const mealInstruction = t(`instruction_${nextDose.meal_relation}`);
    const timeText = nextDose.time_of_day === "morning"
      ? (language === "mr" ? "सकाळी" : language === "hi" ? "सुबह" : language === "ta" ? "காலையில்" : "morning")
      : (language === "mr" ? "रात्री" : language === "hi" ? "रात को" : language === "ta" ? "இரவில்" : "night");

    let speechText = "";
    if (language === "ta") {
      speechText = `உங்கள் அடுத்த மருந்து ${nextDose.brand_name || nextDose.medicine_name} ${nextDose.strength}. இதை ${timeText} ${mealInstruction} ஒரு முழு குவளை தண்ணீருடன் எடுத்துக்கொள்ளவும்.`;
    } else if (language === "mr") {
      speechText = `तुमचे पुढील औषध ${nextDose.brand_name || nextDose.medicine_name} ${nextDose.strength} आहे. हे ${timeText} ${mealInstruction} एक ग्लास पाण्यासोबत घ्या.`;
    } else if (language === "hi") {
      speechText = `आपकी अगली दवा ${nextDose.brand_name || nextDose.medicine_name} ${nextDose.strength} है। इसे ${timeText} ${mealInstruction} एक गिलास पानी के साथ लें।`;
    } else {
      speechText = `Your next medicine is ${nextDose.brand_name || nextDose.medicine_name} ${nextDose.strength}. Take it in the ${timeText} ${mealInstruction} with a full glass of water.`;
    }

    setIsSpeaking(true);
    await speechService.speak(speechText, language);
    setIsSpeaking(false);
  };

  return (
    <div className="max-w-4xl mx-auto px-4 py-6 sm:py-10 space-y-8 animate-fadeIn">
      {/* Toast Notification Banner */}
      {successToast && (
        <div className="bg-emerald-600 text-white text-xl sm:text-2xl font-black p-5 rounded-3xl shadow-xl flex items-center justify-center space-x-3 animate-bounce">
          <CheckCircle2 className="w-8 h-8 shrink-0" />
          <span>{successToast}</span>
        </div>
      )}

      {/* Greeting Banner */}
      <div className="bg-white rounded-3xl p-6 sm:p-8 border-4 border-amber-200 shadow-md flex flex-wrap items-center justify-between gap-4">
        <div>
          <span className="text-base sm:text-lg font-black text-amber-900 uppercase tracking-widest block mb-1">
            {language === "mr" ? "नमस्कार" : language === "hi" ? "नमस्ते" : language === "ta" ? "வணக்கம்" : "HELLO"}
          </span>
          <h2 className="text-3xl sm:text-5xl font-black text-slate-950 tracking-tight">
            {language === "mr" ? `नमस्कार, ${patientName}` : language === "hi" ? `नमस्ते, ${patientName}` : language === "ta" ? `வணக்கம், ${patientName}` : `Hello, ${patientName}`}
          </h2>
        </div>
        <div className="flex items-center gap-3">
          <ReadAloudButton
            getText={() =>
              `${patientName}. ${
                nextDose
                  ? `${t("your_medicine_now")}: ${nextDose.brand_name || nextDose.medicine_name}, ${nextDose.strength}.`
                  : tr("No medicine is scheduled yet.", "अभी कोई दवा निर्धारित नहीं है।", "अद्याप औषध ठरवलेले नाही.")
              }`
            }
          />
          <div className="w-16 h-16 rounded-2xl bg-amber-100 flex items-center justify-center text-amber-900 shrink-0">
            <Sun className="w-10 h-10 text-amber-600 stroke-[2.5]" />
          </div>
        </div>
      </div>

      {/* WHAT DO I TAKE NOW? - The Primary Focus Card */}
      <div className="bg-white rounded-3xl p-6 sm:p-10 border-4 border-teal-600 shadow-2xl relative overflow-hidden">
        <div className="inline-flex items-center space-x-2 px-4 py-1.5 rounded-full bg-teal-800 text-white text-base sm:text-lg font-black mb-6">
          <Sparkles className="w-5 h-5 text-teal-300" />
          <span>{t("your_medicine_now")}</span>
        </div>

        {loading ? (
          <div className="py-12 text-center text-slate-500 text-2xl font-bold">
            {t("common.loading")}
          </div>
        ) : nextDose ? (
          <div className="space-y-6">
            <div>
              {/* 1. BRAND / TABLET NAME FIRST */}
              <h3 className="text-4xl sm:text-6xl font-black text-slate-950 tracking-tight">
                {nextDose.brand_name || nextDose.medicine_name}
              </h3>
              {/* 2. GENERIC NAME SECOND */}
              <p className="text-xl sm:text-2xl font-bold text-slate-600 mt-1">
                {nextDose.generic_name || nextDose.medicine_name}
              </p>
              <div className="flex flex-wrap items-center gap-3 mt-3">
                <span className="text-2xl sm:text-3xl font-black text-teal-800 bg-teal-50 px-4 py-1.5 rounded-2xl border-2 border-teal-300">
                  {nextDose.strength}
                </span>
                <span className="text-xl sm:text-2xl font-extrabold text-slate-700 bg-slate-100 px-4 py-1.5 rounded-2xl border-2 border-slate-200">
                  {t(`instruction_${nextDose.meal_relation}`)}
                </span>
                <span className="text-lg sm:text-xl font-bold text-amber-900 bg-amber-50 px-3 py-1.5 rounded-2xl border border-amber-200">
                  {nextDose.time_of_day === "morning" ? `☀️ ${t("morning")}` : `🌙 ${t("night")}`}
                </span>
              </div>
            </div>

            {/* 3 Primary Senior Actions */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-4">
              {/* Action 1: Hear Instructions */}
              <button
                onClick={handleHearInstructions}
                className="w-full min-h-[72px] sm:min-h-[84px] rounded-2xl bg-sky-700 hover:bg-sky-800 text-white flex items-center justify-center space-x-3 text-xl sm:text-2xl font-black shadow-lg border-2 border-sky-900 transition active:scale-95"
              >
                <Volume2 className="w-8 h-8 sm:w-9 sm:h-9" />
                <span>{t("hear_instructions")}</span>
              </button>

              {/* Action 2: I Took It */}
              <button
                onClick={handleTakeDose}
                className="w-full min-h-[72px] sm:min-h-[84px] rounded-2xl bg-emerald-600 hover:bg-emerald-700 text-white flex items-center justify-center space-x-3 text-xl sm:text-2xl font-black shadow-xl shadow-emerald-600/30 border-2 border-emerald-800 transition active:scale-95"
              >
                <Check className="w-8 h-8 sm:w-9 sm:h-9 stroke-[3]" />
                <span>{t("take_now")}</span>
              </button>
            </div>

            {/* Action 3: Talk to MediGuard */}
            <div className="pt-2">
              <button
                onClick={onOpenVoice}
                className="w-full min-h-[64px] rounded-2xl bg-slate-900 hover:bg-black text-white flex items-center justify-center space-x-3 text-lg sm:text-xl font-black shadow-md border-2 border-slate-950 transition active:scale-95"
              >
                <Mic className="w-7 h-7 text-teal-400 animate-pulse" />
                <span>{t("talk_to_assistant")}</span>
              </button>
            </div>
          </div>
        ) : (
          <div className="text-center py-10 space-y-4">
            <CheckCircle2 className="w-16 h-16 text-emerald-600 mx-auto" />
            <h3 className="text-2xl sm:text-3xl font-black text-slate-900">
              {tr("No medication plan yet. Upload a prescription to get started.", "अभी कोई दवा योजना नहीं है। शुरू करने के लिए प्रिस्क्रिप्शन अपलोड करें।", "अद्याप औषध योजना नाही. सुरुवात करण्यासाठी प्रिस्क्रिप्शन अपलोड करा.")}
            </h3>
            <button
              onClick={() => setActiveTab?.("scanner")}
              className="mt-4 px-6 py-3 bg-teal-800 text-white rounded-2xl text-lg font-black"
            >
              {tr("Upload prescription", "प्रिस्क्रिप्शन अपलोड करें", "प्रिस्क्रिप्शन अपलोड करा")}
            </button>
          </div>
        )}
      </div>

      {/* Today's Schedule Overview */}
      <div className="bg-white rounded-3xl p-6 sm:p-8 border-2 border-slate-200 shadow-sm space-y-6">
        <h3 className="text-2xl sm:text-3xl font-black text-slate-950 flex items-center space-x-2">
          <span>{t("today_medication")}</span>
        </h3>

        <div className="space-y-4">
          {/* Morning Doses */}
          <div className="bg-amber-50/60 rounded-2xl p-5 border-2 border-amber-200">
            <div className="flex items-center justify-between mb-3">
              <span className="font-black text-xl text-amber-950 flex items-center">
                <Sun className="w-6 h-6 mr-2 text-amber-600" />
                {t("morning")} (08:30)
              </span>
              <span className="text-xs font-bold uppercase tracking-wider text-slate-500">
                {schedule?.morning?.length || 0} {t("dashboard.scheduled_count")}
              </span>
            </div>

            <div className="space-y-2">
              {schedule?.morning?.map((m) => (
                <div
                  key={m.id}
                  className="bg-white rounded-xl p-3.5 border border-slate-200 flex items-center justify-between"
                >
                  <div>
                    <span className="text-lg font-black text-slate-950 block">{m.brand_name || m.medicine_name}</span>
                    <span className="text-sm font-bold text-slate-600">{m.generic_name || m.medicine_name}</span>
                    <span className="ml-2 text-sm font-bold text-teal-700 bg-teal-50 px-2 py-0.5 rounded">
                      {m.strength}
                    </span>
                    <span className="ml-2 text-xs font-semibold text-slate-500">
                      ({t(`instruction_${m.meal_relation}`)})
                    </span>
                  </div>
                  <span
                    className={`px-3 py-1 rounded-full text-xs font-black ${
                      m.status === "TAKEN"
                        ? "bg-emerald-100 text-emerald-900 border border-emerald-300"
                        : "bg-amber-100 text-amber-900"
                    }`}
                  >
                    {m.status === "TAKEN" ? "✓ " + t("status_taken") : t("status_pending")}
                  </span>
                </div>
              ))}
            </div>
          </div>

          {/* Night Doses */}
          <div className="bg-indigo-50/60 rounded-2xl p-5 border-2 border-indigo-200">
            <div className="flex items-center justify-between mb-3">
              <span className="font-black text-xl text-indigo-950 flex items-center">
                <Moon className="w-6 h-6 mr-2 text-indigo-600" />
                {t("night")} (20:30)
              </span>
              <span className="text-xs font-bold uppercase tracking-wider text-slate-500">
                {schedule?.night?.length || 0} {t("dashboard.scheduled_count")}
              </span>
            </div>

            <div className="space-y-2">
              {schedule?.night?.map((m) => (
                <div
                  key={m.id}
                  className="bg-white rounded-xl p-3.5 border border-slate-200 flex items-center justify-between"
                >
                  <div>
                    <span className="text-lg font-black text-slate-950 block">{m.brand_name || m.medicine_name}</span>
                    <span className="text-sm font-bold text-slate-600">{m.generic_name || m.medicine_name}</span>
                    <span className="ml-2 text-sm font-bold text-teal-700 bg-teal-50 px-2 py-0.5 rounded">
                      {m.strength}
                    </span>
                    <span className="ml-2 text-xs font-semibold text-slate-500">
                      ({t(`instruction_${m.meal_relation}`)})
                    </span>
                  </div>
                  <span
                    className={`px-3 py-1 rounded-full text-xs font-black ${
                      m.status === "TAKEN"
                        ? "bg-emerald-100 text-emerald-900 border border-emerald-300"
                        : m.status === "MISSED"
                        ? "bg-rose-100 text-rose-900 border border-rose-300"
                        : "bg-amber-100 text-amber-900 border border-amber-300"
                    }`}
                  >
                    {m.status === "TAKEN"
                      ? "✓ " + t("status_taken")
                      : m.status === "MISSED"
                      ? "⚠ " + t("status_missed")
                      : t("status_pending")}
                  </span>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

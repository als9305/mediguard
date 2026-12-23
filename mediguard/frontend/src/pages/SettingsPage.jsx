import React, { useState, useEffect } from "react";
import { Settings, Bell, Globe, Eye, Clock, Volume2, CheckCircle, Save, ShieldAlert } from "lucide-react";
import { api } from "../services/api";
import { useLanguage } from "../context/LanguageContext";

export function SettingsPage({ seniorMode, setSeniorMode, user }) {
  const { language, setLanguage, t, tr } = useLanguage();
  const [prefs, setPrefs] = useState({
    quiet_hours_start: "22:00",
    quiet_hours_end: "07:00",
    escalation_delay_minutes: 30,
    enable_voice_reminders: true,
    enable_caregiver_escalation: true,
    meal_times: {
      breakfast: "08:00",
      lunch: "13:00",
      dinner: "20:00",
    }
  });
  const [saved, setSaved] = useState(false);

  useEffect(() => {
    const stored = localStorage.getItem("mediguard_prefs");
    if (stored) {
      try {
        setPrefs((prev) => ({ ...prev, ...JSON.parse(stored) }));
      } catch {
        // ignore invalid json
      }
    }
  }, []);

  async function handleSave(e) {
    e.preventDefault();
    localStorage.setItem("mediguard_prefs", JSON.stringify(prefs));
    try {
      await api.updateLanguage(language, seniorMode);
    } catch {
      // fallback to local persistence
    }
    setSaved(true);
    setTimeout(() => setSaved(false), 3000);
  }

  return (
    <div className="w-full max-w-[1440px] mx-auto px-4 sm:px-6 lg:px-8 py-6 space-y-6">
      <div className="bg-white rounded-2xl border border-slate-200 p-6 shadow-sm flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-slate-900 flex items-center gap-2">
            <Settings className="text-teal-600" size={24} /> {t("settings.title")}
          </h1>
          <p className="text-sm text-slate-500 mt-1">
            {t("settings.subtitle")}
          </p>
        </div>
        {saved && (
          <div className="inline-flex items-center gap-2 px-3.5 py-2 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-700 text-xs font-semibold">
            <CheckCircle size={16} /> {t("settings.savedSuccess")}
          </div>
        )}
      </div>

      <form onSubmit={handleSave} className="space-y-6">
        {/* Accessibility & Senior Mode */}
        <div className="bg-white rounded-2xl border border-slate-200 p-6 shadow-sm space-y-4">
          <h2 className="text-base font-bold text-slate-800 flex items-center gap-2">
            <Eye size={18} className="text-teal-600" /> {t("settings.accessibility")}
          </h2>

          <div className="flex items-center justify-between p-4 rounded-xl bg-slate-50 border border-slate-200">
            <div>
              <p className="font-semibold text-slate-800 text-sm">{t("settings.seniorMode")}</p>
              <p className="text-xs text-slate-500 mt-0.5">
                {t("settings.seniorModeDesc")}
              </p>
            </div>
            <button
              type="button"
              onClick={() => setSeniorMode(!seniorMode)}
              className={`px-4 py-2 rounded-xl font-bold text-xs transition ${
                seniorMode
                  ? "bg-amber-500 text-slate-950 shadow"
                  : "bg-slate-200 text-slate-700 hover:bg-slate-300"
              }`}
            >
              {seniorMode ? t("common.enabled") : t("common.disabled")}
            </button>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-2">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1.5 flex items-center gap-1.5">
                <Globe size={14} className="text-teal-600" /> {t("settings.languagePreference")}
              </label>
              <select
                value={language}
                onChange={(e) => setLanguage(e.target.value)}
                className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm focus:ring-2 focus:ring-teal-500 outline-none"
              >
                <option value="en">English (Default)</option>
                <option value="hi">हिन्दी (Hindi)</option>
                <option value="mr">मराठी (Marathi)</option>
              </select>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1.5 flex items-center gap-1.5">
                <Volume2 size={14} className="text-teal-600" /> {tr("Spoken Voice Reminders (TTS)", "बोलकर वॉयस रिमाइंडर (TTS)", "आवाजातील आठवणी (TTS)")}
              </label>
              <select
                value={prefs.enable_voice_reminders ? "yes" : "no"}
                onChange={(e) => setPrefs({ ...prefs, enable_voice_reminders: e.target.value === "yes" })}
                className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm focus:ring-2 focus:ring-teal-500 outline-none"
              >
                <option value="yes">{tr("Enabled — Read reminders aloud", "सक्षम — रिमाइंडर ज़ोर से पढ़ें", "सक्षम — आठवणी मोठ्याने वाचा")}</option>
                <option value="no">{tr("Muted — Visual notifications only", "म्यूट — केवल दृश्य सूचनाएं", "म्यूट — फक्त दृश्य सूचना")}</option>
              </select>
            </div>
          </div>
        </div>

        {/* Meal Anchor Times */}
        <div className="bg-white rounded-2xl border border-slate-200 p-6 shadow-sm space-y-4">
          <div>
            <h2 className="text-base font-bold text-slate-800 flex items-center gap-2">
              <Clock size={18} className="text-teal-600" /> {tr("Daily Meal Anchor Times", "दैनिक भोजन समय", "दैनिक जेवणाच्या वेळा")}
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              {tr(
                "Used by the Personalized Schedule Generator to align 'Before Food' and 'After Food' medications.",
                "'भोजन से पहले' और 'भोजन के बाद' की दवाओं को संरेखित करने के लिए उपयोग किया जाता है।",
                "'जेवणापूर्वी' आणि 'जेवणानंतर' औषधे जुळवण्यासाठी वापरले जाते."
              )}
            </p>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div>
              <label className="block text-xs font-semibold text-slate-600 mb-1">
                {tr("Breakfast Time", "नाश्ते का समय", "नाश्त्याची वेळ")}
              </label>
              <input
                type="time"
                value={prefs.meal_times.breakfast}
                onChange={(e) =>
                  setPrefs({
                    ...prefs,
                    meal_times: { ...prefs.meal_times, breakfast: e.target.value },
                  })
                }
                className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-600 mb-1">
                {tr("Lunch Time", "दोपहर के भोजन का समय", "दुपारच्या जेवणाची वेळ")}
              </label>
              <input
                type="time"
                value={prefs.meal_times.lunch}
                onChange={(e) =>
                  setPrefs({
                    ...prefs,
                    meal_times: { ...prefs.meal_times, lunch: e.target.value },
                  })
                }
                className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-600 mb-1">
                {tr("Dinner Time", "रात के खाने का समय", "रात्रीच्या जेवणाची वेळ")}
              </label>
              <input
                type="time"
                value={prefs.meal_times.dinner}
                onChange={(e) =>
                  setPrefs({
                    ...prefs,
                    meal_times: { ...prefs.meal_times, dinner: e.target.value },
                  })
                }
                className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
              />
            </div>
          </div>
        </div>

        {/* Notification & Caregiver Escalation */}
        <div className="bg-white rounded-2xl border border-slate-200 p-6 shadow-sm space-y-4">
          <h2 className="text-base font-bold text-slate-800 flex items-center gap-2">
            <Bell size={18} className="text-teal-600" /> {t("settings.notifications")}
          </h2>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div>
              <label className="block text-xs font-semibold text-slate-600 mb-1">
                {tr("Quiet Hours Start", "शांत घंटे शुरू", "शांत तास सुरू")}
              </label>
              <input
                type="time"
                value={prefs.quiet_hours_start}
                onChange={(e) => setPrefs({ ...prefs, quiet_hours_start: e.target.value })}
                className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-600 mb-1">
                {tr("Quiet Hours End", "शांत घंटे समाप्त", "शांत तास समाप्त")}
              </label>
              <input
                type="time"
                value={prefs.quiet_hours_end}
                onChange={(e) => setPrefs({ ...prefs, quiet_hours_end: e.target.value })}
                className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-600 mb-1">
                {tr("Escalation Delay (Minutes)", "एस्केलेशन देरी (मिनट)", "एस्केलेशन विलंब (मिनिटे)")}
              </label>
              <select
                value={prefs.escalation_delay_minutes}
                onChange={(e) => setPrefs({ ...prefs, escalation_delay_minutes: Number(e.target.value) })}
                className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
              >
                <option value={15}>15 {t("schedule.minutes")}</option>
                <option value={30}>30 {t("schedule.minutes")}</option>
                <option value={60}>60 {t("schedule.minutes")}</option>
              </select>
            </div>
          </div>

          <div className="p-3.5 rounded-xl bg-amber-50 border border-amber-200 flex items-start gap-2.5 text-xs text-amber-900">
            <ShieldAlert size={16} className="text-amber-600 shrink-0 mt-0.5" />
            <span>
              {tr(
                "Critical safety alerts (contraindications, severe symptoms, or consecutive missed high-priority doses) bypass Quiet Hours to ensure patient safety.",
                "रोगी की सुरक्षा सुनिश्चित करने के लिए गंभीर सुरक्षा अलर्ट शांत घंटों को बायपास करते हैं।",
                "रुग्णाची सुरक्षितता सुनिश्चित करण्यासाठी गंभीर सुरक्षा इशारे शांत तासांना बायपास करतात."
              )}
            </span>
          </div>
        </div>

        <div className="flex justify-end">
          <button
            type="submit"
            className="inline-flex items-center gap-2 px-6 py-3 rounded-xl bg-teal-600 hover:bg-teal-700 text-white font-semibold text-sm shadow transition"
          >
            <Save size={16} /> {t("settings.savePreferences")}
          </button>
        </div>
      </form>
    </div>
  );
}

export default SettingsPage;


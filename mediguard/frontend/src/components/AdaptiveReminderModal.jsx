import React, { useState, useEffect } from "react";
import { api } from "../services/api";
import { useLanguage } from "../context/LanguageContext";
import { useDemo } from "../context/DemoContext";
import { speechService } from "../services/speech";
import {
  Clock,
  Sparkles,
  CheckCircle2,
  AlertTriangle,
  X,
  Volume2,
  Sliders,
  Bell
} from "lucide-react";

export const AdaptiveReminderModal = ({ isOpen, onClose }) => {
  const { language, t } = useLanguage();
  const { refreshKey, triggerRefresh } = useDemo();

  const [intelligence, setIntelligence] = useState(null);
  const [preferredTime, setPreferredTime] = useState("20:00");
  const [gracePeriod, setGracePeriod] = useState(30);
  const [notificationSound, setNotificationSound] = useState("gentle_chime");
  const [saving, setSaving] = useState(false);
  const [saveSuccess, setSaveSuccess] = useState(false);

  useEffect(() => {
    if (isOpen) {
      loadIntelligence();
    }
  }, [isOpen, refreshKey]);

  const loadIntelligence = async () => {
    try {
      const data = await api.getReminderIntelligence();
      setIntelligence(data);
      if (data.preferred_time) setPreferredTime(data.preferred_time);
      if (data.grace_period_minutes) setGracePeriod(data.grace_period_minutes);
    } catch (e) {
      console.error("Failed to load reminder intelligence", e);
    }
  };

  if (!isOpen) return null;

  const handleSave = async (e) => {
    e.preventDefault();
    setSaving(true);
    try {
      await api.saveReminderPreferences({
        preferred_evening_time: preferredTime,
        grace_period_minutes: parseInt(gracePeriod, 10),
        notification_sound: notificationSound
      });
      setSaveSuccess(true);
      triggerRefresh();
      setTimeout(() => {
        setSaveSuccess(false);
        onClose();
      }, 1500);
    } catch (e) {
      console.error(e);
    } finally {
      setSaving(false);
    }
  };

  const handleReadAloud = () => {
    if (!intelligence) return;
    const morning = intelligence.morning_adherence;
    const evening = intelligence.evening_adherence;
    const text = language === "mr"
      ? `तुमचे सकाळचे औषध पालन ${morning} टक्के आणि संध्याकाळचे ${evening} टक्के आहे. ${intelligence.recommended_action}`
      : language === "hi"
      ? `आपका सुबह का दवा पालन ${morning} प्रतिशत और शाम का ${evening} प्रतिशत है। ${intelligence.recommended_action}`
      : `Your morning adherence is ${morning} percent and evening adherence is ${evening} percent. ${intelligence.recommended_action}`;
    speechService.speak(text, language);
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm animate-fadeIn">
      <div className="bg-white rounded-3xl max-w-lg w-full p-6 sm:p-8 shadow-2xl border border-slate-200 flex flex-col space-y-6">
        {/* Header */}
        <div className="flex items-center justify-between pb-4 border-b border-slate-100">
          <div className="flex items-center space-x-3">
            <div className="w-10 h-10 rounded-2xl bg-teal-50 text-teal-700 flex items-center justify-center font-bold">
              <Clock className="w-6 h-6 text-teal-600" />
            </div>
            <div>
              <h3 className="text-xl font-black text-slate-900">{t("adaptive_reminders_title")}</h3>
              <p className="text-xs text-slate-500 font-medium">Personalized schedule optimization</p>
            </div>
          </div>
          <button onClick={onClose} className="p-1.5 text-slate-400 hover:text-slate-600 rounded-full hover:bg-slate-100 transition">
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Adherence Period Comparison */}
        {intelligence && (
          <div className="grid grid-cols-2 gap-3">
            <div className="bg-amber-50/60 border border-amber-200 rounded-2xl p-4 text-center">
              <span className="text-xs font-bold text-amber-800 uppercase block mb-1">
                {t("morning_adherence")}
              </span>
              <span className="text-3xl font-black text-amber-950">
                {intelligence.morning_adherence}%
              </span>
              <span className="text-[11px] text-emerald-700 font-semibold block mt-1">
                Consistent
              </span>
            </div>

            <div className="bg-indigo-50/60 border border-indigo-200 rounded-2xl p-4 text-center">
              <span className="text-xs font-bold text-indigo-800 uppercase block mb-1">
                {t("evening_adherence")}
              </span>
              <span className="text-3xl font-black text-indigo-950">
                {intelligence.evening_adherence}%
              </span>
              <span className={`text-[11px] font-semibold block mt-1 ${
                intelligence.evening_lapse_pattern ? "text-rose-600 font-bold" : "text-slate-600"
              }`}>
                {intelligence.evening_lapse_pattern ? "Lapse Detected" : "Normal"}
              </span>
            </div>
          </div>
        )}

        {/* Pattern Banner */}
        {intelligence?.evening_lapse_pattern && (
          <div className="bg-rose-50 border-2 border-rose-200 rounded-2xl p-4 space-y-2">
            <div className="flex items-center space-x-2 text-rose-800 font-extrabold text-xs sm:text-sm">
              <AlertTriangle className="w-4 h-4 text-rose-600 shrink-0" />
              <span>{t("pattern_warning_evening")}</span>
            </div>
            <p className="text-xs text-rose-900/90 leading-relaxed font-medium">
              {intelligence.recommended_action}
            </p>
            <button
              onClick={handleReadAloud}
              className="text-xs font-bold text-rose-800 hover:text-rose-950 flex items-center space-x-1 pt-1 underline"
            >
              <Volume2 className="w-3.5 h-3.5" />
              <span>Hear recommendation</span>
            </button>
          </div>
        )}

        {/* Preferences Form */}
        <form onSubmit={handleSave} className="space-y-4 text-xs font-semibold text-slate-700">
          <div>
            <label className="block mb-1 text-slate-800 font-bold">{t("preferred_time")}</label>
            <input
              type="time"
              value={preferredTime}
              onChange={(e) => setPreferredTime(e.target.value)}
              className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm font-semibold focus:outline-none focus:ring-2 focus:ring-teal-500"
            />
            <p className="text-[11px] text-slate-500 mt-1">
              Shifting from 20:30 to 20:00 (with dinner) reduces bedtime forgetting by 40%.
            </p>
          </div>

          <div>
            <label className="block mb-1 text-slate-800 font-bold">{t("grace_period")}</label>
            <select
              value={gracePeriod}
              onChange={(e) => setGracePeriod(e.target.value)}
              className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm font-semibold focus:outline-none focus:ring-2 focus:ring-teal-500"
            >
              <option value="15">15 minutes (Strict)</option>
              <option value="30">30 minutes (Standard)</option>
              <option value="45">45 minutes (Relaxed)</option>
              <option value="60">60 minutes (Extended)</option>
            </select>
          </div>

          <div>
            <label className="block mb-1 text-slate-800 font-bold">Chime Sound</label>
            <select
              value={notificationSound}
              onChange={(e) => setNotificationSound(e.target.value)}
              className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm font-semibold focus:outline-none focus:ring-2 focus:ring-teal-500"
            >
              <option value="gentle_chime">Gentle Temple Bell (Senior Friendly)</option>
              <option value="voice_chime">Spoken Voice Reminder</option>
              <option value="subtle_ping">Subtle Soft Ping</option>
            </select>
          </div>

          {saveSuccess && (
            <div className="bg-emerald-50 text-emerald-800 border border-emerald-300 p-3 rounded-xl text-xs font-bold flex items-center space-x-2">
              <CheckCircle2 className="w-4 h-4 text-emerald-600" />
              <span>Reminder preferences saved successfully!</span>
            </div>
          )}

          <div className="pt-2 flex justify-end space-x-3">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2.5 rounded-xl text-slate-600 font-bold hover:bg-slate-100 transition"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={saving}
              className="px-5 py-2.5 rounded-xl bg-teal-700 hover:bg-teal-800 text-white font-extrabold shadow-md transition active:scale-95 disabled:opacity-50"
            >
              {saving ? "Saving..." : "Save Preferences"}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};

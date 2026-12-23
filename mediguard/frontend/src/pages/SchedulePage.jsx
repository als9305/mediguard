import React, { useState, useEffect } from "react";
import { api } from "../services/api";
import { useLanguage } from "../context/LanguageContext";
import { useDemo } from "../context/DemoContext";
import { speechService } from "../services/speech";
import {
  Clock,
  Sun,
  Sunset,
  Moon,
  CheckCircle2,
  Volume2,
  Check
} from "lucide-react";
import { ReadAloudButton } from "../components/ReadAloudButton";

export const SchedulePage = () => {
  const { language, t, tr, formatDate } = useLanguage();
  const { refreshKey, triggerRefresh } = useDemo();

  const [schedule, setSchedule] = useState(null);
  const [toast, setToast] = useState("");

  const loadSchedule = async () => {
    try {
      const data = await api.getTodaySchedule();
      setSchedule(data);
    } catch (e) {
      console.error("Failed to load schedule:", e);
    }
  };

  useEffect(() => {
    loadSchedule();
  }, [refreshKey]);

  const notify = (msg) => {
    setToast(msg);
    setTimeout(() => setToast(""), 3500);
  };

  const handleTake = async (doseId, name) => {
    try {
      await api.takeDose(doseId, "patient");
      notify(
        tr(
          `✓ Recorded ${name} as TAKEN.`,
          `✓ ${name} को 'ली गई' के रूप में दर्ज किया गया।`,
          `✓ ${name} 'घेतले' म्हणून नोंदवले गेले.`
        )
      );
      triggerRefresh();
    } catch (e) {
      notify(e.message);
    }
  };

  const handleAcknowledge = async (doseId, name) => {
    try {
      await api.acknowledgeDose(doseId);
      notify(
        tr(
          `✓ Reminder acknowledged for ${name}.`,
          `✓ ${name} के लिए रिमाइंडर स्वीकार किया गया।`,
          `✓ ${name} साठी आठवण स्वीकारली गेली.`
        )
      );
      triggerRefresh();
    } catch (e) {
      notify(e.message);
    }
  };

  const handleSnooze = async (doseId, name) => {
    try {
      await api.snoozeDose(doseId, 15);
      notify(
        tr(
          `⏰ Snoozed ${name} for 15 minutes.`,
          `⏰ ${name} को 15 मिनट के लिए स्नूज़ किया गया।`,
          `⏰ ${name} 15 मिनिटांसाठी पुढे ढकलले.`
        )
      );
      triggerRefresh();
    } catch (e) {
      notify(e.message);
    }
  };

  const handleMiss = async (doseId, name) => {
    try {
      await api.missDose(doseId);
      notify(
        tr(
          `Marked ${name} as MISSED.`,
          `${name} को 'छूट गई' के रूप में चिह्नित किया गया।`,
          `${name} 'चुकले' म्हणून चिन्हांकित केले.`
        )
      );
      triggerRefresh();
    } catch (e) {
      notify(e.message);
    }
  };

  const handleHear = (dose) => {
    const meal = t(`instruction_${dose.meal_relation}`) || "after meal";
    const medTitle = dose.brand_name || dose.medicine_name;
    const text =
      language === "mr"
        ? `तुमचे औषध ${medTitle} ${dose.strength} हे ${meal} घ्यायचे आहे.`
        : language === "hi"
        ? `आपकी दवा ${medTitle} ${dose.strength} ${meal} लेनी है।`
        : `Your medicine ${medTitle} ${dose.strength} should be taken ${meal}.`;
    speechService.speak(text, language);
  };

  const renderDoseCard = (dose) => {
    const isTaken = dose.status === "TAKEN";
    const isMissed = dose.status === "MISSED";
    const isSnoozed = dose.status === "SNOOZED";
    const isAck = dose.status === "PATIENT_ACKNOWLEDGED";

    return (
      <div
        key={dose.id}
        className={`bg-white rounded-2xl p-5 border transition-all shadow-xs flex flex-col justify-between ${
          isTaken
            ? "border-emerald-200 bg-emerald-50/20"
            : isMissed
            ? "border-rose-200 bg-rose-50/20"
            : "border-slate-200"
        }`}
      >
        <div>
          <div className="flex items-start justify-between">
            <div>
              {/* 1. BRAND NAME FIRST */}
              <h4 className="font-extrabold text-slate-900 text-lg">
                {dose.brand_name || dose.medicine_name}
              </h4>
              {/* 2. GENERIC NAME + 3. STRENGTH SECOND */}
              <p className="text-xs font-bold text-teal-700">
                {dose.generic_name || dose.medicine_name} • {dose.strength}
              </p>
              <p className="text-xs text-slate-500 font-medium mt-0.5">
                {t(`instruction_${dose.meal_relation}`) || t(dose.meal_relation)}
              </p>
            </div>

            <span
              className={`px-3 py-1 rounded-full text-xs font-black uppercase tracking-wider ${
                isTaken
                  ? "bg-emerald-100 text-emerald-800 border border-emerald-300"
                  : isMissed
                  ? "bg-rose-100 text-rose-800 border border-rose-300"
                  : isSnoozed
                  ? "bg-indigo-100 text-indigo-800 border border-indigo-300"
                  : isAck
                  ? "bg-sky-100 text-sky-800 border border-sky-300"
                  : "bg-amber-100 text-amber-800 border border-amber-300"
              }`}
            >
              {isTaken
                ? `✓ ${t("schedule.taken_badge")}`
                : isMissed
                ? `✕ ${t("schedule.missed_badge")}`
                : isSnoozed
                ? `⏰ ${t("schedule.snoozed_badge")}`
                : isAck
                ? t("schedule.acknowledged_badge")
                : t("schedule.pending_badge")}
            </span>
          </div>

          {dose.purpose && (
            <p className="text-xs text-slate-600 bg-slate-50 p-2 rounded-xl mt-3 border border-slate-100 italic">
              {dose.purpose}
            </p>
          )}

          {dose.taken_at && (
            <p className="text-[11px] text-emerald-700 font-bold mt-2">
              {t("schedule.taken_at")}: {dose.taken_at}
            </p>
          )}
        </div>

        {/* Action Controls */}
        <div className="flex flex-wrap items-center gap-2 mt-4 pt-3 border-t border-slate-100">
          {!isTaken && (
            <button
              onClick={() => handleTake(dose.id, dose.brand_name || dose.medicine_name)}
              className="flex items-center space-x-1 px-3.5 py-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-xs shadow-xs transition active:scale-95 cursor-pointer"
            >
              <Check className="w-3.5 h-3.5 stroke-[3]" />
              <span>{t("schedule.mark_as_taken")}</span>
            </button>
          )}

          {!isTaken && !isAck && (
            <button
              onClick={() => handleAcknowledge(dose.id, dose.brand_name || dose.medicine_name)}
              className="px-2.5 py-1.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 font-semibold text-xs transition active:scale-95 cursor-pointer"
            >
              {t("schedule.acknowledge")}
            </button>
          )}

          {!isTaken && (
            <button
              onClick={() => handleSnooze(dose.id, dose.brand_name || dose.medicine_name)}
              className="px-2.5 py-1.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 font-semibold text-xs transition active:scale-95 cursor-pointer"
            >
              {t("schedule.snooze_15m")}
            </button>
          )}

          {!isTaken && !isMissed && (
            <button
              onClick={() => handleMiss(dose.id, dose.brand_name || dose.medicine_name)}
              className="px-2.5 py-1.5 rounded-xl bg-rose-50 hover:bg-rose-100 text-rose-700 font-semibold text-xs transition active:scale-95 cursor-pointer"
            >
              {t("schedule.mark_missed")}
            </button>
          )}

          <button
            onClick={() => handleHear(dose)}
            className="p-1.5 rounded-xl text-slate-500 hover:text-teal-700 hover:bg-teal-50 ml-auto transition cursor-pointer"
            title={t("dashboard.hear_instructions")}
          >
            <Volume2 className="w-4 h-4" />
          </button>
        </div>
      </div>
    );
  };

  return (
    <div className="w-full max-w-[1440px] mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-8 animate-fadeIn">
      {/* Toast */}
      {toast && (
        <div className="fixed bottom-6 right-6 z-50 bg-slate-900 text-white px-5 py-3 rounded-2xl shadow-xl font-bold text-sm flex items-center space-x-2 border border-slate-700 animate-slideUp">
          <CheckCircle2 className="w-5 h-5 text-emerald-400" />
          <span>{toast}</span>
        </div>
      )}

      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-2 border-b border-slate-200">
        <div>
          <h1 className="text-2xl sm:text-3xl font-extrabold text-slate-900 tracking-tight flex items-center">
            <Clock className="w-7 h-7 text-teal-600 mr-2" />
            {t("schedule.title")}
          </h1>
          <p className="text-sm text-slate-600 mt-1 font-medium">
            {t("schedule.subtitle", { date: schedule?.date ? formatDate(schedule.date) : t("common.today") })}
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2.5">
          <ReadAloudButton
            getText={() => {
              const allDoses = [
                ...(schedule?.morning || []),
                ...(schedule?.afternoon || []),
                ...(schedule?.night || []),
              ];
              return `${t("schedule.title")}. ${t("schedule.doses_taken_badge", {
                taken: schedule?.taken_doses || 0,
                total: schedule?.total_doses || 0,
              })}. ${allDoses
                .map(
                  (d) =>
                    `${d.brand_name || d.medicine_name} ${d.strength || ""}, ${d.scheduled_time || ""}, ${t(
                      `status.${(d.status || "pending").toLowerCase()}`
                    )}`
                )
                .join(". ")}`;
            }}
          />
          <span className="text-xs font-bold text-teal-800 bg-teal-50 px-3 py-1.5 rounded-xl border border-teal-200">
            {t("schedule.doses_taken_badge", {
              taken: schedule?.taken_doses || 0,
              total: schedule?.total_doses || 0
            })}
          </span>
        </div>
      </div>

      {/* Slots */}
      <div className="space-y-6">
        {/* Morning Slot */}
        <section className="bg-slate-50/80 rounded-3xl p-6 border border-slate-200 space-y-4">
          <div className="flex items-center justify-between">
            <div className="flex items-center space-x-2">
              <Sun className="w-5 h-5 text-amber-600" />
              <h3 className="font-extrabold text-slate-900 text-lg">{t("schedule.morning_slot_title")}</h3>
            </div>
            <span className="text-xs font-bold text-slate-500">
              {schedule?.morning?.length || 0} {t("dashboard.scheduled_count")}
            </span>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {schedule?.morning?.map(renderDoseCard)}
            {(!schedule?.morning || schedule.morning.length === 0) && (
              <p className="text-xs text-slate-400 py-3">{t("schedule.no_morning")}</p>
            )}
          </div>
        </section>

        {/* Afternoon Slot */}
        <section className="bg-slate-50/80 rounded-3xl p-6 border border-slate-200 space-y-4">
          <div className="flex items-center justify-between">
            <div className="flex items-center space-x-2">
              <Sunset className="w-5 h-5 text-sky-600" />
              <h3 className="font-extrabold text-slate-900 text-lg">{t("schedule.afternoon_slot_title")}</h3>
            </div>
            <span className="text-xs font-bold text-slate-500">
              {schedule?.afternoon?.length || 0} {t("dashboard.scheduled_count")}
            </span>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {schedule?.afternoon?.map(renderDoseCard)}
            {(!schedule?.afternoon || schedule.afternoon.length === 0) && (
              <p className="text-xs text-slate-400 py-3">{t("schedule.no_afternoon")}</p>
            )}
          </div>
        </section>

        {/* Night Slot */}
        <section className="bg-slate-50/80 rounded-3xl p-6 border border-slate-200 space-y-4">
          <div className="flex items-center justify-between">
            <div className="flex items-center space-x-2">
              <Moon className="w-5 h-5 text-indigo-600" />
              <h3 className="font-extrabold text-slate-900 text-lg">{t("schedule.night_slot_title")}</h3>
            </div>
            <span className="text-xs font-bold text-slate-500">
              {schedule?.night?.length || 0} {t("dashboard.scheduled_count")}
            </span>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {schedule?.night?.map(renderDoseCard)}
            {(!schedule?.night || schedule.night.length === 0) && (
              <p className="text-xs text-slate-400 py-3">{t("schedule.no_night")}</p>
            )}
          </div>
        </section>
      </div>
    </div>
  );
};

import React, { useState, useEffect } from "react";
import { api } from "../services/api";
import { useLanguage } from "../context/LanguageContext";
import { useDemo } from "../context/DemoContext";
import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  ResponsiveContainer,
  CartesianGrid,
  Cell
} from "recharts";
import {
  Sun,
  Calendar,
  Sparkles,
  Award,
  BellRing,
  FileSpreadsheet
} from "lucide-react";
import { ReadAloudButton } from "../components/ReadAloudButton";

export const AdherencePage = ({ onNavigate }) => {
  const { language, t, tr } = useLanguage();
  const { refreshKey, simulate } = useDemo();

  const [stats, setStats] = useState(null);
  const hasHistory = (stats?.expected_doses || 0) > 0;

  const loadAdherence = async () => {
    try {
      const data = await api.getAdherence();
      setStats(data);
    } catch (e) {
      console.error(e);
    }
  };

  useEffect(() => {
    loadAdherence();
  }, [refreshKey]);

  return (
    <div className="w-full max-w-[1440px] mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-8 animate-fadeIn">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h2 className="text-3xl font-black text-slate-900 tracking-tight">{t("adherence.title")}</h2>
          <p className="text-xs sm:text-sm text-slate-500 font-medium mt-1">
            {t("adherence.formula")}
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2.5">
          <ReadAloudButton
            getText={() =>
              hasHistory
                ? `${t("adherence.title")}. ${t("adherence.today")}: ${stats.today_percentage}%. ${t("adherence.weekly")}: ${stats.weekly_percentage}%. ${t("adherence.monthly")}: ${stats.monthly_percentage}%.`
                : `${t("adherence.title")}. ${tr("No adherence history yet.", "अभी पालन का कोई इतिहास नहीं है।", "अद्याप पालनाचा इतिहास नाही.")}`
            }
          />
          {onNavigate && (
            <button
              onClick={() => onNavigate("reports")}
              className="inline-flex items-center space-x-2 px-5 py-3 rounded-2xl bg-teal-700 hover:bg-teal-800 text-white text-sm font-black shadow-md transition cursor-pointer"
            >
              <FileSpreadsheet className="w-4 h-4" />
              <span>{t("dashboard.view_detailed_report")}</span>
            </button>
          )}
        </div>
      </div>

      {/* Primary KPI Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-6">
        {/* Today */}
        <div className="bg-white rounded-3xl p-6 border border-slate-200/90 shadow-sm flex flex-col justify-between">
          <div className="flex items-center justify-between text-slate-500 text-xs font-bold uppercase tracking-wider mb-2">
            <span>{t("adherence.today")}</span>
            <Sun className="w-4 h-4 text-teal-600" />
          </div>
          <div>
            <span className="text-4xl font-black text-slate-900">
              {hasHistory ? `${stats.today_percentage}%` : tr("No history", "कोई इतिहास नहीं", "इतिहास नाही")}
            </span>
          </div>
        </div>

        {/* Weekly */}
        <div className="bg-gradient-to-tr from-teal-700 to-teal-800 text-white rounded-3xl p-6 shadow-md flex flex-col justify-between">
          <div className="flex items-center justify-between text-teal-200 text-xs font-bold uppercase tracking-wider mb-2">
            <span>{t("adherence.weekly")}</span>
            <Award className="w-5 h-5 text-teal-300" />
          </div>
          <div>
            <span className="text-5xl font-black">
              {hasHistory ? `${stats.weekly_percentage}%` : tr("No history", "कोई इतिहास नहीं", "इतिहास नाही")}
            </span>
          </div>
        </div>

        {/* Monthly */}
        <div className="bg-white rounded-3xl p-6 border border-slate-200/90 shadow-sm flex flex-col justify-between">
          <div className="flex items-center justify-between text-slate-500 text-xs font-bold uppercase tracking-wider mb-2">
            <span>{t("adherence.monthly")}</span>
            <Calendar className="w-4 h-4 text-teal-600" />
          </div>
          <div>
            <span className="text-4xl font-black text-slate-900">
              {hasHistory ? `${stats.monthly_percentage}%` : tr("No history", "कोई इतिहास नहीं", "इतिहास नाही")}
            </span>
          </div>
        </div>
      </div>

      {/* Dose Breakdown Counter */}
      <div className="bg-white rounded-3xl p-6 sm:p-8 border border-slate-200 shadow-sm">
        <h3 className="text-base font-black text-slate-900 mb-4">{t("adherence.breakdown_title")}</h3>
        {!hasHistory && (
          <p className="mb-4 text-sm text-slate-500">
            {tr("No adherence history yet.", "अभी पालन का कोई इतिहास नहीं है।", "अद्याप पालनाचा इतिहास नाही.")}
          </p>
        )}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
          <div className="bg-slate-50 rounded-2xl p-4 border border-slate-200/80">
            <span className="text-xs font-bold text-slate-500 block">{t("adherence.expected_doses")}</span>
            <span className="text-3xl font-black text-slate-900 mt-1 block">
              {stats?.expected_doses || 0}
            </span>
          </div>

          <div className="bg-emerald-50/70 rounded-2xl p-4 border border-emerald-200">
            <span className="text-xs font-bold text-emerald-800 block">{t("adherence.taken_doses")}</span>
            <span className="text-3xl font-black text-emerald-950 mt-1 block">
              {stats?.taken_doses || 0}
            </span>
          </div>

          <div className="bg-rose-50/70 rounded-2xl p-4 border border-rose-200">
            <span className="text-xs font-bold text-rose-800 block">{t("adherence.missed_doses")}</span>
            <span className="text-3xl font-black text-rose-950 mt-1 block">
              {stats?.missed_doses || 0}
            </span>
          </div>

          <div className="bg-amber-50/70 rounded-2xl p-4 border border-amber-200">
            <span className="text-xs font-bold text-amber-800 block">{t("adherence.pending_upcoming")}</span>
            <span className="text-3xl font-black text-amber-950 mt-1 block">
              {stats?.pending_doses || 0}
            </span>
          </div>
        </div>
      </div>

      {/* Pattern Detection Banner */}
      {stats?.pattern_insight && (
        <div className="bg-gradient-to-r from-amber-500/10 via-amber-500/5 to-transparent border-2 border-amber-300 rounded-3xl p-6 sm:p-8 shadow-xs flex flex-col md:flex-row items-start md:items-center justify-between gap-6">
          <div className="flex items-start space-x-4">
            <div className="w-12 h-12 rounded-2xl bg-amber-100 flex items-center justify-center text-amber-800 shrink-0">
              <Sparkles className="w-6 h-6" />
            </div>
            <div>
              <span className="text-xs font-extrabold text-amber-900 uppercase tracking-widest block mb-1">
                {t("adherence.pattern_insight_title")}
              </span>
              <h4 className="text-xl font-black text-slate-950">
                {language === "mr" || language === "hi"
                  ? t("adherence.pattern_evening_miss")
                  : stats.pattern_insight}
              </h4>
              <p className="text-xs sm:text-sm text-slate-600 font-medium mt-1">
                {language === "mr" || language === "hi"
                  ? t("adherence.pattern_evening_suggest")
                  : stats.pattern_action}
              </p>
            </div>
          </div>

          {import.meta.env.VITE_APP_MODE === "demo" && <button
            onClick={() => simulate("simulate_caregiver_alert")}
            className="px-5 py-3 rounded-2xl bg-amber-600 hover:bg-amber-700 text-white font-bold text-xs sm:text-sm whitespace-nowrap shadow-md transition active:scale-95 flex items-center space-x-2 cursor-pointer"
          >
            <BellRing className="w-4 h-4" />
            <span>{t("adherence.enable_evening_alert")}</span>
          </button>}
        </div>
      )}

      {/* Weekly History Chart */}
      <div className="bg-white rounded-3xl p-6 sm:p-8 border border-slate-200 shadow-sm space-y-4">
        <h3 className="text-lg font-black text-slate-900">{t("adherence.chart_title")}</h3>
        <div className="h-64 w-full pt-4">
          {hasHistory && stats?.weekly_history ? (
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={stats.weekly_history} margin={{ top: 10, right: 10, left: -20, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#e2e8f0" />
                <XAxis dataKey="day" tick={{ fill: "#64748b", fontSize: 12 }} />
                <YAxis domain={[0, 100]} tick={{ fill: "#64748b", fontSize: 12 }} />
                <Tooltip
                  formatter={(value) => [`${value}%`, t("nav.adherence")]}
                  contentStyle={{
                    backgroundColor: "#0f172a",
                    borderRadius: "12px",
                    color: "#fff",
                    fontSize: "12px"
                  }}
                />
                <Bar dataKey="percentage" radius={[8, 8, 0, 0]}>
                  {stats.weekly_history.map((entry, index) => (
                    <Cell
                      key={`cell-${index}`}
                      fill={entry.percentage >= 90 ? "#0d9488" : entry.percentage >= 70 ? "#eab308" : "#f43f5e"}
                    />
                  ))}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          ) : (
            <p className="text-center text-slate-400 py-12">
              {hasHistory ? t("common.loading") : tr("No adherence history yet.", "अभी पालन का कोई इतिहास नहीं है।", "अद्याप पालनाचा इतिहास नाही.")}
            </p>
          )}
        </div>
      </div>
    </div>
  );
};

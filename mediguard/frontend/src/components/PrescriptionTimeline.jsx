import React, { useState, useEffect } from "react";
import { api } from "../services/api";
import { useLanguage } from "../context/LanguageContext";
import { useDemo } from "../context/DemoContext";
import {
  History,
  CheckCircle2,
  AlertTriangle,
  Clock,
  Sparkles,
  ArrowRight,
  ShieldCheck,
  FileText
} from "lucide-react";

export const PrescriptionTimeline = ({ onApplied }) => {
  const { language, t } = useLanguage();
  const { refreshKey, triggerRefresh } = useDemo();

  const [timeline, setTimeline] = useState(null);
  const [loading, setLoading] = useState(true);
  const [verifiedMap, setVerifiedMap] = useState({});
  const [applyingId, setApplyingId] = useState(null);
  const [successMsg, setSuccessMsg] = useState("");

  useEffect(() => {
    loadTimeline();
  }, [refreshKey]);

  const loadTimeline = async () => {
    try {
      setLoading(true);
      const data = await api.getPrescriptionTimeline();
      setTimeline(data);
    } catch (e) {
      console.error("Failed to load prescription timeline", e);
    } finally {
      setLoading(false);
    }
  };

  const handleApply = async (versionId) => {
    if (!verifiedMap[versionId]) return;
    setApplyingId(versionId);
    try {
      const res = await api.applyPrescriptionVersion(versionId);
      setSuccessMsg(res.message);
      triggerRefresh();
      if (onApplied) onApplied();
      setTimeout(() => setSuccessMsg(""), 4000);
    } catch (e) {
      console.error(e);
    } finally {
      setApplyingId(null);
    }
  };

  if (loading) {
    return <div className="py-8 text-center text-slate-400 text-sm">Loading prescription timeline...</div>;
  }

  if (!timeline || timeline.versions?.length === 0) {
    return null;
  }

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div className="flex items-center space-x-2">
          <History className="w-5 h-5 text-teal-600" />
          <h3 className="text-xl font-black text-slate-900">{t("timeline_title")}</h3>
        </div>
        <span className="text-xs font-bold text-slate-500">
          {timeline.total_versions} Prescriptions on File
        </span>
      </div>

      {successMsg && (
        <div className="bg-emerald-600 text-white font-bold p-4 rounded-2xl shadow-lg flex items-center space-x-2">
          <CheckCircle2 className="w-5 h-5 shrink-0" />
          <span>{successMsg}</span>
        </div>
      )}

      {/* Timeline List */}
      <div className="relative pl-6 space-y-8 before:absolute before:left-2.5 before:top-3 before:bottom-3 before:w-0.5 before:bg-slate-200">
        {timeline.versions.map((ver, idx) => {
          const isApplied = ver.status === "applied";
          const isVerified = verifiedMap[ver.id] || false;

          return (
            <div key={ver.id} className="relative space-y-3">
              {/* Timeline dot */}
              <div
                className={`absolute -left-6 top-1.5 w-5 h-5 rounded-full border-4 border-white shadow-xs ${
                  isApplied ? "bg-teal-600 ring-2 ring-teal-200" : "bg-amber-500 ring-2 ring-amber-200"
                }`}
              />

              {/* Version Card */}
              <div className="bg-white rounded-3xl p-6 sm:p-7 border border-slate-200 shadow-sm space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center space-x-2">
                    <span className="px-3 py-1 bg-slate-900 text-white text-xs font-black rounded-xl">
                      Version {ver.version}
                    </span>
                    <h4 className="font-extrabold text-slate-900 text-base">{ver.doctor_name}</h4>
                  </div>

                  <div className="flex items-center space-x-2">
                    <span className="text-xs font-bold text-slate-400">
                      {new Date(ver.date).toLocaleDateString()}
                    </span>
                    <span
                      className={`px-3 py-1 rounded-full text-xs font-black uppercase tracking-wider ${
                        isApplied
                          ? "bg-emerald-100 text-emerald-800 border border-emerald-300"
                          : "bg-amber-100 text-amber-900 border border-amber-300 animate-pulse"
                      }`}
                    >
                      {isApplied ? t("status_applied") : t("status_draft")}
                    </span>
                  </div>
                </div>

                <p className="text-xs text-slate-500 font-medium">{ver.clinic_name}</p>

                {/* Changes Detected Badge list */}
                {ver.detected_changes?.length > 0 && (
                  <div className="bg-amber-50/70 border border-amber-200 rounded-2xl p-4 space-y-2.5">
                    <div className="flex items-center space-x-2 text-xs font-extrabold text-amber-900 uppercase tracking-wider">
                      <AlertTriangle className="w-4 h-4 text-amber-600" />
                      <span>{t("detected_changes")} in Revision:</span>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 pt-1">
                      {ver.detected_changes.map((chg, cIdx) => (
                        <div
                          key={cIdx}
                          className="bg-white p-3 rounded-xl border border-amber-200/80 text-xs space-y-1"
                        >
                          <div className="flex items-center justify-between font-bold text-slate-900">
                            <span>{chg.medicine_name}</span>
                            <span className="text-[10px] uppercase font-black px-2 py-0.5 bg-amber-100 text-amber-900 rounded">
                              {chg.change_type?.replace(/_/g, " ")}
                            </span>
                          </div>
                          <div className="text-[11px] text-slate-500 flex items-center space-x-1">
                            <span>{chg.previous_value}</span>
                            <ArrowRight className="w-3 h-3 text-slate-400" />
                            <span className="font-extrabold text-teal-800">{chg.current_value}</span>
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                )}

                {/* Extracted items pills */}
                <div className="flex flex-wrap gap-2 text-xs pt-1">
                  {ver.items?.map((item, iIdx) => (
                    <span
                      key={iIdx}
                      className="px-3 py-1 bg-slate-50 border border-slate-200 rounded-xl font-bold text-slate-700"
                    >
                      {item.medicine_name} ({item.strength})
                    </span>
                  ))}
                </div>

                {/* Unapplied Guardrail Apply Action */}
                {!isApplied && (
                  <div className="mt-4 pt-4 border-t border-slate-100 bg-amber-50/40 -mx-6 -mb-6 p-6 rounded-b-3xl flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
                    <label className="flex items-center space-x-2 cursor-pointer text-xs font-bold text-slate-800">
                      <input
                        type="checkbox"
                        checked={isVerified}
                        onChange={(e) =>
                          setVerifiedMap({ ...verifiedMap, [ver.id]: e.target.checked })
                        }
                        className="w-5 h-5 accent-teal-700 rounded cursor-pointer"
                      />
                      <span>I have verified that these changes match my printed prescription</span>
                    </label>

                    <button
                      onClick={() => handleApply(ver.id)}
                      disabled={!isVerified || applyingId === ver.id}
                      className="px-5 py-2.5 rounded-xl bg-teal-800 hover:bg-teal-900 text-white font-extrabold text-xs shadow-md transition active:scale-95 disabled:opacity-50 disabled:cursor-not-allowed whitespace-nowrap"
                    >
                      {applyingId === ver.id ? "Applying..." : t("verify_and_apply")}
                    </button>
                  </div>
                )}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
};

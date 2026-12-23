import React from "react";
import { useDemo } from "../context/DemoContext";
import { AlertCircle, RotateCcw, Bell, ShieldAlert, Sparkles, X, Terminal } from "lucide-react";

export const DemoBanner = () => {
  const { simulate, resetAll, isSimulating, toastMessage, developerMode, setDeveloperMode } = useDemo();

  if (import.meta.env.VITE_APP_MODE !== "demo" || !developerMode) {
    return null;
  }

  return (
    <aside aria-label="Developer Demo Simulation Controls" className="bg-slate-900 border-b border-teal-500/40 text-slate-100 text-xs px-3 py-2 z-50 shadow-md">
      <div className="max-w-7xl mx-auto flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center space-x-2">
          <span className="inline-flex items-center px-2 py-0.5 rounded text-[11px] font-bold bg-teal-500/20 text-teal-300 border border-teal-500/40">
            <Terminal className="w-3 h-3 mr-1 text-teal-400" />
            DEVELOPER TOOLS ACTIVE
          </span>
          {toastMessage && (
            <span className="text-emerald-400 font-medium animate-pulse ml-2 bg-emerald-950/60 px-2 py-0.5 rounded border border-emerald-800/50">
              {toastMessage}
            </span>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          <button
            onClick={() => simulate("simulate_missed_dose")}
            disabled={isSimulating}
            className="flex items-center space-x-1 px-2.5 py-1 rounded bg-rose-950/80 hover:bg-rose-900 text-rose-200 border border-rose-700/60 font-medium transition active:scale-95 disabled:opacity-50"
            title="Simulates a missed evening dose and triggers caregiver alert escalation"
          >
            <AlertCircle className="w-3 h-3 text-rose-400" />
            <span>SIMULATE MISSED DOSE</span>
          </button>

          <button
            onClick={() => simulate("simulate_safety_alert")}
            disabled={isSimulating}
            className="flex items-center space-x-1 px-2.5 py-1 rounded bg-amber-950/80 hover:bg-amber-900 text-amber-200 border border-amber-700/60 font-medium transition active:scale-95 disabled:opacity-50"
            title="Simulates a potential drug-drug interaction alert for physician screening"
          >
            <ShieldAlert className="w-3 h-3 text-amber-400" />
            <span>SIMULATE SAFETY ALERT</span>
          </button>

          <button
            onClick={() => simulate("simulate_evening_pattern")}
            disabled={isSimulating}
            className="flex items-center space-x-1 px-2.5 py-1 rounded bg-purple-950/80 hover:bg-purple-900 text-purple-200 border border-purple-700/60 font-medium transition active:scale-95 disabled:opacity-50"
            title="Simulates consecutive missed evening doses triggering adaptive reminder recommendation"
          >
            <Sparkles className="w-3 h-3 text-purple-400" />
            <span>SIMULATE EVENING PATTERN</span>
          </button>

          <button
            onClick={() => simulate("simulate_prescription_change")}
            disabled={isSimulating}
            className="flex items-center space-x-1 px-2.5 py-1 rounded bg-indigo-950/80 hover:bg-indigo-900 text-indigo-200 border border-indigo-700/60 font-medium transition active:scale-95 disabled:opacity-50"
            title="Simulates an unapplied prescription revision in the timeline requiring human verification"
          >
            <AlertCircle className="w-3 h-3 text-indigo-400" />
            <span>SIMULATE RX CHANGE</span>
          </button>

          <button
            onClick={() => simulate("simulate_professional_review")}
            disabled={isSimulating}
            className="flex items-center space-x-1 px-2.5 py-1 rounded bg-teal-950/80 hover:bg-teal-900 text-teal-200 border border-teal-700/60 font-medium transition active:scale-95 disabled:opacity-50"
            title="Submits a structured professional review request for clinician evaluation"
          >
            <ShieldAlert className="w-3 h-3 text-teal-400" />
            <span>SIMULATE PRO REVIEW</span>
          </button>

          <button
            onClick={() => simulate("simulate_caregiver_alert")}
            disabled={isSimulating}
            className="flex items-center space-x-1 px-2.5 py-1 rounded bg-sky-950/80 hover:bg-sky-900 text-sky-200 border border-sky-700/60 font-medium transition active:scale-95 disabled:opacity-50"
            title="Dispatches urgent adherence escalation to caregiver Rahul Sharma"
          >
            <Bell className="w-3 h-3 text-sky-400" />
            <span>SIMULATE CAREGIVER ALERT</span>
          </button>

          <button
            onClick={resetAll}
            disabled={isSimulating}
            className="flex items-center space-x-1 px-2.5 py-1 rounded bg-slate-800 hover:bg-slate-700 text-slate-200 border border-slate-600 font-medium transition active:scale-95 disabled:opacity-50"
            title="Resets Mrs. Sharma to baseline profile with past adherence history"
          >
            <RotateCcw className="w-3 h-3 text-slate-400" />
            <span>RESET DEMO</span>
          </button>

          <button
            onClick={() => setDeveloperMode(false)}
            className="p-1 rounded bg-slate-800 hover:bg-slate-700 text-slate-400 hover:text-white transition ml-1"
            title="Hide Developer Bar (Enable anytime in Settings)"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>
    </aside>
  );
};

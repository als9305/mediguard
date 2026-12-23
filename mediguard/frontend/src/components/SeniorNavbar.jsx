import React from "react";
import { useLanguage } from "../context/LanguageContext";
import { useSeniorMode } from "../context/SeniorModeContext";
import { Home, Pill, Mic, HelpCircle, Shield, HeartHandshake, EyeOff, ClipboardList } from "lucide-react";

export const SeniorNavbar = ({ activeTab, setActiveTab, onOpenVoice, onOpenHelp, currentUser, onOpenAuth }) => {
  const { language, setLanguage, t } = useLanguage();
  const { toggleSeniorMode } = useSeniorMode();

  return (
    <header className="sticky top-0 z-40 w-full max-w-[100vw] bg-amber-50/95 backdrop-blur-md border-b-4 border-amber-400 shadow-md">
      <div className="w-full max-w-[1440px] mx-auto px-4 py-2.5 flex flex-wrap items-center justify-between gap-2 sm:gap-4">
        {/* Simple Brand */}
        <div className="flex items-center space-x-2.5 cursor-pointer shrink-0" onClick={() => setActiveTab("home")}>
          <div className="w-11 h-11 bg-teal-800 rounded-xl flex items-center justify-center text-white text-2xl font-black shadow-md">
            +
          </div>
          <div>
            <h1 className="text-xl sm:text-2xl font-black text-slate-950 tracking-tight leading-none">
              MEDIGUARD
            </h1>
            <span className="text-xs sm:text-sm font-bold text-amber-900">
              {t("nav.seniorMode")}
            </span>
          </div>
        </div>

        {/* Clean Senior Nav Items */}
        <nav className="flex flex-wrap items-center gap-1.5 sm:gap-2">
          {/* 1. Home */}
          <button
            onClick={() => setActiveTab("home")}
            className={`flex items-center space-x-1.5 px-3 py-2 rounded-xl text-sm sm:text-base font-black transition border-2 cursor-pointer ${
              activeTab === "home"
                ? "bg-teal-800 text-white border-teal-900 shadow-md"
                : "bg-white text-slate-900 border-slate-300 hover:bg-amber-100"
            }`}
          >
            <Home className="w-5 h-5" />
            <span>{t("nav.overview")}</span>
          </button>

          {/* 2. Today's Schedule */}
          <button
            onClick={() => setActiveTab("schedule")}
            className={`flex items-center space-x-1.5 px-3 py-2 rounded-xl text-sm sm:text-base font-black transition border-2 cursor-pointer ${
              activeTab === "schedule"
                ? "bg-teal-800 text-white border-teal-900 shadow-md"
                : "bg-white text-slate-900 border-slate-300 hover:bg-amber-100"
            }`}
          >
            <Pill className="w-5 h-5 text-teal-600" />
            <span>{t("nav.schedule")}</span>
          </button>

          {/* 3. Medications */}
          <button
            onClick={() => setActiveTab("medicines")}
            className={`flex items-center space-x-1.5 px-3 py-2 rounded-xl text-sm sm:text-base font-black transition border-2 cursor-pointer ${
              activeTab === "medicines"
                ? "bg-teal-800 text-white border-teal-900 shadow-md"
                : "bg-white text-slate-900 border-slate-300 hover:bg-amber-100"
            }`}
          >
            <Pill className="w-5 h-5 text-teal-600" />
            <span>{t("nav.medicationsGroup")}</span>
          </button>

          {/* 4. Talk */}
          <button
            onClick={onOpenVoice}
            className="flex items-center space-x-1.5 px-3.5 py-2 rounded-xl bg-teal-700 hover:bg-teal-800 text-white text-sm sm:text-base font-black shadow-lg border-2 border-teal-900 transition active:scale-95 cursor-pointer"
          >
            <Mic className="w-5 h-5 animate-pulse" />
            <span>{t("common.talk")}</span>
          </button>

          {/* 5. Safety */}
          <button
            onClick={() => setActiveTab("safety")}
            className={`flex items-center space-x-1.5 px-3 py-2 rounded-xl text-sm sm:text-base font-black transition border-2 cursor-pointer ${
              activeTab === "safety"
                ? "bg-teal-800 text-white border-teal-900 shadow-md"
                : "bg-white text-slate-900 border-slate-300 hover:bg-amber-100"
            }`}
          >
            <Shield className="w-5 h-5 text-teal-600" />
            <span>{t("nav.safety")}</span>
          </button>

          {/* 6. Reports */}
          <button
            onClick={() => setActiveTab("reports")}
            className={`flex items-center space-x-1.5 px-3 py-2 rounded-xl text-sm sm:text-base font-black transition border-2 cursor-pointer ${
              activeTab === "reports"
                ? "bg-teal-800 text-white border-teal-900 shadow-md"
                : "bg-white text-slate-900 border-slate-300 hover:bg-amber-100"
            }`}
          >
            <ClipboardList className="w-5 h-5 text-teal-600" />
            <span>{t("nav.reports")}</span>
          </button>

          {/* 7. Help */}
          <button
            onClick={onOpenHelp}
            className="flex items-center space-x-1 px-3 py-2 rounded-xl bg-white text-slate-900 border-2 border-slate-300 hover:bg-slate-100 font-black text-sm sm:text-base cursor-pointer"
          >
            <HelpCircle className="w-5 h-5 text-amber-700" />
            <span>{t("nav_help")}</span>
          </button>
        </nav>

        {/* Language & Exit Senior Mode */}
        <div className="flex items-center space-x-2 shrink-0">
          <div className="flex bg-white rounded-xl p-0.5 border-2 border-slate-300 text-xs sm:text-sm font-bold">
            <button
              onClick={() => setLanguage("en")}
              className={`px-2 py-1 rounded-lg cursor-pointer ${language === "en" ? "bg-teal-800 text-white" : "text-slate-700"}`}
            >
              EN
            </button>
            <button
              onClick={() => setLanguage("hi")}
              className={`px-2 py-1 rounded-lg cursor-pointer ${language === "hi" ? "bg-teal-800 text-white" : "text-slate-700"}`}
            >
              हिं
            </button>
            <button
              onClick={() => setLanguage("mr")}
              className={`px-2 py-1 rounded-lg cursor-pointer ${language === "mr" ? "bg-teal-800 text-white" : "text-slate-700"}`}
            >
              मरा
            </button>
          </div>

          {onOpenAuth && (
            <button
              onClick={onOpenAuth}
              className="flex items-center space-x-1 px-2.5 py-1.5 rounded-xl bg-teal-100 hover:bg-teal-200 text-teal-900 font-bold text-xs border border-teal-300 cursor-pointer"
              title={t("nav.switchRole")}
            >
              <span>{currentUser?.full_name?.split(" ")[0] || "User"}</span>
            </button>
          )}

          <button
            onClick={toggleSeniorMode}
            className="flex items-center space-x-1 px-2.5 py-1.5 rounded-xl bg-slate-200 hover:bg-slate-300 text-slate-900 font-bold text-xs cursor-pointer"
            title={t("nav.exitSenior")}
          >
            <EyeOff className="w-4 h-4 text-slate-700" />
            <span className="hidden sm:inline">{t("nav.exitSenior")}</span>
          </button>
        </div>
      </div>
    </header>
  );
};

import React from "react";
import { useLanguage } from "../context/LanguageContext";
import { useSeniorMode } from "../context/SeniorModeContext";
import { Shield, Sparkles, Check, ArrowRight, Eye, Volume2, Heart } from "lucide-react";

export const WelcomePage = ({ onContinue }) => {
  const { language, setLanguage, t } = useLanguage();
  const { seniorMode, toggleSeniorMode } = useSeniorMode();

  return (
    <div className="min-h-screen bg-gradient-to-b from-teal-50/70 via-white to-slate-50 flex flex-col justify-between p-4 sm:p-8">
      {/* Header */}
      <div className="max-w-4xl mx-auto w-full flex flex-col sm:flex-row items-center justify-between gap-4 py-4">
        <div className="flex items-center space-x-3">
          <div className="w-12 h-12 rounded-2xl bg-gradient-to-tr from-teal-800 to-teal-600 flex items-center justify-center text-white shadow-lg shadow-teal-700/20">
            <Shield className="w-7 h-7 stroke-[2.5]" />
          </div>
          <div>
            <h1 className="text-2xl font-black text-slate-900 tracking-tight flex items-center">
              MEDIGUARD <span className="text-teal-600 ml-1 font-black">AI</span>
            </h1>
            <p className="text-xs text-slate-500 font-semibold">Healthcare Adherence & Safety Platform</p>
          </div>
        </div>

        {/* Language Selection Chips */}
        <div className="flex flex-wrap items-center justify-center gap-1.5 bg-white p-1 rounded-2xl shadow-xs border border-slate-200">
          <button
            onClick={() => setLanguage("mr")}
            className={`px-3 py-1.5 rounded-xl text-sm font-bold transition ${
              language === "mr" ? "bg-teal-700 text-white shadow-xs" : "text-slate-600 hover:text-slate-900"
            }`}
          >
            मराठी
          </button>
          <button
            onClick={() => setLanguage("hi")}
            className={`px-3 py-1.5 rounded-xl text-sm font-bold transition ${
              language === "hi" ? "bg-teal-700 text-white shadow-xs" : "text-slate-600 hover:text-slate-900"
            }`}
          >
            हिंदी
          </button>
          <button
            onClick={() => setLanguage("en")}
            className={`px-3 py-1.5 rounded-xl text-sm font-bold transition ${
              language === "en" ? "bg-teal-700 text-white shadow-xs" : "text-slate-600 hover:text-slate-900"
            }`}
          >
            English
          </button>
        </div>
      </div>

      {/* Main Hero Card */}
      <main className="max-w-3xl mx-auto w-full my-auto py-8">
        <div className="bg-white rounded-3xl p-8 sm:p-12 shadow-xl border border-teal-100/80 text-center relative overflow-hidden">
          {/* Subtle background glow */}
          <div className="absolute top-0 right-0 w-64 h-64 bg-teal-100/50 rounded-full blur-3xl -z-10" />
          <div className="absolute bottom-0 left-0 w-64 h-64 bg-amber-100/50 rounded-full blur-3xl -z-10" />

          <div className="inline-flex items-center space-x-1.5 px-3 py-1 rounded-full bg-teal-50 border border-teal-200 text-teal-800 text-xs font-black mb-6">
            <Sparkles className="w-3.5 h-3.5 text-teal-600" />
            <span>{t("welcome_message")}</span>
          </div>

          <h2 className="text-4xl sm:text-5xl font-black text-slate-950 tracking-tight leading-tight">
            {t("tagline")}
          </h2>

          <p className="mt-4 text-base sm:text-xl text-slate-600 font-medium max-w-xl mx-auto leading-relaxed">
            {t("welcome_sub")}
          </p>

          {/* Senior Mode Toggle Card */}
          <div className="mt-8 max-w-md mx-auto bg-amber-50/80 border-2 border-amber-300 rounded-2xl p-4 flex items-center justify-between text-left shadow-xs">
            <div className="flex items-center space-x-3">
              <div className="w-10 h-10 rounded-xl bg-amber-200/80 flex items-center justify-center text-amber-900 shrink-0">
                <Eye className="w-6 h-6" />
              </div>
              <div>
                <h4 className="font-extrabold text-slate-950 text-sm sm:text-base">
                  {t("senior_mode_toggle")}
                </h4>
                <p className="text-xs text-amber-900/80 font-medium">
                  {language === "ta"
                    ? "பெரிய பொத்தான்கள், தெளிவான எழுத்துகள் மற்றும் எளிய குரல் உதவி"
                    : language === "mr"
                    ? "मोठे बटण, स्पष्ट अक्षर आणि सोपा आवाज संवाद"
                    : language === "hi"
                    ? "बड़े बटन, स्पष्ट पाठ और आसान आवाज़ सहायता"
                    : language === "ta"
                    ? "பெரிய பொத்தான்கள், தெளிவான எழுத்துகள் மற்றும் எளிய குரல் உதவி"
                    : "Large buttons, high contrast and single-tap actions"}
                </p>
              </div>
            </div>

            <button
              onClick={toggleSeniorMode}
              className={`w-14 h-8 flex items-center rounded-full p-1 transition-colors duration-200 ease-in-out shrink-0 ${
                seniorMode ? "bg-teal-700" : "bg-slate-300"
              }`}
            >
              <div
                className={`bg-white w-6 h-6 rounded-full shadow-md transform transition-transform duration-200 ease-in-out ${
                  seniorMode ? "translate-x-6" : "translate-x-0"
                }`}
              />
            </button>
          </div>

          {/* Primary Action Button */}
          <div className="mt-8">
            <button
              onClick={onContinue}
              className="w-full max-w-md mx-auto flex items-center justify-center space-x-3 px-8 py-4 rounded-2xl bg-teal-700 hover:bg-teal-800 text-white font-extrabold text-lg sm:text-xl shadow-xl shadow-teal-700/30 transition-all hover:scale-102 active:scale-98"
            >
              <span>{t("continue_btn")}</span>
              <ArrowRight className="w-6 h-6 stroke-[3]" />
            </button>
          </div>

        </div>
      </main>

      {/* Footer Medical Disclaimer */}
      <footer className="max-w-4xl mx-auto w-full text-center text-xs text-slate-400 py-2 leading-relaxed">
        {t("disclaimer")}
      </footer>
    </div>
  );
};

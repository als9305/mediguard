import React, { useEffect, useState } from "react";
import {
  BellRing,
  HeartHandshake,
  CalendarCheck,
  X,
  Volume2,
  CheckCircle2,
  Clock,
  ArrowRight
} from "lucide-react";
import { useLanguage } from "../context/LanguageContext";
import { speechService } from "../services/speech";

const playGentleChime = () => {
  try {
    const AudioContextClass = window.AudioContext || window.webkitAudioContext;
    if (!AudioContextClass) return;
    const ctx = new AudioContextClass();
    
    // Play a 2-tone melodic chime: C5 (523Hz) followed by E5 (659Hz)
    const playTone = (freq, startTime, duration) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = "sine";
      osc.frequency.setValueAtTime(freq, ctx.currentTime + startTime);
      
      gain.gain.setValueAtTime(0, ctx.currentTime + startTime);
      gain.gain.linearRampToValueAtTime(0.25, ctx.currentTime + startTime + 0.05);
      gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + startTime + duration);
      
      osc.connect(gain);
      gain.connect(ctx.destination);
      
      osc.start(ctx.currentTime + startTime);
      osc.stop(ctx.currentTime + startTime + duration);
    };

    playTone(523.25, 0, 0.4);
    playTone(659.25, 0.2, 0.6);
  } catch (err) {
    // Audio autoplay policy may prevent sound before interaction
  }
};

export const CaregiverNudgeAlertModal = ({ isOpen, nudge, onClose, onGoToSchedule }) => {
  const { language, tr } = useLanguage();
  const [isPlayingAudio, setIsPlayingAudio] = useState(false);

  useEffect(() => {
    if (isOpen) {
      playGentleChime();
    }
  }, [isOpen]);

  if (!isOpen || !nudge) return null;

  const handleSpeak = () => {
    const textToRead = `${nudge.title || tr("Caregiver Medication Reminder", "देखभालकर्ता दवा अनुस्मारक", "काळजीवाहू औषध स्मरणपत्र")}. ${nudge.message}`;
    setIsPlayingAudio(true);
    speechService.speak(textToRead, language);
    setTimeout(() => setIsPlayingAudio(false), 5000);
  };

  const caregiverName = nudge.sender_name || tr("Your Caregiver", "आपके देखभालकर्ता", "तुमचे काळजीवाहू");

  return (
    <div
      role="dialog"
      aria-modal="true"
      className="fixed inset-0 z-[100] flex items-center justify-center p-4 bg-slate-950/75 backdrop-blur-md animate-fadeIn"
    >
      <div className="relative w-full max-w-lg bg-white rounded-3xl shadow-2xl border border-teal-200 overflow-hidden animate-scaleUp">
        {/* Top vibrant header banner */}
        <div className="bg-gradient-to-r from-teal-700 via-teal-800 to-emerald-900 text-white p-6 sm:p-7 relative overflow-hidden">
          {/* Subtle pulse circles background */}
          <div className="absolute top-0 right-0 w-48 h-48 bg-white/10 rounded-full blur-2xl pointer-events-none" />
          <div className="absolute -bottom-8 -left-8 w-36 h-36 bg-emerald-400/20 rounded-full blur-xl pointer-events-none" />

          <button
            onClick={onClose}
            className="absolute top-4 right-4 p-2 text-white/80 hover:text-white hover:bg-white/10 rounded-xl transition cursor-pointer"
            aria-label="Close"
          >
            <X className="w-5 h-5" />
          </button>

          <div className="flex items-center space-x-3.5">
            <div className="w-13 h-13 rounded-2xl bg-white/20 border border-white/30 backdrop-blur-md flex items-center justify-center text-white shadow-inner shrink-0 animate-bounce">
              <BellRing className="w-7 h-7 text-amber-300" />
            </div>
            <div>
              <div className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-white/20 border border-white/30 text-[11px] font-black uppercase tracking-wider text-teal-100">
                <HeartHandshake className="w-3.5 h-3.5 text-rose-300" />
                <span>{tr("Caregiver Nudge Alert", "देखभालकर्ता अनुस्मारक अलर्ट", "काळजीवाहू स्मरणपत्र इशारा")}</span>
              </div>
              <h2 className="text-xl sm:text-2xl font-black tracking-tight text-white mt-1">
                {nudge.title || tr("Caregiver Medication Reminder", "देखभालकर्ता दवा अनुस्मारक", "काळजीवाहू औषध स्मरणपत्र")}
              </h2>
            </div>
          </div>
        </div>

        {/* Modal Body */}
        <div className="p-6 sm:p-7 space-y-6">
          <div className="p-5 rounded-2xl bg-teal-50/70 border border-teal-200/80 space-y-3">
            <div className="flex items-start justify-between gap-3">
              <div className="flex items-center space-x-2">
                <span className="w-2.5 h-2.5 rounded-full bg-emerald-500 animate-ping" />
                <span className="text-xs font-black uppercase text-teal-900 tracking-wider">
                  {tr("Personal Note", "व्यक्तिगत संदेश", "वैयक्तिक संदेश")}
                </span>
              </div>
              <button
                type="button"
                onClick={handleSpeak}
                className="flex items-center space-x-1 px-2.5 py-1 rounded-lg bg-teal-100/80 hover:bg-teal-200 text-teal-900 text-xs font-bold transition cursor-pointer"
                title={tr("Listen to reminder", "अनुस्मारक सुनें", "स्मरणपत्र ऐका")}
              >
                <Volume2 className="w-3.5 h-3.5 text-teal-700" />
                <span>{tr("Read Aloud", "सुनें", "ऐका")}</span>
              </button>
            </div>
            <p className="text-sm sm:text-base font-semibold text-slate-800 leading-relaxed">
              "{nudge.message}"
            </p>
            <div className="flex items-center gap-2 pt-1 text-xs text-teal-700 font-bold">
              <Clock className="w-3.5 h-3.5" />
              <span>{tr("Received just now", "अभी प्राप्त हुआ", "आत्ताच मिळाले")}</span>
            </div>
          </div>

          <p className="text-xs text-slate-500 font-medium leading-normal">
            {tr(
              "Your caregiver wants to make sure you stay on track with today's doses and don't miss any scheduled medicines.",
              "आपके देखभालकर्ता यह सुनिश्चित करना चाहते हैं कि आप अपनी आज की दवाओं को समय पर लें और कोई खुराक न छूटे।",
              "तुमच्या काळजीवाहूंना खात्री करायची आहे की तुम्ही आजचे सर्व डोस वेळेवर घ्याल आणि कोणतीही औषधे चुकणार नाहीत."
            )}
          </p>

          {/* Action CTAs */}
          <div className="flex flex-col sm:flex-row gap-3 pt-2">
            <button
              type="button"
              onClick={onGoToSchedule}
              className="flex-1 flex items-center justify-center space-x-2 px-5 py-3.5 rounded-2xl bg-teal-700 hover:bg-teal-800 active:scale-98 text-white text-sm font-black shadow-lg shadow-teal-700/25 transition cursor-pointer"
            >
              <CalendarCheck className="w-4 h-4" />
              <span>{tr("View Today's Schedule", "आज की खुराक देखें", "आजचे वेळापत्रक पहा")}</span>
              <ArrowRight className="w-4 h-4 ml-1" />
            </button>
            <button
              type="button"
              onClick={onClose}
              className="px-5 py-3.5 rounded-2xl bg-slate-100 hover:bg-slate-200 active:scale-98 text-slate-700 text-sm font-bold border border-slate-200 transition cursor-pointer"
            >
              {tr("Dismiss", "खारिज करें", "बंद करा")}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};

import React from "react";
import { ShieldAlert, X } from "lucide-react";
import { useLanguage } from "../context/LanguageContext";

export const MedicalDisclaimerBanner = () => {
  const { t, tr } = useLanguage();

  return (
    <div className="bg-teal-950 text-teal-100 text-xs py-3 px-4 border-t border-teal-900 mt-12">
      <div className="w-full max-w-[1440px] mx-auto px-2 sm:px-4 flex items-start space-x-3">
        <ShieldAlert className="w-5 h-5 text-teal-400 shrink-0 mt-0.5" />
        <div className="text-teal-200/90 leading-relaxed font-normal">
          <span className="font-bold text-white mr-1.5">
            {tr("Medical Safety Notice:", "चिकित्सा सुरक्षा सूचना:", "वैद्यकीय सुरक्षा सूचना:")}
          </span>
          {t("safety_disclaimer")}
        </div>
      </div>
    </div>
  );
};

export const MedicalDisclaimerModal = ({ isOpen, onClose }) => {
  const { t, tr } = useLanguage();
  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm animate-fadeIn">
      <div className="bg-white rounded-2xl max-w-lg w-full p-6 shadow-2xl border border-slate-200">
        <div className="flex items-center justify-between pb-3 border-b border-slate-100">
          <div className="flex items-center space-x-2 text-teal-800">
            <ShieldAlert className="w-6 h-6 text-teal-600" />
            <h3 className="text-lg font-extrabold">
              {tr("Medical Safety Boundary", "चिकित्सा सुरक्षा सीमा", "वैद्यकीय सुरक्षा मर्यादा")}
            </h3>
          </div>
          <button onClick={onClose} className="p-1 text-slate-400 hover:text-slate-600 rounded-lg" aria-label={t("common.close")}>
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="py-4 text-slate-700 text-sm leading-relaxed space-y-3">
          <p className="font-semibold text-slate-900">
            {t("safety_disclaimer")}
          </p>
          <div className="bg-amber-50 border border-amber-200 rounded-xl p-3.5 text-amber-900 text-xs">
            <strong>{tr("Important Safety Rule:", "महत्वपूर्ण सुरक्षा नियम:", "महत्त्वाचा सुरक्षा नियम:")}</strong>{" "}
            {tr(
              "Never stop taking or alter the dose of your prescribed medicines without first consulting your doctor or pharmacist.",
              "अपने डॉक्टर या फार्मासिस्ट से पहले परामर्श किए बिना कभी भी अपनी निर्धारित दवाओं को लेना बंद न करें या उनकी खुराक में बदलाव न करें।",
              "आपल्या डॉक्टरांशी किंवा फार्मासिस्टशी आधी सल्लामसलत केल्याशिवाय कधीही आपल्या निर्धारित औषधांचा डोस थांबवू नका किंवा बदलू नका."
            )}
          </div>
        </div>

        <div className="pt-2 flex justify-end">
          <button
            onClick={onClose}
            className="px-5 py-2.5 bg-teal-700 hover:bg-teal-800 text-white font-bold rounded-xl text-sm transition"
          >
            {tr("I Understand", "मैं समझता हूँ", "मला समजले")}
          </button>
        </div>
      </div>
    </div>
  );
};

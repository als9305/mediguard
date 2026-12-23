import React, { useState, useEffect } from "react";
import { api } from "../services/api";
import { useLanguage } from "../context/LanguageContext";
import { useDemo } from "../context/DemoContext";
import {
  Printer,
  ShieldCheck,
  AlertTriangle,
  Heart,
  Phone,
  Pill,
  User,
  Info,
  Calendar
} from "lucide-react";

export const EmergencyCardPage = () => {
  const { language, t } = useLanguage();
  const { refreshKey } = useDemo();

  const [card, setCard] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    loadCard();
  }, [refreshKey]);

  const loadCard = async () => {
    try {
      setLoading(true);
      const data = await api.getMedicationCard();
      setCard(data);
    } catch (e) {
      console.error("Failed to load emergency card", e);
    } finally {
      setLoading(false);
    }
  };

  const handlePrint = () => {
    window.print();
  };

  if (loading) {
    return (
      <div className="max-w-4xl mx-auto px-4 py-16 text-center text-slate-500 font-bold">
        Generating emergency medication card...
      </div>
    );
  }

  return (
    <div className="max-w-4xl mx-auto px-4 sm:px-6 py-8 space-y-6 animate-fadeIn">
      {/* Action Header — Hidden when printing */}
      <div className="flex flex-wrap items-center justify-between gap-4 print:hidden">
        <div>
          <h2 className="text-3xl font-black text-slate-900 tracking-tight">{t("med_card_title")}</h2>
          <p className="text-xs sm:text-sm text-slate-500 font-medium mt-1">
            Printable, wallet-friendly medical safety and emergency profile
          </p>
        </div>

        <button
          onClick={handlePrint}
          className="flex items-center space-x-2 px-5 py-3 rounded-2xl bg-teal-800 hover:bg-teal-900 text-white font-extrabold text-sm shadow-lg shadow-teal-900/20 transition active:scale-95 cursor-pointer"
        >
          <Printer className="w-5 h-5" />
          <span>{t("print_card")}</span>
        </button>
      </div>

      {/* The Printable Emergency Card Container */}
      <div
        id="printable-card"
        className="bg-white rounded-3xl p-6 sm:p-8 border-2 border-slate-900 shadow-xl space-y-6 text-slate-900 print:border print:shadow-none print:m-0 print:p-6"
      >
        {/* Card Header */}
        <div className="border-b-2 border-slate-900 pb-4 flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-center space-x-3">
            <div className="w-12 h-12 rounded-2xl bg-teal-800 text-white flex items-center justify-center font-black text-xl shadow-md">
              +
            </div>
            <div>
              <span className="text-[10px] font-black uppercase tracking-widest text-teal-800 block">
                MEDIGUARD AI CLINICAL EMERGENCY RECORD
              </span>
              <h1 className="text-2xl sm:text-3xl font-black text-slate-950 tracking-tight">
                {card?.patient_name}
              </h1>
            </div>
          </div>

          <div className="flex items-center space-x-4 text-xs font-bold bg-slate-100 px-4 py-2 rounded-2xl border border-slate-300">
            <div>
              <span className="text-slate-500 block text-[10px]">AGE</span>
              <span className="text-sm font-black">{card?.age} Years</span>
            </div>
            <div className="border-l border-slate-300 pl-4">
              <span className="text-slate-500 block text-[10px]">{t("blood_group")}</span>
              <span className="text-sm font-black text-rose-700">{card?.blood_group || "O+"}</span>
            </div>
            <div className="border-l border-slate-300 pl-4">
              <span className="text-slate-500 block text-[10px]">UPDATED</span>
              <span className="text-xs font-bold text-slate-700">
                {card?.generated_at ? new Date(card.generated_at).toLocaleDateString() : "Today"}
              </span>
            </div>
          </div>
        </div>

        {/* Known Allergies Alert Box */}
        <div className="bg-rose-50 border-2 border-rose-300 rounded-2xl p-4 flex items-center space-x-4">
          <div className="w-10 h-10 rounded-xl bg-rose-600 text-white flex items-center justify-center font-black shrink-0">
            <AlertTriangle className="w-6 h-6 stroke-[2.5]" />
          </div>
          <div>
            <span className="text-xs font-black uppercase tracking-wider text-rose-900 block">
              {t("allergies_label")}
            </span>
            <div className="flex flex-wrap gap-2 mt-1">
              {card?.allergies?.length > 0 ? (
                card.allergies.map((allergy, idx) => (
                  <span
                    key={idx}
                    className="px-3 py-1 bg-rose-600 text-white text-xs font-black rounded-lg uppercase tracking-wide shadow-xs"
                  >
                    ⚠ {allergy}
                  </span>
                ))
              ) : (
                <span className="text-xs font-bold text-slate-600">No known drug allergies reported.</span>
              )}
            </div>
          </div>
        </div>

        {/* Clinical Conditions & Notes */}
        {card?.emergency_notes && (
          <div className="bg-slate-50 rounded-2xl p-4 border border-slate-200 text-xs">
            <span className="font-black text-slate-700 uppercase tracking-wider block mb-1">
              Clinical Conditions / Notes:
            </span>
            <p className="text-slate-900 font-medium">{card.emergency_notes}</p>
          </div>
        )}

        {/* Active Medications Table */}
        <div className="space-y-3">
          <div className="flex items-center space-x-2">
            <Pill className="w-5 h-5 text-teal-700" />
            <h3 className="text-base font-black uppercase tracking-wider text-slate-950">
              {t("active_medicines")} ({card?.active_medications?.length || 0})
            </h3>
          </div>

          <div className="border border-slate-300 rounded-2xl overflow-hidden">
            <table className="w-full text-left text-xs">
              <thead className="bg-slate-900 text-white uppercase text-[11px] font-black">
                <tr>
                  <th className="py-2.5 px-3">Medicine</th>
                  <th className="py-2.5 px-3">Strength</th>
                  <th className="py-2.5 px-3">Schedule</th>
                  <th className="py-2.5 px-3">Instructions</th>
                  <th className="py-2.5 px-3">Purpose</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200">
                {card?.active_medications?.map((m, idx) => (
                  <tr key={idx} className={idx % 2 === 0 ? "bg-white" : "bg-slate-50/70"}>
                    <td className="py-2.5 px-3 font-black text-slate-950">
                      {m.name}
                      {m.brand && <span className="text-[11px] text-slate-500 font-normal block">({m.brand})</span>}
                    </td>
                    <td className="py-2.5 px-3 font-bold text-teal-800">{m.strength}</td>
                    <td className="py-2.5 px-3 font-medium text-slate-700">
                      {m.frequency?.replace(/_/g, " ")} ({m.timing})
                    </td>
                    <td className="py-2.5 px-3 text-slate-600 font-medium">
                      {t(`instruction_${m.instructions}`)}
                    </td>
                    <td className="py-2.5 px-3 text-slate-500 italic text-[11px]">{m.purpose || "--"}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>

        {/* Emergency Contacts (Consent-Enforced) */}
        <div className="space-y-3 pt-2">
          <div className="flex items-center space-x-2">
            <Phone className="w-5 h-5 text-teal-700" />
            <h3 className="text-base font-black uppercase tracking-wider text-slate-950">
              {t("emergency_contacts")}
            </h3>
          </div>

          {card?.emergency_contacts?.length > 0 ? (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              {card.emergency_contacts.map((contact, idx) => (
                <div
                  key={idx}
                  className="bg-teal-50/50 border border-teal-200 rounded-2xl p-4 flex items-center justify-between"
                >
                  <div>
                    <span className="font-black text-slate-900 text-sm block">{contact.name}</span>
                    <span className="text-xs font-semibold text-teal-800">
                      Relationship: {contact.relationship}
                    </span>
                    <span className="text-xs font-extrabold text-slate-900 block mt-1">
                      {contact.phone}
                    </span>
                  </div>
                  <span className="text-[10px] font-black uppercase bg-teal-100 text-teal-900 px-2 py-0.5 rounded border border-teal-300">
                    Verified
                  </span>
                </div>
              ))}
            </div>
          ) : (
            <div className="bg-slate-50 border border-slate-200 rounded-2xl p-4 text-xs text-slate-600 font-medium">
              No emergency contacts shared. (Caregiver contact sharing can be enabled in Privacy & Consent Center).
            </div>
          )}
        </div>

        {/* Card Footer / Disclaimer */}
        <div className="border-t-2 border-slate-900 pt-4 flex items-start space-x-3 text-[11px] text-slate-600 leading-tight">
          <Info className="w-4 h-4 text-slate-500 shrink-0 mt-0.5" />
          <p>
            {card?.disclaimer ||
              "This card is for emergency information coordination. It does not replace professional medical advice, diagnosis, or treatment. In a medical emergency, immediately contact local emergency healthcare services."}
          </p>
        </div>
      </div>
    </div>
  );
};

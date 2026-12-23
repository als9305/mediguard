import React, { useState, useEffect } from "react";
import { api } from "../services/api";
import { useLanguage } from "../context/LanguageContext";
import { useDemo } from "../context/DemoContext";
import { useSeniorMode } from "../context/SeniorModeContext";
import {
  Plus, Sparkles, ShieldCheck, Clock,
  Volume2, AlertCircle, Trash2, CheckCircle2, Search,
  ClipboardList, Activity, Building2, Eye, Pill
} from "lucide-react";
import { speechService } from "../services/speech";
import { MedicineImage } from "../components/MedicineImage";
import { MedicineDetailModal } from "../components/MedicineDetailModal";
import { ReadAloudButton } from "../components/ReadAloudButton";

const getSimplePurpose = (med, tr) => {
  const text = `${med.brand_name || ""} ${med.generic_name || ""}`.toLowerCase();
  if (
    text.includes("ultrafen") ||
    text.includes("aceclo") ||
    text.includes("diclo") ||
    text.includes("pain") ||
    text.includes("paracet") ||
    text.includes("dolo") ||
    text.includes("crocin")
  ) {
    return tr("Pain & swelling relief", "दर्द और सूजन में राहत", "अंगदुखी व सूज कमी करण्यासाठी");
  }
  if (
    text.includes("ultracal") ||
    text.includes("calcium") ||
    text.includes("vitamin d") ||
    text.includes("bone") ||
    text.includes("shelcal")
  ) {
    return tr("Bone & joint strength", "हड्डियों व जोड़ों की मजबूती", "हाडे व सांधे मजबूत ठेवण्यासाठी");
  }
  if (
    text.includes("omepraz") ||
    text.includes("pan") ||
    text.includes("acid") ||
    text.includes("gas") ||
    text.includes("rabepraz") ||
    text.includes("antacid")
  ) {
    return tr("Acidity & stomach protection", "पेट की गैस व जलन से बचाव", "पित्त व जळजळ शांत करण्यासाठी");
  }
  if (
    text.includes("progut") ||
    text.includes("gut") ||
    text.includes("probiotic") ||
    text.includes("digest")
  ) {
    return tr("Digestive & gut care", "पाचन व पेट का स्वास्थ्य", "पचनक्रिया व पोटाचे आरोग्य");
  }
  if (
    text.includes("metformin") ||
    text.includes("sugar") ||
    text.includes("diabet") ||
    text.includes("glycomet")
  ) {
    return tr("Blood sugar control", "ब्लड शुगर नियंत्रण", "रक्तातील साखर नियंत्रण");
  }
  if (
    text.includes("amlo") ||
    text.includes("telmi") ||
    text.includes("pressure") ||
    text.includes("bp")
  ) {
    return tr("Blood pressure control", "बीपी नियंत्रण", "रक्तदाब नियंत्रण");
  }
  if (
    text.includes("statin") ||
    text.includes("atorva") ||
    text.includes("cholesterol")
  ) {
    return tr("Cholesterol & heart care", "कोलेस्ट्रॉल व हृदय सुरक्षा", "कोलेस्टेरॉल व हृदय सुरक्षा");
  }
  if (med.purpose && med.purpose !== "Prescribed by doctor" && med.purpose !== "Prescribed medication") {
    return med.purpose;
  }
  return tr("Prescribed wellness therapy", "डॉक्टर द्वारा निर्धारित दवा", "डॉक्टरांनी दिलेले औषध");
};

export const MedicationsPage = ({ onOpenExplainer, onNavigate }) => {
  const { language, t, tr } = useLanguage();
  const { refreshKey, triggerRefresh } = useDemo();
  const { seniorMode } = useSeniorMode();

  const [medications, setMedications] = useState([]);
  const [inventoryMap, setInventoryMap] = useState({});
  const [nextDoseMap, setNextDoseMap] = useState({});
  const [loading, setLoading] = useState(true);
  const [showAddModal, setShowAddModal] = useState(false);
  const [selectedDetailMed, setSelectedDetailMed] = useState(null);
  const [toastMsg, setToastMsg] = useState("");

  // Autocomplete search state in Add Modal
  const [searchQuery, setSearchQuery] = useState("");
  const [searchResults, setSearchResults] = useState([]);
  const [matchedPreview, setMatchedPreview] = useState(null);

  const [newMed, setNewMed] = useState({
    brand_name: "",
    generic_name: "",
    strength: "",
    strength_value: 500,
    strength_unit: "mg",
    form: "tablet",
    dosage_form: "Tablet",
    dosage: "1 tablet",
    dose_amount: 1,
    dose_unit: "tablet",
    frequency: "twice_daily",
    timing: "morning_night",
    instructions: "after_meal",
    meal_relation: "after_meal",
    purpose: "",
    precautions: "",
    manufacturer: "",
    medicine_identifier: "",
    image_url: "",
    image_source: "",
    image_verification_status: "API_MATCHED",
    source: "VERIFIED_PRESCRIPTION"
  });
  const [submitError, setSubmitError] = useState("");
  const [actionInProgress, setActionInProgress] = useState("");

  const loadMeds = async () => {
    try {
      setLoading(true);
      const [medsData, invData, schedData] = await Promise.all([
        api.getMedications(),
        api.getInventory().catch(() => []),
        api.getTodaySchedule().catch(() => null)
      ]);
      setMedications(medsData || []);

      // Map inventory by medication_id
      const iMap = {};
      (Array.isArray(invData) ? invData : []).forEach((item) => {
        iMap[item.medication_id] = item;
      });
      setInventoryMap(iMap);

      // Map today's next pending dose by medication_id
      const nMap = {};
      if (schedData) {
        const allDoses = [
          ...(schedData.morning || []),
          ...(schedData.afternoon || []),
          ...(schedData.night || [])
        ];
        allDoses.forEach((d) => {
          if (!nMap[d.medication_id] && d.status !== "TAKEN") {
            nMap[d.medication_id] = d;
          }
        });
      }
      setNextDoseMap(nMap);
    } catch (e) {
      console.error(e);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadMeds();
  }, [refreshKey]);

  // Autocomplete search effect
  useEffect(() => {
    if (!showAddModal) return;
    let active = true;
    api
      .searchMedicines(searchQuery)
      .then((res) => {
        if (active) setSearchResults(Array.isArray(res) ? res : []);
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, [searchQuery, showAddModal]);

  const handleSelectAutocomplete = (item) => {
    setMatchedPreview(item);
    setNewMed((prev) => ({
      ...prev,
      brand_name: item.brand_name,
      generic_name: item.generic_name,
      strength: item.strength,
      strength_value: item.strength_value || 500,
      strength_unit: item.strength_unit || "mg",
      dosage_form: item.dosage_form || "Tablet",
      form: (item.dosage_form || "tablet").toLowerCase(),
      manufacturer: item.manufacturer || "",
      medicine_identifier: item.medicine_identifier || "",
      image_url: item.image_url || "",
      image_source: item.image_source || "eVitalRx Medicine API",
      image_verification_status: item.verification_status || "API_MATCHED",
      purpose: item.purpose || prev.purpose,
      precautions: item.precautions || prev.precautions,
      instructions: item.instructions || prev.instructions
    }));
    setSearchQuery("");
  };

  const handleSpeakSnippet = (label, text) => {
    speechService.speak(text, language);
  };

  const handleTakeDoseFromCard = async (doseId, brandTitle) => {
    try {
      setActionInProgress(doseId);
      await api.takeDose(doseId, "patient");
      setToastMsg(t("medications.toast_taken", { name: brandTitle }));
      await loadMeds();
      triggerRefresh();
      setTimeout(() => setToastMsg(""), 4000);
    } catch (err) {
      console.error("Failed to confirm dose:", err);
    } finally {
      setActionInProgress("");
    }
  };

  const handleVerify = async (medId) => {
    try {
      setActionInProgress(medId);
      await api.verifyMedication(medId);
      await loadMeds();
      triggerRefresh();
    } catch (err) {
      console.error("Failed to verify medication", err);
    } finally {
      setActionInProgress("");
    }
  };

  const handleDeactivate = async (medId, medName) => {
    if (!window.confirm(t("medications.discontinue_confirm", { name: medName }))) {
      return;
    }
    try {
      setActionInProgress(medId);
      await api.deactivateMedication(medId);
      await loadMeds();
      triggerRefresh();
    } catch (err) {
      console.error("Failed to discontinue medication", err);
    } finally {
      setActionInProgress("");
    }
  };

  const handleAddMed = async (e) => {
    e.preventDefault();
    if ((!newMed.brand_name && !newMed.generic_name) || !newMed.strength) {
      setSubmitError(t("medications.validation_error"));
      return;
    }

    try {
      await api.addMedication({
        ...newMed,
        generic_name: newMed.generic_name || newMed.brand_name,
        brand_name: newMed.brand_name || `${newMed.generic_name} ${newMed.strength} Tablet`,
        dosage: `${newMed.dose_amount} ${newMed.dose_unit}`,
        meal_relation: newMed.instructions,
        verification_status: newMed.source === "VERIFIED_PRESCRIPTION" ? "verified" : "unverified"
      });
      setShowAddModal(false);
      setMatchedPreview(null);
      setNewMed({
        brand_name: "",
        generic_name: "",
        strength: "",
        strength_value: 500,
        strength_unit: "mg",
        form: "tablet",
        dosage_form: "Tablet",
        dosage: "1 tablet",
        dose_amount: 1,
        dose_unit: "tablet",
        frequency: "twice_daily",
        timing: "morning_night",
        instructions: "after_meal",
        meal_relation: "after_meal",
        purpose: "",
        precautions: "",
        manufacturer: "",
        medicine_identifier: "",
        image_url: "",
        image_source: "",
        image_verification_status: "API_MATCHED",
        source: "VERIFIED_PRESCRIPTION"
      });
      await loadMeds();
      triggerRefresh();
    } catch (err) {
      setSubmitError(err.message);
    }
  };

  return (
    <div className="w-full max-w-[1440px] mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-8 animate-fadeIn">
      {toastMsg && (
        <div className="bg-emerald-600 text-white font-bold p-4 rounded-2xl shadow-lg flex items-center justify-between">
          <div className="flex items-center space-x-2">
            <CheckCircle2 className="w-5 h-5" />
            <span>{toastMsg}</span>
          </div>
        </div>
      )}

      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h2 className="text-3xl font-black text-slate-900 tracking-tight">{t("medications.title")}</h2>
          <p className="text-xs sm:text-sm text-slate-500 font-medium mt-1">
            {t("medications.subtitle")}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <ReadAloudButton
            getText={() =>
              `${t("medications.title")}. ${medications
                .map(
                  (m) =>
                    `${m.brand_name || m.generic_name}, ${m.generic_name}, ${m.strength}, ${t(
                      m.frequency || "once_daily"
                    )}, ${t(`instruction_${m.instructions || m.meal_relation}`)}`
                )
                .join(". ")}`
            }
          />
          {onNavigate && (
            <button
              onClick={() => onNavigate("reports")}
              className="flex items-center space-x-2 px-4 py-2.5 rounded-xl bg-white border border-teal-300 hover:bg-teal-50 text-teal-800 font-bold text-sm shadow-xs transition cursor-pointer"
            >
              <ClipboardList className="w-4 h-4 text-teal-700" />
              <span>{t("dashboard.view_detailed_report")}</span>
            </button>
          )}
          {onNavigate && (
            <button
              onClick={() => onNavigate("scanner")}
              className="flex items-center space-x-2 px-4 py-2.5 rounded-xl bg-teal-700 hover:bg-teal-800 text-white font-bold text-sm shadow-md transition active:scale-95 cursor-pointer"
            >
              <Plus className="w-4 h-4 stroke-[3]" />
              <span>{tr("Upload prescription", "प्रिस्क्रिप्शन अपलोड करें", "प्रिस्क्रिप्शन अपलोड करा")}</span>
            </button>
          )}
        </div>
      </div>

      {/* Medication Cards Grid — STRICT 1-7 DISPLAY HIERARCHY */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-2 gap-6">
        {loading ? (
          <p className="col-span-2 text-center py-12 text-slate-400">{t("medications.loading")}</p>
        ) : medications.length === 0 ? (
          <div className="col-span-2 rounded-3xl border border-dashed border-slate-300 bg-white p-10 text-center">
            <Pill className="w-9 h-9 mx-auto text-slate-400 mb-3" />
            <h3 className="text-lg font-bold text-slate-800">
              {tr("No confirmed medications yet", "अभी तक कोई पुष्टि की गई दवा नहीं है", "अद्याप पुष्टी केलेली औषधे नाहीत")}
            </h3>
            <p className="mt-2 text-sm text-slate-500">
              {tr(
                "Upload a prescription and confirm the extracted details to create your medication plan.",
                "अपनी दवा योजना बनाने के लिए प्रिस्क्रिप्शन अपलोड करें और निकाली गई जानकारी की पुष्टि करें।",
                "औषध योजना तयार करण्यासाठी प्रिस्क्रिप्शन अपलोड करा आणि काढलेल्या तपशीलांची पुष्टी करा."
              )}
            </p>
            {onNavigate && (
              <button
                onClick={() => onNavigate("scanner")}
                className="mt-5 px-5 py-2.5 rounded-xl bg-teal-700 hover:bg-teal-800 text-white font-bold"
              >
                {tr("Upload prescription", "प्रिस्क्रिप्शन अपलोड करें", "प्रिस्क्रिप्शन अपलोड करा")}
              </button>
            )}
          </div>
        ) : (
          medications.map((med) => {
            const isVerified = (med.verification_status || "").toLowerCase() === "verified";
            const brandTitle = med.brand_name || `${med.generic_name} ${med.strength} Tablet`;
            const genericName = med.generic_name;
            const inv = inventoryMap[med.id];
            const nextDose = nextDoseMap[med.id];
            const stockQty = inv?.current_quantity;
            const estDays = inv?.estimated_days_remaining;

            return (
              <div
                key={med.id}
                className="bg-white rounded-3xl p-6 border border-slate-200/90 shadow-sm hover:shadow-md transition flex flex-col justify-between"
              >
                <div>
                  {/* Provenance and Verification Badges */}
                  <div className="flex flex-wrap items-center justify-between gap-2 mb-4">
                    <div className="flex items-center gap-2">
                      <span
                        className={`inline-flex items-center space-x-1 px-2.5 py-0.5 rounded-md text-[10px] font-black uppercase tracking-wider ${
                          med.source === "VERIFIED_PRESCRIPTION" || med.source === "OCR_CONFIRMED"
                            ? "bg-teal-50 text-teal-800 border border-teal-200"
                            : med.source === "DOCTOR_ORDER"
                            ? "bg-blue-50 text-blue-800 border border-blue-200"
                            : "bg-amber-50 text-amber-800 border border-amber-200"
                        }`}
                      >
                        <span>{t(med.source || "VERIFIED_PRESCRIPTION")}</span>
                      </span>
                      {med.manufacturer && (
                        <span className="text-[11px] font-semibold text-slate-500 flex items-center gap-1">
                          <Building2 className="w-3 h-3 text-slate-400" />
                          {med.manufacturer}
                        </span>
                      )}
                    </div>

                    <div className="flex items-center gap-2">
                      <ReadAloudButton
                        compact={true}
                        text={`${brandTitle}. ${genericName}. ${med.strength}. ${t(
                          med.frequency || "once_daily"
                        )}. ${t(`instruction_${med.instructions || med.meal_relation}`)}. ${t(
                          "medications.tablets_remaining",
                          { count: stockQty ?? tr("not recorded", "दर्ज नहीं", "नोंद नाही") }
                        )}.`}
                      />
                      <span
                        className={`inline-flex items-center space-x-1 px-2.5 py-0.5 rounded-md text-[10px] font-black uppercase tracking-wider ${
                          isVerified
                            ? "bg-emerald-50 text-emerald-800 border border-emerald-200"
                            : "bg-rose-50 text-rose-800 border border-rose-200"
                        }`}
                      >
                        {isVerified ? (
                          <>
                            <ShieldCheck className="w-3 h-3 text-emerald-600 inline mr-1" />
                            <span>{t("medications.verified")}</span>
                          </>
                        ) : (
                          <>
                            <AlertCircle className="w-3 h-3 text-rose-600 inline mr-1" />
                            <span>{t("medications.unverified")}</span>
                          </>
                        )}
                      </span>
                    </div>
                  </div>

                  {/* MAIN CARD BODY: STRICT 1-7 DISPLAY ORDER + VERIFIED MEDICINE IMAGE */}
                  <div className="flex flex-col sm:flex-row items-start justify-between gap-4">
                    <div className="flex-1 space-y-1.5">
                      {/* 1. BRAND / TABLET NAME — FIRST (Largest, boldest visual hierarchy) */}
                      <h3
                        onClick={() => setSelectedDetailMed(med)}
                        className={`${
                          seniorMode ? "text-2xl" : "text-xl"
                        } font-black text-slate-900 tracking-tight hover:text-teal-700 cursor-pointer transition`}
                      >
                        {brandTitle}
                      </h3>

                      {/* 2. ACTIVE INGREDIENT / GENERIC NAME — SECOND (Immediately underneath) */}
                      <p className={`${seniorMode ? "text-lg" : "text-base"} font-extrabold text-teal-700`}>
                        {genericName}
                      </p>

                      {/* 3. STRENGTH */}
                      <div className="pt-0.5">
                        <span className="inline-block px-3 py-0.5 bg-slate-900 text-white text-xs font-black rounded-lg tracking-wide">
                          {med.strength}
                        </span>
                        <span className="ml-2 text-xs font-bold text-slate-500 capitalize">
                          • {t(med.dosage_form || med.form || "Tablet")}
                        </span>
                      </div>

                      {/* 4. DOSAGE / FREQUENCY */}
                      <div className="pt-2 text-xs sm:text-sm font-bold text-slate-800 flex items-center gap-2">
                        <span>💊 {med.dosage || `${med.dose_amount || 1} ${t("medications.form_tablet")}`}</span>
                        <span>•</span>
                        <span className="capitalize">{t(med.frequency || "once_daily")}</span>
                      </div>

                      {/* 5. TIMING / MEAL INSTRUCTION */}
                      <div className="text-xs sm:text-sm font-semibold text-slate-700 flex items-center gap-2">
                        <span>🕐 {t(`instruction_${med.instructions || med.meal_relation}`)}</span>
                        <span className="text-slate-400">•</span>
                        <span className="text-slate-600 capitalize">{t(med.timing || "morning")}</span>
                      </div>

                      {/* 6. NEXT DOSE */}
                      <div className="pt-1">
                        <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-xl bg-teal-50 border border-teal-200 text-teal-900 text-xs font-extrabold">
                          <Clock className="w-3.5 h-3.5 text-teal-600" />
                          {nextDose
                            ? `${t("medications.next_dose")} ${nextDose.scheduled_time} (${t(nextDose.time_of_day)})`
                            : `${t("medications.next_dose_completed")}`}
                        </span>
                      </div>

                      {/* 7. STOCK / DAYS REMAINING */}
                      <div className="pt-1 flex flex-wrap items-center gap-2 text-xs font-bold">
                        {stockQty != null && (
                        <span
                          className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-xl border ${
                            stockQty <= 6
                              ? "bg-rose-50 border-rose-200 text-rose-800"
                              : "bg-slate-50 border-slate-200 text-slate-700"
                          }`}
                        >
                          📦 {t("medications.tablets_remaining", { count: stockQty })}
                        </span>
                        )}
                        {estDays != null && (
                          <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-xl bg-indigo-50/70 border border-indigo-200 text-indigo-800">
                            📅 ~{t("medications.days_remaining", { count: estDays })}
                          </span>
                        )}
                        {stockQty == null && (
                          <span className="text-slate-500">
                            {tr("Stock not recorded", "स्टॉक दर्ज नहीं है", "साठा नोंदवलेला नाही")}
                          </span>
                        )}
                      </div>
                    </div>

                    {/* VERIFIED MEDICINE IMAGE */}
                    <div
                      onClick={() => setSelectedDetailMed(med)}
                      className="shrink-0 self-center sm:self-start cursor-pointer"
                    >
                      <MedicineImage medication={med} size="lg" showProvenance={true} />
                    </div>
                  </div>

                  {/* Structured Knowledge Badges (WHY / WHEN / HOW) with Audio Readout */}
                  <div className="mt-4 pt-3 border-t border-slate-100 grid grid-cols-1 sm:grid-cols-3 gap-2">
                    <div
                      onClick={() => onOpenExplainer && onOpenExplainer(med)}
                      className="flex items-center justify-between p-2 rounded-xl bg-teal-50/80 hover:bg-teal-100/80 border border-teal-200 text-xs transition cursor-pointer group"
                      title={tr("Click to explain this medicine", "दवा की जानकारी समझने के लिए क्लिक करें", "औषधाची माहिती समजून घेण्यासाठी क्लिक करा")}
                    >
                      <div className="flex items-center space-x-1.5 overflow-hidden">
                        <span className="px-1.5 py-0.5 rounded bg-teal-700 text-white font-black text-[10px] group-hover:bg-teal-800 transition">
                          {t("medications.why")}
                        </span>
                        <span className="text-teal-950 font-bold truncate">
                          {getSimplePurpose(med, tr)}
                        </span>
                      </div>
                      <button
                        onClick={(e) => {
                          e.stopPropagation();
                          handleSpeakSnippet("WHY", `${brandTitle}. ${genericName}. ${getSimplePurpose(med, tr)}`);
                        }}
                        className="p-1 text-teal-700 hover:text-teal-900 rounded-lg hover:bg-teal-200 shrink-0 cursor-pointer"
                        title={t("medications.why")}
                      >
                        <Volume2 className="w-3.5 h-3.5" />
                      </button>
                    </div>

                    <div className="flex items-center justify-between p-2 rounded-xl bg-sky-50/70 border border-sky-200 text-xs">
                      <div className="flex items-center space-x-1.5 overflow-hidden">
                        <span className="px-1.5 py-0.5 rounded bg-sky-700 text-white font-black text-[10px]">
                          {t("medications.when")}
                        </span>
                        <span className="text-sky-950 font-semibold truncate">
                          {t(med.timing)} • {t(med.frequency)}
                        </span>
                      </div>
                      <button
                        onClick={() =>
                          handleSpeakSnippet(
                            "WHEN",
                            `${brandTitle}. ${t(med.timing)}, ${t(med.frequency)}`
                          )
                        }
                        className="p-1 text-sky-700 hover:text-sky-900 rounded-lg hover:bg-sky-100 shrink-0 cursor-pointer"
                        title={t("medications.when")}
                      >
                        <Volume2 className="w-3.5 h-3.5" />
                      </button>
                    </div>

                    <div className="flex items-center justify-between p-2 rounded-xl bg-amber-50/70 border border-amber-200 text-xs">
                      <div className="flex items-center space-x-1.5 overflow-hidden">
                        <span className="px-1.5 py-0.5 rounded bg-amber-700 text-white font-black text-[10px]">
                          {t("medications.how")}
                        </span>
                        <span className="text-amber-950 font-semibold truncate">
                          {t(`instruction_${med.instructions || med.meal_relation}`)}
                        </span>
                      </div>
                      <button
                        onClick={() =>
                          handleSpeakSnippet(
                            "HOW",
                            `${brandTitle}. ${t(`instruction_${med.instructions || med.meal_relation}`)}`
                          )
                        }
                        className="p-1 text-amber-700 hover:text-amber-900 rounded-lg hover:bg-amber-100 shrink-0 cursor-pointer"
                        title={t("medications.how")}
                      >
                        <Volume2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                </div>

                {/* Primary Card Actions: [ I TOOK IT ], [ REPORT SYMPTOM ], [ DETAILS ], [ EXPLAIN ] */}
                <div className="mt-5 pt-4 border-t border-slate-100 space-y-2.5">
                  <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                    {nextDose ? (
                      <button
                        onClick={() => handleTakeDoseFromCard(nextDose.id, brandTitle)}
                        disabled={actionInProgress === nextDose.id}
                        className="flex items-center justify-center space-x-1.5 py-2.5 px-3 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-black text-xs transition shadow-xs cursor-pointer disabled:opacity-50"
                      >
                        <CheckCircle2 className="w-4 h-4" />
                        <span>{t("medications.i_took_it")}</span>
                      </button>
                    ) : (
                      <button
                        onClick={() => setSelectedDetailMed(med)}
                        className="flex items-center justify-center space-x-1.5 py-2.5 px-3 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 font-bold text-xs transition cursor-pointer"
                      >
                        <CheckCircle2 className="w-4 h-4 text-emerald-600" />
                        <span>{t("medications.doses_logged")}</span>
                      </button>
                    )}

                    <button
                      onClick={() => onNavigate && onNavigate("symptoms")}
                      className="flex items-center justify-center space-x-1.5 py-2.5 px-3 rounded-xl bg-amber-50 hover:bg-amber-100 text-amber-900 border border-amber-200 font-extrabold text-xs transition cursor-pointer"
                    >
                      <Activity className="w-4 h-4 text-amber-700" />
                      <span>{t("medications.report_symptom")}</span>
                    </button>

                    <button
                      onClick={() => setSelectedDetailMed(med)}
                      className="col-span-2 sm:col-span-1 flex items-center justify-center space-x-1.5 py-2.5 px-3 rounded-xl bg-slate-900 hover:bg-slate-800 text-white font-bold text-xs transition cursor-pointer"
                    >
                      <Eye className="w-4 h-4 text-teal-300" />
                      <span>{t("medications.medicine_details")}</span>
                    </button>
                  </div>

                  <div className="flex items-center justify-between gap-2 pt-1">
                    <button
                      onClick={() => onOpenExplainer(med)}
                      className="flex-1 flex items-center justify-center space-x-1.5 py-2 rounded-xl bg-teal-50 hover:bg-teal-100 text-teal-800 font-extrabold text-xs transition border border-teal-200 cursor-pointer"
                    >
                      <Sparkles className="w-3.5 h-3.5 text-teal-600" />
                      <span>
                        {t("medications.explain_title")} ({t("medications.why")} / {t("medications.when")} / {t("medications.how")})
                      </span>
                    </button>

                    {!isVerified && (
                      <button
                        onClick={() => handleVerify(med.id)}
                        disabled={actionInProgress === med.id}
                        className="px-3 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-xs transition cursor-pointer"
                      >
                        {t("medications.verify_btn")}
                      </button>
                    )}

                    <button
                      onClick={() => handleDeactivate(med.id, brandTitle)}
                      disabled={actionInProgress === med.id}
                      className="px-2.5 py-2 text-[11px] font-bold text-slate-400 hover:text-rose-600 transition flex items-center space-x-1 cursor-pointer"
                      title={t("medications.discontinue_title")}
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              </div>
            );
          })
        )}
      </div>

      {/* Medicine Detail Modal */}
      <MedicineDetailModal
        medication={selectedDetailMed}
        isOpen={Boolean(selectedDetailMed)}
        onClose={() => setSelectedDetailMed(null)}
        seniorMode={seniorMode}
      />

      {/* Add Medicine Modal with Autocomplete Verified Medicine Lookup */}
      {showAddModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm animate-fadeIn">
          <div className="bg-white rounded-3xl max-w-lg w-full p-6 shadow-2xl border border-slate-200 max-h-[90vh] overflow-y-auto">
            <h3 className="text-xl font-black text-slate-900 mb-1">{t("medications.add_modal_title")}</h3>
            <p className="text-xs text-slate-500 mb-4">
              {t("medications.add_modal_subtitle")}
            </p>

            {/* Autocomplete Medicine Lookup Box */}
            <div className="mb-4 p-3.5 rounded-2xl bg-teal-50/70 border border-teal-200">
              <label className="block text-[11px] font-black uppercase tracking-wider text-teal-800 mb-1.5">
                {t("medications.search_api_label")}
              </label>
              <div className="relative">
                <Search className="w-4 h-4 text-slate-400 absolute left-3 top-2.5" />
                <input
                  type="text"
                  placeholder={t("medications.search_placeholder")}
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  className="w-full pl-9 pr-3 py-2 rounded-xl bg-white border border-teal-300 text-xs font-semibold focus:outline-none focus:ring-2 focus:ring-teal-500"
                />
              </div>

              {searchResults.length > 0 && (
                <div className="mt-2 max-h-44 overflow-y-auto divide-y divide-slate-100 bg-white rounded-xl border border-slate-200 shadow-sm">
                  {searchResults.map((item) => (
                    <button
                      type="button"
                      key={item.medicine_identifier}
                      onClick={() => handleSelectAutocomplete(item)}
                      className="w-full text-left px-3 py-2 hover:bg-teal-50 flex items-center justify-between gap-2 transition cursor-pointer"
                    >
                      <div>
                        <p className="text-xs font-black text-slate-900">{item.brand_name}</p>
                        <p className="text-[11px] font-bold text-teal-700">
                          {item.generic_name} • {item.strength} • <span className="text-slate-400">{item.manufacturer}</span>
                        </p>
                      </div>
                      <span className="px-2 py-0.5 rounded bg-emerald-50 text-emerald-700 border border-emerald-200 text-[10px] font-bold shrink-0">
                        {t("common.select")}
                      </span>
                    </button>
                  ))}
                </div>
              )}

              {matchedPreview && (
                <div className="mt-3 p-3 rounded-xl bg-white border border-emerald-300 flex items-center gap-3">
                  <MedicineImage medication={matchedPreview} size="sm" showProvenance={false} />
                  <div className="flex-1">
                    <span className="text-[10px] font-black uppercase text-emerald-700 bg-emerald-50 px-2 py-0.5 rounded">
                      {t("medications.verified_api_match")}
                    </span>
                    <p className="text-sm font-black text-slate-900 mt-0.5">{matchedPreview.brand_name}</p>
                    <p className="text-xs font-bold text-teal-700">
                      {matchedPreview.generic_name} — {matchedPreview.strength}
                    </p>
                    <p className="text-[10px] text-slate-500">{matchedPreview.manufacturer}</p>
                  </div>
                </div>
              )}
            </div>

            {submitError && (
              <div className="text-xs text-rose-600 bg-rose-50 p-2.5 rounded-xl mb-3 border border-rose-200">
                {submitError}
              </div>
            )}

            <form onSubmit={handleAddMed} className="space-y-3 text-xs font-semibold text-slate-700">
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block mb-1 font-bold text-slate-900">{t("medications.brand_label")}</label>
                  <input
                    type="text"
                    required
                    placeholder="e.g. Dolo 650 Tablet"
                    value={newMed.brand_name}
                    onChange={(e) => setNewMed({ ...newMed, brand_name: e.target.value })}
                    className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm focus:outline-none focus:ring-2 focus:ring-teal-500"
                  />
                </div>
                <div>
                  <label className="block mb-1 font-bold text-slate-900">{t("medications.generic_label")}</label>
                  <input
                    type="text"
                    required
                    placeholder="e.g. Paracetamol"
                    value={newMed.generic_name}
                    onChange={(e) => setNewMed({ ...newMed, generic_name: e.target.value })}
                    className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm focus:outline-none focus:ring-2 focus:ring-teal-500"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block mb-1 font-bold text-slate-900">{t("medications.strength_label")}</label>
                  <input
                    type="text"
                    required
                    placeholder="e.g. 650 mg"
                    value={newMed.strength}
                    onChange={(e) => setNewMed({ ...newMed, strength: e.target.value })}
                    className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm focus:outline-none"
                  />
                </div>
                <div>
                  <label className="block mb-1">{t("medications.manufacturer_label")}</label>
                  <input
                    type="text"
                    placeholder="e.g. Micro Labs Ltd"
                    value={newMed.manufacturer}
                    onChange={(e) => setNewMed({ ...newMed, manufacturer: e.target.value })}
                    className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm focus:outline-none"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block mb-1">{t("medications.dosage_form_label")}</label>
                  <select
                    value={newMed.form}
                    onChange={(e) =>
                      setNewMed({
                        ...newMed,
                        form: e.target.value,
                        dosage_form: e.target.value.charAt(0).toUpperCase() + e.target.value.slice(1),
                        dose_unit: e.target.value
                      })
                    }
                    className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm focus:outline-none"
                  >
                    <option value="tablet">{t("medications.form_tablet")}</option>
                    <option value="capsule">{t("medications.form_capsule")}</option>
                    <option value="syrup">{t("medications.form_syrup")}</option>
                    <option value="injection">{t("medications.form_injection")}</option>
                    <option value="inhaler">{t("medications.form_inhaler")}</option>
                  </select>
                </div>
                <div>
                  <label className="block mb-1">{t("medications.dose_amount_label")}</label>
                  <input
                    type="number"
                    min="1"
                    value={newMed.dose_amount}
                    onChange={(e) => setNewMed({ ...newMed, dose_amount: Number(e.target.value) || 1 })}
                    className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm focus:outline-none"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block mb-1">{t("medications.frequency_label")}</label>
                  <select
                    value={newMed.frequency}
                    onChange={(e) => setNewMed({ ...newMed, frequency: e.target.value })}
                    className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm focus:outline-none"
                  >
                    <option value="once_daily">{t("medications.freq_once")}</option>
                    <option value="twice_daily">{t("medications.freq_twice")}</option>
                    <option value="thrice_daily">{t("medications.freq_thrice")}</option>
                    <option value="weekly_once">{t("medications.freq_weekly")}</option>
                  </select>
                </div>
                <div>
                  <label className="block mb-1">{t("medications.timing_label")}</label>
                  <select
                    value={newMed.timing}
                    onChange={(e) => setNewMed({ ...newMed, timing: e.target.value })}
                    className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm focus:outline-none"
                  >
                    <option value="morning">{t("schedule.morning")}</option>
                    <option value="afternoon">{t("schedule.afternoon")}</option>
                    <option value="night">{t("schedule.night")}</option>
                    <option value="morning_night">{t("medications.timing_morning_night")}</option>
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block mb-1">{t("medications.meal_relation_label")}</label>
                  <select
                    value={newMed.instructions}
                    onChange={(e) =>
                      setNewMed({ ...newMed, instructions: e.target.value, meal_relation: e.target.value })
                    }
                    className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm focus:outline-none"
                  >
                    <option value="after_meal">{t("medications.instruction_after_meal")}</option>
                    <option value="before_meal">{t("medications.instruction_before_meal")}</option>
                    <option value="with_meal">{t("medications.instruction_with_meal")}</option>
                    <option value="empty_stomach">{t("medications.instruction_empty_stomach")}</option>
                  </select>
                </div>
                <div>
                  <label className="block mb-1">{t("medications.record_source_label")}</label>
                  <select
                    value={newMed.source}
                    onChange={(e) => setNewMed({ ...newMed, source: e.target.value })}
                    className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm focus:outline-none"
                  >
                    <option value="VERIFIED_PRESCRIPTION">{t("medications.source_verified_rx")}</option>
                    <option value="DOCTOR_ORDER">{t("medications.source_doctor_order")}</option>
                    <option value="PATIENT_ENTERED">{t("medications.source_patient_entered")}</option>
                  </select>
                </div>
              </div>

              <div>
                <label className="block mb-1">{t("medications.purpose_label")}</label>
                <input
                  type="text"
                  placeholder="e.g. Fever and mild-to-moderate pain relief"
                  value={newMed.purpose}
                  onChange={(e) => setNewMed({ ...newMed, purpose: e.target.value })}
                  className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm focus:outline-none"
                />
              </div>

              <div className="flex items-center justify-end space-x-2 pt-4 border-t border-slate-100">
                <button
                  type="button"
                  onClick={() => setShowAddModal(false)}
                  className="px-4 py-2 rounded-xl border border-slate-200 text-slate-600 font-bold cursor-pointer"
                >
                  {t("common.cancel")}
                </button>
                <button
                  type="submit"
                  className="px-5 py-2 rounded-xl bg-teal-700 hover:bg-teal-800 text-white font-bold cursor-pointer"
                >
                  {t("medications.save_medication")}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};

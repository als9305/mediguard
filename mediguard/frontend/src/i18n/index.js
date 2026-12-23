import enLocale from "./locales/en.json";
import hiLocale from "./locales/hi.json";
import mrLocale from "./locales/mr.json";
import { TRANSLATIONS as LEGACY_TRANSLATIONS } from "../data/translations";

export const SUPPORTED_LANGUAGES = [
  { code: "en", shortLabel: "EN", label: "English", nativeLabel: "English" },
  { code: "hi", shortLabel: "HI", label: "Hindi", nativeLabel: "हिन्दी" },
  { code: "mr", shortLabel: "MR", label: "Marathi", nativeLabel: "मराठी" }
];

export const LOCALES = {
  en: enLocale,
  hi: hiLocale,
  mr: mrLocale
};

const INTL_LOCALE_MAP = {
  en: "en-IN",
  hi: "hi-IN",
  mr: "mr-IN"
};

export function formatLocalizedDate(dateInput, language = "en") {
  if (!dateInput) return "";
  try {
    const raw = String(dateInput).trim();
    const parsed = raw.length === 10 && /^\d{4}-\d{2}-\d{2}$/.test(raw)
      ? new Date(`${raw}T00:00:00`)
      : new Date(raw);
    if (Number.isNaN(parsed.getTime())) return raw;
    const locale = INTL_LOCALE_MAP[language] || "en-IN";
    return new Intl.DateTimeFormat(locale, {
      day: "numeric",
      month: "long",
      year: "numeric"
    }).format(parsed);
  } catch {
    return String(dateInput);
  }
}

export function formatLocalizedTime(timeInput, language = "en") {
  if (!timeInput) return "";
  try {
    const raw = String(timeInput).trim();
    const match24 = raw.match(/^(\d{1,2}):(\d{2})$/);
    if (match24) {
      const d = new Date(2026, 8, 26, Number(match24[1]), Number(match24[2]));
      const locale = INTL_LOCALE_MAP[language] || "en-IN";
      return new Intl.DateTimeFormat(locale, {
        hour: "numeric",
        minute: "2-digit",
        hour12: true
      }).format(d);
    }
    return raw;
  } catch {
    return String(timeInput);
  }
}

// Phrase & Clinical Term Dictionary for dynamic values and UI strings
export const PHRASE_DICTIONARY = {
  hi: {
    "Overview": "अवलोकन",
    "Medications": "दवाएं",
    "Medication List": "दवाएं",
    "Today's Schedule": "आज का शेड्यूल",
    "Today's Medicines": "आज की दवाएं",
    "Stock & Refills": "दवा स्टॉक",
    "Medicine Stock": "दवा स्टॉक",
    "Prescriptions": "पर्चे",
    "Monitoring": "निगरानी",
    "Adherence": "नियम पालन",
    "Symptoms": "लक्षण",
    "Safety": "सुरक्षा",
    "Safety Check": "सुरक्षा जांच",
    "Care": "देखभाल",
    "Care Network": "केयर नेटवर्क",
    "Clinician Portal": "डॉक्टर पोर्टल",
    "Reports": "रिपोर्ट्स",
    "Privacy & Consent": "गोपनीयता और सहमति",
    "Settings": "सेटिंग्स",
    "Emergency Card": "आपातकालीन कार्ड",
    "View Report": "रिपोर्ट देखें",
    "View Detailed Intake Report": "रिपोर्ट देखें",
    "Add Medicine": "दवा जोड़ें",
    "Add Clinical Medication": "दवा जोड़ें",
    "Take Dose": "दवा ले ली",
    "Mark As Taken": "दवा ले ली",
    "I TOOK IT": "दवा ले ली",
    "Report Symptom": "लक्षण बताएं",
    "REPORT SYMPTOM": "लक्षण बताएं",
    "Medicine Details": "दवा विवरण",
    "Explain Medicine": "दवा समझें",
    "Read Aloud": "ज़ोर से पढ़ें",
    "Stop Reading": "पढ़ना बंद करें",
    "Hear Instructions": "ज़ोर से पढ़ें",
    "Talk": "बोलें",
    "View Schedule": "शेड्यूल देखें",
    "Full Schedule": "शेड्यूल देखें",
    "Manage Stock": "स्टॉक देखें",
    "View Symptoms": "लक्षण देखें",
    "Report / View Log": "लक्षण देखें",
    "Refresh": "रिफ्रेश करें",
    "Refresh Stock": "रिफ्रेश करें",
    "Download Report": "रिपोर्ट डाउनलोड करें",
    "Download Detailed Report": "रिपोर्ट डाउनलोड करें",
    "Print Report": "रिपोर्ट प्रिंट करें",
    "Share with Doctor": "डॉक्टर के साथ साझा करें",
    "View Full Intake Timeline": "रिपोर्ट देखें",
    "once daily": "दिन में एक बार",
    "twice daily": "दिन में दो बार",
    "thrice daily": "दिन में तीन बार",
    "weekly once": "सप्ताह में एक बार",
    "once weekly": "सप्ताह में एक बार",
    "once_daily": "दिन में एक बार",
    "twice_daily": "दिन में दो बार",
    "thrice_daily": "दिन में तीन बार",
    "weekly_once": "सप्ताह में एक बार",
    "once_weekly": "सप्ताह में एक बार",
    "as_needed": "आवश्यकतानुसार",
    "As prescribed": "डॉक्टर के निर्देशानुसार",
    "after_meal": "भोजन के बाद",
    "After meal": "भोजन के बाद",
    "After Meal": "भोजन के बाद",
    "before_meal": "भोजन से पहले",
    "Before meal": "भोजन से पहले",
    "Before Meal": "भोजन से पहले",
    "with_meal": "भोजन के साथ",
    "With meal": "भोजन के साथ",
    "With Meal": "भोजन के साथ",
    "empty_stomach": "खाली पेट",
    "Empty stomach": "खाली पेट",
    "Empty Stomach": "खाली पेट",
    "morning": "सुबह",
    "Morning": "सुबह",
    "afternoon": "दोपहर",
    "Afternoon": "दोपहर",
    "evening": "शाम",
    "Evening": "शाम",
    "night": "रात",
    "Night": "रात",
    "morning_night": "सुबह और रात",
    "Tablet": "टैबलेट",
    "tablet": "टैबलेट",
    "Capsule": "कैप्सूल",
    "capsule": "कैप्सूल",
    "TAKEN": "ले ली गई",
    "MISSED": "छूट गई",
    "NOT_CONFIRMED": "पुष्टि नहीं हुई",
    "REMINDER_SENT": "रिमाइंडर भेजा गया",
    "PENDING": "बाकी",
    "SCHEDULED": "निर्धारित",
    "VERIFIED": "सत्यापित",
    "LIKELY_MATCH": "संभावित मिलान",
    "REVIEW_REQUIRED": "समीक्षा आवश्यक",
    "AMBIGUOUS": "अस्पष्ट / एकाधिक विकल्प",
    "UNRECOGNIZED": "पहचान नहीं हुई",
    "STRENGTH_MISMATCH": "मात्रा मेल नहीं खाती",
    "FORM_MISMATCH": "दवा का रूप मेल नहीं खाता",
    "DATABASE_UNAVAILABLE": "डेटाबेस अनुपलब्ध",
    "OCR_LOW_CONFIDENCE": "कम ओसीआर विश्वसनीयता",
    "UNVERIFIED": "सत्यापन आवश्यक",
    "HEALTHY": "पर्याप्त स्टॉक",
    "LOW_STOCK": "जल्द रिफिल करें",
    "REFILL_DUE": "रिफिल आवश्यक",
    "OUT_OF_STOCK": "स्टॉक समाप्त",
    "Patient": "रोगी",
    "Caregiver": "देखभालकर्ता",
    "Doctor": "डॉक्टर",
    "Clinician": "डॉक्टर",
    "Admin": "एडमिन"
  },
  mr: {
    "Overview": "आढावा",
    "Medications": "औषधे",
    "Medication List": "औषधे",
    "Today's Schedule": "आजचे वेळापत्रक",
    "Today's Medicines": "आजची औषधे",
    "Stock & Refills": "औषध साठा",
    "Medicine Stock": "औषध साठा",
    "Prescriptions": "प्रिस्क्रिप्शन",
    "Monitoring": "निरीक्षण",
    "Adherence": "पालन",
    "Symptoms": "लक्षणे",
    "Safety": "सुरक्षा",
    "Safety Check": "सुरक्षा तपासणी",
    "Care": "काळजी",
    "Care Network": "केअर नेटवर्क",
    "Clinician Portal": "डॉक्टर पोर्टल",
    "Reports": "अहवाल",
    "Privacy & Consent": "गोपनीयता आणि संमती",
    "Settings": "सेटिंग्ज",
    "Emergency Card": "आपत्कालीन कार्ड",
    "View Report": "अहवाल पहा",
    "View Detailed Intake Report": "अहवाल पहा",
    "Add Medicine": "औषध जोडा",
    "Add Clinical Medication": "औषध जोडा",
    "Take Dose": "डोस घेतला",
    "Mark As Taken": "डोस घेतला",
    "I TOOK IT": "डोस घेतला",
    "Report Symptom": "लक्षण नोंदवा",
    "REPORT SYMPTOM": "लक्षण नोंदवा",
    "Medicine Details": "औषध तपशील",
    "Explain Medicine": "औषध समजून घ्या",
    "Read Aloud": "मोठ्याने वाचा",
    "Stop Reading": "वाचन थांबवा",
    "Hear Instructions": "मोठ्याने वाचा",
    "Talk": "बोला",
    "View Schedule": "वेळापत्रक पहा",
    "Full Schedule": "वेळापत्रक पहा",
    "Manage Stock": "साठा पहा",
    "View Symptoms": "लक्षणे पहा",
    "Report / View Log": "लक्षणे पहा",
    "Refresh": "रिफ्रेश करा",
    "Refresh Stock": "रिफ्रेश करा",
    "Download Report": "अहवाल डाउनलोड करा",
    "Download Detailed Report": "अहवाल डाउनलोड करा",
    "Print Report": "अहवाल प्रिंट करा",
    "Share with Doctor": "डॉक्टरांशी शेअर करा",
    "View Full Intake Timeline": "अहवाल पहा",
    "once daily": "दिवसातून एकदा",
    "twice daily": "दिवसातून दोनदा",
    "thrice daily": "दिवसातून तीनदा",
    "weekly once": "आठवड्यातून एकदा",
    "once weekly": "आठवड्यातून एकदा",
    "once_daily": "दिवसातून एकदा",
    "twice_daily": "दिवसातून दोनदा",
    "thrice_daily": "दिवसातून तीनदा",
    "weekly_once": "आठवड्यातून एकदा",
    "once_weekly": "आठवड्यातून एकदा",
    "as_needed": "गरजेनुसार",
    "As prescribed": "डॉक्टरांच्या सल्ल्यानुसार",
    "after_meal": "जेवणानंतर",
    "After meal": "जेवणानंतर",
    "After Meal": "जेवणानंतर",
    "before_meal": "जेवणापूर्वी",
    "Before meal": "जेवणापूर्वी",
    "Before Meal": "जेवणापूर्वी",
    "with_meal": "जेवणासोबत",
    "With meal": "जेवणासोबत",
    "With Meal": "जेवणासोबत",
    "empty_stomach": "उपाशीपोटी",
    "Empty stomach": "उपाशीपोटी",
    "Empty Stomach": "उपाशीपोटी",
    "morning": "सकाळ",
    "Morning": "सकाळ",
    "afternoon": "दुपार",
    "Afternoon": "दुपार",
    "evening": "संध्याकाळ",
    "Evening": "संध्याकाळ",
    "night": "रात्र",
    "Night": "रात्र",
    "morning_night": "सकाळ आणि रात्र",
    "Tablet": "गोळी",
    "tablet": "गोळी",
    "Capsule": "कॅप्सूल",
    "capsule": "कॅप्सूल",
    "TAKEN": "घेतले",
    "MISSED": "राहिले",
    "NOT_CONFIRMED": "पुष्टी नाही",
    "REMINDER_SENT": "रिमाइंडर पाठवला",
    "PENDING": "बाकी",
    "SCHEDULED": "नियोजित",
    "VERIFIED": "सत्यापित",
    "LIKELY_MATCH": "संभाव्य जुळणी",
    "REVIEW_REQUIRED": "पुनरावलोकन आवश्यक",
    "AMBIGUOUS": "अस्पष्ट / एकाधिक पर्याय",
    "UNRECOGNIZED": "ओळखले नाही",
    "STRENGTH_MISMATCH": "मात्रा जुळत नाही",
    "FORM_MISMATCH": "औषधाचे स्वरूप जुळत नाही",
    "DATABASE_UNAVAILABLE": "डेटाबेस अनुपलब्ध",
    "OCR_LOW_CONFIDENCE": "कमी ओसीआर अचूकता",
    "UNVERIFIED": "सत्यापन आवश्यक",
    "HEALTHY": "पुरेसा साठा",
    "LOW_STOCK": "लवकरच रिफिल करा",
    "REFILL_DUE": "रिफिल आवश्यक",
    "OUT_OF_STOCK": "साठा संपला",
    "Patient": "रुग्ण",
    "Caregiver": "काळजीवाहक",
    "Doctor": "डॉक्टर",
    "Clinician": "डॉक्टर",
    "Admin": "अॅडमिन"
  }
};

function toCamelCase(str) {
  return String(str).replace(/_([a-z])/g, (_, c) => c.toUpperCase());
}

function toSnakeCase(str) {
  return String(str).replace(/[A-Z]/g, (c) => `_${c.toLowerCase()}`);
}

function getNestedValue(obj, path) {
  if (!obj || !path) return undefined;
  if (obj[path] !== undefined && typeof obj[path] === "string") {
    return obj[path];
  }
  const parts = String(path).split(".");
  let cur = obj;
  for (const part of parts) {
    if (!cur || typeof cur !== "object") return undefined;
    if (cur[part] !== undefined) {
      cur = cur[part];
    } else if (cur[toCamelCase(part)] !== undefined) {
      cur = cur[toCamelCase(part)];
    } else if (cur[toSnakeCase(part)] !== undefined) {
      cur = cur[toSnakeCase(part)];
    } else {
      return undefined;
    }
  }
  return typeof cur === "string" ? cur : undefined;
}

function humanizeFallbackKey(key) {
  const raw = String(key || "");
  if (raw.includes(" ") && !raw.includes(".")) {
    return raw;
  }
  const segment = raw.includes(".") ? raw.split(".").pop() : raw;
  return segment
    .replace(/([a-z])([A-Z])/g, "$1 $2")
    .replace(/[_-]+/g, " ")
    .replace(/\b\w/g, (c) => c.toUpperCase())
    .trim();
}

export function translateKey(language, key, params = {}) {
  if (!key) return "";
  const lang = LOCALES[language] ? language : "en";

  // 1. Check nested JSON locale (exact or camelCase/snake_case normalized)
  let resolved = getNestedValue(LOCALES[lang], key);

  // 2. Check legacy flat dictionary
  if (resolved === undefined) {
    const legacyDict = LEGACY_TRANSLATIONS[lang] || LEGACY_TRANSLATIONS.en;
    const suffix = String(key).includes(".") ? String(key).split(".").pop() : key;
    resolved = legacyDict?.[key] ?? legacyDict?.[suffix];
  }

  // 3. Check phrase dictionary if key is a direct English phrase or clinical code
  if (resolved === undefined) {
    if (lang === "en") {
      if (PHRASE_DICTIONARY.hi?.[key] !== undefined || PHRASE_DICTIONARY.mr?.[key] !== undefined) {
        resolved = key;
      }
    } else {
      resolved = PHRASE_DICTIONARY[lang]?.[key];
    }
  }

  // 4. Fallback to English nested or legacy dictionary
  if (resolved === undefined) {
    const suffix = String(key).includes(".") ? String(key).split(".").pop() : key;
    resolved =
      getNestedValue(LOCALES.en, key) ??
      LEGACY_TRANSLATIONS.en?.[key] ??
      LEGACY_TRANSLATIONS.en?.[suffix];
  }

  // 5. If key is already a plain human-readable string without dot-notation
  if (resolved === undefined && typeof key === "string" && !key.includes(".")) {
    resolved = key;
  }

  // 6. Never return a raw dotted key or snake_case identifier to the UI
  if (resolved === undefined) {
    if (typeof import.meta !== "undefined" && import.meta.env && import.meta.env.DEV) {
      console.warn(`[i18n] Missing translation key: "${key}" for language "${lang}"`);
    }
    resolved = humanizeFallbackKey(key);
  }

  if (typeof resolved === "string") {
    if (params) {
      Object.keys(params).forEach((k) => {
        resolved = resolved.replace(new RegExp(`\\{${k}\\}`, "g"), params[k]);
      });
    }
    resolved = resolved.replace(/\{[a-zA-Z0-9_]+\}\s*/g, "").trim();
  }

  return resolved;
}

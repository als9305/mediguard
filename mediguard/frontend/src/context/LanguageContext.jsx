import React, { createContext, useContext, useState, useEffect, useCallback } from "react";
import {
  translateKey,
  SUPPORTED_LANGUAGES,
  formatLocalizedDate,
  formatLocalizedTime
} from "../i18n";
import { speechService } from "../services/speech";

const LanguageContext = createContext();

export const LanguageProvider = ({ children }) => {
  const [language, setLanguageState] = useState(() => {
    try {
      const saved = localStorage.getItem("mediguard_lang");
      if (saved && ["en", "hi", "mr"].includes(saved)) {
        return saved;
      }
    } catch {
      // ignore storage errors
    }
    return "en";
  });

  const setLanguage = useCallback((newLang) => {
    if (!["en", "hi", "mr"].includes(newLang)) return;
    speechService.stop();
    setLanguageState(newLang);
    try {
      localStorage.setItem("mediguard_lang", newLang);
    } catch {
      // ignore
    }
    if (typeof document !== "undefined") {
      document.documentElement.lang = newLang;
    }
  }, []);

  useEffect(() => {
    try {
      localStorage.setItem("mediguard_lang", language);
      if (typeof document !== "undefined") {
        document.documentElement.lang = language;
      }
    } catch {
      // ignore
    }
  }, [language]);

  const t = useCallback(
    (key, params = {}) => {
      return translateKey(language, key, params);
    },
    [language]
  );

  // Inline multilingual helper for concise component text.
  const tr = useCallback(
    (enText, hiText, mrText) => {
      if (language === "hi") return hiText || translateKey("hi", enText) || enText;
      if (language === "mr") return mrText || translateKey("mr", enText) || enText;
      return enText;
    },
    [language]
  );

  const formatDate = useCallback(
    (dateInput) => formatLocalizedDate(dateInput, language),
    [language]
  );

  const formatTime = useCallback(
    (timeInput) => formatLocalizedTime(timeInput, language),
    [language]
  );

  return (
    <LanguageContext.Provider
      value={{
        language,
        setLanguage,
        t,
        tr,
        formatDate,
        formatTime,
        supportedLanguages: SUPPORTED_LANGUAGES
      }}
    >
      {children}
    </LanguageContext.Provider>
  );
};

export const useLanguage = () => useContext(LanguageContext);

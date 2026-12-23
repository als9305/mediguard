import React, { useState, useEffect } from "react";
import { Volume2, VolumeX } from "lucide-react";
import { speechService } from "../services/speech";
import { useLanguage } from "../context/LanguageContext";

export const ReadAloudButton = ({
  text,
  getText,
  label,
  compact = false,
  className = "",
  style = {},
  langOverride,
}) => {
  const { language, t } = useLanguage();
  const [speakingThis, setSpeakingThis] = useState(false);

  const resolveText = () => {
    if (typeof getText === "function") {
      return String(getText() || "").replace(/\s+/g, " ").trim();
    }
    if (typeof text === "function") {
      return String(text() || "").replace(/\s+/g, " ").trim();
    }
    return String(text || "").replace(/\s+/g, " ").trim();
  };

  useEffect(() => {
    const unsubscribe = speechService.subscribe((state) => {
      const currentTarget = resolveText();
      if (state.isSpeaking && currentTarget && state.activeText === currentTarget) {
        setSpeakingThis(true);
      } else {
        setSpeakingThis(false);
      }
    });
    return unsubscribe;
  });

  const handleToggleSpeak = (e) => {
    if (e && e.stopPropagation) {
      e.stopPropagation();
    }
    const contentToSpeak = resolveText();
    if (!contentToSpeak) return;

    if (speakingThis && speechService.isSpeaking()) {
      speechService.stop();
      setSpeakingThis(false);
    } else {
      setSpeakingThis(true);
      speechService.speak(contentToSpeak, langOverride || language);
    }
  };

  const buttonText = speakingThis
    ? t("voice.stop_reading")
    : label || t("voice.read_aloud");

  return (
    <button
      type="button"
      onClick={handleToggleSpeak}
      title={buttonText}
      aria-label={buttonText}
      className={`btn btn-secondary btn-sm flex items-center gap-2 ${
        speakingThis ? "border-primary text-primary bg-primary-light" : ""
      } ${className}`}
      style={{
        borderRadius: "999px",
        padding: compact ? "6px 10px" : "6px 14px",
        fontWeight: 700,
        fontSize: compact ? "0.75rem" : "0.8125rem",
        display: "inline-flex",
        alignItems: "center",
        gap: "6px",
        cursor: "pointer",
        transition: "all 0.15s ease",
        ...style,
      }}
    >
      {speakingThis ? <VolumeX size={compact ? 14 : 16} /> : <Volume2 size={compact ? 14 : 16} />}
      {!compact && <span>{buttonText}</span>}
    </button>
  );
};

export default ReadAloudButton;

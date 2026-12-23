// Browser Web Speech API Wrapper with multilingual locale fallbacks.

const LOCALE_MAP = {
  en: "en-IN",
  hi: "hi-IN",
  mr: "mr-IN",
  ta: "ta-IN",
};

class SpeechService {
  constructor() {
    this.synth = typeof window !== "undefined" && "speechSynthesis" in window ? window.speechSynthesis : null;
    this.recognition = null;
    this.isListening = false;
    this.speakingState = false;
    this.pausedState = false;
    this.activeText = "";
    this.voices = [];
    this.listeners = new Set();

    if (typeof window !== "undefined") {
      const SpeechRecognition = window.SpeechRecognition || window.webkitSpeechRecognition;
      if (SpeechRecognition) {
        this.recognition = new SpeechRecognition();
        this.recognition.continuous = false;
        this.recognition.interimResults = false;
      }

      if (this.synth) {
        this.loadVoices();
        if (this.synth.onvoiceschanged !== undefined) {
          this.synth.onvoiceschanged = () => this.loadVoices();
        }
      }
    }
  }

  subscribe(listener) {
    this.listeners.add(listener);
    return () => this.listeners.delete(listener);
  }

  notifyListeners() {
    const snapshot = {
      isSpeaking: this.speakingState,
      isPaused: this.pausedState,
      activeText: this.activeText,
    };
    this.listeners.forEach((cb) => {
      try {
        cb(snapshot);
      } catch (err) {
        console.warn("Speech listener error:", err);
      }
    });
  }

  loadVoices() {
    if (!this.synth) return;
    try {
      this.voices = this.synth.getVoices() || [];
    } catch {
      this.voices = [];
    }
  }

  hasSpeechRecognition() {
    return Boolean(this.recognition);
  }

  hasSpeechSynthesis() {
    return Boolean(this.synth);
  }

  resolveVoice(lang = "en") {
    if (!this.synth) return null;
    if (!this.voices || this.voices.length === 0) {
      this.loadVoices();
    }
    if (!this.voices || this.voices.length === 0) return null;

    const normalized = String(lang || "en").toLowerCase().slice(0, 2);
    const targetLocale = (LOCALE_MAP[normalized] || "en-IN").toLowerCase();

    // 1. Exact locale match (e.g. mr-in, hi-in, en-in)
    const exactMatch = this.voices.find(
      (v) => v.lang && v.lang.replace("_", "-").toLowerCase() === targetLocale
    );
    if (exactMatch) return exactMatch;

    // 2. Language prefix match (mr, hi, en)
    const prefixMatch = this.voices.find(
      (v) => v.lang && v.lang.replace("_", "-").toLowerCase().startsWith(normalized)
    );
    if (prefixMatch) return prefixMatch;

    // 3. For Marathi fallback, Hindi voice shares Devanagari script and reads Marathi cleanly if mr-IN isn't installed
    if (normalized === "mr") {
      const devanagariFallback = this.voices.find(
        (v) => v.lang && v.lang.replace("_", "-").toLowerCase().startsWith("hi")
      );
      if (devanagariFallback) return devanagariFallback;
    }

    // 4. Any Indian locale or English fallback
    return (
      this.voices.find((v) => v.lang && (v.lang.includes("IN") || v.lang.includes("en"))) ||
      this.voices[0] ||
      null
    );
  }

  speak(text, language = "en") {
    return new Promise((resolve) => {
      if (!this.synth || !text) {
        resolve();
        return;
      }

      const cleanText = String(text).replace(/\s+/g, " ").trim();
      if (!cleanText) {
        resolve();
        return;
      }

      try {
        this.synth.cancel();
      } catch {
        // ignore cancel errors
      }

      const normalizedLang = String(language || "en").toLowerCase().slice(0, 2);
      const targetLocale = LOCALE_MAP[normalizedLang] || "en-IN";

      const utterance = new SpeechSynthesisUtterance(cleanText);
      utterance.rate = 0.9;
      utterance.pitch = 1.0;
      utterance.lang = targetLocale;

      const selectedVoice = this.resolveVoice(normalizedLang);
      if (selectedVoice) {
        utterance.voice = selectedVoice;
      }

      this.speakingState = true;
      this.pausedState = false;
      this.activeText = cleanText;
      this.notifyListeners();

      utterance.onend = () => {
        this.speakingState = false;
        this.pausedState = false;
        this.activeText = "";
        this.notifyListeners();
        resolve();
      };

      utterance.onerror = (e) => {
        this.speakingState = false;
        this.pausedState = false;
        this.activeText = "";
        this.notifyListeners();
        if (e && e.error !== "canceled" && e.error !== "interrupted") {
          console.warn("Speech synthesis warning:", e.error || e);
        }
        resolve();
      };

      try {
        this.synth.speak(utterance);
      } catch (err) {
        this.speakingState = false;
        this.pausedState = false;
        this.activeText = "";
        this.notifyListeners();
        console.warn("Speech synthesis speak error:", err);
        resolve();
      }
    });
  }

  stop() {
    if (this.synth) {
      try {
        this.synth.cancel();
      } catch {
        // ignore
      }
    }
    this.speakingState = false;
    this.pausedState = false;
    this.activeText = "";
    this.notifyListeners();
  }

  stopSpeaking() {
    this.stop();
  }

  pause() {
    if (this.synth && this.speakingState && !this.pausedState) {
      try {
        this.synth.pause();
        this.pausedState = true;
        this.notifyListeners();
      } catch {
        // ignore
      }
    }
  }

  resume() {
    if (this.synth && this.pausedState) {
      try {
        this.synth.resume();
        this.pausedState = false;
        this.notifyListeners();
      } catch {
        // ignore
      }
    }
  }

  isSpeaking() {
    if (!this.synth) return false;
    return Boolean(this.speakingState || this.synth.speaking);
  }

  listen({ onResult, onError, onEnd, lang = "mr" }) {
    if (!this.recognition) {
      if (onError) {
        onError("Voice recognition is not supported in this browser. Please use the buttons or text input.");
      }
      return;
    }

    if (this.isListening) {
      try {
        this.recognition.abort();
      } catch {
        // ignore
      }
    }

    const normalized = String(lang || "en").toLowerCase().slice(0, 2);
    const targetLang = LOCALE_MAP[normalized] || "en-IN";

    this.recognition.lang = targetLang;

    this.recognition.onstart = () => {
      this.isListening = true;
    };

    this.recognition.onresult = (event) => {
      const transcript = event.results[0][0].transcript;
      if (onResult) onResult(transcript);
    };

    this.recognition.onerror = (event) => {
      this.isListening = false;
      console.warn("Speech recognition error:", event.error);
      if (onError) onError(event.error);
    };

    this.recognition.onend = () => {
      this.isListening = false;
      if (onEnd) onEnd();
    };

    try {
      this.recognition.start();
    } catch (e) {
      this.isListening = false;
      if (onError) onError(e.message);
    }
  }

  stopListening() {
    if (this.recognition && this.isListening) {
      try {
        this.recognition.stop();
      } catch {
        // ignore
      }
      this.isListening = false;
    }
  }
}

export const speechService = new SpeechService();

export const speak = (text, language) => speechService.speak(text, language);
export const stop = () => speechService.stop();
export const stopSpeaking = () => speechService.stopSpeaking();
export const pause = () => speechService.pause();
export const resume = () => speechService.resume();
export const isSpeaking = () => speechService.isSpeaking();
export const subscribeSpeechState = (listener) => speechService.subscribe(listener);

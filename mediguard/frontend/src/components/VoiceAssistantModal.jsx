import React, { useState, useEffect, useRef } from "react";
import { useLanguage } from "../context/LanguageContext";
import { useDemo } from "../context/DemoContext";
import { speechService } from "../services/speech";
import { api } from "../services/api";
import { Mic, MicOff, Volume2, X, Sparkles, CheckCircle2, ShieldAlert, Send, Bot, User } from "lucide-react";

export const VoiceAssistantModal = ({ isOpen, onClose }) => {
  const { language, t, tr } = useLanguage();
  const { triggerRefresh } = useDemo();

  const [isListening, setIsListening] = useState(false);
  const [transcript, setTranscript] = useState("");
  const [inputText, setInputText] = useState("");
  const [chatHistory, setChatHistory] = useState([]);
  const [isSpeaking, setIsSpeaking] = useState(false);
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState("");
  const chatEndRef = useRef(null);

  useEffect(() => {
    if (isOpen) {
      setTranscript("");
      setInputText("");
      setErrorMsg("");
      const initialGreeting = tr(
        "Hello! I am your MediGuard health assistant. You can speak or ask me anything — about your medicines, doses, food tips, or daily wellness.",
        "नमस्ते! मैं आपका मेडीगार्ड स्वास्थ्य सहायक हूँ। आप मुझसे अपनी दवाओं, खुराक, खान-पान या सेहत के बारे में कुछ भी पूछ सकते हैं।",
        "नमस्कार! मी तुमचा मेडीगार्ड आरोग्य सोबती आहे. तुम्ही कोणत्याही औषधाबद्दल, आहाराबद्दल किंवा आरोग्याबद्दल मला विचारू शकता."
      );
      setChatHistory([
        { sender: "assistant", text: initialGreeting, intent: "GREETING" }
      ]);
    } else {
      speechService.stopListening();
      speechService.stopSpeaking();
    }
  }, [isOpen, language]);

  useEffect(() => {
    chatEndRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [chatHistory, loading]);

  if (!isOpen) return null;

  const handleStartListening = () => {
    setErrorMsg("");
    setTranscript("");
    setIsListening(true);
    speechService.stopSpeaking();

    speechService.listen({
      lang: language,
      onResult: (text) => {
        setTranscript(text);
        setIsListening(false);
        sendQuery(text);
      },
      onError: (err) => {
        setIsListening(false);
        setErrorMsg("Voice input note: " + err + ". You can also type your question below.");
      },
      onEnd: () => {
        setIsListening(false);
      }
    });
  };

  const handleStopListening = () => {
    speechService.stopListening();
    setIsListening(false);
  };

  const sendQuery = async (queryText) => {
    const textToSend = (queryText || inputText).trim();
    if (!textToSend) return;

    // Add user message to history
    setChatHistory((prev) => [...prev, { sender: "user", text: textToSend }]);
    setInputText("");
    setTranscript("");
    setLoading(true);
    setErrorMsg("");

    try {
      const res = await api.queryAssistant(textToSend, language);
      setChatHistory((prev) => [
        ...prev,
        {
          sender: "assistant",
          text: res.response_text,
          intent: res.intent,
          action_taken: res.action_taken,
          speak_text: res.speak_text,
          lang: res.language || language
        }
      ]);

      if (res.action_taken === "dose_confirmed") {
        triggerRefresh();
      }

      // Automatically speak the response
      setIsSpeaking(true);
      await speechService.speak(res.speak_text, res.language || language);
      setIsSpeaking(false);
    } catch (e) {
      setErrorMsg(tr("Unable to process query: ", "प्रश्न संसाधित करने में असमर्थ: ", "प्रश्न प्रक्रिया करण्यास असमर्थ: ") + e.message);
    } finally {
      setLoading(false);
    }
  };

  const handleFormSubmit = (e) => {
    e.preventDefault();
    if (inputText.trim() && !loading) {
      sendQuery(inputText.trim());
    }
  };

  const quickQuestions = language === "mr" ? [
    "मोक्सीलाइफ ड्युओ कशासाठी आहे?",
    "मी औषध घेतले.",
    "माझी पुढची औषध कोणती?",
    "मी औषध दुधासोबत घेऊ का?",
    "आजची औषधे कोणती?",
    "माझे औषध पालन कसे आहे?",
    "मला एक आरोग्य सल्ला द्या"
  ] : language === "hi" ? [
    "मोक्सिलाइफ डुओ किस लिए है?",
    "मैंने दवा ले ली।",
    "मेरी अगली दवा कौन सी है?",
    "क्या मैं दवा दूध के साथ ले सकता हूँ?",
    "आज की दवाएं क्या हैं?",
    "मेरा दवा पालन कैसा है?",
    "मुझे कोई अच्छी सेहत सलाह दें"
  ] : [
    "What is Moxilife Duo for?",
    "I took it.",
    "Can I take paracetamol with milk?",
    "What medicine do I take now?",
    "What are today's medicines?",
    "How is my adherence?",
    "Tell me a health tip"
  ];

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-black/60 backdrop-blur-sm animate-fadeIn">
      <div className="bg-white rounded-3xl max-w-xl w-full p-5 sm:p-6 shadow-2xl border border-teal-100 flex flex-col relative max-h-[92vh] overflow-hidden">
        {/* Glow Header */}
        <div className="flex items-center justify-between pb-3.5 border-b border-slate-100">
          <div className="flex items-center space-x-2.5">
            <div className="w-9 h-9 rounded-xl bg-gradient-to-tr from-teal-700 to-emerald-600 text-white flex items-center justify-center shadow-md">
              <Sparkles className="w-5 h-5" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h3 className="text-base sm:text-lg font-black text-slate-900">{t("voice_title")}</h3>
                <span className="text-[10px] font-black uppercase tracking-wider px-2 py-0.5 rounded-full bg-teal-50 text-teal-800 border border-teal-200">
                  AI Open Voice
                </span>
              </div>
              <p className="text-[11px] text-slate-500 font-medium">
                {tr(
                  "Speak or talk about ANY medicine, health question, food interaction, or symptom.",
                  "किसी भी दवा, सेहत सवाल, खान-पान या लक्षण के बारे में बेझिझक बोलें।",
                  "कोणत्याही औषधाबद्दल, आरोग्याबद्दल, आहाराबद्दल किंवा लक्षणाबद्दल मोकळेपणाने बोला."
                )}
              </p>
            </div>
          </div>
          <button onClick={onClose} className="p-2 text-slate-400 hover:text-slate-600 rounded-full hover:bg-slate-100 transition cursor-pointer">
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Scrollable Conversation Dialogue */}
        <div className="flex-1 overflow-y-auto py-3 space-y-3 pr-1 max-h-[260px] min-h-[160px]">
          {chatHistory.map((msg, index) => {
            const isUser = msg.sender === "user";
            return (
              <div key={index} className={`flex items-start gap-2.5 ${isUser ? "justify-end" : "justify-start"}`}>
                {!isUser && (
                  <div className="w-7 h-7 rounded-lg bg-teal-100 text-teal-800 flex items-center justify-center shrink-0 mt-0.5 font-bold">
                    <Bot className="w-4 h-4" />
                  </div>
                )}
                <div
                  className={`p-3.5 rounded-2xl max-w-[85%] text-xs sm:text-sm font-semibold leading-relaxed shadow-2xs ${
                    isUser
                      ? "bg-teal-700 text-white rounded-tr-xs"
                      : msg.intent === "DOSE_CHANGE_UNSAFE"
                      ? "bg-rose-50 border border-rose-200 text-rose-950 rounded-tl-xs"
                      : msg.action_taken === "dose_confirmed"
                      ? "bg-emerald-50 border border-emerald-200 text-emerald-950 rounded-tl-xs"
                      : "bg-slate-100 border border-slate-200 text-slate-900 rounded-tl-xs"
                  }`}
                >
                  <p>{msg.text}</p>
                  {!isUser && msg.speak_text && (
                    <button
                      onClick={() => speechService.speak(msg.speak_text, msg.lang || language)}
                      className="mt-1.5 flex items-center gap-1 text-[11px] text-teal-700 hover:text-teal-900 font-bold transition cursor-pointer"
                    >
                      <Volume2 className="w-3.5 h-3.5" />
                      <span>{tr("Listen again", "पुनः सुनें", "पुन्हा ऐका")}</span>
                    </button>
                  )}
                </div>
                {isUser && (
                  <div className="w-7 h-7 rounded-lg bg-slate-200 text-slate-700 flex items-center justify-center shrink-0 mt-0.5 font-bold">
                    <User className="w-4 h-4" />
                  </div>
                )}
              </div>
            );
          })}

          {loading && (
            <div className="flex items-center gap-2 text-xs text-teal-700 font-bold bg-teal-50 px-3.5 py-2.5 rounded-2xl w-fit">
              <span className="w-2 h-2 rounded-full bg-teal-600 animate-ping" />
              <span>{tr("Thinking & preparing clinical answer...", "सोच रहा हूँ और जवाब तैयार कर रहा हूँ...", "विचार करत आहे आणि उत्तर तयार करत आहे...")}</span>
            </div>
          )}
          <div ref={chatEndRef} />
        </div>

        {errorMsg && (
          <div className="text-xs text-rose-600 bg-rose-50 p-2.5 rounded-xl my-2 border border-rose-200">
            {errorMsg}
          </div>
        )}

        {/* Central Microphone Button */}
        <div className="py-2.5 flex flex-col items-center justify-center border-t border-slate-100">
          <button
            type="button"
            onClick={isListening ? handleStopListening : handleStartListening}
            className={`w-18 h-18 sm:w-20 sm:h-20 rounded-full flex items-center justify-center shadow-lg transition-all cursor-pointer ${
              isListening
                ? "bg-rose-600 text-white animate-voice-pulse ring-8 ring-rose-200"
                : "bg-gradient-to-tr from-teal-700 to-emerald-600 hover:from-teal-800 hover:to-emerald-700 text-white hover:scale-105 active:scale-95 ring-6 ring-teal-100"
            }`}
            title="Tap to speak"
          >
            {isListening ? <MicOff className="w-8 h-8" /> : <Mic className="w-8 h-8" />}
          </button>

          <p className="mt-2 text-xs font-bold text-slate-700">
            {isListening ? (
              <span className="text-rose-600 animate-pulse">{t("voice_listening")}</span>
            ) : isSpeaking ? (
              <span className="text-teal-700 flex items-center">
                <Volume2 className="w-4 h-4 mr-1 animate-bounce" /> {tr("Speaking response...", "जवाब सुनाया जा रहा है...", "उत्तर ऐकवले जात आहे...")}
              </span>
            ) : (
              <span>{tr("Tap microphone & talk freely", "माइक दबाएं और कुछ भी बोलें", "माइक दाबा आणि मोकळेपणाने बोला")}</span>
            )}
          </p>

          {transcript && (
            <div className="mt-1.5 bg-slate-100 px-3 py-1 rounded-xl text-slate-800 text-xs italic font-semibold max-w-md text-center">
              "{transcript}"
            </div>
          )}
        </div>

        {/* Free-form Text / Speech Input Bar */}
        <form onSubmit={handleFormSubmit} className="mt-2 flex items-center gap-2">
          <input
            type="text"
            value={inputText}
            onChange={(e) => setInputText(e.target.value)}
            placeholder={tr(
              "Ask anything... (e.g. 'Can I drink milk with my medicines?')",
              "कुछ भी पूछें... (उदा. 'क्या मैं दवा दूध के साथ ले सकता हूँ?')",
              "काहीही विचारा... (उदा. 'मी औषध दुधासोबत घेऊ का?')"
            )}
            className="flex-1 px-4 py-2.5 rounded-xl border border-slate-300 focus:border-teal-500 focus:ring-2 focus:ring-teal-100 text-xs font-semibold text-slate-900 outline-none"
          />
          <button
            type="submit"
            disabled={!inputText.trim() || loading}
            className="px-4 py-2.5 rounded-xl bg-teal-700 hover:bg-teal-800 text-white text-xs font-black shadow-md transition disabled:opacity-50 cursor-pointer flex items-center gap-1.5"
          >
            <span>{tr("Send", "भेजें", "पाठवा")}</span>
            <Send className="w-3.5 h-3.5" />
          </button>
        </form>

        {/* Quick Voice Suggestion Chips */}
        <div className="mt-3 pt-2 border-t border-slate-100">
          <div className="flex flex-wrap gap-1.5 max-h-16 overflow-y-auto">
            {quickQuestions.map((q, idx) => (
              <button
                key={idx}
                type="button"
                onClick={() => sendQuery(q)}
                disabled={loading}
                className="text-[11px] px-2.5 py-1 rounded-lg bg-slate-100 hover:bg-teal-50 text-slate-700 hover:text-teal-900 font-semibold border border-slate-200 transition active:scale-95 cursor-pointer"
              >
                "{q}"
              </button>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
};


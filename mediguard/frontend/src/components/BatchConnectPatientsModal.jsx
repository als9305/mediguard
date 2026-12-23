import React, { useState, useEffect } from "react";
import {
  X,
  UserPlus,
  Users,
  CheckCircle2,
  AlertCircle,
  Search,
  Check,
  Building,
  ShieldCheck,
  Sparkles,
  HeartHandshake
} from "lucide-react";
import { api } from "../services/api";
import { useLanguage } from "../context/LanguageContext";
import { useDemo } from "../context/DemoContext";

export const BatchConnectPatientsModal = ({ isOpen, onClose, onLinked }) => {
  const { t, tr } = useLanguage();
  const { triggerRefresh } = useDemo();

  const [mode, setMode] = useState("directory"); // 'directory' | 'manual'
  const [availablePatients, setAvailablePatients] = useState([]);
  const [selectedIds, setSelectedIds] = useState([]);
  const [manualInput, setManualInput] = useState("");
  const [searchQuery, setSearchQuery] = useState("");
  const [loading, setLoading] = useState(false);
  const [fetching, setFetching] = useState(false);
  const [error, setError] = useState("");
  const [successMsg, setSuccessMsg] = useState("");

  const loadPatients = async () => {
    try {
      setFetching(true);
      setError("");
      const list = await api.getDoctorAvailablePatients().catch(() => []);
      setAvailablePatients(Array.isArray(list) ? list : []);
    } catch (err) {
      console.error("Failed to load available patients:", err);
      setError(tr("Failed to load patients list", "मरीज़ों की सूची लोड करने में विफल", "रुग्णांची यादी लोड करण्यात अयशस्वी"));
    } finally {
      setFetching(false);
    }
  };

  useEffect(() => {
    if (isOpen) {
      setSelectedIds([]);
      setManualInput("");
      setError("");
      setSuccessMsg("");
      loadPatients();
    }
  }, [isOpen]);

  if (!isOpen) return null;

  // Filter available patients based on search
  const filteredPatients = availablePatients.filter((p) => {
    const q = searchQuery.toLowerCase().trim();
    if (!q) return true;
    return (
      p.name?.toLowerCase().includes(q) ||
      p.email?.toLowerCase().includes(q) ||
      p.username?.toLowerCase().includes(q) ||
      p.patient_id?.toLowerCase().includes(q) ||
      p.conditions?.some((c) => c.toLowerCase().includes(q))
    );
  });

  const unlinkedPatients = filteredPatients.filter((p) => !p.is_connected);

  const toggleSelectPatient = (id) => {
    setSelectedIds((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id]
    );
  };

  const handleSelectAll = () => {
    if (selectedIds.length === unlinkedPatients.length && unlinkedPatients.length > 0) {
      setSelectedIds([]);
    } else {
      setSelectedIds(unlinkedPatients.map((p) => p.patient_id));
    }
  };

  const handleQuickAddManual = (ident) => {
    const items = manualInput
      .split(/[,\n]/)
      .map((s) => s.trim())
      .filter(Boolean);
    if (!items.includes(ident)) {
      setManualInput(items.length > 0 ? `${items.join(", ")}, ${ident}` : ident);
    }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError("");
    setSuccessMsg("");

    let identifiersToConnect = [];
    if (mode === "directory") {
      identifiersToConnect = selectedIds;
    } else {
      identifiersToConnect = manualInput
        .split(/[,\n;]/)
        .map((s) => s.trim())
        .filter(Boolean);
    }

    if (identifiersToConnect.length === 0) {
      setError(
        tr(
          "Please select or enter at least one patient to connect.",
          "कृपया जोड़ने के लिए कम से कम एक मरीज़ चुनें या दर्ज करें।",
          "कृपया जोडण्यासाठी किमान एक रुग्ण निवडा किंवा प्रविष्ट करा."
        )
      );
      return;
    }

    try {
      setLoading(true);
      const res = await api.linkDoctorPatientsBatch(identifiersToConnect);
      setSuccessMsg(res.message || tr("Patients connected successfully!", "मरीज़ सफलतापूर्वक जुड़ गए!", "रुग्ण यशस्वीरित्या जोडले गेले!"));
      triggerRefresh();
      if (onLinked) onLinked(res);

      setTimeout(() => {
        onClose();
        setSuccessMsg("");
        setSelectedIds([]);
        setManualInput("");
      }, 1600);
    } catch (err) {
      setError(
        err.message ||
          tr(
            "Failed to connect patients. Please check details and try again.",
            "मरीज़ों को जोड़ने में विफल। कृपया विवरण जांचें और पुनः प्रयास करें।",
            "रुग्ण जोडण्यात अयशस्वी. कृपया तपशील तपासा आणि पुन्हा प्रयत्न करा."
          )
      );
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-4 animate-fadeIn">
      <div className="bg-white rounded-3xl shadow-2xl border border-slate-200 max-w-2xl w-full max-h-[90vh] flex flex-col overflow-hidden">
        {/* Header */}
        <div className="bg-gradient-to-r from-teal-800 via-teal-700 to-slate-900 text-white p-6 relative shrink-0">
          <button
            onClick={onClose}
            className="absolute top-5 right-5 text-white/80 hover:text-white bg-white/10 hover:bg-white/20 p-2 rounded-full transition cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
          <div className="flex items-center space-x-3 mb-2">
            <div className="w-11 h-11 rounded-2xl bg-teal-400/20 border border-teal-300/30 flex items-center justify-center text-teal-200">
              <Users className="w-6 h-6" />
            </div>
            <div>
              <h3 className="text-xl font-black">
                {tr("Connect Multiple Patients", "एक साथ कई मरीज़ों को जोड़ें", "एकाच वेळी अनेक रुग्ण जोडा")}
              </h3>
              <p className="text-xs text-teal-100 font-medium">
                {tr(
                  "Select multiple patients from directory or enter multiple IDs/emails to batch connect.",
                  "निर्देशिका से कई मरीज़ चुनें या बैच कनेक्ट करने के लिए कई आईडी/ईमेल दर्ज करें।",
                  "डिरेक्टरीमधून अनेक रुग्ण निवडा किंवा बॅच जोडण्यासाठी एकाधिक आयडी/ईमेल प्रविष्ट करा."
                )}
              </p>
            </div>
          </div>

          {/* Mode Switcher Tabs */}
          <div className="flex items-center space-x-2 mt-4 pt-3 border-t border-teal-600/50">
            <button
              type="button"
              onClick={() => setMode("directory")}
              className={`px-4 py-2 rounded-xl text-xs font-black transition cursor-pointer ${
                mode === "directory"
                  ? "bg-white text-teal-900 shadow-sm"
                  : "bg-teal-900/50 text-teal-100 hover:bg-teal-900/80"
              }`}
            >
              📋 {tr("Patient Directory Checklist", "मरीज़ निर्देशिका चेकलिस्ट", "रुग्ण निर्देशिका चेकलिस्ट")}
            </button>
            <button
              type="button"
              onClick={() => setMode("manual")}
              className={`px-4 py-2 rounded-xl text-xs font-black transition cursor-pointer ${
                mode === "manual"
                  ? "bg-white text-teal-900 shadow-sm"
                  : "bg-teal-900/50 text-teal-100 hover:bg-teal-900/80"
              }`}
            >
              ✍️ {tr("Batch Quick Input (Emails/IDs)", "बैच त्वरित प्रविष्टि (ईमेल/आईडी)", "बॅच द्रुत इनपुट (ईमेल/आयडी)")}
            </button>
          </div>
        </div>

        {/* Content Area */}
        <div className="p-6 flex-1 overflow-y-auto space-y-4">
          {error && (
            <div className="p-3.5 rounded-2xl bg-rose-50 border border-rose-200 text-rose-800 text-xs font-bold flex items-center gap-2">
              <AlertCircle className="w-4 h-4 shrink-0 text-rose-600" />
              <span>{error}</span>
            </div>
          )}

          {successMsg && (
            <div className="p-3.5 rounded-2xl bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs font-bold flex items-center gap-2">
              <CheckCircle2 className="w-4 h-4 shrink-0 text-emerald-600" />
              <span>{successMsg}</span>
            </div>
          )}

          {mode === "directory" ? (
            <div className="space-y-4">
              {/* Search & Select All Bar */}
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div className="relative flex-1">
                  <Search className="w-4 h-4 text-slate-400 absolute left-3 top-3" />
                  <input
                    type="text"
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    placeholder={tr("Search by name, condition, or email...", "नाम, बीमारी या ईमेल द्वारा खोजें...", "नाव, आजार किंवा ईमेलद्वारे शोधा...")}
                    className="w-full pl-9 pr-3 py-2 text-xs font-medium rounded-xl border border-slate-200 bg-slate-50 focus:outline-teal-600"
                  />
                </div>

                {unlinkedPatients.length > 0 && (
                  <button
                    type="button"
                    onClick={handleSelectAll}
                    className="px-3.5 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-800 text-xs font-bold transition flex items-center space-x-1.5 self-start sm:self-auto cursor-pointer"
                  >
                    <Check className="w-3.5 h-3.5 text-teal-700" />
                    <span>
                      {selectedIds.length === unlinkedPatients.length && unlinkedPatients.length > 0
                        ? tr("Deselect All", "सभी अचयनित करें", "सर्व अननिवडा")
                        : tr(`Select All Available (${unlinkedPatients.length})`, `सभी उपलब्ध चुनें (${unlinkedPatients.length})`, `सर्व उपलब्ध निवडा (${unlinkedPatients.length})`)}
                    </span>
                  </button>
                )}
              </div>

              {/* Patient List */}
              {fetching ? (
                <div className="py-12 text-center text-slate-400 text-xs">
                  <div className="w-6 h-6 border-2 border-teal-600 border-t-transparent rounded-full animate-spin mx-auto mb-2" />
                  {tr("Loading registered patients...", "पंजीकृत मरीज़ लोड हो रहे हैं...", "नोंदणीकृत रुग्ण लोड होत आहेत...")}
                </div>
              ) : filteredPatients.length === 0 ? (
                <div className="py-12 text-center text-slate-400 text-xs bg-slate-50 rounded-2xl border border-slate-200">
                  {tr("No patients found matching your search.", "आपकी खोज से मेल खाने वाला कोई मरीज़ नहीं मिला।", "तुमच्या शोधाशी जुळणारा कोणताही रुग्ण आढळला नाही.")}
                </div>
              ) : (
                <div className="space-y-2.5 max-h-[340px] overflow-y-auto pr-1">
                  {filteredPatients.map((p) => {
                    const isSelected = selectedIds.includes(p.patient_id);
                    const isAlreadyConnected = p.is_connected;

                    return (
                      <div
                        key={p.patient_id}
                        onClick={() => {
                          if (!isAlreadyConnected) toggleSelectPatient(p.patient_id);
                        }}
                        className={`p-3.5 rounded-2xl border transition flex items-center justify-between gap-3 cursor-pointer ${
                          isAlreadyConnected
                            ? "bg-slate-50/80 border-slate-200 opacity-60 cursor-not-allowed"
                            : isSelected
                            ? "bg-teal-50/80 border-teal-400 shadow-2xs"
                            : "bg-white hover:bg-slate-50 border-slate-200"
                        }`}
                      >
                        <div className="flex items-center space-x-3.5 min-w-0">
                          {/* Checkbox */}
                          <div
                            className={`w-5 h-5 rounded-lg flex items-center justify-center shrink-0 border transition ${
                              isAlreadyConnected
                                ? "bg-slate-200 border-slate-300 text-slate-500"
                                : isSelected
                                ? "bg-teal-600 border-teal-600 text-white"
                                : "border-slate-300 bg-white"
                            }`}
                          >
                            {(isSelected || isAlreadyConnected) && (
                              <Check className="w-3.5 h-3.5 stroke-[3]" />
                            )}
                          </div>

                          {/* Avatar */}
                          <div className="w-9 h-9 rounded-xl bg-teal-100 text-teal-800 font-black text-xs flex items-center justify-center shrink-0">
                            {p.name?.[0] || "P"}
                          </div>

                          {/* Patient details */}
                          <div className="min-w-0">
                            <div className="flex items-center space-x-2">
                              <span className="text-xs font-black text-slate-900 truncate">
                                {p.name}
                              </span>
                              <span className="text-[10px] font-bold px-1.5 py-0.5 rounded bg-slate-100 text-slate-600">
                                {p.age ? `${p.age}y` : ""} {p.gender ? `• ${p.gender}` : ""}
                              </span>
                            </div>

                            <p className="text-[11px] text-slate-500 truncate mt-0.5">
                              {p.email || p.username || p.patient_id}
                            </p>

                            {p.conditions && p.conditions.length > 0 && (
                              <div className="flex flex-wrap gap-1 mt-1.5">
                                {p.conditions.slice(0, 3).map((cond, idx) => (
                                  <span
                                    key={idx}
                                    className="px-1.5 py-0.2 rounded-md bg-slate-100 text-slate-600 text-[10px] font-semibold"
                                  >
                                    {cond}
                                  </span>
                                ))}
                              </div>
                            )}
                          </div>
                        </div>

                        {/* Status Badge */}
                        <div className="shrink-0">
                          {isAlreadyConnected ? (
                            <span className="inline-flex items-center space-x-1 px-2.5 py-1 rounded-full bg-slate-200 text-slate-700 text-[10px] font-extrabold">
                              <ShieldCheck className="w-3 h-3 text-emerald-600 inline mr-0.5" />
                              {tr("Connected", "जुड़ा हुआ", "जोडले")}
                            </span>
                          ) : isSelected ? (
                            <span className="px-2.5 py-1 rounded-full bg-teal-600 text-white text-[10px] font-extrabold shadow-2xs">
                              {tr("Ready to Connect", "जोड़ने के लिए तैयार", "जोडण्यासाठी तयार")}
                            </span>
                          ) : (
                            <span className="px-2.5 py-1 rounded-full bg-slate-100 text-slate-600 text-[10px] font-bold">
                              {tr("Select", "चुनें", "निवडा")}
                            </span>
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          ) : (
            /* Manual Batch Input */
            <div className="space-y-4">
              <div>
                <label className="block text-xs font-black uppercase tracking-wider text-slate-700 mb-1.5">
                  {tr("Enter Patient Identifiers (Comma or Line Separated)", "मरीज़ पहचानकर्ता दर्ज करें (अल्पविराम या पंक्ति द्वारा अलग)", "रुग्ण ओळखकर्ते प्रविष्ट करा (स्वल्पविराम किंवा ओळीने वेगळे)")}
                </label>
                <textarea
                  rows={4}
                  value={manualInput}
                  onChange={(e) => setManualInput(e.target.value)}
                  placeholder={`mrs.sharma@example.com\njd@gmail.com\nramesh.patel@example.com\npatient_sunita_003`}
                  className="w-full text-xs font-medium p-3 rounded-2xl border border-slate-200 bg-slate-50 focus:outline-teal-600 leading-relaxed font-mono"
                />
                <p className="text-[11px] text-slate-500 mt-1">
                  💡 {tr("You can paste multiple emails, patient IDs, usernames, or full names.", "आप कई ईमेल, मरीज़ आईडी, उपयोगकर्ता नाम या पूरे नाम पेस्ट कर सकते हैं।", "तुम्ही एकाधिक ईमेल, रुग्ण आयडी, वापरकर्तानाव किंवा पूर्ण नावे पेस्ट करू शकता.")}
                </p>
              </div>

              {/* Quick suggestion chips from available unlinked patients */}
              {availablePatients.filter((p) => !p.is_connected).length > 0 && (
                <div>
                  <span className="text-[11px] font-bold text-slate-600 block mb-1.5">
                    {tr("Quick Pick Registered Patients:", "त्वरित चुनें पंजीकृत मरीज़:", "द्रुत निवडा नोंदणीकृत रुग्ण:")}
                  </span>
                  <div className="flex flex-wrap gap-1.5">
                    {availablePatients
                      .filter((p) => !p.is_connected)
                      .map((p) => (
                        <button
                          key={p.patient_id}
                          type="button"
                          onClick={() => handleQuickAddManual(p.email || p.name)}
                          className="px-2.5 py-1 rounded-lg bg-teal-50 hover:bg-teal-100 text-teal-800 text-[11px] font-bold border border-teal-200 transition cursor-pointer"
                        >
                          + {p.name}
                        </button>
                      ))}
                  </div>
                </div>
              )}
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="p-5 border-t border-slate-100 bg-slate-50 flex items-center justify-between gap-3 shrink-0">
          <div className="text-xs font-bold text-slate-600">
            {mode === "directory" ? (
              <span>
                {tr(
                  `${selectedIds.length} patient(s) selected`,
                  `${selectedIds.length} मरीज़ चुने गए`,
                  `${selectedIds.length} रुग्ण निवडले`
                )}
              </span>
            ) : (
              <span>
                {tr(
                  `${
                    manualInput
                      .split(/[,\n;]/)
                      .map((s) => s.trim())
                      .filter(Boolean).length
                  } identifier(s) entered`,
                  `${
                    manualInput
                      .split(/[,\n;]/)
                      .map((s) => s.trim())
                      .filter(Boolean).length
                  } पहचानकर्ता दर्ज किए गए`,
                  `${
                    manualInput
                      .split(/[,\n;]/)
                      .map((s) => s.trim())
                      .filter(Boolean).length
                  } ओळखकर्ते प्रविष्ट केले`
                )}
              </span>
            )}
          </div>

          <div className="flex items-center space-x-2">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2.5 rounded-xl border border-slate-200 text-slate-700 hover:bg-slate-100 text-xs font-bold transition cursor-pointer"
            >
              {t("common.cancel")}
            </button>

            <button
              type="button"
              onClick={handleSubmit}
              disabled={loading || (mode === "directory" && selectedIds.length === 0)}
              className="px-5 py-2.5 rounded-xl bg-teal-700 hover:bg-teal-800 text-white text-xs font-black shadow-md transition flex items-center space-x-2 active:scale-95 disabled:opacity-50 disabled:cursor-not-allowed cursor-pointer"
            >
              <UserPlus className="w-4 h-4" />
              <span>
                {loading
                  ? t("common.loading")
                  : tr(
                      `Connect Patients Now`,
                      `अब मरीज़ों को जोड़ें`,
                      `आता रुग्ण जोडा`
                    )}
              </span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};

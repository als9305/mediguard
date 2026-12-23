import React, { useState, useEffect } from "react";
import { Shield, Lock, Download, Trash2, CheckCircle, AlertTriangle, RefreshCw, Eye, FileText, UserCheck } from "lucide-react";
import { api } from "../services/api";
import { useLanguage } from "../context/LanguageContext";

export function PrivacyPage() {
  const { t, tr } = useLanguage();
  const [consents, setConsents] = useState([]);
  const [loading, setLoading] = useState(true);
  const [exporting, setExporting] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [msg, setMsg] = useState(null);

  useEffect(() => {
    loadConsents();
  }, []);

  async function loadConsents() {
    try {
      setLoading(true);
      const data = await api.listConsents();
      setConsents(Array.isArray(data) ? data : data.consents || []);
    } catch {
      setConsents([]);
    } finally {
      setLoading(false);
    }
  }

  async function handleExport() {
    try {
      setExporting(true);
      setMsg(null);
      const data = await api.exportPrivacyData();
      const blob = new Blob([JSON.stringify(data, null, 2)], { type: "application/json" });
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = `mediguard-data-export-${new Date().toISOString().slice(0, 10)}.json`;
      a.click();
      URL.revokeObjectURL(url);
      setMsg({
        type: "success",
        text: tr(
          "Your personal health data archive has been exported as JSON.",
          "आपका व्यक्तिगत स्वास्थ्य डेटा संग्रह JSON के रूप में निर्यात किया गया है।",
          "तुमचा वैयक्तिक आरोग्य डेटा JSON म्हणून एक्सपोर्ट केला गेला आहे."
        )
      });
    } catch (e) {
      setMsg({ type: "error", text: e.message });
    } finally {
      setExporting(false);
    }
  }

  async function handleRevokeConsent(caregiverId) {
    try {
      await api.revokeCaregiverConsent(caregiverId);
      setMsg({
        type: "success",
        text: tr(
          "Caregiver data sharing revoked immediately.",
          "केयरगिवर डेटा साझाकरण तुरंत रद्द कर दिया गया।",
          "काळजीवाहक डेटा शेअरिंग तात्काळ रद्द केले गेले."
        )
      });
      await loadConsents();
    } catch (e) {
      setMsg({ type: "error", text: e.message });
    }
  }

  async function handleDeleteData() {
    try {
      setDeleting(true);
      await api.deletePrivacyData(true);
      setConfirmDelete(false);
      setMsg({
        type: "success",
        text: tr(
          "All personal health logs, symptoms, and schedules have been permanently erased.",
          "सभी व्यक्तिगत स्वास्थ्य लॉग, लक्षण और शेड्यूल स्थायी रूप से मिटा दिए गए हैं।",
          "सर्व वैयक्तिक आरोग्य लॉग, लक्षणे आणि वेळापत्रक कायमचे मिटवले गेले आहेत."
        )
      });
      await loadConsents();
    } catch (e) {
      setMsg({ type: "error", text: e.message });
    } finally {
      setDeleting(false);
    }
  }

  return (
    <div className="w-full max-w-[1440px] mx-auto px-4 sm:px-6 lg:px-8 py-6 space-y-6">
      {/* Header */}
      <div className="bg-gradient-to-r from-slate-900 to-teal-900 rounded-2xl p-6 text-white shadow-lg flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-teal-500/20 text-teal-200 text-xs font-semibold mb-2">
            <Lock size={14} /> {tr("HIPAA & DPDP Privacy Controls", "HIPAA और DPDP गोपनीयता नियंत्रण", "HIPAA आणि DPDP गोपनीयता नियंत्रणे")}
          </div>
          <h1 className="text-2xl font-bold">{t("privacy.title")}</h1>
          <p className="text-slate-300 text-sm mt-1">
            {t("privacy.subtitle")}
          </p>
        </div>
        <button
          onClick={handleExport}
          disabled={exporting}
          className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-teal-500 hover:bg-teal-400 text-slate-950 font-semibold text-sm transition shadow"
        >
          {exporting ? <RefreshCw size={16} className="animate-spin" /> : <Download size={16} />}
          {t("privacy.exportData")}
        </button>
      </div>

      {msg && (
        <div className={`p-4 rounded-xl border flex items-center gap-3 ${
          msg.type === "success" ? "bg-emerald-50 border-emerald-200 text-emerald-800" : "bg-red-50 border-red-200 text-red-800"
        }`}>
          {msg.type === "success" ? <CheckCircle size={18} /> : <AlertTriangle size={18} />}
          <span className="text-sm font-medium">{msg.text}</span>
        </div>
      )}

      {/* Privacy Principles */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <div className="bg-white rounded-xl p-5 border border-slate-200 shadow-sm">
          <div className="w-10 h-10 rounded-lg bg-teal-50 text-teal-600 flex items-center justify-center mb-3">
            <Shield size={20} />
          </div>
          <h3 className="font-semibold text-slate-800">
            {tr("Deterministic Safety First", "नियतात्मक सुरक्षा सर्वप्रथम", "निश्चित सुरक्षा सर्वप्रथम")}
          </h3>
          <p className="text-xs text-slate-500 mt-1 leading-relaxed">
            {tr(
              "All drug interaction and dosage checks run locally against verified clinical rules before any AI explanation is generated.",
              "किसी भी AI व्याख्या से पहले सभी दवा इंटरैक्शन और खुराक जांच सत्यापित नैदानिक नियमों के विरुद्ध स्थानीय रूप से चलती हैं।",
              "कोणत्याही AI स्पष्टीकरणापूर्वी सर्व औषध संवाद आणि डोस तपासण्या सत्यापित वैद्यकीय नियमांनुसार स्थानिक पातळीवर चालतात."
            )}
          </p>
        </div>

        <div className="bg-white rounded-xl p-5 border border-slate-200 shadow-sm">
          <div className="w-10 h-10 rounded-lg bg-blue-50 text-blue-600 flex items-center justify-center mb-3">
            <UserCheck size={20} />
          </div>
          <h3 className="font-semibold text-slate-800">{t("privacy.consentTitle")}</h3>
          <p className="text-xs text-slate-500 mt-1 leading-relaxed">
            {tr(
              "Caregivers and family members only see what you explicitly permit (medications, adherence, or symptom alerts). Revoke anytime.",
              "केयरगिवर और परिवार के सदस्य केवल वही देखते हैं जिसकी आप स्पष्ट रूप से अनुमति देते हैं। कभी भी रद्द करें।",
              "काळजीवाहक आणि कुटुंबातील सदस्य तुम्ही स्पष्टपणे परवानगी दिलेली माहितीच पाहू शकतात. कधीही रद्द करा."
            )}
          </p>
        </div>

        <div className="bg-white rounded-xl p-5 border border-slate-200 shadow-sm">
          <div className="w-10 h-10 rounded-lg bg-amber-50 text-amber-600 flex items-center justify-center mb-3">
            <FileText size={20} />
          </div>
          <h3 className="font-semibold text-slate-800">
            {tr("Full Data Portability", "पूर्ण डेटा पोर्टेबिलिटी", "पूर्ण डेटा पोर्टेबिलिटी")}
          </h3>
          <p className="text-xs text-slate-500 mt-1 leading-relaxed">
            {tr(
              "Download a machine-readable JSON archive of your medications, intake history, safety alerts, and audit trail at any time.",
              "किसी भी समय अपनी दवाओं, सेवन इतिहास, सुरक्षा अलर्ट और ऑडिट ट्रेल का मशीन-पठनीय JSON संग्रह डाउनलोड करें।",
              "कोणत्याही वेळी तुमच्या औषधांचा, सेवन इतिहासाचा आणि सुरक्षा इशाऱ्यांचा JSON संग्रह डाउनलोड करा."
            )}
          </p>
        </div>
      </div>

      {/* Active Data Sharing Consents */}
      <div className="bg-white rounded-2xl border border-slate-200 shadow-sm p-6">
        <div className="flex items-center justify-between mb-4">
          <div>
            <h2 className="text-lg font-bold text-slate-800 flex items-center gap-2">
              <Eye size={18} className="text-teal-600" /> {t("privacy.consentTitle")}
            </h2>
            <p className="text-xs text-slate-500">
              {tr(
                "Manage who has access to your medication adherence and safety alerts",
                "प्रबंधित करें कि आपकी दवा पालन और सुरक्षा अलर्ट तक किसकी पहुंच है",
                "तुमच्या औषध पालन आणि सुरक्षा इशाऱ्यांपर्यंत कोणाचा प्रवेश आहे ते व्यवस्थापित करा"
              )}
            </p>
          </div>
          <button onClick={loadConsents} className="text-xs text-teal-600 hover:underline flex items-center gap-1">
            <RefreshCw size={13} /> {t("common.refresh")}
          </button>
        </div>

        {loading ? (
          <p className="text-sm text-slate-400 py-4">{t("common.loading")}</p>
        ) : consents.length === 0 ? (
          <div className="text-center py-8 bg-slate-50 rounded-xl border border-dashed border-slate-200">
            <p className="text-sm text-slate-600 font-medium">
              {tr("No active external data-sharing consents", "कोई सक्रिय बाहरी डेटा-साझाकरण सहमति नहीं", "कोणतीही सक्रिय बाह्य डेटा-शेअरिंग संमती नाही")}
            </p>
            <p className="text-xs text-slate-400 mt-1">
              {tr(
                "Your medication data is strictly private to your account.",
                "आपका दवा डेटा आपके खाते के लिए पूरी तरह से निजी है।",
                "तुमचा औषध डेटा तुमच्या खात्यासाठी पूर्णपणे खाजगी आहे."
              )}
            </p>
          </div>
        ) : (
          <div className="space-y-3">
            {consents.map((c) => (
              <div key={c.id || c.caregiver_id} className="flex flex-col sm:flex-row sm:items-center justify-between p-4 rounded-xl bg-slate-50 border border-slate-200 gap-3">
                <div>
                  <div className="flex items-center gap-2">
                    <span className="font-semibold text-slate-800 text-sm">{c.caregiver_name || `Caregiver #${c.caregiver_id}`}</span>
                    <span className={`px-2 py-0.5 rounded-full text-xs font-medium ${
                      c.consent_status === "granted" || c.active
                        ? "bg-emerald-100 text-emerald-700"
                        : "bg-slate-200 text-slate-600"
                    }`}>
                      {c.consent_status || (c.active ? t("common.active") : t("caregiver.revokeAccess"))}
                    </span>
                  </div>
                  <p className="text-xs text-slate-500 mt-1">
                    {tr("Permissions", "अनुमतियां", "परवानग्या")}: {[
                      c.share_medications && t("nav.medications"),
                      c.share_adherence && t("nav.adherence"),
                      c.share_symptoms && t("nav.symptoms"),
                      c.share_alerts && t("nav.safety")
                    ].filter(Boolean).join(", ") || tr("Standard alerts", "मानक अलर्ट", "मानक इशारे")}
                  </p>
                </div>
                {(c.consent_status === "granted" || c.active) && (
                  <button
                    onClick={() => handleRevokeConsent(c.caregiver_id || c.id)}
                    className="px-3 py-1.5 rounded-lg bg-red-50 hover:bg-red-100 text-red-700 text-xs font-semibold transition"
                  >
                    {t("caregiver.revokeAccess")}
                  </button>
                )}
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Right to Erasure */}
      <div className="bg-red-50/60 rounded-2xl border border-red-200 p-6">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div>
            <h2 className="text-base font-bold text-red-900 flex items-center gap-2">
              <Trash2 size={18} className="text-red-600" /> {t("privacy.deleteAccount")}
            </h2>
            <p className="text-xs text-red-700 mt-1 max-w-2xl">
              {tr(
                "Permanently delete your medications, dose logs, symptom history, and caregiver links from MediGuard AI. This action cannot be undone.",
                "MediGuard AI से अपनी दवाएं, खुराक लॉग, लक्षण इतिहास और केयरगिवर लिंक स्थायी रूप से हटाएं। यह क्रिया पूर्ववत नहीं की जा सकती।",
                "MediGuard AI मधून तुमची औषधे, डोस लॉग, लक्षण इतिहास आणि काळजीवाहक लिंक कायमचे हटवा. ही क्रिया पूर्ववत केली जाऊ शकत नाही."
              )}
            </p>
          </div>
          {!confirmDelete ? (
            <button
              onClick={() => setConfirmDelete(true)}
              className="px-4 py-2 rounded-xl bg-red-600 hover:bg-red-700 text-white text-xs font-semibold transition shrink-0"
            >
              {t("privacy.deleteAccount")}
            </button>
          ) : (
            <div className="flex items-center gap-2">
              <button
                onClick={handleDeleteData}
                disabled={deleting}
                className="px-4 py-2 rounded-xl bg-red-700 hover:bg-red-800 text-white text-xs font-bold transition"
              >
                {deleting ? t("common.loading") : t("common.confirm")}
              </button>
              <button
                onClick={() => setConfirmDelete(false)}
                className="px-3 py-2 rounded-xl bg-white border border-slate-300 text-slate-700 text-xs font-medium"
              >
                {t("common.cancel")}
              </button>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

export default PrivacyPage;


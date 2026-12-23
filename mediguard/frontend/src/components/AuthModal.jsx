import React, { useState } from "react";
import { Shield, Lock, Mail, User, KeyRound, CheckCircle, AlertCircle, X, ArrowLeft } from "lucide-react";
import { api } from "../services/api";
import { useLanguage } from "../context/LanguageContext";

export function AuthModal({ isOpen, onClose, onAuthSuccess }) {
  const { t, tr } = useLanguage();
  const [mode, setMode] = useState("login"); // login | register | forgot | reset
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [name, setName] = useState("");
  const [age, setAge] = useState(68);
  const [role, setRole] = useState("patient");
  const [resetToken, setResetToken] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [info, setInfo] = useState("");

  if (!isOpen) return null;

  const handleLogin = async (e) => {
    e.preventDefault();
    setError("");
    setInfo("");
    setLoading(true);
    try {
      const res = await api.login({ username: email.trim(), password });
      if (res.access_token) {
        localStorage.setItem("mediguard_token", res.access_token);
        localStorage.setItem("mediguard_user", JSON.stringify(res.user));
        onAuthSuccess?.(res.user);
        onClose();
      }
    } catch (err) {
      setError(err.message || t("common.error"));
    } finally {
      setLoading(false);
    }
  };

  const handleRegister = async (e) => {
    e.preventDefault();
    setError("");
    setInfo("");
    const normalizedEmail = email.trim().toLowerCase();
    if (!/^[a-z0-9._%+-]+@gmail\.com$/.test(normalizedEmail)) {
      setError(tr(
        "Please use a valid Gmail address ending in @gmail.com.",
        "कृपया @gmail.com पर समाप्त होने वाला मान्य Gmail पता दर्ज करें।",
        "कृपया @gmail.com ने समाप्त होणारा वैध Gmail पत्ता टाका."
      ));
      return;
    }
    if (password.length < 8) {
      setError(tr(
        "Password must be at least 8 characters long.",
        "पासवर्ड कम से कम 8 अक्षरों का होना चाहिए।",
        "पासवर्ड किमान 8 अक्षरांचा असावा."
      ));
      return;
    }
    setLoading(true);
    try {
      const res = await api.register({
        username: normalizedEmail,
        full_name: name.trim(),
        email: normalizedEmail,
        password,
        age: Number(age) || 65,
        role,
      });
      if (res.access_token) {
        localStorage.setItem("mediguard_token", res.access_token);
        localStorage.setItem("mediguard_user", JSON.stringify(res.user));
        onAuthSuccess?.(res.user);
        onClose();
      }
    } catch (err) {
      setError(err.message || t("common.error"));
    } finally {
      setLoading(false);
    }
  };

  const handleForgotPassword = async (e) => {
    e.preventDefault();
    setError("");
    setInfo("");
    setLoading(true);
    try {
      const res = await api.forgotPassword(email);
      if (res.reset_token_dev) {
        setResetToken(res.reset_token_dev);
      }
      setInfo(
        tr(
          "Reset token generated. Enter your new password below to complete password recovery.",
          "रीसेट टोकन उत्पन्न हो गया है। पासवर्ड रिकवरी पूर्ण करने के लिए नीचे अपना नया पासवर्ड दर्ज करें।",
          "रीसेट टोकन तयार झाले आहे. पासवर्ड रिकव्हरी पूर्ण करण्यासाठी खाली नवीन पासवर्ड टाका."
        )
      );
      setMode("reset");
    } catch (err) {
      setError(err.message || t("common.error"));
    } finally {
      setLoading(false);
    }
  };

  const handleResetPassword = async (e) => {
    e.preventDefault();
    setError("");
    setInfo("");
    setLoading(true);
    try {
      await api.resetPassword(resetToken, newPassword);
      setInfo(
        tr(
          "Password updated! You can now sign in with your new password.",
          "पासवर्ड अपडेट हो गया! अब आप अपने नए पासवर्ड से साइन इन कर सकते हैं।",
          "पासवर्ड अपडेट झाला! आता तुम्ही नवीन पासवर्डने साइन इन करू शकता."
        )
      );
      setPassword("");
      setMode("login");
    } catch (err) {
      setError(err.message || t("common.error"));
    } finally {
      setLoading(false);
    }
  };

  const fillDemoCredentials = (demoRole) => {
    setError("");
    setInfo("");
    if (demoRole === "patient") {
      setEmail("dorothy@mediguard.ai");
      setPassword("Patient@123");
    } else if (demoRole === "caregiver") {
      setEmail("sarah.miller@mediguard.ai");
      setPassword("Caregiver@123");
    } else if (demoRole === "doctor") {
      setEmail("dr.patel@mediguard.ai");
      setPassword("Doctor@123");
    }
    setMode("login");
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 backdrop-blur-sm p-4">
      <div className="bg-white rounded-2xl shadow-2xl border border-slate-200 max-w-md w-full overflow-hidden animate-in fade-in zoom-in-95 duration-200">
        {/* Header */}
        <div className="bg-gradient-to-r from-teal-700 to-emerald-700 px-6 py-5 text-white flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-white/15 flex items-center justify-center">
              <Shield className="w-5 h-5 text-white" />
            </div>
            <div>
              <h2 className="text-lg font-bold tracking-tight">
                {mode === "login" && t("auth.signInTitle")}
                {mode === "register" && t("auth.registerTitle")}
                {mode === "forgot" && t("auth.forgotTitle")}
                {mode === "reset" && t("auth.resetPassword")}
              </h2>
              <p className="text-xs text-teal-100">
                {t("auth.signInSubtitle")}
              </p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="p-1.5 rounded-lg bg-white/10 hover:bg-white/20 text-white transition"
            aria-label={t("common.close")}
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-6">
          {/* Quick Demo Role Selector */}
          {mode === "login" && import.meta.env.VITE_APP_MODE === "demo" && (
            <div className="mb-5 bg-slate-50 border border-slate-200 rounded-xl p-3">
              <div className="text-xs font-semibold text-slate-500 uppercase tracking-wider mb-2">
                {tr("Quick Demo Credentials", "त्वरित डेमो क्रेडेंशियल", "जलद डेमो क्रेडेंशियल्स")}
              </div>
              <div className="grid grid-cols-3 gap-2">
                <button
                  type="button"
                  onClick={() => fillDemoCredentials("patient")}
                  className="px-2.5 py-1.5 text-xs font-medium rounded-lg bg-white border border-slate-200 hover:border-teal-500 hover:text-teal-700 transition shadow-sm"
                >
                  👵 {t("auth.rolePatient")}
                </button>
                <button
                  type="button"
                  onClick={() => fillDemoCredentials("caregiver")}
                  className="px-2.5 py-1.5 text-xs font-medium rounded-lg bg-white border border-slate-200 hover:border-teal-500 hover:text-teal-700 transition shadow-sm"
                >
                  👩‍👧 {t("auth.roleCaregiver")}
                </button>
                <button
                  type="button"
                  onClick={() => fillDemoCredentials("doctor")}
                  className="px-2.5 py-1.5 text-xs font-medium rounded-lg bg-white border border-slate-200 hover:border-teal-500 hover:text-teal-700 transition shadow-sm"
                >
                  🩺 {t("auth.roleDoctor")}
                </button>
              </div>
            </div>
          )}

          {error && (
            <div className="mb-4 p-3 rounded-xl bg-red-50 border border-red-200 flex items-start gap-2 text-xs text-red-700">
              <AlertCircle className="w-4 h-4 text-red-500 shrink-0 mt-0.5" />
              <span>{error}</span>
            </div>
          )}

          {info && (
            <div className="mb-4 p-3 rounded-xl bg-emerald-50 border border-emerald-200 flex items-start gap-2 text-xs text-emerald-800">
              <CheckCircle className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />
              <span>{info}</span>
            </div>
          )}

          {/* LOGIN FORM */}
          {mode === "login" && (
            <form onSubmit={handleLogin} className="space-y-4">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  {t("auth.email")}
                </label>
                <div className="relative">
                  <Mail className="w-4 h-4 text-slate-400 absolute left-3 top-3" />
                  <input
                    type="email"
                    required
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="name@gmail.com"
                    className="w-full pl-9 pr-3 py-2.5 text-sm border border-slate-300 rounded-xl focus:ring-2 focus:ring-teal-500 focus:border-teal-500 outline-none"
                  />
                </div>
              </div>

              <div>
                <div className="flex items-center justify-between mb-1">
                  <label className="block text-xs font-semibold text-slate-700">
                    {t("auth.password")}
                  </label>
                  <button
                    type="button"
                    onClick={() => {
                      setError("");
                      setInfo("");
                      setMode("forgot");
                    }}
                    className="text-xs font-medium text-teal-600 hover:text-teal-700"
                  >
                    {t("auth.forgotPassword")}
                  </button>
                </div>
                <div className="relative">
                  <Lock className="w-4 h-4 text-slate-400 absolute left-3 top-3" />
                  <input
                    type="password"
                    required
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="••••••••"
                    className="w-full pl-9 pr-3 py-2.5 text-sm border border-slate-300 rounded-xl focus:ring-2 focus:ring-teal-500 focus:border-teal-500 outline-none"
                  />
                </div>
              </div>

              <button
                type="submit"
                disabled={loading}
                className="w-full py-2.5 px-4 bg-teal-600 hover:bg-teal-700 disabled:opacity-50 text-white font-semibold rounded-xl shadow-md transition text-sm"
              >
                {loading ? t("common.loading") : t("auth.signInBtn")}
              </button>

              <div className="text-center pt-2 border-t border-slate-100">
                <span className="text-xs text-slate-500">{t("auth.dontHaveAccount")} </span>
                <button
                  type="button"
                  onClick={() => {
                    setError("");
                    setInfo("");
                    setMode("register");
                  }}
                  className="text-xs font-semibold text-teal-600 hover:text-teal-700"
                >
                  {t("auth.registerBtn")}
                </button>
              </div>
            </form>
          )}

          {/* REGISTER FORM */}
          {mode === "register" && (
            <form onSubmit={handleRegister} className="space-y-3.5">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  {t("auth.fullName")}
                </label>
                <div className="relative">
                  <User className="w-4 h-4 text-slate-400 absolute left-3 top-3" />
                  <input
                    type="text"
                    required
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    placeholder="Dorothy Miller"
                    className="w-full pl-9 pr-3 py-2 text-sm border border-slate-300 rounded-xl focus:ring-2 focus:ring-teal-500 outline-none"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  {t("auth.email")}
                </label>
                <div className="relative">
                  <Mail className="w-4 h-4 text-slate-400 absolute left-3 top-3" />
                  <input
                    type="email"
                    required
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    pattern="[A-Za-z0-9._%+-]+@gmail\.com"
                    title={tr(
                      "Use a Gmail address ending in @gmail.com.",
                      "@gmail.com पर समाप्त होने वाला Gmail पता उपयोग करें।",
                      "@gmail.com ने समाप्त होणारा Gmail पत्ता वापरा."
                    )}
                    placeholder="name@gmail.com"
                    className="w-full pl-9 pr-3 py-2 text-sm border border-slate-300 rounded-xl focus:ring-2 focus:ring-teal-500 outline-none"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    {t("auth.role")}
                  </label>
                  <select
                    value={role}
                    onChange={(e) => setRole(e.target.value)}
                    className="w-full px-3 py-2 text-sm border border-slate-300 rounded-xl focus:ring-2 focus:ring-teal-500 outline-none"
                  >
                    <option value="patient">{t("auth.rolePatient")}</option>
                    <option value="caregiver">{t("auth.roleCaregiver")}</option>
                    <option value="doctor">{t("auth.roleDoctor")}</option>
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    {tr("Age", "आयु", "वय")}
                  </label>
                  <input
                    type="number"
                    min="1"
                    max="120"
                    value={age}
                    onChange={(e) => setAge(e.target.value)}
                    className="w-full px-3 py-2 text-sm border border-slate-300 rounded-xl focus:ring-2 focus:ring-teal-500 outline-none"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  {t("auth.password")}
                </label>
                <div className="relative">
                  <Lock className="w-4 h-4 text-slate-400 absolute left-3 top-3" />
                  <input
                    type="password"
                    required
                    minLength={8}
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder={tr("At least 8 characters", "कम से कम 8 अक्षर", "किमान 8 अक्षरे")}
                    className="w-full pl-9 pr-3 py-2 text-sm border border-slate-300 rounded-xl focus:ring-2 focus:ring-teal-500 outline-none"
                  />
                </div>
              </div>

              <button
                type="submit"
                disabled={loading}
                className="w-full py-2.5 px-4 bg-teal-600 hover:bg-teal-700 disabled:opacity-50 text-white font-semibold rounded-xl shadow-md transition text-sm"
              >
                {loading ? t("common.loading") : t("auth.registerBtn")}
              </button>

              <div className="text-center pt-2 border-t border-slate-100">
                <span className="text-xs text-slate-500">{t("auth.alreadyHaveAccount")} </span>
                <button
                  type="button"
                  onClick={() => {
                    setError("");
                    setInfo("");
                    setMode("login");
                  }}
                  className="text-xs font-semibold text-teal-600 hover:text-teal-700"
                >
                  {t("auth.signInBtn")}
                </button>
              </div>
            </form>
          )}

          {/* FORGOT PASSWORD FORM */}
          {mode === "forgot" && (
            <form onSubmit={handleForgotPassword} className="space-y-4">
              <p className="text-xs text-slate-600 leading-relaxed">
                {tr(
                  "Enter your registered email address. We will generate a secure time-limited reset token for your account.",
                  "अपना पंजीकृत ईमेल पता दर्ज करें। हम आपके खाते के लिए एक सुरक्षित समय-सीमित रीसेट टोकन उत्पन्न करेंगे।",
                  "तुमचा नोंदणीकृत ईमेल पत्ता टाका. आम्ही तुमच्या खात्यासाठी सुरक्षित रीसेट टोकन तयार करू."
                )}
              </p>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  {t("auth.email")}
                </label>
                <div className="relative">
                  <Mail className="w-4 h-4 text-slate-400 absolute left-3 top-3" />
                  <input
                    type="email"
                    required
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="name@gmail.com"
                    className="w-full pl-9 pr-3 py-2.5 text-sm border border-slate-300 rounded-xl focus:ring-2 focus:ring-teal-500 outline-none"
                  />
                </div>
              </div>

              <button
                type="submit"
                disabled={loading}
                className="w-full py-2.5 px-4 bg-teal-600 hover:bg-teal-700 disabled:opacity-50 text-white font-semibold rounded-xl shadow-md transition text-sm"
              >
                {loading ? t("common.loading") : t("auth.sendResetLink")}
              </button>

              <button
                type="button"
                onClick={() => setMode("login")}
                className="w-full py-2 text-xs font-medium text-slate-600 hover:text-slate-900 flex items-center justify-center gap-1"
              >
                <ArrowLeft className="w-3.5 h-3.5" /> {t("auth.backToLogin")}
              </button>
            </form>
          )}

          {/* RESET PASSWORD FORM */}
          {mode === "reset" && (
            <form onSubmit={handleResetPassword} className="space-y-4">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  {t("auth.resetToken")}
                </label>
                <div className="relative">
                  <KeyRound className="w-4 h-4 text-slate-400 absolute left-3 top-3" />
                  <input
                    type="text"
                    required
                    value={resetToken}
                    onChange={(e) => setResetToken(e.target.value)}
                    className="w-full pl-9 pr-3 py-2 text-xs font-mono border border-slate-300 rounded-xl focus:ring-2 focus:ring-teal-500 outline-none"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  {t("auth.newPassword")}
                </label>
                <div className="relative">
                  <Lock className="w-4 h-4 text-slate-400 absolute left-3 top-3" />
                  <input
                    type="password"
                    required
                    minLength={6}
                    value={newPassword}
                    onChange={(e) => setNewPassword(e.target.value)}
                    placeholder={tr("Enter new password", "नया पासवर्ड दर्ज करें", "नवीन पासवर्ड टाका")}
                    className="w-full pl-9 pr-3 py-2.5 text-sm border border-slate-300 rounded-xl focus:ring-2 focus:ring-teal-500 outline-none"
                  />
                </div>
              </div>

              <button
                type="submit"
                disabled={loading}
                className="w-full py-2.5 px-4 bg-teal-600 hover:bg-teal-700 disabled:opacity-50 text-white font-semibold rounded-xl shadow-md transition text-sm"
              >
                {loading ? t("common.loading") : t("auth.resetPassword")}
              </button>
            </form>
          )}
        </div>
      </div>
    </div>
  );
}

export default AuthModal;

import React, { useEffect, useState } from "react";
import { api } from "../services/api";
import { useDemo } from "../context/DemoContext";
import { useLanguage } from "../context/LanguageContext";
import { Bell, Check, AlertTriangle, ShieldAlert, HeartHandshake, X, CheckCheck, Package, Activity } from "lucide-react";
import { ReadAloudButton } from "./ReadAloudButton";

export const NotificationCenter = ({ isOpen, onClose }) => {
  const { t, tr } = useLanguage();
  const [notifications, setNotifications] = useState([]);
  const [filter, setFilter] = useState("all");
  const [loading, setLoading] = useState(false);
  const { refreshKey } = useDemo();

  const loadNotifications = async () => {
    try {
      setLoading(true);
      const data = await api.getNotifications(filter);
      setNotifications(data);
    } catch (e) {
      console.error("Failed to load notifications:", e);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (isOpen) {
      loadNotifications();
    }
  }, [isOpen, filter, refreshKey]);

  const handleMarkRead = async (id) => {
    try {
      await api.markNotificationRead(id);
      setNotifications(prev => prev.map(n => n.id === id ? { ...n, is_read: 1 } : n));
    } catch (e) {
      console.error(e);
    }
  };

  const handleMarkAllRead = async () => {
    try {
      await api.markAllNotificationsRead();
      setNotifications(prev => prev.map(n => ({ ...n, is_read: 1 })));
    } catch (e) {
      console.error(e);
    }
  };

  if (!isOpen) return null;

  const getIcon = (type, notifType) => {
    const key = (notifType || type || "").toLowerCase();
    if (key.includes("missed") || key.includes("escalation")) {
      return <AlertTriangle className="w-5 h-5 text-rose-500" />;
    }
    if (key.includes("safety") || key.includes("warning")) {
      return <ShieldAlert className="w-5 h-5 text-amber-500" />;
    }
    if (key.includes("stock") || key.includes("refill") || key.includes("inventory")) {
      return <Package className="w-5 h-5 text-amber-600" />;
    }
    if (key.includes("symptom")) {
      return <Activity className="w-5 h-5 text-teal-600" />;
    }
    if (key.includes("caregiver")) {
      return <HeartHandshake className="w-5 h-5 text-sky-500" />;
    }
    return <Bell className="w-5 h-5 text-teal-600" />;
  };

  return (
    <div className="fixed inset-0 z-50 flex items-start justify-end p-4 sm:p-6 bg-black/40 backdrop-blur-xs animate-fadeIn">
      <div className="bg-white rounded-3xl w-full max-w-md shadow-2xl border border-slate-200 overflow-hidden mt-12 flex flex-col max-h-[85vh]">
        {/* Header */}
        <div className="p-4 bg-slate-50 border-b border-slate-200 flex items-center justify-between">
          <div className="flex items-center space-x-2">
            <Bell className="w-5 h-5 text-teal-700" />
            <h3 className="font-extrabold text-slate-900 text-base">{t("notifications.title")}</h3>
          </div>
          <div className="flex items-center space-x-2">
            <ReadAloudButton
              compact={true}
              getText={() =>
                `${t("notifications.title")}. ${
                  notifications.length > 0
                    ? notifications
                        .slice(0, 3)
                        .map((n) => `${n.title}. ${n.message}`)
                        .join(". ")
                    : t("notifications.noNotifications")
                }`
              }
            />
            <button
              onClick={handleMarkAllRead}
              className="text-xs text-teal-700 hover:text-teal-900 font-bold flex items-center space-x-1 p-1"
              title={t("notifications.markAllRead")}
            >
              <CheckCheck className="w-3.5 h-3.5 mr-0.5" />
              <span>{t("notifications.markAllRead")}</span>
            </button>
            <button onClick={onClose} className="p-1 text-slate-400 hover:text-slate-600 rounded-lg" aria-label={t("common.close")}>
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        {/* Filter bar */}
        <div className="flex border-b border-slate-100 bg-slate-50/50 px-4 py-2 space-x-2 text-xs font-bold">
          <button
            onClick={() => setFilter("all")}
            className={`px-3 py-1 rounded-lg transition ${
              filter === "all" ? "bg-white text-teal-800 shadow-xs border border-slate-200" : "text-slate-500"
            }`}
          >
            {t("common.all")}
          </button>
          <button
            onClick={() => setFilter("unread")}
            className={`px-3 py-1 rounded-lg transition ${
              filter === "unread" ? "bg-white text-teal-800 shadow-xs border border-slate-200" : "text-slate-500"
            }`}
          >
            {tr("Unread", "अपठित", "न वाचलेले")}
          </button>
        </div>

        {/* Content */}
        <div className="p-4 overflow-y-auto space-y-3 flex-1 divide-y divide-slate-100">
          {loading ? (
            <p className="text-center text-slate-400 py-6 text-sm font-medium">{t("common.loading")}</p>
          ) : notifications.length === 0 ? (
            <div className="text-center py-10 text-slate-400 text-sm">
              <Check className="w-8 h-8 mx-auto text-teal-500 mb-2 opacity-60" />
              {t("notifications.noNotifications")}
            </div>
          ) : (
            notifications.map((n) => (
              <div
                key={n.id}
                className={`pt-3 first:pt-0 flex items-start justify-between gap-3 ${
                  n.is_read ? "opacity-70" : "bg-teal-50/40 p-3 rounded-2xl border border-teal-100/80"
                }`}
              >
                <div className="flex items-start space-x-3">
                  <div className="mt-0.5 shrink-0">{getIcon(n.type, n.notification_type)}</div>
                  <div>
                    <div className="flex items-center space-x-2 flex-wrap gap-1">
                      <h4 className="text-xs font-bold text-slate-900">{n.title}</h4>
                      <span className={`text-[9px] font-black uppercase px-1.5 py-0.2 rounded ${
                        n.priority === "REVIEW_REQUIRED" || n.severity === "high"
                          ? "bg-rose-100 text-rose-800"
                          : n.priority === "IMPORTANT" || n.severity === "medium"
                          ? "bg-amber-100 text-amber-800"
                          : "bg-slate-100 text-slate-600"
                      }`}>
                        {t(n.priority || n.severity?.toUpperCase() || "NORMAL")}
                      </span>
                      {n.action_required && (
                        <span className="text-[9px] font-extrabold px-1.5 py-0.2 rounded bg-teal-100 text-teal-800">
                          {t("REVIEW_REQUIRED")}
                        </span>
                      )}
                    </div>
                    <p className="text-xs text-slate-600 mt-1 leading-relaxed">{n.message}</p>
                    <span className="text-[10px] text-slate-400 mt-1 block">{n.created_at}</span>
                  </div>
                </div>

                {!n.is_read && (
                  <button
                    onClick={() => handleMarkRead(n.id)}
                    className="p-1 rounded-lg text-teal-600 hover:bg-teal-100 transition shrink-0"
                    title={tr("Mark as read", "पढ़ा हुआ चिह्नित करें", "वाचले म्हणून चिन्हांकित करा")}
                  >
                    <Check className="w-4 h-4" />
                  </button>
                )}
              </div>
            ))
          )}
        </div>
      </div>
    </div>
  );
};

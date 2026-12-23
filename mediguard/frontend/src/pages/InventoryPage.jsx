import React, { useState, useEffect } from "react";
import { api } from "../services/api";
import { useLanguage } from "../context/LanguageContext";
import { useDemo } from "../context/DemoContext";
import {
  Package,
  AlertTriangle,
  CheckCircle2,
  Clock,
  PlusCircle,
  Sliders,
  History,
  Info,
  Calendar,
  Pill,
  RefreshCw,
  X,
  AlertCircle
} from "lucide-react";
import { ReadAloudButton } from "../components/ReadAloudButton";

export const InventoryPage = () => {
  const { t, tr } = useLanguage();
  const { refreshKey, triggerRefresh } = useDemo();

  const [inventory, setInventory] = useState([]);
  const [logs, setLogs] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [successMessage, setSuccessMessage] = useState("");

  // Modals state
  const [refillModalItem, setRefillModalItem] = useState(null);
  const [adjustModalItem, setAdjustModalItem] = useState(null);
  const [addedQty, setAddedQty] = useState(30);
  const [refillNotes, setRefillNotes] = useState("");
  const [newQty, setNewQty] = useState(0);
  const [adjustReason, setAdjustReason] = useState("");
  const [submitting, setSubmitting] = useState(false);

  const loadData = async () => {
    try {
      setLoading(true);
      setError("");
      const [invData, logsData] = await Promise.all([
        api.getInventory().catch(() => []),
        api.getInventoryLogs().catch(() => [])
      ]);
      setInventory(Array.isArray(invData) ? invData : []);
      setLogs(Array.isArray(logsData) ? logsData : []);
    } catch (e) {
      console.error("Failed to load inventory:", e);
      setError(
        tr(
          "Unable to load inventory records.",
          "स्टॉक रिकॉर्ड लोड करने में असमर्थ।",
          "साठा नोंदी लोड करण्यात असमर्थ."
        )
      );
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData();
  }, [refreshKey]);

  const handleOpenRefill = (item) => {
    setRefillModalItem(item);
    setAddedQty(30);
    setRefillNotes(tr("Purchased from pharmacy", "फार्मेसी से खरीदा गया", "फार्मसीमधून खरेदी केले"));
  };

  const handleOpenAdjust = (item) => {
    setAdjustModalItem(item);
    setNewQty(item.current_quantity);
    setAdjustReason(tr("Manual recount / dropped tablet", "मैनुअल पुनर्गणना", "प्रत्यक्ष मोजणी"));
  };

  const submitRefill = async (e) => {
    e.preventDefault();
    if (!refillModalItem) return;
    try {
      setSubmitting(true);
      await api.refillInventory(refillModalItem.medication_id, Number(addedQty), refillNotes);
      setSuccessMessage(
        tr(
          `Successfully refilled ${addedQty} units for ${refillModalItem.brand_name || refillModalItem.medicine_name}`,
          `${refillModalItem.brand_name || refillModalItem.medicine_name} के लिए ${addedQty} इकाइयाँ सफलतापूर्वक रिफिल की गईं`,
          `${refillModalItem.brand_name || refillModalItem.medicine_name} साठी ${addedQty} युनिट्स यशस्वीरित्या रिफिल केले`
        )
      );
      setRefillModalItem(null);
      triggerRefresh();
      setTimeout(() => setSuccessMessage(""), 4000);
    } catch (err) {
      setError(err.message);
      setTimeout(() => setError(""), 4000);
    } finally {
      setSubmitting(false);
    }
  };

  const submitAdjust = async (e) => {
    e.preventDefault();
    if (!adjustModalItem) return;
    try {
      setSubmitting(true);
      await api.adjustInventory(adjustModalItem.medication_id, Number(newQty), adjustReason);
      setSuccessMessage(
        tr(
          `Stock updated for ${adjustModalItem.brand_name || adjustModalItem.medicine_name} to ${newQty} units`,
          `${adjustModalItem.brand_name || adjustModalItem.medicine_name} का स्टॉक ${newQty} इकाइयों पर अपडेट किया गया`,
          `${adjustModalItem.brand_name || adjustModalItem.medicine_name} चा साठा ${newQty} युनिट्सवर अपडेट केला`
        )
      );
      setAdjustModalItem(null);
      triggerRefresh();
      setTimeout(() => setSuccessMessage(""), 4000);
    } catch (err) {
      setError(err.message);
      setTimeout(() => setError(""), 4000);
    } finally {
      setSubmitting(false);
    }
  };

  // Metrics calculation
  const totalMeds = inventory.length;
  const lowStockItems = inventory.filter(
    (i) => i.status === "LOW_STOCK" || i.status === "REFILL_DUE" || i.status === "OUT_OF_STOCK"
  );
  const urgentCount = lowStockItems.length;

  const getStatusBadge = (status) => {
    switch (status) {
      case "HEALTHY":
        return (
          <span className="px-2.5 py-1 rounded-full text-xs font-bold bg-emerald-100 text-emerald-800 border border-emerald-200">
            {t("inventory.healthy_stock")}
          </span>
        );
      case "LOW_STOCK":
        return (
          <span className="px-2.5 py-1 rounded-full text-xs font-bold bg-amber-100 text-amber-800 border border-amber-300 animate-pulse">
            {t("inventory.low_stock")}
          </span>
        );
      case "REFILL_DUE":
        return (
          <span className="px-2.5 py-1 rounded-full text-xs font-bold bg-orange-100 text-orange-900 border border-orange-300 font-black animate-pulse">
            {t("inventory.refill_due")}
          </span>
        );
      case "OUT_OF_STOCK":
        return (
          <span className="px-2.5 py-1 rounded-full text-xs font-bold bg-rose-100 text-rose-800 border border-rose-300 font-black">
            {t("inventory.out_of_stock")}
          </span>
        );
      default:
        return (
          <span className="px-2.5 py-1 rounded-full text-xs font-semibold bg-slate-100 text-slate-700">
            {t(status)}
          </span>
        );
    }
  };

  return (
    <div className="w-full max-w-[1440px] mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-8 animate-fadeIn">
      {/* Page Header */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 pb-2 border-b border-slate-200">
        <div>
          <h1 className="text-2xl sm:text-3xl font-extrabold text-slate-900 tracking-tight flex items-center">
            <Package className="w-8 h-8 text-teal-600 mr-2.5" />
            {t("inventory.title")}
          </h1>
          <p className="text-sm text-slate-600 mt-1 font-medium">
            {t("inventory.subtitle")}
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2.5">
          <ReadAloudButton
            getText={() =>
              `${t("inventory.title")}. ${inventory
                .map(
                  (i) =>
                    `${i.brand_name || i.medicine_name}: ${i.current_quantity} ${t("inventory.units")}, ~${
                      i.estimated_days_remaining
                    } ${t("dashboard.days_left")}`
                )
                .join(". ")}`
            }
          />
          <button
            onClick={loadData}
            className="flex items-center space-x-1.5 px-3 py-2 rounded-xl border border-slate-300 bg-white hover:bg-slate-50 text-slate-700 text-xs font-bold shadow-xs transition cursor-pointer"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${loading ? "animate-spin" : ""}`} />
            <span>{t("inventory.refresh_stock")}</span>
          </button>
        </div>
      </div>

      {/* Messages */}
      {successMessage && (
        <div className="bg-emerald-600 text-white font-bold p-4 rounded-2xl shadow-md flex items-center space-x-2 animate-fadeIn">
          <CheckCircle2 className="w-5 h-5 shrink-0" />
          <span>{successMessage}</span>
        </div>
      )}
      {error && (
        <div className="bg-rose-600 text-white font-bold p-4 rounded-2xl shadow-md flex items-center space-x-2 animate-fadeIn">
          <AlertCircle className="w-5 h-5 shrink-0" />
          <span>{error}</span>
        </div>
      )}

      {/* Urgent Low Stock Banner */}
      {urgentCount > 0 && (
        <div className="bg-amber-50 border-2 border-amber-300 rounded-3xl p-5 shadow-xs flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="flex items-start space-x-3.5">
            <div className="w-10 h-10 rounded-2xl bg-amber-200 text-amber-900 flex items-center justify-center shrink-0 font-bold">
              <AlertTriangle className="w-6 h-6 text-amber-700" />
            </div>
            <div>
              <h3 className="text-base font-extrabold text-amber-950">
                {t("inventory.urgent_refill_banner", { count: urgentCount })}
              </h3>
              <p className="text-xs text-amber-900/90 mt-0.5 font-medium leading-relaxed">
                {tr(
                  `Supply for ${lowStockItems.map((i) => i.brand_name || i.medicine_name).join(", ")} is running low (5 or fewer days remaining).`,
                  `${lowStockItems.map((i) => i.brand_name || i.medicine_name).join(", ")} का स्टॉक कम हो रहा है (5 या उससे कम दिन शेष)।`,
                  `${lowStockItems.map((i) => i.brand_name || i.medicine_name).join(", ")} चा साठा कमी होत आहे (5 किंवा कमी दिवस शिल्लक).`
                )}
              </p>
            </div>
          </div>
          <div className="shrink-0 flex items-center space-x-2">
            <span className="text-xs font-bold text-amber-800 bg-amber-100 px-3 py-1.5 rounded-xl border border-amber-300">
              {t("inventory.caregiver_alerted")}
            </span>
          </div>
        </div>
      )}

      {/* Metric Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-white rounded-2xl p-5 border border-slate-200 shadow-xs">
          <span className="text-xs font-bold text-slate-500 uppercase tracking-wider block">
            {t("inventory.tracked_regimens")}
          </span>
          <div className="flex items-baseline space-x-2 mt-2">
            <span className="text-3xl font-black text-slate-900">{totalMeds}</span>
            <span className="text-xs text-slate-500 font-semibold">{t("inventory.active_medicines")}</span>
          </div>
        </div>

        <div className="bg-white rounded-2xl p-5 border border-slate-200 shadow-xs">
          <span className="text-xs font-bold text-slate-500 uppercase tracking-wider block">
            {t("inventory.refill_priority")}
          </span>
          <div className="flex items-baseline space-x-2 mt-2">
            <span className={`text-3xl font-black ${urgentCount > 0 ? "text-amber-600" : "text-emerald-600"}`}>
              {urgentCount}
            </span>
            <span className="text-xs text-slate-500 font-semibold">{t("inventory.needs_attention")}</span>
          </div>
        </div>

        <div className="bg-white rounded-2xl p-5 border border-slate-200 shadow-xs">
          <span className="text-xs font-bold text-slate-500 uppercase tracking-wider block">
            {t("inventory.automatic_sync")}
          </span>
          <div className="flex items-baseline space-x-2 mt-2">
            <span className="text-2xl font-black text-teal-700">{t("inventory.dose_linked")}</span>
          </div>
        </div>

        <div className="bg-white rounded-2xl p-5 border border-slate-200 shadow-xs">
          <span className="text-xs font-bold text-slate-500 uppercase tracking-wider block">
            {t("inventory.caregiver_sharing")}
          </span>
          <div className="flex items-baseline space-x-2 mt-2">
            <span className="text-2xl font-black text-emerald-700">{t("inventory.protected")}</span>
          </div>
        </div>
      </div>

      {/* Main Inventory Table */}
      <div className="bg-white rounded-3xl border border-slate-200 shadow-xs overflow-hidden">
        <div className="p-6 border-b border-slate-100 flex items-center justify-between">
          <div>
            <h2 className="text-lg font-extrabold text-slate-900">{t("inventory.table_title")}</h2>
          </div>
        </div>

        {loading ? (
          <div className="p-12 text-center text-slate-400 font-medium">{t("common.loading")}</div>
        ) : inventory.length === 0 ? (
          <div className="p-12 text-center text-slate-400">
            <Package className="w-10 h-10 mx-auto text-slate-300 mb-2" />
            <p className="text-sm font-semibold">{t("common.no_data")}</p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="bg-slate-50/80 text-slate-600 text-xs font-bold border-b border-slate-200">
                <tr>
                  <th className="py-3.5 px-4 sm:px-6">{t("inventory.col_medication")}</th>
                  <th className="py-3.5 px-4">{t("inventory.col_available")}</th>
                  <th className="py-3.5 px-4">{t("inventory.col_burn_rate")}</th>
                  <th className="py-3.5 px-4">{t("inventory.col_days_left")}</th>
                  <th className="py-3.5 px-4">{t("inventory.col_forecast")}</th>
                  <th className="py-3.5 px-4">{t("inventory.col_status")}</th>
                  <th className="py-3.5 px-4 sm:px-6 text-right">{t("inventory.col_actions")}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {inventory.map((item) => (
                  <tr key={item.id} className="hover:bg-slate-50/60 transition">
                    <td className="py-4 px-4 sm:px-6">
                      <div className="flex items-center space-x-3">
                        <div className="w-9 h-9 rounded-xl bg-teal-50 border border-teal-200 text-teal-700 flex items-center justify-center shrink-0">
                          <Pill className="w-5 h-5" />
                        </div>
                        <div>
                          <span className="font-extrabold text-slate-900 block">
                            {item.brand_name || item.medicine_name}
                          </span>
                          <span className="text-xs text-slate-500">
                            {item.generic_name || item.medicine_name} • {item.strength} • {t(item.dosage_form || "Tablet")}
                          </span>
                        </div>
                      </div>
                    </td>

                    <td className="py-4 px-4 font-bold text-slate-900">
                      <div className="flex items-baseline space-x-1">
                        <span className="text-base">{item.current_quantity}</span>
                        <span className="text-xs text-slate-500 font-normal">{t("inventory.units")}</span>
                      </div>
                    </td>

                    <td className="py-4 px-4 text-slate-600 font-medium">
                      {item.estimated_daily_consumption} {t("inventory.units_per_day")}
                    </td>

                    <td className="py-4 px-4">
                      <div className="flex items-center space-x-2">
                        <Clock
                          className={`w-4 h-4 ${
                            item.estimated_days_remaining <= 2
                              ? "text-rose-600"
                              : item.estimated_days_remaining <= 5
                              ? "text-amber-600"
                              : "text-emerald-600"
                          }`}
                        />
                        <span
                          className={`font-extrabold ${
                            item.estimated_days_remaining <= 2
                              ? "text-rose-700"
                              : item.estimated_days_remaining <= 5
                              ? "text-amber-700"
                              : "text-slate-900"
                          }`}
                        >
                          {item.estimated_days_remaining} {t("dashboard.days_left")}
                        </span>
                      </div>
                    </td>

                    <td className="py-4 px-4 text-slate-600 text-xs font-medium">
                      {item.projected_runout_date ? (
                        <span className="inline-flex items-center space-x-1">
                          <Calendar className="w-3.5 h-3.5 text-slate-400" />
                          <span>{item.projected_runout_date}</span>
                        </span>
                      ) : (
                        "—"
                      )}
                    </td>

                    <td className="py-4 px-4">{getStatusBadge(item.status)}</td>

                    <td className="py-4 px-4 sm:px-6 text-right space-x-2">
                      <button
                        onClick={() => handleOpenRefill(item)}
                        className="px-3 py-1.5 rounded-xl bg-teal-600 hover:bg-teal-700 text-white font-bold text-xs shadow-xs transition active:scale-95 cursor-pointer"
                      >
                        {t("inventory.refill_btn")}
                      </button>
                      <button
                        onClick={() => handleOpenAdjust(item)}
                        className="px-3 py-1.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 font-bold text-xs border border-slate-200 transition active:scale-95 cursor-pointer"
                      >
                        {t("inventory.adjust_btn")}
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Educational Notice Banner */}
      <div className="bg-slate-50 border border-slate-200 rounded-2xl p-4 flex items-start space-x-3 text-xs text-slate-600 leading-relaxed">
        <Info className="w-5 h-5 text-teal-600 shrink-0 mt-0.5" />
        <div>
          <strong className="text-slate-800 block mb-0.5">{t("inventory.depletion_guarantee_title")}</strong>
          {t("inventory.depletion_guarantee_desc")}
        </div>
      </div>

      {/* Inventory Logs Section */}
      <div className="bg-white rounded-3xl border border-slate-200 shadow-xs overflow-hidden">
        <div className="p-6 border-b border-slate-100 flex items-center justify-between">
          <div className="flex items-center space-x-2">
            <History className="w-5 h-5 text-teal-700" />
            <h3 className="text-base font-extrabold text-slate-900">{t("inventory.audit_log_title")}</h3>
          </div>
          <span className="text-xs text-slate-400 font-medium">{logs.length}</span>
        </div>

        <div className="overflow-x-auto max-h-80">
          <table className="w-full text-left text-xs">
            <thead className="bg-slate-50 text-slate-600 font-bold sticky top-0 border-b border-slate-200">
              <tr>
                <th className="py-2.5 px-4 sm:px-6">{tr("Timestamp", "समय", "वेळ")}</th>
                <th className="py-2.5 px-4">{t("inventory.col_medication")}</th>
                <th className="py-2.5 px-4">{tr("Action", "कार्रवाई", "कृती")}</th>
                <th className="py-2.5 px-4">{tr("Delta", "परिवर्तन", "बदल")}</th>
                <th className="py-2.5 px-4">{tr("New Balance", "नया शेष", "नवीन शिल्लक")}</th>
                <th className="py-2.5 px-4 sm:px-6">{tr("Notes / Reason", "नोट्स / कारण", "टिपा / कारण")}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {logs.map((log) => {
                const med = inventory.find((i) => i.medication_id === log.medication_id);
                const isPositive = log.quantity_change > 0;
                return (
                  <tr key={log.id} className="hover:bg-slate-50">
                    <td className="py-2.5 px-4 sm:px-6 font-mono text-slate-500 text-[11px]">
                      {log.created_at}
                    </td>
                    <td className="py-2.5 px-4 font-bold text-slate-900">
                      {med ? med.brand_name || med.medicine_name : log.medication_id}
                    </td>
                    <td className="py-2.5 px-4">
                      <span
                        className={`px-2 py-0.5 rounded text-[10px] font-bold ${
                          log.action === "REFILL"
                            ? "bg-emerald-100 text-emerald-800"
                            : log.action === "DOSE_TAKEN"
                            ? "bg-teal-100 text-teal-800"
                            : "bg-slate-100 text-slate-800"
                        }`}
                      >
                        {log.action}
                      </span>
                    </td>
                    <td className={`py-2.5 px-4 font-bold ${isPositive ? "text-emerald-700" : "text-slate-700"}`}>
                      {isPositive ? `+${log.quantity_change}` : log.quantity_change}
                    </td>
                    <td className="py-2.5 px-4 font-bold text-slate-900">{log.new_quantity}</td>
                    <td className="py-2.5 px-4 sm:px-6 text-slate-500 italic">{log.notes || "—"}</td>
                  </tr>
                );
              })}
              {logs.length === 0 && (
                <tr>
                  <td colSpan="6" className="py-6 text-center text-slate-400">
                    {t("common.no_data")}
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* REFILL MODAL */}
      {refillModalItem && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50 backdrop-blur-xs animate-fadeIn">
          <div className="bg-white rounded-3xl max-w-md w-full p-6 sm:p-7 shadow-2xl border border-slate-200">
            <div className="flex items-center justify-between pb-3 border-b border-slate-100">
              <div className="flex items-center space-x-2">
                <PlusCircle className="w-5 h-5 text-teal-600" />
                <h3 className="font-extrabold text-slate-900 text-base">{t("inventory.refill_modal_title")}</h3>
              </div>
              <button
                onClick={() => setRefillModalItem(null)}
                className="p-1 rounded-lg text-slate-400 hover:text-slate-600 cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={submitRefill} className="mt-4 space-y-4">
              <div>
                <span className="text-xs text-slate-500 font-bold uppercase tracking-wider block">
                  {t("inventory.col_medication")}
                </span>
                <p className="text-base font-extrabold text-slate-900 mt-0.5">
                  {refillModalItem.brand_name || refillModalItem.medicine_name} ({refillModalItem.strength})
                </p>
              </div>

              <div>
                <label className="text-xs font-bold text-slate-700 block mb-1">
                  {t("inventory.qty_added_label")}
                </label>
                <input
                  type="number"
                  min="1"
                  max="500"
                  step="1"
                  value={addedQty}
                  onChange={(e) => setAddedQty(e.target.value)}
                  className="w-full px-3 py-2 border border-slate-300 rounded-xl font-bold text-slate-900 focus:outline-teal-600"
                  required
                />
              </div>

              <div>
                <label className="text-xs font-bold text-slate-700 block mb-1">
                  {tr("Notes / Pharmacy Source", "नोट्स / फार्मेसी स्रोत", "टिपा / फार्मसी स्रोत")}
                </label>
                <input
                  type="text"
                  value={refillNotes}
                  onChange={(e) => setRefillNotes(e.target.value)}
                  className="w-full px-3 py-2 border border-slate-300 rounded-xl text-sm text-slate-800 focus:outline-teal-600"
                />
              </div>

              <div className="pt-2 flex justify-end space-x-2.5">
                <button
                  type="button"
                  onClick={() => setRefillModalItem(null)}
                  className="px-4 py-2 rounded-xl text-slate-600 hover:bg-slate-100 text-xs font-bold cursor-pointer"
                >
                  {t("common.cancel")}
                </button>
                <button
                  type="submit"
                  disabled={submitting}
                  className="px-5 py-2 rounded-xl bg-teal-600 hover:bg-teal-700 text-white font-extrabold text-xs shadow-md transition disabled:opacity-50 cursor-pointer"
                >
                  {t("inventory.confirm_refill")}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ADJUST COUNT MODAL */}
      {adjustModalItem && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50 backdrop-blur-xs animate-fadeIn">
          <div className="bg-white rounded-3xl max-w-md w-full p-6 sm:p-7 shadow-2xl border border-slate-200">
            <div className="flex items-center justify-between pb-3 border-b border-slate-100">
              <div className="flex items-center space-x-2">
                <Sliders className="w-5 h-5 text-slate-700" />
                <h3 className="font-extrabold text-slate-900 text-base">{t("inventory.adjust_modal_title")}</h3>
              </div>
              <button
                onClick={() => setAdjustModalItem(null)}
                className="p-1 rounded-lg text-slate-400 hover:text-slate-600 cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={submitAdjust} className="mt-4 space-y-4">
              <div>
                <span className="text-xs text-slate-500 font-bold uppercase tracking-wider block">
                  {t("inventory.col_medication")}
                </span>
                <p className="text-base font-extrabold text-slate-900 mt-0.5">
                  {adjustModalItem.brand_name || adjustModalItem.medicine_name} ({adjustModalItem.strength})
                </p>
              </div>

              <div>
                <label className="text-xs font-bold text-slate-700 block mb-1">
                  {t("inventory.actual_count_label")}
                </label>
                <input
                  type="number"
                  min="0"
                  max="1000"
                  step="0.5"
                  value={newQty}
                  onChange={(e) => setNewQty(e.target.value)}
                  className="w-full px-3 py-2 border border-slate-300 rounded-xl font-bold text-slate-900 focus:outline-teal-600"
                  required
                />
              </div>

              <div>
                <label className="text-xs font-bold text-slate-700 block mb-1">
                  {t("inventory.reason_label")}
                </label>
                <input
                  type="text"
                  value={adjustReason}
                  onChange={(e) => setAdjustReason(e.target.value)}
                  className="w-full px-3 py-2 border border-slate-300 rounded-xl text-sm text-slate-800 focus:outline-teal-600"
                  required
                />
              </div>

              <div className="pt-2 flex justify-end space-x-2.5">
                <button
                  type="button"
                  onClick={() => setAdjustModalItem(null)}
                  className="px-4 py-2 rounded-xl text-slate-600 hover:bg-slate-100 text-xs font-bold cursor-pointer"
                >
                  {t("common.cancel")}
                </button>
                <button
                  type="submit"
                  disabled={submitting}
                  className="px-5 py-2 rounded-xl bg-slate-900 hover:bg-slate-800 text-white font-extrabold text-xs shadow-md transition disabled:opacity-50 cursor-pointer"
                >
                  {t("inventory.update_count")}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};

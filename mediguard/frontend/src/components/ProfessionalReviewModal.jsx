import React, { useState } from "react";
import { api } from "../services/api";
import { useLanguage } from "../context/LanguageContext";
import { useDemo } from "../context/DemoContext";
import {
  Stethoscope,
  X,
  AlertTriangle,
  CheckCircle2,
  Send,
  ShieldCheck
} from "lucide-react";

export const ProfessionalReviewModal = ({ isOpen, onClose, onSubmitted }) => {
  const { language, t } = useLanguage();
  const { triggerRefresh } = useDemo();

  const [category, setCategory] = useState("Drug Interaction");
  const [priority, setPriority] = useState("Routine");
  const [concern, setConcern] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState(false);

  if (!isOpen) return null;

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!concern.trim()) {
      setError("Please describe your medication question or concern.");
      return;
    }

    setSubmitting(true);
    setError("");
    try {
      await api.submitProfessionalReview({
        category,
        priority,
        concern_description: concern
      });
      setSuccess(true);
      triggerRefresh();
      if (onSubmitted) onSubmitted();
      setTimeout(() => {
        setSuccess(false);
        setConcern("");
        onClose();
      }, 1500);
    } catch (err) {
      setError(err.message || "Failed to submit review request.");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm animate-fadeIn">
      <div className="bg-white rounded-3xl max-w-lg w-full p-6 sm:p-8 shadow-2xl border border-slate-200 flex flex-col space-y-6">
        {/* Header */}
        <div className="flex items-center justify-between pb-4 border-b border-slate-100">
          <div className="flex items-center space-x-3">
            <div className="w-10 h-10 rounded-2xl bg-teal-50 text-teal-700 flex items-center justify-center font-bold">
              <Stethoscope className="w-6 h-6 text-teal-600" />
            </div>
            <div>
              <h3 className="text-xl font-black text-slate-900">{t("request_review_btn")}</h3>
              <p className="text-xs text-slate-500 font-medium">Structured inquiry for consulting physician</p>
            </div>
          </div>
          <button onClick={onClose} className="p-1.5 text-slate-400 hover:text-slate-600 rounded-full hover:bg-slate-100 transition">
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Safety Disclaimer Notice */}
        <div className="bg-teal-50 border border-teal-200 rounded-2xl p-4 flex items-start space-x-3 text-xs text-teal-900 font-semibold leading-relaxed">
          <ShieldCheck className="w-5 h-5 text-teal-600 shrink-0 mt-0.5" />
          <div>
            <span>
              This request documents your concerns for your doctor or pharmacist's review. MediGuard AI does NOT independently change your prescription doses or dispense medical diagnoses.
            </span>
          </div>
        </div>

        {error && (
          <div className="bg-rose-50 border border-rose-200 text-rose-700 p-3 rounded-xl text-xs font-bold">
            {error}
          </div>
        )}

        {success && (
          <div className="bg-emerald-50 border border-emerald-300 text-emerald-800 p-3 rounded-xl text-xs font-bold flex items-center space-x-2">
            <CheckCircle2 className="w-4 h-4 text-emerald-600" />
            <span>Professional review request submitted. Marked as PENDING REVIEW.</span>
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-4 text-xs font-semibold text-slate-700">
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block mb-1 text-slate-800 font-bold">Category</label>
              <select
                value={category}
                onChange={(e) => setCategory(e.target.value)}
                className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm font-semibold focus:outline-none focus:ring-2 focus:ring-teal-500"
              >
                <option value="Drug Interaction">Drug Interaction</option>
                <option value="Dose Clarification">Dose Clarification</option>
                <option value="Side Effect Concern">Side Effect Concern</option>
                <option value="Schedule Adjustment">Schedule Adjustment</option>
                <option value="General Safety">General Safety</option>
              </select>
            </div>

            <div>
              <label className="block mb-1 text-slate-800 font-bold">{t("select_priority")}</label>
              <select
                value={priority}
                onChange={(e) => setPriority(e.target.value)}
                className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm font-semibold focus:outline-none focus:ring-2 focus:ring-teal-500"
              >
                <option value="Routine">Routine (Next clinic visit)</option>
                <option value="Urgent">Urgent (Within 24 hours)</option>
                <option value="Critical">Critical (Immediate consultation)</option>
              </select>
            </div>
          </div>

          <div>
            <label className="block mb-1 text-slate-800 font-bold">{t("concern_description")} *</label>
            <textarea
              rows={4}
              required
              placeholder="e.g. Mild dizziness noticed after taking morning Amlodipine with Metformin. Requesting physician check if blood pressure is dropping too low."
              value={concern}
              onChange={(e) => setConcern(e.target.value)}
              className="w-full px-3 py-2.5 rounded-xl border border-slate-300 text-sm font-medium focus:outline-none focus:ring-2 focus:ring-teal-500"
            />
          </div>

          <div className="pt-2 flex justify-end space-x-3">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2.5 rounded-xl text-slate-600 font-bold hover:bg-slate-100 transition"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={submitting}
              className="px-5 py-2.5 rounded-xl bg-teal-700 hover:bg-teal-800 text-white font-extrabold shadow-md transition active:scale-95 disabled:opacity-50 flex items-center space-x-1.5"
            >
              <Send className="w-4 h-4" />
              <span>{submitting ? "Submitting..." : "Submit Request"}</span>
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};

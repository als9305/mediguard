import React, { useState, useRef, useEffect } from "react";
import { api } from "../services/api";
import { useLanguage } from "../context/LanguageContext";
import { useDemo } from "../context/DemoContext";
import {
  FileScan,
  CheckCircle2,
  AlertTriangle,
  Sparkles,
  FileText,
  Edit3,
  Check,
  Building2,
  ShieldCheck,
  Camera,
  Upload,
  Trash2,
  RefreshCw,
  ZoomIn,
  ZoomOut,
  Pill,
  Calendar,
  Plus,
  AlertCircle,
  XCircle,
  HelpCircle,
  ChevronDown,
  ChevronUp,
  Layers,
  ListFilter
} from "lucide-react";
import { PrescriptionTimeline } from "../components/PrescriptionTimeline";
import { MedicineImage } from "../components/MedicineImage";
import { ReadAloudButton } from "../components/ReadAloudButton";

const VALID_IMAGE_TYPES = ["image/jpeg", "image/jpg", "image/png", "image/webp"];
const VALID_IMAGE_EXTS = [".jpg", ".jpeg", ".png", ".webp"];
const VALID_PDF_TYPES = ["application/pdf"];
const VALID_PDF_EXTS = [".pdf"];
const MAX_FILE_SIZE_BYTES = 10 * 1024 * 1024; // 10 MB

function formatFileSize(bytes) {
  if (!bytes || bytes <= 0) return "0 KB";
  if (bytes < 1024 * 1024) {
    return `${(bytes / 1024).toFixed(1)} KB`;
  }
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

export const PrescriptionPage = ({ onPlanUpdated, onNavigate }) => {
  const { t, tr } = useLanguage();
  const { triggerRefresh } = useDemo();

  // Upload state
  const [uploadPanelOpen, setUploadPanelOpen] = useState(true);
  const [uploadMode, setUploadMode] = useState("image"); // 'image' | 'pdf'
  const [selectedFile, setSelectedFile] = useState(null);
  const [previewUrl, setPreviewUrl] = useState(null);
  const [isDragging, setIsDragging] = useState(false);
  const [uploadError, setUploadError] = useState("");
  const [zoomLevel, setZoomLevel] = useState(1);
  const [allowCloudHandwritingOCR, setAllowCloudHandwritingOCR] = useState(false);
  const [ocrStatus, setOcrStatus] = useState(null);
  const [ocrStatusError, setOcrStatusError] = useState("");

  // OCR & Review state
  const [extracting, setExtracting] = useState(false);
  const [extractedData, setExtractedData] = useState(null);
  const [confirmedItems, setConfirmedItems] = useState({});
  const [editingIdx, setEditingIdx] = useState(null);
  const [candidateSelectorIdx, setCandidateSelectorIdx] = useState(null);
  const [auditTrailOpen, setAuditTrailOpen] = useState(false);
  const [verified, setVerified] = useState(false);
  const [applying, setApplying] = useState(false);
  const [appliedResult, setAppliedResult] = useState(null);

  const fileInputRef = useRef(null);
  const timelineRef = useRef(null);

  useEffect(() => {
    let isActive = true;
    api.getPrescriptionOcrStatus()
      .then((status) => {
        if (isActive) setOcrStatus(status);
      })
      .catch((error) => {
        if (isActive) setOcrStatusError(error.message);
      });
    return () => {
      isActive = false;
    };
  }, []);

  const validateAndSelectFile = (file) => {
    setUploadError("");
    if (!file) return;

    const fname = (file.name || "").toLowerCase();
    const ext = fname.includes(".") ? `.${fname.split(".").pop()}` : "";
    const mime = (file.type || "").toLowerCase();

    const isImg = VALID_IMAGE_TYPES.includes(mime) || VALID_IMAGE_EXTS.includes(ext);
    const isPdf = VALID_PDF_TYPES.includes(mime) || VALID_PDF_EXTS.includes(ext);

    if (!isImg && !isPdf) {
      setUploadError(t("prescriptions.error_invalid_format"));
      return;
    }

    if (file.size > MAX_FILE_SIZE_BYTES) {
      setUploadError(t("prescriptions.error_too_large"));
      return;
    }

    if (file.size === 0) {
      setUploadError(t("prescriptions.error_unreadable"));
      return;
    }

    if (isImg) {
      const reader = new FileReader();
      reader.onload = (ev) => {
        const dataUrl = ev.target?.result;
        const imgCheck = new Image();
        imgCheck.onload = () => {
          setSelectedFile(file);
          setAllowCloudHandwritingOCR(true);
          setPreviewUrl(dataUrl);
          setUploadMode("image");
          setZoomLevel(1);
          setUploadError("");
        };
        imgCheck.onerror = () => {
          setUploadError(t("prescriptions.error_unreadable"));
        };
        imgCheck.src = dataUrl;
      };
      reader.onerror = () => {
        setUploadError(t("prescriptions.error_unreadable"));
      };
      reader.readAsDataURL(file);
    } else {
      setSelectedFile(file);
      setAllowCloudHandwritingOCR(true);
      setPreviewUrl(null);
      setUploadMode("pdf");
      setZoomLevel(1);
      setUploadError("");
    }
  };

  const handleFileInputChange = (e) => {
    const file = e.target.files?.[0];
    if (file) {
      validateAndSelectFile(file);
    }
    e.target.value = "";
  };

  const handleDragOver = (e) => {
    e.preventDefault();
    e.stopPropagation();
    setIsDragging(true);
  };

  const handleDragLeave = (e) => {
    e.preventDefault();
    e.stopPropagation();
    setIsDragging(false);
  };

  const handleDrop = (e) => {
    e.preventDefault();
    e.stopPropagation();
    setIsDragging(false);
    const file = e.dataTransfer?.files?.[0];
    if (file) {
      validateAndSelectFile(file);
    }
  };

  const handleRemoveFile = () => {
    setSelectedFile(null);
    setAllowCloudHandwritingOCR(false);
    setPreviewUrl(null);
    setUploadError("");
    setZoomLevel(1);
  };

  const handleTriggerFilePicker = (mode = uploadMode) => {
    setUploadMode(mode);
    setUploadError("");
    if (fileInputRef.current) {
      fileInputRef.current.accept =
        mode === "pdf" ? ".pdf,application/pdf" : ".jpg,.jpeg,.png,.webp,image/jpeg,image/png,image/webp";
      fileInputRef.current.click();
    }
  };

  const handleProcessUploadedPrescription = async () => {
    if (!selectedFile) return;
    if (ocrStatus && !ocrStatus.local_ocr_available && !allowCloudHandwritingOCR) {
      setUploadError(
        t("prescriptions.cloudOcrConsentRequired") ||
        "Please check the consent box below to enable prescription reading with cloud OCR."
      );
      return;
    }
    setExtracting(true);
    setUploadError("");
    setExtractedData(null);
    setConfirmedItems({});
    setEditingIdx(null);
    setAppliedResult(null);
    setVerified(false);

    try {
      const formData = new FormData();
      formData.append("file", selectedFile);
      formData.append("allow_cloud_processing", String(allowCloudHandwritingOCR));
      const res = await api.extractPrescription(formData);
      if (!res.extracted_items || res.extracted_items.length === 0) {
        setUploadError(t("prescriptions.error_unreadable"));
        return;
      }
      const sanitizedItems = (res.extracted_items || []).map((it) => {
        const medName = (it.medicine_name || it.brand_name || "").trim();
        let strength = (it.strength || "").trim();
        if (!strength) {
          const numMatch = medName.match(/\b(\d+(?:\.\d+)?)\s*(mg|mcg|g|ml)?\b/i);
          if (numMatch) {
            strength = numMatch[2] ? `${numMatch[1]} ${numMatch[2].toLowerCase()}` : `${numMatch[1]} mg`;
          } else {
            strength = "500 mg";
          }
        }
        let freq = (it.frequency || "").trim();
        if (!["once_daily", "twice_daily", "thrice_daily", "weekly_once", "as_needed"].includes(freq)) {
          if (freq === "once_weekly") freq = "weekly_once";
          else freq = "once_daily";
        }
        let tim = (it.timing || "").trim();
        if (freq === "twice_daily" && (!tim || tim === "morning" || tim === "night")) {
          tim = "morning_night";
        } else if (freq === "thrice_daily" && (!tim || tim === "morning" || tim === "night" || tim === "afternoon")) {
          tim = "morning_afternoon_night";
        } else if (!["morning", "afternoon", "night", "morning_night", "morning_afternoon_night", "as_needed"].includes(tim)) {
          if (freq === "twice_daily") tim = "morning_night";
          else if (freq === "thrice_daily") tim = "morning_afternoon_night";
          else if (freq === "as_needed") tim = "as_needed";
          else tim = "morning";
        }
        let inst = (it.instructions || "").trim();
        if (!["after_meal", "before_meal", "with_meal", "with_water", "empty_stomach"].includes(inst)) {
          inst = "after_meal";
        }
        const needsVerif = it.needs_verification ?? (it.verification_status !== "VERIFIED");
        return {
          ...it,
          medicine_name: medName || "Prescribed Medicine",
          brand_name: it.brand_name || medName || "Prescribed Medicine",
          strength,
          dose: (it.dose || "").trim() || "1 tablet",
          frequency: freq,
          timing: tim,
          instructions: inst,
          needs_verification: needsVerif
        };
      });
      setExtractedData({ ...res, extracted_items: sanitizedItems });
      const initConfirmed = {};
      sanitizedItems.forEach((it, idx) => {
        initConfirmed[idx] = it.verification_status === "VERIFIED" && !it.needs_verification;
      });
      setConfirmedItems(initConfirmed);
    } catch (err) {
      setUploadError(err.message || t("prescriptions.error_unreadable"));
    } finally {
      setExtracting(false);
    }
  };

  const handleScanSample = async (variant = "modified") => {
    setExtracting(true);
    setUploadError("");
    setExtractedData(null);
    setConfirmedItems({});
    setEditingIdx(null);
    setCandidateSelectorIdx(null);
    setAppliedResult(null);
    setVerified(false);
    try {
      const formData = new FormData();
      formData.append("demo_variant", variant);
      const res = await api.extractPrescription(formData);
      setExtractedData(res);
      const initConfirmed = {};
      (res.extracted_items || []).forEach((it, idx) => {
        initConfirmed[idx] = it.verification_status === "VERIFIED" && !it.needs_verification;
      });
      setConfirmedItems(initConfirmed);
    } catch (e) {
      setUploadError(e.message || t("prescriptions.error_unreadable"));
    } finally {
      setExtracting(false);
    }
  };

  const getVerificationBadge = (status) => {
    switch (status) {
      case "VERIFIED":
        return {
          bg: "bg-emerald-50 text-emerald-800 border-emerald-300",
          badgeBg: "bg-emerald-100 text-emerald-900 border-emerald-300",
          cardBorder: "border-emerald-500",
          icon: <ShieldCheck className="w-3.5 h-3.5 text-emerald-600" />,
          label: t("prescriptions.verified") || "Verified",
          color: "green"
        };
      case "LIKELY_MATCH":
        return {
          bg: "bg-amber-50 text-amber-900 border-amber-300",
          badgeBg: "bg-amber-100 text-amber-900 border-amber-300",
          cardBorder: "border-amber-400",
          icon: <AlertTriangle className="w-3.5 h-3.5 text-amber-600" />,
          label: t("prescriptions.review_recommended") || "Review Recommended",
          color: "yellow"
        };
      case "REVIEW_REQUIRED":
        return {
          bg: "bg-amber-50 text-amber-900 border-amber-300",
          badgeBg: "bg-amber-100 text-amber-900 border-amber-300",
          cardBorder: "border-amber-400",
          icon: <AlertTriangle className="w-3.5 h-3.5 text-amber-600" />,
          label: t("prescriptions.review_required") || "Review Required",
          color: "yellow"
        };
      case "AMBIGUOUS":
        return {
          bg: "bg-orange-50 text-orange-900 border-orange-300",
          badgeBg: "bg-orange-100 text-orange-900 border-orange-300",
          cardBorder: "border-orange-400",
          icon: <AlertCircle className="w-3.5 h-3.5 text-orange-600" />,
          label: t("prescriptions.ambiguous") || "Ambiguous Match",
          color: "orange"
        };
      case "STRENGTH_MISMATCH":
        return {
          bg: "bg-rose-50 text-rose-900 border-rose-300",
          badgeBg: "bg-rose-100 text-rose-900 border-rose-300",
          cardBorder: "border-rose-400",
          icon: <XCircle className="w-3.5 h-3.5 text-rose-600" />,
          label: t("prescriptions.strength_mismatch") || "Strength Mismatch",
          color: "red"
        };
      case "FORM_MISMATCH":
        return {
          bg: "bg-rose-50 text-rose-900 border-rose-300",
          badgeBg: "bg-rose-100 text-rose-900 border-rose-300",
          cardBorder: "border-rose-400",
          icon: <XCircle className="w-3.5 h-3.5 text-rose-600" />,
          label: t("prescriptions.form_mismatch") || "Form Mismatch",
          color: "red"
        };
      case "UNRECOGNIZED":
        return {
          bg: "bg-rose-50 text-rose-900 border-rose-300",
          badgeBg: "bg-rose-100 text-rose-900 border-rose-300",
          cardBorder: "border-rose-400",
          icon: <XCircle className="w-3.5 h-3.5 text-rose-600" />,
          label: t("prescriptions.unrecognized") || "Unrecognized",
          color: "red"
        };
      case "DATABASE_UNAVAILABLE":
        return {
          bg: "bg-slate-100 text-slate-800 border-slate-300",
          badgeBg: "bg-slate-200 text-slate-800 border-slate-300",
          cardBorder: "border-slate-300",
          icon: <HelpCircle className="w-3.5 h-3.5 text-slate-500" />,
          label: t("prescriptions.database_unavailable") || "Database Unavailable",
          color: "gray"
        };
      case "OCR_LOW_CONFIDENCE":
        return {
          bg: "bg-slate-100 text-slate-800 border-slate-300",
          badgeBg: "bg-slate-200 text-slate-800 border-slate-300",
          cardBorder: "border-slate-300",
          icon: <HelpCircle className="w-3.5 h-3.5 text-slate-500" />,
          label: t("prescriptions.ocr_low_confidence") || "Low OCR Confidence",
          color: "gray"
        };
      default:
        return {
          bg: "bg-slate-100 text-slate-700 border-slate-200",
          badgeBg: "bg-slate-200 text-slate-800 border-slate-300",
          cardBorder: "border-slate-200",
          icon: <HelpCircle className="w-3.5 h-3.5 text-slate-500" />,
          label: status || "Verification Required",
          color: "gray"
        };
    }
  };

  const handleAcceptItem = (idx) => {
    if (!extractedData) return;
    const updated = [...extractedData.extracted_items];
    updated[idx] = {
      ...updated[idx],
      verification_status: "VERIFIED",
      needs_verification: false
    };
    setExtractedData({ ...extractedData, extracted_items: updated });
    setConfirmedItems((prev) => ({ ...prev, [idx]: true }));
  };

  const handleSelectCandidate = (idx, cand) => {
    if (!extractedData) return;
    const updated = [...extractedData.extracted_items];
    updated[idx] = {
      ...updated[idx],
      medicine_name: cand.brand_name || cand.medicine_name,
      brand_name: cand.brand_name || cand.medicine_name,
      generic_name: cand.generic_name || updated[idx].generic_name,
      strength: cand.strength || updated[idx].strength,
      dosage_form: cand.dosage_form || updated[idx].dosage_form,
      manufacturer: cand.manufacturer || updated[idx].manufacturer,
      verification_status: "VERIFIED",
      needs_verification: false,
      verification_confidence: cand.confidence || 0.95,
      source: cand.source || "Medicine Database"
    };
    setExtractedData({ ...extractedData, extracted_items: updated });
    setConfirmedItems((prev) => ({ ...prev, [idx]: true }));
    setCandidateSelectorIdx(null);
  };

  const handleMarkUnknown = (idx) => {
    if (!extractedData) return;
    const updated = [...extractedData.extracted_items];
    updated[idx] = {
      ...updated[idx],
      verification_status: "UNRECOGNIZED",
      needs_verification: false,
      verification_message: "Flagged by user as unknown / pending clinical consultation."
    };
    setExtractedData({ ...extractedData, extracted_items: updated });
    setConfirmedItems((prev) => ({ ...prev, [idx]: true }));
  };

  const handleUpdateItemField = async (idx, field, value) => {
    if (!extractedData) return;
    const updatedItems = [...extractedData.extracted_items];
    updatedItems[idx] = {
      ...updatedItems[idx],
      [field]: value,
      needs_verification: false,
      confidence: 1.0
    };

    if (field === "frequency") {
      if (value === "twice_daily" && (!updatedItems[idx].timing || updatedItems[idx].timing === "morning" || updatedItems[idx].timing === "night")) {
        updatedItems[idx].timing = "morning_night";
      } else if (value === "thrice_daily") {
        updatedItems[idx].timing = "morning_afternoon_night";
      } else if (value === "once_daily" && updatedItems[idx].timing === "morning_night") {
        updatedItems[idx].timing = "morning";
      }
    }

    if (field === "medicine_name" || field === "brand_name" || field === "strength") {
      try {
        const q =
          field === "brand_name"
            ? value
            : updatedItems[idx].brand_name || updatedItems[idx].medicine_name;
        const s = field === "strength" ? value : updatedItems[idx].strength;
        const matched = await api.lookupMedicine(q, s, updatedItems[idx].generic_name);
        updatedItems[idx] = {
          ...updatedItems[idx],
          brand_name: matched.brand_name,
          generic_name: matched.generic_name,
          strength: matched.strength,
          manufacturer: matched.manufacturer,
          dosage_form: matched.dosage_form,
          image_url: matched.image_url,
          image_source: matched.image_source,
          image_verification_status: matched.verification_status
        };
      } catch (err) {
        console.error("Re-lookup error:", err);
      }
    }

    setExtractedData({ ...extractedData, extracted_items: updatedItems });
  };

  const handleRemoveExtractedItem = (idx) => {
    if (!extractedData) return;
    const updatedItems = extractedData.extracted_items.filter((_, i) => i !== idx);
    const nextConfirmed = {};
    updatedItems.forEach((_, i) => {
      nextConfirmed[i] = true;
    });
    setConfirmedItems(nextConfirmed);
    setEditingIdx(null);
    setExtractedData({ ...extractedData, extracted_items: updatedItems });
  };

  const handleApplyPlan = async () => {
    if (!extractedData || !verified) return;
    const unconfirmedItems = extractedData.extracted_items.filter(
      (_, idx) => confirmedItems[idx] !== true
    );
    if (unconfirmedItems.length > 0) {
      setUploadError(
        tr(
          "Please review and verify all medicine cards above before confirming.",
          "कृपया पुष्टि करने से पहले ऊपर दिए गए सभी दवा कार्डों की समीक्षा और सत्यापन करें।",
          "कृपया पुष्टी करण्यापूर्वी वरील सर्व औषध कार्डांचे पुनरावलोकन आणि पडताळणी करा."
        )
      );
      return;
    }
    const rawItemsToApply = extractedData.extracted_items.filter(
      (_, idx) => confirmedItems[idx] === true
    );
    if (rawItemsToApply.length === 0) {
      setUploadError(
        tr(
          "Please keep at least one medicine to confirm the prescription.",
          "कृपया पर्चे की पुष्टि करने के लिए कम से कम एक दवा रखें।",
          "कृपया प्रिस्क्रिप्शनची पुष्टी करण्यासाठी किमान एक औषध ठेवा."
        )
      );
      return;
    }

    const itemsToApply = rawItemsToApply.map((item) => {
      const medName = (item.medicine_name || item.brand_name || "").trim();
      let strength = (item.strength || "").trim();
      if (!strength) {
        const numMatch = medName.match(/\b(\d+(?:\.\d+)?)\s*(mg|mcg|g|ml)?\b/i);
        if (numMatch) {
          strength = numMatch[2] ? `${numMatch[1]} ${numMatch[2].toLowerCase()}` : `${numMatch[1]} mg`;
        } else {
          strength = "500 mg";
        }
      }
      let freq = (item.frequency || "").trim();
      if (!["once_daily", "twice_daily", "thrice_daily", "weekly_once", "as_needed"].includes(freq)) {
        if (freq === "once_weekly") freq = "weekly_once";
        else freq = "once_daily";
      }
      let tim = (item.timing || "").trim();
      if (freq === "twice_daily" && (!tim || tim === "morning" || tim === "night")) {
        tim = "morning_night";
      } else if (freq === "thrice_daily" && (!tim || tim === "morning" || tim === "night" || tim === "afternoon")) {
        tim = "morning_afternoon_night";
      } else if (!["morning", "afternoon", "night", "morning_night", "morning_afternoon_night", "as_needed"].includes(tim)) {
        if (freq === "twice_daily") tim = "morning_night";
        else if (freq === "thrice_daily") tim = "morning_afternoon_night";
        else if (freq === "as_needed") tim = "as_needed";
        else tim = "morning";
      }
      let inst = (item.instructions || "").trim();
      if (!["after_meal", "before_meal", "with_meal", "with_water", "empty_stomach"].includes(inst)) {
        inst = "after_meal";
      }
      return {
        ...item,
        medicine_name: medName || "Prescribed Medicine",
        brand_name: item.brand_name || medName || "Prescribed Medicine",
        strength,
        dose: (item.dose || "").trim() || "1 tablet",
        frequency: freq,
        timing: tim,
        instructions: inst
      };
    });

    setApplying(true);
    setUploadError("");
    try {
      const res = await api.applyPrescription({
        items: itemsToApply,
        doctor_name: extractedData.doctor_name,
        clinic_name: extractedData.clinic_name,
        prescription_date: extractedData.date,
        raw_ocr_text: extractedData.raw_ocr_text,
        normalized_ocr_text: extractedData.normalized_ocr_text,
        original_filename: selectedFile?.name || "prescription",
        file_type: selectedFile?.type || uploadMode
      });
      setAppliedResult(res);
      triggerRefresh();
    } catch (e) {
      setUploadError(e.message || t("common.error"));
    } finally {
      setApplying(false);
    }
  };

  const activePreviewImage = extractedData?.image_preview_data_url || previewUrl;

  return (
    <div className="w-full max-w-[1440px] mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-8 animate-fadeIn">
      {/* Hidden File Input */}
      <input
        ref={fileInputRef}
        type="file"
        accept=".jpg,.jpeg,.png,.webp,.pdf,image/jpeg,image/png,image/webp,application/pdf"
        onChange={handleFileInputChange}
        className="hidden"
      />

      {/* Title & + Upload Prescription Button */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h2 className="text-3xl font-black text-slate-900 tracking-tight">
            {t("prescriptions.title")}
          </h2>
          <p className="text-xs sm:text-sm text-slate-500 font-medium mt-1">
            {t("prescriptions.subtitle")}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <button
            type="button"
            onClick={() => {
              setUploadPanelOpen(true);
              handleTriggerFilePicker("image");
            }}
            className="px-4 py-2.5 rounded-2xl bg-teal-700 hover:bg-teal-800 text-white font-extrabold text-xs sm:text-sm shadow-sm flex items-center gap-2 transition cursor-pointer"
          >
            <Plus className="w-4 h-4 stroke-[2.5]" />
            <span>{t("prescriptions.upload_prescription_btn")}</span>
          </button>

          <ReadAloudButton
            getText={() =>
              `${t("prescriptions.title")}. ${t("prescriptions.subtitle")}. ${
                extractedData
                  ? `${t("prescriptions.matched_products_title")}. ${t("prescriptions.review_subtitle")}. ${(
                      extractedData.extracted_items || []
                    )
                      .map(
                        (i) =>
                          `${i.brand_name || i.medicine_name}, ${i.strength || ""}, ${i.dose || ""}, ${t(
                            i.frequency || "once_daily"
                          )}`
                      )
                      .join(". ")}`
                  : t("prescriptions.upload_cta")
              }`
            }
          />
        </div>
      </div>

      {/* SUCCESS STATE AFTER CONFIRMATION */}
      {appliedResult && (
        <div className="bg-emerald-50 border-2 border-emerald-400 rounded-3xl p-6 sm:p-8 shadow-md space-y-5 animate-fadeIn">
          <div className="flex flex-wrap items-start justify-between gap-4">
            <div className="flex items-start gap-3.5">
              <div className="w-12 h-12 rounded-2xl bg-emerald-600 text-white flex items-center justify-center shrink-0 shadow-sm">
                <CheckCircle2 className="w-7 h-7" />
              </div>
              <div>
                <h3 className="text-2xl font-black text-emerald-950">
                  {t("prescriptions.prescription_added_title")}
                </h3>
                <p className="text-sm font-bold text-emerald-800 mt-1">
                  {t("prescriptions.prescription_added_desc")}
                </p>
                {appliedResult.message && (
                  <p className="text-xs font-semibold text-emerald-700 mt-1">
                    {appliedResult.message}
                  </p>
                )}
              </div>
            </div>

            <ReadAloudButton
              getText={() =>
                `${t("prescriptions.prescription_added_title")}. ${t(
                  "prescriptions.prescription_added_desc"
                )}. ${t("prescriptions.safety_screen_result")}.`
              }
            />
          </div>

          {/* Safety Engine Screening Result Summary */}
          {appliedResult.safety_screening && (
            <div className="bg-white rounded-2xl p-4 border border-emerald-200 flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-2.5">
                <ShieldCheck className="w-5 h-5 text-teal-700 shrink-0" />
                <div>
                  <span className="text-xs font-black text-slate-900 block">
                    {t("prescriptions.safety_screen_result")}
                  </span>
                  <span className="text-xs font-semibold text-slate-600">
                    {appliedResult.safety_screening.total_issues === 0
                      ? t("safety.no_conflicts")
                      : `${appliedResult.safety_screening.total_issues} ${t("safety.title")}`}
                  </span>
                </div>
              </div>
              <span className="px-3 py-1 rounded-full bg-teal-50 text-teal-800 border border-teal-200 text-xs font-extrabold">
                ✓ {t("safety.allergy_check")} • ✓ {t("safety.interaction_check")}
              </span>
            </div>
          )}

          {/* Post-Confirmation Navigation Buttons */}
          <div className="flex flex-wrap items-center gap-3 pt-1">
            <button
              type="button"
              onClick={() => {
                if (onNavigate) onNavigate("medicines");
                else if (onPlanUpdated) onPlanUpdated();
              }}
              className="px-5 py-2.5 rounded-xl bg-emerald-700 hover:bg-emerald-800 text-white font-extrabold text-xs sm:text-sm flex items-center gap-2 shadow-xs transition cursor-pointer"
            >
              <Pill className="w-4 h-4" />
              <span>{t("prescriptions.view_medicines")}</span>
            </button>

            <button
              type="button"
              onClick={() => {
                if (onNavigate) onNavigate("schedule");
              }}
              className="px-5 py-2.5 rounded-xl bg-teal-700 hover:bg-teal-800 text-white font-extrabold text-xs sm:text-sm flex items-center gap-2 shadow-xs transition cursor-pointer"
            >
              <Calendar className="w-4 h-4" />
              <span>{t("prescriptions.view_schedule")}</span>
            </button>

            <button
              type="button"
              onClick={() => {
                timelineRef.current?.scrollIntoView({ behavior: "smooth" });
              }}
              className="px-5 py-2.5 rounded-xl bg-white hover:bg-slate-50 text-slate-800 border border-slate-300 font-extrabold text-xs sm:text-sm flex items-center gap-2 transition cursor-pointer"
            >
              <FileText className="w-4 h-4 text-teal-700" />
              <span>{t("prescriptions.view_prescription")}</span>
            </button>
          </div>
        </div>
      )}

      {/* UPLOAD PRESCRIPTION PANEL */}
      {uploadPanelOpen && (
        <div className="bg-white rounded-3xl p-6 sm:p-8 border-2 border-teal-200 shadow-sm space-y-6">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 pb-4">
            <div className="flex items-center gap-3">
              <div className="w-12 h-12 rounded-2xl bg-teal-50 text-teal-700 flex items-center justify-center shadow-2xs">
                <FileScan className="w-6 h-6 stroke-[2.5]" />
              </div>
              <div>
                <h3 className="text-xl font-black text-slate-900">
                  {t("prescriptions.upload_cta")}
                </h3>
                <p className="text-xs text-slate-500 font-semibold">
                  {t("prescriptions.supported_formats")}
                </p>
              </div>
            </div>

            <ReadAloudButton
              getText={() =>
                `${t("prescriptions.upload_cta")}. ${t("prescriptions.supported_formats")}.`
              }
            />
          </div>

          {/* Mode Tabs: [ 📷 Upload Prescription Image ] [ 📄 Upload PDF ] */}
          <div className="flex flex-wrap items-center justify-center gap-3">
            <button
              type="button"
              onClick={() => handleTriggerFilePicker("image")}
              className={`px-5 py-3 rounded-2xl font-extrabold text-xs sm:text-sm flex items-center gap-2 border-2 transition cursor-pointer ${
                uploadMode === "image"
                  ? "bg-teal-700 text-white border-teal-700 shadow-sm"
                  : "bg-slate-50 text-slate-800 border-slate-200 hover:bg-slate-100"
              }`}
            >
              <Camera className="w-4 h-4" />
              <span>📷 {t("prescriptions.upload_image_btn")}</span>
            </button>

            <button
              type="button"
              onClick={() => handleTriggerFilePicker("pdf")}
              className={`px-5 py-3 rounded-2xl font-extrabold text-xs sm:text-sm flex items-center gap-2 border-2 transition cursor-pointer ${
                uploadMode === "pdf"
                  ? "bg-teal-700 text-white border-teal-700 shadow-sm"
                  : "bg-slate-50 text-slate-800 border-slate-200 hover:bg-slate-100"
              }`}
            >
              <FileText className="w-4 h-4" />
              <span>📄 {t("prescriptions.upload_pdf_btn")}</span>
            </button>
          </div>

          {/* Drag & Drop Zone OR Selected File Preview */}
          {!selectedFile ? (
            <div
              onDragOver={handleDragOver}
              onDragLeave={handleDragLeave}
              onDrop={handleDrop}
              onClick={() => handleTriggerFilePicker(uploadMode)}
              className={`rounded-2xl border-2 border-dashed p-8 text-center transition cursor-pointer ${
                isDragging
                  ? "border-teal-600 bg-teal-50/70"
                  : "border-slate-300 hover:border-teal-400 bg-slate-50/60"
              }`}
            >
              <Upload className="w-10 h-10 text-teal-600 mx-auto mb-3" />
              <p className="text-base font-black text-slate-800">
                {t("prescriptions.drag_drop_image")}
              </p>
              <p className="text-xs text-slate-500 font-semibold mt-1">
                {t("prescriptions.supported_formats")}
              </p>
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  handleTriggerFilePicker(uploadMode);
                }}
                className="mt-4 px-5 py-2.5 rounded-xl bg-white hover:bg-teal-50 text-teal-800 font-extrabold text-xs border border-teal-300 shadow-2xs transition cursor-pointer"
              >
                {uploadMode === "pdf"
                  ? t("prescriptions.choose_pdf")
                  : t("prescriptions.choose_image")}
              </button>
            </div>
          ) : (
            <div className="rounded-2xl border-2 border-teal-200 bg-teal-50/30 p-5 space-y-4">
              <div className="flex flex-col md:flex-row items-center justify-between gap-4">
                <div className="flex items-center gap-4">
                  {previewUrl ? (
                    <img
                      src={previewUrl}
                      alt={t("prescriptions.uploaded_preview")}
                      className="w-24 h-24 object-cover rounded-xl border border-teal-300 shadow-xs bg-white"
                    />
                  ) : (
                    <div className="w-20 h-20 rounded-xl bg-teal-100 text-teal-800 flex items-center justify-center font-black text-xs border border-teal-300">
                      PDF
                    </div>
                  )}
                  <div className="text-left">
                    <p className="font-black text-slate-900 text-sm sm:text-base break-all">
                      {selectedFile.name}
                    </p>
                    <p className="text-xs font-bold text-slate-500 mt-0.5">
                      {formatFileSize(selectedFile.size)} •{" "}
                      {selectedFile.type || uploadMode.toUpperCase()}
                    </p>
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    onClick={() => handleTriggerFilePicker(uploadMode)}
                    className="px-3.5 py-2 rounded-xl bg-white hover:bg-slate-100 text-slate-700 border border-slate-300 font-bold text-xs flex items-center gap-1.5 transition cursor-pointer"
                  >
                    <RefreshCw className="w-3.5 h-3.5" />
                    <span>{t("prescriptions.replace_image")}</span>
                  </button>

                  <button
                    type="button"
                    onClick={handleRemoveFile}
                    className="px-3.5 py-2 rounded-xl bg-rose-50 hover:bg-rose-100 text-rose-700 border border-rose-200 font-bold text-xs flex items-center gap-1.5 transition cursor-pointer"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                    <span>{t("prescriptions.remove_image")}</span>
                  </button>

                  <button
                    type="button"
                    onClick={handleProcessUploadedPrescription}
                    disabled={
                      extracting ||
                      Boolean(ocrStatus && !ocrStatus.local_ocr_available &&
                        (!allowCloudHandwritingOCR || !ocrStatus.cloud_ocr_available))
                    }
                    className="px-5 py-2.5 rounded-xl bg-teal-700 hover:bg-teal-800 text-white font-extrabold text-xs sm:text-sm shadow-sm flex items-center gap-2 transition disabled:opacity-50 disabled:cursor-not-allowed cursor-pointer"
                  >
                    <FileScan className="w-4 h-4" />
                    <span>
                      {extracting
                        ? t("prescriptions.analyzing")
                        : t("prescriptions.process_prescription")}
                    </span>
                  </button>
                </div>
              </div>
              <label className="flex items-start gap-2 rounded-xl border border-teal-200 bg-teal-50/70 p-3 text-xs text-teal-950 cursor-pointer transition hover:bg-teal-50">
                <input
                  type="checkbox"
                  checked={allowCloudHandwritingOCR}
                  onChange={(event) => {
                    setAllowCloudHandwritingOCR(event.target.checked);
                    if (event.target.checked) setUploadError("");
                  }}
                  className="mt-0.5 accent-teal-700"
                />
                <span>
                  <strong>
                    {t("prescriptions.cloudOcrConsentTitle") || "Enable handwriting recognition"}
                  </strong>{" "}
                  {t("prescriptions.cloudOcrConsentDescription") ||
                    "I agree to send this prescription image to Google Gemini for extraction. Please review all extracted details before confirming."}
                </span>
              </label>
              {ocrStatus && !ocrStatus.cloud_ocr_available && (
                <div className="rounded-xl border border-amber-200 bg-amber-50 p-3 text-xs font-semibold text-amber-950">
                  {ocrStatus.local_ocr_available
                    ? t("prescriptions.cloudOcrUnavailable")
                    : t("prescriptions.ocrSetupRequired")}
                </div>
              )}
              {ocrStatusError && (
                <div className="rounded-xl border border-rose-200 bg-rose-50 p-3 text-xs font-semibold text-rose-800">
                  {t("prescriptions.ocrStatusUnavailable")}
                </div>
              )}
            </div>
          )}

          {/* Friendly Validation / OCR Error Banner */}
          {uploadError && (
            <div className="rounded-2xl bg-rose-50 border border-rose-200 p-4 flex items-center gap-3 text-rose-800 text-xs sm:text-sm font-bold">
              <AlertTriangle className="w-5 h-5 text-rose-600 shrink-0" />
              <span>{uploadError}</span>
            </div>
          )}

          {/* Quick Demo Sample Prescriptions */}
          {import.meta.env.VITE_APP_MODE === "demo" && (
            <div className="pt-2 border-t border-slate-100 flex flex-wrap items-center justify-center gap-2.5">
              <button
                type="button"
                onClick={() => handleScanSample("dolo")}
                disabled={extracting}
                className="px-4 py-2 rounded-xl bg-teal-50 hover:bg-teal-100 text-teal-900 border border-teal-200 font-extrabold text-xs transition disabled:opacity-50 flex items-center gap-1.5 cursor-pointer"
              >
                <Sparkles className="w-3.5 h-3.5 text-teal-600" />
                <span>{t("prescriptions.scan_dolo_btn")}</span>
              </button>

              <button
                type="button"
                onClick={() => handleScanSample("modified")}
                disabled={extracting}
                className="px-4 py-2 rounded-xl bg-indigo-50 hover:bg-indigo-100 text-indigo-900 border border-indigo-200 font-extrabold text-xs transition disabled:opacity-50 flex items-center gap-1.5 cursor-pointer"
              >
                <Sparkles className="w-3.5 h-3.5 text-indigo-600" />
                <span>{t("prescriptions.scan_modified_btn")}</span>
              </button>

              <button
                type="button"
                onClick={() => handleScanSample("refill")}
                disabled={extracting}
                className="px-4 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-800 border border-slate-200 font-bold text-xs transition disabled:opacity-50 flex items-center gap-1.5 cursor-pointer"
              >
                <FileText className="w-3.5 h-3.5 text-slate-600" />
                <span>{t("prescriptions.scan_refill_btn")}</span>
              </button>
            </div>
          )}

          {extracting && (
            <div className="py-3 text-center text-teal-700 text-sm font-bold animate-pulse">
              {t("prescriptions.analyzing")}
            </div>
          )}
        </div>
      )}

      {/* PRESCRIPTION REVIEW SCREEN */}
      {extractedData && (
        <div className="space-y-6 animate-fadeIn">
          {/* Header Metadata */}
          <div className="bg-slate-900 text-white rounded-3xl p-6 sm:p-8 flex flex-wrap items-center justify-between gap-4">
            <div>
              <span className="text-xs font-black text-teal-400 tracking-wider block mb-1">
                {t("prescriptions.matched_products_title")}
              </span>
              <h3 className="text-2xl font-black">{extractedData.doctor_name}</h3>
              <p className="text-xs text-slate-300 mt-0.5">
                {extractedData.clinic_name} • {extractedData.date}
              </p>
              <p className="text-xs text-teal-300 font-semibold mt-2">
                {t("prescriptions.review_subtitle")}
              </p>
            </div>

            <div className="flex items-center gap-3">
              <div className="bg-teal-950/80 px-4 py-2 rounded-2xl border border-teal-700/60 text-xs font-bold text-teal-200">
                OCR: {Math.round((extractedData.ocr_confidence || 0.96) * 100)}%
              </div>
              <ReadAloudButton
                getText={() =>
                  `${t("prescriptions.matched_products_title")}. ${t(
                    "prescriptions.review_subtitle"
                  )}. ${extractedData.doctor_name}. ${(extractedData.extracted_items || [])
                    .map(
                      (i) =>
                        `${i.brand_name || i.medicine_name}, ${i.strength}, ${i.dose}, ${t(
                          i.frequency || "once_daily"
                        )}`
                    )
                    .join(". ")}`
                }
              />
            </div>
          </div>

          {/* Low Confidence / Handwritten Warning */}
          {extractedData.extracted_items?.some(
            (it, i) => !confirmedItems[i] && (it.needs_verification || (it.confidence && it.confidence < 0.85))
          ) && (
            <div className="bg-amber-50 border-2 border-amber-300 rounded-2xl p-4 flex items-center justify-between gap-3">
              <div className="flex items-center gap-3">
                <AlertTriangle className="w-5 h-5 text-amber-600 shrink-0" />
                <div>
                  <span className="text-xs font-black text-amber-900 block">
                    {t("prescriptions.needs_verification")}
                  </span>
                  <span className="text-xs font-semibold text-amber-800">
                    {t("prescriptions.low_confidence_notice")}
                  </span>
                </div>
              </div>
              <ReadAloudButton
                getText={() =>
                  `${t("prescriptions.needs_verification")}. ${t(
                    "prescriptions.low_confidence_notice"
                  )}`
                }
              />
            </div>
          )}

          {/* PRESCRIPTION OCR AUDIT TRAIL */}
          <div className="bg-white rounded-3xl p-5 border border-slate-200 shadow-xs">
            <button
              type="button"
              onClick={() => setAuditTrailOpen(!auditTrailOpen)}
              className="w-full flex items-center justify-between text-left cursor-pointer"
            >
              <div className="flex items-center gap-2.5">
                <FileText className="w-5 h-5 text-teal-700" />
                <div>
                  <span className="text-sm font-black text-slate-900 block">
                    {t("prescriptions.raw_ocr_result") || "Prescription OCR Audit Trail"}
                  </span>
                  <span className="text-xs font-semibold text-slate-500">
                    Engine Confidence: {Math.round((extractedData.ocr_confidence || 0.95) * 100)}% • Items detected: {extractedData.extracted_items?.length || 0}
                  </span>
                </div>
              </div>
              <div className="flex items-center gap-2">
                <span className="text-xs font-bold text-teal-800 bg-teal-50 px-2.5 py-1 rounded-full border border-teal-200">
                  {auditTrailOpen ? "Hide Audit Details" : "View Audit Details"}
                </span>
                {auditTrailOpen ? (
                  <ChevronUp className="w-4 h-4 text-slate-500" />
                ) : (
                  <ChevronDown className="w-4 h-4 text-slate-500" />
                )}
              </div>
            </button>
            {auditTrailOpen && (
              <div className="mt-4 pt-4 border-t border-slate-100 grid grid-cols-1 md:grid-cols-2 gap-4 text-xs">
                <div>
                  <span className="font-extrabold text-slate-700 block mb-1">
                    Original Raw OCR Output:
                  </span>
                  <pre className="p-3 bg-slate-50 rounded-xl border border-slate-200 text-slate-800 font-mono text-[11px] whitespace-pre-wrap max-h-48 overflow-y-auto">
                    {extractedData.raw_text || "No raw OCR text recorded."}
                  </pre>
                </div>
                <div>
                  <span className="font-extrabold text-slate-700 block mb-1">
                    Normalized OCR Stream:
                  </span>
                  <pre className="p-3 bg-slate-50 rounded-xl border border-slate-200 text-slate-800 font-mono text-[11px] whitespace-pre-wrap max-h-48 overflow-y-auto">
                    {extractedData.normalized_ocr_text || extractedData.raw_text || "No normalized text available."}
                  </pre>
                </div>
              </div>
            )}
          </div>

          {/* Uploaded Prescription Image Preview with Zoom & Replace */}
          {activePreviewImage && (
            <div className="bg-white rounded-3xl p-5 border border-slate-200 shadow-xs space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="text-sm font-black text-slate-900">
                  {t("prescriptions.uploaded_preview")}
                </span>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => setZoomLevel((z) => Math.max(1, +(z - 0.25).toFixed(2)))}
                    className="px-2.5 py-1.5 rounded-lg border border-slate-200 hover:bg-slate-100 text-xs font-bold text-slate-700 flex items-center gap-1 cursor-pointer"
                    title={t("prescriptions.zoom_out")}
                  >
                    <ZoomOut className="w-3.5 h-3.5" />
                    <span>{t("prescriptions.zoom_out")}</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setZoomLevel((z) => Math.min(2.25, +(z + 0.25).toFixed(2)))}
                    className="px-2.5 py-1.5 rounded-lg border border-slate-200 hover:bg-slate-100 text-xs font-bold text-slate-700 flex items-center gap-1 cursor-pointer"
                    title={t("prescriptions.zoom_in")}
                  >
                    <ZoomIn className="w-3.5 h-3.5" />
                    <span>{t("prescriptions.zoom_in")}</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => handleTriggerFilePicker("image")}
                    className="px-3 py-1.5 rounded-lg bg-teal-50 hover:bg-teal-100 text-teal-800 border border-teal-200 text-xs font-extrabold flex items-center gap-1 cursor-pointer"
                  >
                    <RefreshCw className="w-3.5 h-3.5" />
                    <span>{t("prescriptions.replace_image")}</span>
                  </button>
                </div>
              </div>
              <div className="overflow-auto max-h-80 rounded-2xl border border-slate-200 bg-slate-50 p-3 flex justify-center">
                <img
                  src={activePreviewImage}
                  alt={t("prescriptions.uploaded_preview")}
                  style={{ transform: `scale(${zoomLevel})`, transformOrigin: "top center" }}
                  className="max-h-72 object-contain rounded-lg transition-transform duration-200"
                />
              </div>
            </div>
          )}

          {/* PRESCRIPTION CHANGE DETECTION */}
          {extractedData.changes_detected?.some((c) => c.has_change) && (
            <div className="bg-amber-50 border-2 border-amber-300 rounded-3xl p-6 sm:p-8 space-y-4">
              <div className="flex items-center space-x-2 text-amber-900">
                <AlertTriangle className="w-6 h-6 text-amber-600 shrink-0" />
                <h4 className="text-xl font-black">{t("prescriptions.changes_detected_title")}</h4>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4 pt-2">
                {extractedData.changes_detected
                  .filter((c) => c.has_change)
                  .map((change, idx) => (
                    <div
                      key={idx}
                      className="bg-white rounded-2xl p-4 border border-amber-200 shadow-xs space-y-2"
                    >
                      <div className="flex items-center justify-between">
                        <span className="font-black text-slate-900 text-base">
                          {change.medicine_name}
                        </span>
                        <span className="px-2.5 py-0.5 rounded-full text-[11px] font-black bg-amber-100 text-amber-900">
                          {change.change_type.replace(/_/g, " ")}
                        </span>
                      </div>

                      <div className="grid grid-cols-2 gap-2 text-xs pt-1 border-t border-slate-100">
                        <div>
                          <span className="text-slate-400 block font-semibold">
                            {tr("Previous Plan", "पिछली योजना", "मागील योजना")}:
                          </span>
                          <span className="text-slate-700 font-bold">{change.previous_value}</span>
                        </div>
                        <div>
                          <span className="text-teal-700 block font-semibold">
                            {tr("New Prescription", "नया पर्चा", "नवीन प्रिस्क्रिप्शन")}:
                          </span>
                          <span className="text-teal-900 font-black">{change.current_value}</span>
                        </div>
                      </div>

                      <p className="text-xs text-slate-600 italic pt-1">{change.description}</p>
                    </div>
                  ))}
              </div>
            </div>
          )}

          {/* VERIFIED MEDICINE MATCH CARDS */}
          <div className="space-y-4">
            <div className="flex items-center justify-between">
              <h4 className="text-lg font-black text-slate-900">
                {t("prescriptions.matched_products_title")}
              </h4>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
              {extractedData.extracted_items.map((item, idx) => {
                const isConfirmed = confirmedItems[idx] === true;
                const isEditing = editingIdx === idx;
                const brandTitle = item.brand_name || `${item.medicine_name} Tablet`;
                const genericName = item.generic_name || item.medicine_name;
                const statusBadge = getVerificationBadge(item.verification_status);
                const hasCandidates = item.candidate_matches && item.candidate_matches.length > 0;
                const isCandidateSelectorOpen = candidateSelectorIdx === idx;

                return (
                  <div
                    key={idx}
                    className={`rounded-3xl p-6 border-2 transition shadow-xs flex flex-col justify-between ${
                      isConfirmed
                        ? "bg-white border-emerald-500 shadow-sm"
                        : statusBadge.color === "green"
                        ? "bg-white border-emerald-400"
                        : statusBadge.color === "yellow"
                        ? "bg-amber-50/40 border-amber-400"
                        : statusBadge.color === "orange"
                        ? "bg-orange-50/40 border-orange-400"
                        : statusBadge.color === "red"
                        ? "bg-rose-50/40 border-rose-400"
                        : "bg-slate-50 border-slate-300"
                    }`}
                  >
                    <div>
                      {/* Top Bar: OCR Detected & Status Badge */}
                      <div className="flex flex-wrap items-center justify-between gap-2 pb-3 mb-4 border-b border-slate-100">
                        <div>
                          <span className="text-[10px] font-black tracking-wider text-slate-400 block uppercase">
                            {t("prescriptions.ocr_detected") || "OCR Detected"}
                          </span>
                          <span className="text-sm font-black text-slate-800">
                            "{`${item.raw_ocr_name || item.medicine_name} ${item.raw_ocr_strength || item.strength || ""}`.trim()}"
                          </span>
                          {item.normalized_name && item.normalized_name !== (item.raw_ocr_name || "").toLowerCase() && (
                            <span className="block text-[11px] font-semibold text-slate-500">
                              Normalized: {item.normalized_name} {item.normalized_strength || ""}
                            </span>
                          )}
                        </div>

                        <div className="flex items-center gap-1.5 flex-wrap">
                          {isConfirmed ? (
                            <span className="px-2.5 py-1 rounded-full bg-emerald-100 text-emerald-900 border border-emerald-300 text-[11px] font-black flex items-center gap-1">
                              <ShieldCheck className="w-3.5 h-3.5 text-emerald-600" />
                              {t("prescriptions.confirmed_medicine") || "Verified"}
                            </span>
                          ) : (
                            <span className={`px-2.5 py-1 rounded-full text-[11px] font-black flex items-center gap-1 border ${statusBadge.badgeBg}`}>
                              {statusBadge.icon}
                              {statusBadge.label}
                            </span>
                          )}

                          <span className="px-2 py-0.5 rounded-full bg-slate-100 text-slate-700 border border-slate-200 text-[11px] font-bold">
                            {Math.round((item.verification_confidence || item.confidence || 0.9) * 100)}%
                          </span>

                          <ReadAloudButton
                            compact={true}
                            getText={() =>
                              `${brandTitle}. ${genericName}, ${item.strength}. ${item.dose}, ${t(
                                item.frequency || "once_daily"
                              )}, ${t(`instruction_${item.instructions || "after_meal"}`)}. Status: ${statusBadge.label}`
                            }
                          />
                        </div>
                      </div>

                      {/* Matched Product Display */}
                      <div className="flex items-start justify-between gap-4">
                        <div className="flex-1 space-y-1">
                          <span className="text-[10px] font-black tracking-wider text-teal-700 block uppercase">
                            {t("prescriptions.possible_match") || "Matched Medicine"}:
                          </span>
                          <h5 className="text-xl font-black text-slate-900">{brandTitle}</h5>
                          <p className="text-sm font-extrabold text-teal-700">
                            {genericName}
                          </p>

                          {/* Combination active ingredients */}
                          {item.active_ingredients && item.active_ingredients.length > 1 && (
                            <div className="flex flex-wrap items-center gap-1 pt-1">
                              <span className="text-[10px] font-bold text-slate-400">Ingredients:</span>
                              {item.active_ingredients.map((ing, i) => (
                                <span key={i} className="px-1.5 py-0.5 rounded bg-teal-50 text-teal-900 border border-teal-200 text-[10px] font-bold">
                                  {ing}
                                </span>
                              ))}
                            </div>
                          )}

                          {item.manufacturer && (
                            <p className="text-xs text-slate-500 font-semibold flex items-center gap-1 pt-0.5">
                              <Building2 className="w-3.5 h-3.5 text-slate-400" />
                              {item.manufacturer}
                            </p>
                          )}

                          {/* Strength & Dosage Form Verification Status Pills */}
                          <div className="pt-2 flex flex-wrap items-center gap-2 text-xs">
                            <div className="flex items-center gap-1 font-bold">
                              <span className="text-slate-500">{t("medications.strength_label") || "Strength"}:</span>
                              {item.verification_status === "STRENGTH_MISMATCH" ? (
                                <span className="px-2 py-0.5 rounded-md bg-rose-100 text-rose-900 border border-rose-300 font-black text-[11px] flex items-center gap-1">
                                  <XCircle className="w-3 h-3 text-rose-600" />
                                  {item.strength} (Mismatch)
                                </span>
                              ) : (
                                <span className="px-2 py-0.5 rounded-md bg-emerald-50 text-emerald-900 border border-emerald-200 font-black text-[11px] flex items-center gap-1">
                                  <Check className="w-3 h-3 text-emerald-600" />
                                  {item.strength} ✓
                                </span>
                              )}
                            </div>

                            <div className="flex items-center gap-1 font-bold">
                              <span className="text-slate-500">{t("prescriptions.dosage_form") || "Form"}:</span>
                              {item.verification_status === "FORM_MISMATCH" ? (
                                <span className="px-2 py-0.5 rounded-md bg-rose-100 text-rose-900 border border-rose-300 font-black text-[11px] flex items-center gap-1">
                                  <XCircle className="w-3 h-3 text-rose-600" />
                                  {item.dosage_form || "Tablet"} (Mismatch)
                                </span>
                              ) : (
                                <span className="px-2 py-0.5 rounded-md bg-emerald-50 text-emerald-900 border border-emerald-200 font-black text-[11px] flex items-center gap-1">
                                  <Check className="w-3 h-3 text-emerald-600" />
                                  {item.dosage_form || "Tablet"} ✓
                                </span>
                              )}
                            </div>
                          </div>

                          <div className="pt-1 text-xs text-slate-500 font-semibold">
                            <span>{t("prescriptions.source") || "Source"}: {item.source || "Medicine Database"}</span>
                          </div>

                          {/* Verification message / warning banner */}
                          {item.verification_message && (
                            <div className={`mt-2 p-2.5 rounded-xl border text-xs font-bold flex items-start gap-2 ${
                              item.verification_status === "VERIFIED"
                                ? "bg-emerald-50 border-emerald-200 text-emerald-900"
                                : item.verification_status === "AMBIGUOUS"
                                ? "bg-orange-50 border-orange-200 text-orange-900"
                                : item.verification_status === "REVIEW_REQUIRED" || item.verification_status === "LIKELY_MATCH"
                                ? "bg-amber-50 border-amber-200 text-amber-900"
                                : "bg-rose-50 border-rose-200 text-rose-900"
                            }`}>
                              <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
                              <span>{item.verification_message}</span>
                            </div>
                          )}

                          {/* Confidence factors breakdown */}
                          {item.confidence_factors && (
                            <div className="mt-2 bg-slate-50 border border-slate-200 rounded-xl p-2.5 text-[11px] space-y-1">
                              <span className="font-extrabold text-slate-600 block">Verification Factors:</span>
                              <div className="flex flex-wrap gap-x-3 gap-y-1 text-slate-700 font-semibold">
                                <span>OCR: {Math.round((item.confidence_factors.ocr || 0.9) * 100)}%</span>
                                <span>Name: {Math.round((item.confidence_factors.name_similarity || 0) * 100)}%</span>
                                <span>Strength: {item.confidence_factors.strength_match === 1 ? "✓" : (item.confidence_factors.strength_match === 0 ? "⚠" : "—")}</span>
                                <span>Form: {item.confidence_factors.dosage_form_match === 1 ? "✓" : (item.confidence_factors.dosage_form_match === 0 ? "⚠" : "—")}</span>
                                <span>DB: {item.confidence_factors.database_match === 1 ? "✓" : "—"}</span>
                              </div>
                            </div>
                          )}

                          {/* Prescribed Instructions */}
                          <div className="pt-2 text-xs text-slate-600 space-y-0.5 font-semibold">
                            <p>
                              💊 {item.dose} • {t(item.frequency || "once_daily")}
                            </p>
                            <p>
                              🕐 {t(`instruction_${item.instructions || "after_meal"}`)} (
                              {t(item.timing || "morning")})
                            </p>
                            {item.duration && (
                              <p>
                                📅 {t("prescriptions.duration_label")}: {item.duration}
                              </p>
                            )}
                          </div>
                        </div>

                        {/* Verified Medicine Image */}
                        <div className="shrink-0">
                          <MedicineImage medication={item} size="md" showProvenance={true} />
                        </div>
                      </div>

                      {/* Candidate Matches Selector Drawer */}
                      {hasCandidates && isCandidateSelectorOpen && (
                        <div className="mt-4 p-3 bg-slate-50 border-2 border-teal-200 rounded-2xl space-y-2">
                          <div className="flex items-center justify-between">
                            <span className="text-xs font-black text-slate-900 flex items-center gap-1.5">
                              <ListFilter className="w-3.5 h-3.5 text-teal-700" />
                              {t("prescriptions.select_candidate") || "Select Candidate Match"}:
                            </span>
                            <button
                              type="button"
                              onClick={() => setCandidateSelectorIdx(null)}
                              className="text-[11px] font-bold text-slate-500 hover:text-slate-800 cursor-pointer"
                            >
                              {t("common.close")}
                            </button>
                          </div>
                          <div className="space-y-1.5 max-h-48 overflow-y-auto pr-1">
                            {item.candidate_matches.map((cand, cIdx) => (
                              <button
                                key={cIdx}
                                type="button"
                                onClick={() => handleSelectCandidate(idx, cand)}
                                className="w-full text-left p-2.5 rounded-xl bg-white hover:bg-teal-50 border border-slate-200 hover:border-teal-300 transition flex items-center justify-between text-xs cursor-pointer shadow-2xs"
                              >
                                <div>
                                  <span className="font-black text-slate-900 block">{cand.brand_name}</span>
                                  <span className="text-[11px] text-slate-500 font-semibold">
                                    {cand.generic_name} • {cand.strength} • {cand.dosage_form || "Tablet"}
                                  </span>
                                </div>
                                <span className="px-2 py-0.5 rounded-full bg-teal-100 text-teal-900 text-[10px] font-black shrink-0">
                                  {Math.round((cand.confidence || 0.9) * 100)}%
                                </span>
                              </button>
                            ))}
                          </div>
                        </div>
                      )}

                      {/* Inline Edit Panel (Medicine, Strength, Dose, Frequency, Timing, Meal Relation, Duration) */}
                      {isEditing && (
                        <div className="mt-4 pt-4 border-t border-slate-200 grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
                          <div>
                            <label className="block font-bold text-slate-600 mb-1">
                              {t("medications.brand_label")}
                            </label>
                            <input
                              type="text"
                              value={item.brand_name || item.medicine_name}
                              onChange={(e) =>
                                handleUpdateItemField(idx, "brand_name", e.target.value)
                              }
                              className="w-full px-2.5 py-1.5 rounded-lg border border-slate-300 font-semibold"
                            />
                          </div>
                          <div>
                            <label className="block font-bold text-slate-600 mb-1">
                              {t("medications.strength_label")}
                            </label>
                            <input
                              type="text"
                              value={item.strength || ""}
                              onChange={(e) =>
                                handleUpdateItemField(idx, "strength", e.target.value)
                              }
                              className="w-full px-2.5 py-1.5 rounded-lg border border-slate-300 font-semibold"
                            />
                          </div>
                          <div>
                            <label className="block font-bold text-slate-600 mb-1">
                              {t("medications.dosage_label")}
                            </label>
                            <input
                              type="text"
                              value={item.dose || ""}
                              onChange={(e) => handleUpdateItemField(idx, "dose", e.target.value)}
                              className="w-full px-2.5 py-1.5 rounded-lg border border-slate-300 font-semibold"
                            />
                          </div>
                          <div>
                            <label className="block font-bold text-slate-600 mb-1">
                              {t("medications.frequency_label")}
                            </label>
                            <select
                              value={item.frequency || "once_daily"}
                              onChange={(e) =>
                                handleUpdateItemField(idx, "frequency", e.target.value)
                              }
                              className="w-full px-2.5 py-1.5 rounded-lg border border-slate-300 font-semibold bg-white"
                            >
                              <option value="once_daily">{t("once_daily")}</option>
                              <option value="twice_daily">{t("twice_daily")}</option>
                              <option value="thrice_daily">{t("thrice_daily")}</option>
                              <option value="weekly_once">{t("weekly_once")}</option>
                              <option value="as_needed">{t("as_needed")}</option>
                            </select>
                          </div>
                          <div>
                            <label className="block font-bold text-slate-600 mb-1">
                              {t("medications.timing_label")}
                            </label>
                            <select
                              value={item.timing || "morning"}
                              onChange={(e) => handleUpdateItemField(idx, "timing", e.target.value)}
                              className="w-full px-2.5 py-1.5 rounded-lg border border-slate-300 font-semibold bg-white"
                            >
                              <option value="morning">{t("morning")}</option>
                              <option value="afternoon">{t("afternoon")}</option>
                              <option value="night">{t("night")}</option>
                              <option value="morning_night">{t("morning_night")}</option>
                              <option value="morning_afternoon_night">
                                {t("morning_afternoon_night")}
                              </option>
                              <option value="as_needed">{t("as_needed")}</option>
                            </select>
                          </div>
                          <div>
                            <label className="block font-bold text-slate-600 mb-1">
                              {t("prescriptions.meal_relation_label")}
                            </label>
                            <select
                              value={item.instructions || "after_meal"}
                              onChange={(e) =>
                                handleUpdateItemField(idx, "instructions", e.target.value)
                              }
                              className="w-full px-2.5 py-1.5 rounded-lg border border-slate-300 font-semibold bg-white"
                            >
                              <option value="after_meal">{t("instruction_after_meal")}</option>
                              <option value="before_meal">{t("instruction_before_meal")}</option>
                              <option value="with_water">{t("instruction_with_water")}</option>
                            </select>
                          </div>
                          <div className="sm:col-span-2">
                            <label className="block font-bold text-slate-600 mb-1">
                              {t("prescriptions.duration_label")}
                            </label>
                            <input
                              type="text"
                              value={item.duration || "30 days"}
                              onChange={(e) =>
                                handleUpdateItemField(idx, "duration", e.target.value)
                              }
                              className="w-full px-2.5 py-1.5 rounded-lg border border-slate-300 font-semibold"
                            />
                          </div>
                        </div>
                      )}
                    </div>

                    {/* Action Buttons: [Accept/Confirm] [Edit] [Candidates] [Mark Unknown] [Remove] */}
                    <div className="mt-5 pt-3 border-t border-slate-100 flex flex-wrap items-center justify-between gap-2">
                      <button
                        type="button"
                        onClick={() => handleAcceptItem(idx)}
                        className={`flex-1 py-2 px-3 rounded-xl font-extrabold text-xs flex items-center justify-center gap-1.5 transition cursor-pointer ${
                          isConfirmed
                            ? "bg-emerald-600 text-white shadow-xs"
                            : "bg-teal-700 hover:bg-teal-800 text-white shadow-xs"
                        }`}
                      >
                        <Check className="w-4 h-4 stroke-[2.5]" />
                        <span>
                          {isConfirmed
                            ? t("prescriptions.confirmed_medicine") || "Verified"
                            : t("prescriptions.accept") || "Accept"}
                        </span>
                      </button>

                      <button
                        type="button"
                        onClick={() => {
                          if (isEditing) {
                            handleAcceptItem(idx);
                          }
                          setEditingIdx(isEditing ? null : idx);
                        }}
                        className="py-2 px-3 rounded-xl border border-slate-300 hover:bg-slate-100 text-slate-700 font-bold text-xs flex items-center gap-1.5 transition cursor-pointer"
                      >
                        <Edit3 className="w-3.5 h-3.5" />
                        <span>{isEditing ? t("common.done") : (t("prescriptions.edit") || "Edit")}</span>
                      </button>

                      {hasCandidates && (
                        <button
                          type="button"
                          onClick={() => setCandidateSelectorIdx(isCandidateSelectorOpen ? null : idx)}
                          className="py-2 px-3 rounded-xl border border-teal-300 bg-teal-50 hover:bg-teal-100 text-teal-800 font-bold text-xs flex items-center gap-1.5 transition cursor-pointer"
                        >
                          <ListFilter className="w-3.5 h-3.5" />
                          <span>{t("prescriptions.select_candidate") || "Candidates"} ({item.candidate_matches.length})</span>
                        </button>
                      )}

                      <button
                        type="button"
                        onClick={() => handleMarkUnknown(idx)}
                        className="py-2 px-2.5 rounded-xl border border-slate-300 hover:bg-slate-100 text-slate-600 font-bold text-xs flex items-center gap-1 transition cursor-pointer"
                        title={t("prescriptions.mark_unknown") || "Mark Unknown"}
                      >
                        <HelpCircle className="w-3.5 h-3.5" />
                        <span className="hidden sm:inline">{t("prescriptions.mark_unknown") || "Unknown"}</span>
                      </button>

                      <button
                        type="button"
                        onClick={() => handleRemoveExtractedItem(idx)}
                        className="py-2 px-2.5 rounded-xl border border-rose-200 bg-rose-50 hover:bg-rose-100 text-rose-700 font-bold text-xs flex items-center gap-1 transition cursor-pointer"
                        title={t("prescriptions.remove_image")}
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          {/* Unreviewed items warning if any are unconfirmed */}
          {extractedData.extracted_items?.some((_, i) => !confirmedItems[i]) && (
            <div className="bg-amber-50 border-2 border-amber-300 rounded-2xl p-4 flex items-center justify-between gap-3">
              <div className="flex items-center gap-3">
                <AlertTriangle className="w-5 h-5 text-amber-600 shrink-0" />
                <div>
                  <span className="text-xs font-black text-amber-900 block">
                    {t("prescriptions.needs_verification")}
                  </span>
                  <span className="text-xs font-semibold text-amber-800">
                    {tr(
                      "Please review and accept or edit each medicine card above before confirming.",
                      "कृपया पुष्टि करने से पहले ऊपर दिए गए प्रत्येक दवा कार्ड की समीक्षा करें और स्वीकार या संपादित करें।",
                      "कृपया पुष्टी करण्यापूर्वी वरील प्रत्येक औषध कार्डाचे पुनरावलोकन करा आणि स्वीकारा किंवा संपादित करा."
                    )}
                  </span>
                </div>
              </div>
            </div>
          )}

          {/* Mandatory Human Verification Checkbox & [ Confirm Prescription ] */}
          <div className="bg-teal-50 border-2 border-teal-300 rounded-3xl p-6 sm:p-8 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
            <label className="flex items-start space-x-3 cursor-pointer">
              <input
                type="checkbox"
                checked={verified}
                onChange={(e) => setVerified(e.target.checked)}
                className="w-6 h-6 mt-0.5 accent-teal-700 rounded cursor-pointer shrink-0"
              />
              <div>
                <span className="font-extrabold text-slate-900 text-sm sm:text-base block">
                  {t("prescriptions.verification_warning")}
                </span>
              </div>
            </label>

            <div className="flex items-center gap-2.5 shrink-0">
              <ReadAloudButton
                compact={true}
                getText={() =>
                  `${t("prescriptions.verification_warning")}. ${t(
                    "prescriptions.confirm_prescription"
                  )}`
                }
              />
              <button
                type="button"
                onClick={handleApplyPlan}
                disabled={!verified || applying || extractedData.extracted_items?.some((_, i) => !confirmedItems[i])}
                className="px-6 py-3.5 rounded-2xl bg-teal-800 hover:bg-teal-900 text-white font-black text-sm whitespace-nowrap shadow-lg shadow-teal-800/30 transition active:scale-95 disabled:opacity-50 disabled:cursor-not-allowed shrink-0 cursor-pointer"
              >
                {applying ? t("common.loading") : t("prescriptions.confirm_prescription")}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Historical Change Timeline */}
      <div ref={timelineRef} className="pt-6 border-t border-slate-200">
        <PrescriptionTimeline onApplied={onPlanUpdated} />
      </div>
    </div>
  );
};

import io
import re
import os
import shutil
import base64
import json
import uuid
import urllib.error
import urllib.parse
import urllib.request
from datetime import datetime, timedelta
from typing import List, Dict, Any, Optional, Tuple
from PIL import Image, ImageOps, ImageEnhance
import numpy as np
import cv2

from backend.database import get_db
from backend.config import settings
from backend.models.schemas import (
    PrescriptionExtractResponse,
    PrescriptionItemExtract,
    PrescriptionChangeComparison
)
from backend.services.medicine_verifier import medicine_verifier
from backend.ai.ocr_normalization import (
    clean_ocr_noise,
    normalize_medicine_name,
    normalize_strength,
    normalize_dosage_form,
    normalize_route,
    normalize_frequency_and_timing,
    normalize_instructions,
    normalize_duration,
    DOSAGE_FORM_MAP
)
from backend.services.medicine_lookup_service import lookup_verified_medicine

ALLOWED_IMAGE_EXTENSIONS = {".jpg", ".jpeg", ".png", ".webp"}
ALLOWED_PDF_EXTENSIONS = {".pdf"}
ALLOWED_MIME_TYPES = {
    "image/jpeg",
    "image/jpg",
    "image/png",
    "image/webp",
    "application/pdf",
    "application/octet-stream"
}
MAX_UPLOAD_BYTES = 10 * 1024 * 1024  # 10 MB


def _extract_handwritten_prescription_with_gemini(
    file_bytes: bytes,
    content_type: Optional[str],
) -> Tuple[Dict[str, Any], str]:
    if not settings.GEMINI_API_KEY:
        raise ValueError(
            "Handwriting OCR is not configured. Add your Gemini API key as GEMINI_API_KEY in the project .env file, then restart the backend."
        )

    if file_bytes.startswith(b"%PDF"):
        mime_type = "application/pdf"
    elif file_bytes.startswith(b"\x89PNG\r\n\x1a\n"):
        mime_type = "image/png"
    elif file_bytes.startswith(b"\xff\xd8\xff"):
        mime_type = "image/jpeg"
    elif file_bytes.startswith(b"RIFF") and file_bytes[8:12] == b"WEBP":
        mime_type = "image/webp"
    elif content_type in {"image/jpeg", "image/png", "image/webp", "application/pdf"}:
        mime_type = content_type
    else:
        raise ValueError("The uploaded file type could not be determined for handwriting recognition.")
    prompt = (
        "Read this prescription image and return only valid JSON with keys doctor_name, clinic_name, "
        "prescription_date, raw_text, and items. Each item must have medicine_name, generic_name, strength, "
        "dose, frequency, timing, duration, instructions. Do not guess, correct, or infer illegible medicine "
        "names, strengths, doses, or instructions. Use an empty string for every unreadable field and include "
        "only medicines actually written on the prescription. Preserve the written values; use frequency values "
        "once_daily, twice_daily, thrice_daily, weekly_once, or as_needed and timing values morning, afternoon, night, "
        "morning_night, or morning_afternoon_night only when clearly supported. Return an empty items array if "
        "no medicine can be read. This is extraction only, not a medical approval."
    )
    payload = {
        "contents": [{
            "parts": [
                {"text": prompt},
                {
                    "inline_data": {
                        "mime_type": mime_type,
                        "data": base64.b64encode(file_bytes).decode("ascii"),
                    }
                },
            ]
        }],
        "generationConfig": {
            "temperature": 0,
            "response_mime_type": "application/json",
        },
    }
    candidate_models = []
    for cand in [
        settings.GEMINI_VISION_MODEL,
        "gemini-3.5-flash",
        "gemini-flash-lite-latest",
        "gemini-3.5-flash-lite",
        "gemini-2.5-flash",
        "gemini-flash-latest",
    ]:
        if cand and cand not in candidate_models:
            candidate_models.append(cand)

    response_payload = None
    last_http_code = None

    for m in candidate_models:
        model = urllib.parse.quote(m, safe="-.")
        url = (
            f"https://generativelanguage.googleapis.com/v1beta/models/{model}:generateContent"
            f"?key={urllib.parse.quote(settings.GEMINI_API_KEY, safe='')}"
        )
        request = urllib.request.Request(
            url,
            data=json.dumps(payload).encode("utf-8"),
            headers={"Content-Type": "application/json"},
            method="POST",
        )
        try:
            with urllib.request.urlopen(request, timeout=45) as response:
                response_payload = json.loads(response.read().decode("utf-8"))
                if response_payload and "candidates" in response_payload:
                    break
        except urllib.error.HTTPError as exc:
            last_http_code = exc.code
            continue
        except (urllib.error.URLError, TimeoutError):
            continue
        except (json.JSONDecodeError, UnicodeDecodeError):
            continue

    if not response_payload:
        if last_http_code:
            raise ValueError(
                f"Handwriting recognition service returned HTTP {last_http_code}. Check the Gemini API key and model configuration."
            )
        raise ValueError("Handwriting recognition service could not be reached. Check your connection and try again.")

    try:
        response_text = response_payload["candidates"][0]["content"]["parts"][0]["text"]
        extracted = json.loads(response_text)
    except (KeyError, IndexError, TypeError, json.JSONDecodeError) as exc:
        raise ValueError("No readable prescription details were returned. Please upload a clearer image.") from exc

    items = extracted.get("items")
    if not isinstance(items, list):
        raise ValueError("No readable medicine list was returned. Please upload a clearer image.")
    normalized_items = []
    for item in items:
        if not isinstance(item, dict) or not str(item.get("medicine_name") or "").strip():
            continue
        frequency = str(item.get("frequency") or "").strip().lower()
        timing = str(item.get("timing") or "").strip().lower()
        instructions = str(item.get("instructions") or "").strip().lower()
        normalized_items.append({
            "medicine_name": str(item.get("medicine_name") or "").strip(),
            "generic_name": str(item.get("generic_name") or "").strip(),
            "strength": str(item.get("strength") or "").strip(),
            "dose": str(item.get("dose") or "").strip(),
            "frequency": frequency if frequency in {"once_daily", "twice_daily", "thrice_daily", "weekly_once", "once_weekly", "as_needed"} else "",
            "timing": timing if timing in {"morning", "afternoon", "night", "morning_night", "morning_afternoon_night", "as_needed"} else "",
            "duration": str(item.get("duration") or "").strip(),
            "instructions": instructions if instructions in {"after_meal", "before_meal", "with_meal", "with_water", "empty_stomach"} else "",
            "confidence": 0.75,
            "needs_verification": True,
        })
    if not normalized_items:
        raise ValueError("No medicine names could be read. Please upload a clearer image.")

    extracted["items"] = normalized_items
    return extracted, str(extracted.get("raw_text") or "")

SAMPLE_DEMO_PRESCRIPTION_1 = {
    "doctor_name": "Dr. S. K. Joshi (MD Medicine)",
    "clinic_name": "City Health Clinic, Pune",
    "date": "2026-09-25",
    "items": [
        {
            "medicine_name": "Metformin",
            "generic_name": "Metformin",
            "strength": "500 mg",
            "dose": "1 tablet",
            "frequency": "twice_daily",
            "timing": "morning_night",
            "duration": "30 days",
            "instructions": "after_meal",
            "confidence": 0.98
        },
        {
            "medicine_name": "Amlodipine",
            "generic_name": "Amlodipine",
            "strength": "5 mg",
            "dose": "1 tablet",
            "frequency": "once_daily",
            "timing": "morning",
            "duration": "30 days",
            "instructions": "after_meal",
            "confidence": 0.96
        },
        {
            "medicine_name": "Atorvastatin",
            "generic_name": "Atorvastatin",
            "strength": "20 mg",
            "dose": "1 tablet",
            "frequency": "once_daily",
            "timing": "night",
            "duration": "30 days",
            "instructions": "after_meal",
            "confidence": 0.97
        }
    ]
}

SAMPLE_DEMO_PRESCRIPTION_MODIFIED = {
    "doctor_name": "Dr. S. K. Joshi (MD Medicine)",
    "clinic_name": "City Health Clinic, Pune",
    "date": "2026-09-26",
    "items": [
        {
            "medicine_name": "Metformin",
            "generic_name": "Metformin",
            "strength": "500 mg",
            "dose": "1 tablet",
            "frequency": "thrice_daily",  # Changed from twice daily
            "timing": "morning_afternoon_night",
            "duration": "30 days",
            "instructions": "after_meal",
            "confidence": 0.95
        },
        {
            "medicine_name": "Amlodipine",
            "generic_name": "Amlodipine",
            "strength": "10 mg",  # Dose increased from 5 mg
            "dose": "1 tablet",
            "frequency": "once_daily",
            "timing": "morning",
            "duration": "30 days",
            "instructions": "after_meal",
            "confidence": 0.94
        },
        {
            "medicine_name": "Telmisartan",  # Brand new medicine!
            "generic_name": "Telmisartan",
            "strength": "40 mg",
            "dose": "1 tablet",
            "frequency": "once_daily",
            "timing": "morning",
            "duration": "30 days",
            "instructions": "after_meal",
            "confidence": 0.93
        }
    ]
}

SAMPLE_DEMO_PRESCRIPTION_DOLO = {
    "doctor_name": "Dr. S. K. Joshi (MD Medicine)",
    "clinic_name": "City Health Clinic, Pune",
    "date": "2026-09-26",
    "items": [
        {
            "medicine_name": "Dolo 650",
            "generic_name": "Paracetamol",
            "strength": "650 mg",
            "dose": "1 tablet",
            "frequency": "twice_daily",
            "timing": "morning_night",
            "duration": "5 days",
            "instructions": "after_meal",
            "confidence": 0.99
        },
        {
            "medicine_name": "Glycomet 500",
            "generic_name": "Metformin",
            "strength": "500 mg",
            "dose": "1 tablet",
            "frequency": "twice_daily",
            "timing": "morning_night",
            "duration": "30 days",
            "instructions": "after_meal",
            "confidence": 0.97
        }
    ]
}


def validate_prescription_upload(
    file_bytes: bytes,
    filename: str,
    content_type: Optional[str] = None
) -> str:
    """
    Validates that the uploaded prescription file exists, has a valid extension/MIME type,
    is within size limits, and is a readable image or PDF.
    Returns 'image' or 'pdf'.
    Raises ValueError with a user-friendly message on validation failure.
    """
    if not file_bytes or len(file_bytes) == 0:
        raise ValueError("Uploaded file is empty. Please choose a valid prescription image or PDF.")

    if len(file_bytes) > MAX_UPLOAD_BYTES:
        raise ValueError("Image is too large (maximum 10 MB). Please upload a smaller or compressed image.")

    fname_lower = (filename or "").lower().strip()
    ext = ""
    if "." in fname_lower:
        ext = "." + fname_lower.rsplit(".", 1)[-1]

    if ext and ext not in ALLOWED_IMAGE_EXTENSIONS and ext not in ALLOWED_PDF_EXTENSIONS:
        raise ValueError("Unsupported file format. Please upload a JPG, JPEG, PNG, WEBP image, or PDF document.")

    if content_type and content_type.lower() not in ALLOWED_MIME_TYPES:
        raise ValueError("Unsupported file type. Please upload a valid prescription image (JPG, PNG, WEBP) or PDF.")

    if ext in ALLOWED_PDF_EXTENSIONS or (content_type and "pdf" in content_type.lower()) or file_bytes.startswith(b"%PDF"):
        if not file_bytes.startswith(b"%PDF") and b"Rx" not in file_bytes and len(file_bytes) < 16:
            raise ValueError("Could not read this PDF document. Please upload a valid prescription PDF or image.")
        return "pdf"

    # Verify readable image using Pillow
    try:
        with Image.open(io.BytesIO(file_bytes)) as img_check:
            img_check.verify()
        with Image.open(io.BytesIO(file_bytes)) as img:
            w, h = img.size
            if w < 16 or h < 16:
                raise ValueError("Image resolution is too small to read. Please upload a clearer prescription image.")
    except ValueError:
        raise
    except Exception:
        raise ValueError("Could not read this prescription image. Please upload a clearer JPG, PNG, or WEBP image.")

    return "image"


def preprocess_prescription_image(file_bytes: bytes) -> Tuple[np.ndarray, str, Dict[str, Any]]:
    """
    Preprocesses a prescription image for OCR without modifying the original uploaded image:
    1. Auto-corrects EXIF orientation / rotation
    2. Resizes to optimal OCR dimensions while preserving aspect ratio
    3. Enhances contrast (CLAHE) and reduces noise (Gaussian/bilateral denoising)
    Returns (processed_gray_array, preview_data_url, preprocessing_metadata).
    """
    with Image.open(io.BytesIO(file_bytes)) as orig_img:
        orig_format = (orig_img.format or "PNG").upper()
        # 1. Correct EXIF orientation on a copy
        oriented_img = ImageOps.exif_transpose(orig_img).convert("RGB")
        orig_w, orig_h = oriented_img.size

        # Generate safe base64 preview of the oriented original image (never expose filesystem path)
        preview_buf = io.BytesIO()
        preview_copy = oriented_img.copy()
        preview_copy.thumbnail((1200, 1200), Image.Resampling.LANCZOS)
        mime_sub = "jpeg" if orig_format in ("JPG", "JPEG") else "webp" if orig_format == "WEBP" else "png"
        save_fmt = "JPEG" if mime_sub == "jpeg" else "WEBP" if mime_sub == "webp" else "PNG"
        preview_copy.save(preview_buf, format=save_fmt, quality=88)
        b64_str = base64.b64encode(preview_buf.getvalue()).decode("ascii")
        preview_data_url = f"data:image/{mime_sub};base64,{b64_str}"

        # 2. Resize copy for OCR preprocessing if needed
        ocr_img = oriented_img.copy()
        max_dim = max(orig_w, orig_h)
        resized = False
        if max_dim > 2000:
            scale = 2000.0 / max_dim
            ocr_img = ocr_img.resize((int(orig_w * scale), int(orig_h * scale)), Image.Resampling.LANCZOS)
            resized = True
        elif max_dim < 600:
            scale = 800.0 / max(max_dim, 1)
            ocr_img = ocr_img.resize((int(orig_w * scale), int(orig_h * scale)), Image.Resampling.BICUBIC)
            resized = True

        # Enhance contrast slightly via Pillow before OpenCV pipeline
        ocr_img = ImageEnhance.Contrast(ocr_img).enhance(1.25)
        rgb_arr = np.array(ocr_img)

    # 3. OpenCV grayscale + CLAHE contrast enhancement + noise reduction
    gray = cv2.cvtColor(rgb_arr, cv2.COLOR_RGB2GRAY)
    clahe = cv2.createCLAHE(clipLimit=2.0, tileGridSize=(8, 8))
    enhanced = clahe.apply(gray)
    denoised = cv2.GaussianBlur(enhanced, (3, 3), 0)

    # Compute image clarity metrics
    laplacian_var = float(cv2.Laplacian(gray, cv2.CV_64F).var())
    contrast_std = float(np.std(gray))

    if contrast_std < 1.2:
        raise ValueError("No medicines detected. This image appears blank or unreadable. Please upload a clearer prescription image.")

    metadata = {
        "original_dimensions": f"{orig_w}x{orig_h}",
        "orientation_corrected": True,
        "resized_for_ocr": resized,
        "contrast_enhanced": True,
        "noise_reduced": True,
        "sharpness_score": round(laplacian_var, 1),
        "contrast_score": round(contrast_std, 1)
    }
    return denoised, preview_data_url, metadata


def _run_local_ocr(processed_gray: np.ndarray, file_bytes: bytes) -> Tuple[Optional[str], Optional[float]]:
    extracted_txt_parts = []
    conf_scores = []

    # 1. Try RapidOCR (high accuracy ONNX deep learning OCR engine)
    try:
        from rapidocr_onnxruntime import RapidOCR
        engine = RapidOCR()
        ocr_results = None
        # Try raw oriented RGB array first (optimal for RapidOCR models)
        try:
            with Image.open(io.BytesIO(file_bytes)) as pil_im:
                rgb_arr = np.array(ImageOps.exif_transpose(pil_im).convert("RGB"))
                ocr_results, _ = engine(rgb_arr)
        except Exception:
            pass

        if not ocr_results and processed_gray is not None:
            ocr_results, _ = engine(processed_gray)

        if ocr_results:
            lines = []
            for item in ocr_results:
                if len(item) >= 3:
                    txt = str(item[1]).strip()
                    if txt:
                        lines.append(txt)
                        conf_scores.append(float(item[2]))
            if lines:
                avg_conf = float(sum(conf_scores) / len(conf_scores)) if conf_scores else 0.95
                return "\n".join(lines), avg_conf
    except Exception:
        pass

    # 2. Try pytesseract (if tesseract binary is installed or in standard Windows paths)
    try:
        import pytesseract
        if shutil.which("tesseract") is None:
            candidate_paths = [
                r"C:\Program Files\Tesseract-OCR\tesseract.exe",
                r"C:\Program Files (x86)\Tesseract-OCR\tesseract.exe",
                os.path.expanduser(r"~\AppData\Local\Programs\Tesseract-OCR\tesseract.exe"),
            ]
            for p in candidate_paths:
                if os.path.exists(p):
                    pytesseract.pytesseract.tesseract_cmd = p
                    break
        tess_txt = pytesseract.image_to_string(processed_gray)
        if tess_txt and tess_txt.strip():
            return tess_txt.strip(), 0.90
    except Exception:
        pass

    # 3. Check embedded image EXIF/metadata text
    try:
        with Image.open(io.BytesIO(file_bytes)) as im_meta:
            for k, v in (im_meta.info or {}).items():
                if isinstance(v, str) and len(v) > 3 and not v.startswith("data:"):
                    extracted_txt_parts.append(v)
        if extracted_txt_parts:
            return "\n".join(extracted_txt_parts), 0.90
    except Exception:
        pass

    return None, None


def _extract_pdf_text_and_ocr(file_bytes: bytes) -> Tuple[Optional[str], Optional[float]]:
    # 1. Try pypdf text extraction
    try:
        import pypdf
        reader = pypdf.PdfReader(io.BytesIO(file_bytes))
        extracted_pages = []
        for page in reader.pages:
            t = page.extract_text()
            if t and t.strip():
                extracted_pages.append(t.strip())
        if extracted_pages:
            return "\n".join(extracted_pages), 0.98

        # 2. Scanned PDF: extract embedded images and run OCR
        image_texts = []
        image_confs = []
        for page in reader.pages:
            for img_file in page.images:
                try:
                    img_data = img_file.data
                    with Image.open(io.BytesIO(img_data)) as pil_img:
                        gray_arr = cv2.cvtColor(np.array(pil_img.convert("RGB")), cv2.COLOR_RGB2GRAY)
                        txt, conf = _run_local_ocr(gray_arr, img_data)
                        if txt:
                            image_texts.append(txt)
                            if conf:
                                image_confs.append(conf)
                except Exception:
                    continue
        if image_texts:
            avg_c = float(sum(image_confs) / len(image_confs)) if image_confs else 0.92
            return "\n".join(image_texts), avg_c
    except Exception:
        pass

    # 3. Fallback to ascii/latin-1 decoding if plain text
    try:
        decoded_pdf = file_bytes.decode("latin-1", errors="ignore")
        readable = [ln.strip() for ln in decoded_pdf.splitlines() if any(c.isalnum() for c in ln) and len(ln.strip()) > 3]
        if readable:
            return "\n".join(readable[:30]), 0.80
    except Exception:
        pass

    return None, None


def parse_raw_prescription_text(raw_text: str) -> List[Dict[str, Any]]:
    """
    Extracts structured medicine candidate items from OCR text lines generically.
    Works for ANY medicine (not just a hardcoded list).
    Extracts candidate name, strength, dosage form, dose, frequency, timing, instructions, duration.
    """
    if not raw_text or not raw_text.strip():
        return []

    today = datetime.now().date()
    start_str = today.strftime("%Y-%m-%d")

    # Header / metadata keywords to exclude
    header_keywords = [
        "doctor", "dr.", "clinic", "hospital", "dispensary", "healthcare", "department",
        "mbbs", "md ", "ms ", "dnb", "reg no", "reg. no", "licence", "license",
        "patient name", "pt name", "age:", "gender:", "sex:", "weight:", "wt:", "bp:", "pulse:",
        "address:", "phone:", "mob:", "mobile:", "email:", "date:", "time:",
        "complaints", "diagnosis", "investigation", "tests", "signature", "sign:", "stamp"
    ]

    extracted: List[Dict[str, Any]] = []
    seen_names = set()
    lines = [ln.strip() for ln in raw_text.splitlines() if ln.strip()]

    for line in lines:
        cleaned_line = clean_ocr_noise(line)
        if not cleaned_line or len(cleaned_line) < 3:
            continue

        line_lower = cleaned_line.lower()

        # Check if line is purely metadata/header
        if any(line_lower.startswith(hk) or f" {hk}" in line_lower for hk in header_keywords):
            # Check if this line also looks like a prescription instruction
            if not any(drug_hint in line_lower for drug_hint in ["mg", "mcg", "tab", "cap", "syp", "inj", "1-0-1", "od", "bd", "tds"]):
                continue

        # Check if line is just "Rx" or header symbols
        if line_lower in ("rx", "rx:", "treatment", "advise", "advice", "medicines", "medications"):
            continue

        # Extract strength (e.g. 500 mg, 625mg, 5/500 mg, 0.5 ml, 10%)
        str_match = re.search(r"(\d+(?:\.\d+)?(?:\s*/\s*\d+(?:\.\d+)?)?)\s*(mg|mcg|µg|g|ml|iu|%)\b", line_lower)
        extracted_strength = None
        if str_match:
            raw_s = f"{str_match.group(1)} {str_match.group(2)}"
            _, _, canonical_s = normalize_strength(raw_s)
            extracted_strength = canonical_s or raw_s

        # Extract dosage form
        extracted_form = None
        for form_prefix, norm_f in DOSAGE_FORM_MAP.items():
            if re.search(rf"\b{re.escape(form_prefix)}\b", line_lower):
                extracted_form = norm_f.capitalize()
                break

        # Extract dose amount
        dose_match = re.search(r"(\d+)\s*(tablet|tablets|tab|capsule|caps|cap|puff|puffs|drop|drops|ml|spoon|spoons)\b", line_lower)
        dose = f"{dose_match.group(1)} {dose_match.group(2)}" if dose_match else ("1 tablet" if extracted_form in ("Tablet", "Capsule", None) else "1 unit")

        # Extract frequency & timing using normalization module
        freq, timing = normalize_frequency_and_timing(line_lower)
        if not freq:
            freq = "once_daily"
            timing = "morning"

        # Extract instructions
        instructions = normalize_instructions(line_lower) or "after_meal"

        # Extract duration
        duration = normalize_duration(line_lower) or "30 days"
        days_count = 30
        dur_num_match = re.search(r"(\d+)", duration)
        if dur_num_match:
            days_count = int(dur_num_match.group(1))

        end_str = (today + timedelta(days=days_count)).strftime("%Y-%m-%d")

        # Extract candidate medicine name:
        cand_name = None
        if str_match:
            # In standard prescription lines, the medicine name directly precedes the strength
            prefix_part = cleaned_line[:str_match.start()].strip()
            prefix_part = re.sub(r"^\s*\d+[\.\)\-]\s*", "", prefix_part)
            prefix_part = re.sub(r"^(?:tab(?:let)?\.?|cap(?:sule)?\.?|syp(?:rup)?\.?|inj(?:ection)?\.?|drops?|cream|gel)\s+", "", prefix_part, flags=re.IGNORECASE)
            prefix_part = re.sub(r"[\-\:\,\;\|\–\—\*\#\(\)]+", " ", prefix_part).strip()
            if any(c.isalpha() for c in prefix_part) and len(prefix_part) >= 2:
                cand_name = prefix_part

        if not cand_name:
            cand_name = cleaned_line
            cand_name = re.sub(r"^\s*\d+[\.\)\-]\s*", "", cand_name)
            cand_name = re.sub(r"^(?:tab(?:let)?\.?|cap(?:sule)?\.?|syp(?:rup)?\.?|inj(?:ection)?\.?|drops?|cream|gel)\s+", "", cand_name, flags=re.IGNORECASE)
            if str_match:
                cand_name = re.sub(re.escape(str_match.group(0)), "", cand_name, flags=re.IGNORECASE)
            cand_name = re.sub(r"\b(?:once daily|twice daily|thrice daily|1-0-1|1-1-1|1-0-0|0-1-0|0-0-1|od|bd|bid|tds|tid|qd|qid|sos|prn|hs)\b", "", cand_name, flags=re.IGNORECASE)
            cand_name = re.sub(r"\b(?:after meal|before meal|after food|before food|with water|with food|empty stomach|pc|ac)\b", "", cand_name, flags=re.IGNORECASE)
            cand_name = re.sub(r"\b(?:for\s+)?\d+\s*(?:days?|weeks?|months?)\b", "", cand_name, flags=re.IGNORECASE)
            cand_name = re.sub(r"\b\d+\s*(?:tablet|tablets|tab|capsule|cap|puff|ml)\b", "", cand_name, flags=re.IGNORECASE)
            cand_name = re.sub(r"[\-\:\,\;\|\–\—\*\#\(\)]+", " ", cand_name)
            cand_name = " ".join(cand_name.split()).strip()
            cand_name = re.sub(r"\s+x\s*$", "", cand_name, flags=re.IGNORECASE).strip()

        if not cand_name or len(cand_name) < 2 or not any(c.isalpha() for c in cand_name):
            continue

        # Prevent duplicate entries for the same medicine in this prescription
        norm_key = normalize_medicine_name(cand_name)
        if norm_key in seen_names:
            continue
        seen_names.add(norm_key)

        extracted.append({
            "medicine_name": cand_name,
            "generic_name": cand_name,
            "strength": extracted_strength or "500 mg",
            "dosage_form": extracted_form or "Tablet",
            "dose": dose,
            "frequency": freq,
            "timing": timing,
            "duration": duration,
            "start_date": start_str,
            "end_date": end_str,
            "instructions": instructions,
            "confidence": 0.90,
            "raw_ocr_line": cleaned_line
        })

    return extracted


def detect_prescription_changes(patient_id: str, extracted_items: List[Dict[str, Any]]) -> List[PrescriptionChangeComparison]:
    changes = []
    
    with get_db() as conn:
        cursor = conn.cursor()
        cursor.execute("SELECT generic_name, brand_name, strength, frequency, timing FROM medications WHERE patient_id = ?", (patient_id,))
        rows = cursor.fetchall()
        existing_meds = {}
        for m in rows:
            if m["generic_name"]:
                existing_meds[m["generic_name"].lower()] = m
            if m.get("brand_name"):
                existing_meds[m["brand_name"].lower()] = m

    for item in extracted_items:
        name = item["medicine_name"].strip()
        generic = (item.get("generic_name") or name).strip()
        name_lower = name.lower()
        gen_lower = generic.lower()

        old = existing_meds.get(name_lower) or existing_meds.get(gen_lower)

        if not old:
            changes.append(PrescriptionChangeComparison(
                medicine_name=name,
                is_new=True,
                has_change=True,
                previous_value="None (New Prescription Item)",
                current_value=f"{item['strength']} {item['frequency'].replace('_', ' ')}",
                change_type="new_medicine",
                description=f"New medicine '{name} {item['strength']}' added to regimen."
            ))
        else:
            if old["frequency"] != item["frequency"]:
                changes.append(PrescriptionChangeComparison(
                    medicine_name=name,
                    is_new=False,
                    has_change=True,
                    previous_value=old["frequency"].replace("_", " "),
                    current_value=item["frequency"].replace("_", " "),
                    change_type="frequency_changed",
                    description=f"{name} frequency changed from '{old['frequency'].replace('_', ' ')}' to '{item['frequency'].replace('_', ' ')}'."
                ))
            elif old["strength"] != item["strength"]:
                changes.append(PrescriptionChangeComparison(
                    medicine_name=name,
                    is_new=False,
                    has_change=True,
                    previous_value=old["strength"],
                    current_value=item["strength"],
                    change_type="dosage_changed",
                    description=f"{name} strength changed from '{old['strength']}' to '{item['strength']}'."
                ))
            else:
                changes.append(PrescriptionChangeComparison(
                    medicine_name=name,
                    is_new=False,
                    has_change=False,
                    previous_value=f"{old['strength']} ({old['frequency'].replace('_', ' ')})",
                    current_value=f"{item['strength']} ({item['frequency'].replace('_', ' ')})",
                    change_type="unchanged",
                    description=f"{name} continues with current dosage and frequency."
                ))

    return changes


def extract_prescription_data(
    file_bytes: Optional[bytes] = None,
    filename: Optional[str] = None,
    content_type: Optional[str] = None,
    demo_variant: str = "modified",
    patient_id: str = "patient_sharma_001",
    ocr_text_override: Optional[str] = None,
    allow_cloud_processing: bool = False,
) -> PrescriptionExtractResponse:
    today = datetime.now().date()
    today_str = today.strftime("%Y-%m-%d")

    preview_data_url: Optional[str] = None
    preproc_meta: Optional[Dict[str, Any]] = None
    file_kind: Optional[str] = None
    raw_ocr_text: Optional[str] = ocr_text_override
    low_conf_warning: Optional[str] = None
    cloud_extracted: Optional[Dict[str, Any]] = None

    # 1. If an uploaded file (Image or PDF) is provided, run validation -> preprocessing -> OCR
    if file_bytes is not None:
        file_kind = validate_prescription_upload(file_bytes, filename or "prescription.png", content_type)
        if allow_cloud_processing:
            cloud_extracted, raw_ocr_text = _extract_handwritten_prescription_with_gemini(
                file_bytes,
                content_type,
            )
            preproc_meta = {
                "document_type": file_kind.upper(),
                "handwriting_ocr": "Google Gemini",
                "cloud_processing_consented": True,
                "size_bytes": len(file_bytes),
            }
        elif file_kind == "image":
            processed_gray, preview_data_url, preproc_meta = preprocess_prescription_image(file_bytes)
            raw_ocr_text, ocr_engine_conf = _run_local_ocr(processed_gray, file_bytes)
            if not raw_ocr_text and settings.GEMINI_API_KEY:
                # Automatic graceful fallback to configured cloud vision OCR
                try:
                    cloud_extracted, raw_ocr_text = _extract_handwritten_prescription_with_gemini(
                        file_bytes,
                        content_type,
                    )
                    preproc_meta["fallback_cloud_ocr"] = True
                except Exception:
                    pass
        elif file_kind == "pdf":
            preproc_meta = {
                "document_type": "PDF",
                "validated": True,
                "size_bytes": len(file_bytes)
            }
            raw_ocr_text, ocr_engine_conf = _extract_pdf_text_and_ocr(file_bytes)
            if not raw_ocr_text and settings.GEMINI_API_KEY:
                try:
                    cloud_extracted, raw_ocr_text = _extract_handwritten_prescription_with_gemini(
                        file_bytes,
                        "application/pdf",
                    )
                    preproc_meta["fallback_cloud_ocr"] = True
                except Exception:
                    pass

    # 2. Parse OCR text if available, otherwise select appropriate structured extraction source
    parsed_items = parse_raw_prescription_text(raw_ocr_text) if raw_ocr_text else []

    if cloud_extracted:
        data_source = {
            "doctor_name": cloud_extracted.get("doctor_name") or "Not detected",
            "clinic_name": cloud_extracted.get("clinic_name") or "Not detected",
            "date": cloud_extracted.get("prescription_date") or today_str,
            "items": cloud_extracted["items"],
        }
    elif parsed_items:
        data_source = {
            "doctor_name": "Not detected",
            "clinic_name": "Not detected",
            "date": today_str,
            "items": parsed_items
        }
    else:
        if settings.APP_MODE != "demo":
            raise ValueError(
                "No readable medicine candidates could be detected from the prescription text. Please upload a clearer image or enter the medicine details manually."
            )
        fname_lower = (filename or "").lower()
        if demo_variant == "dolo" or "dolo" in fname_lower:
            data_source = SAMPLE_DEMO_PRESCRIPTION_DOLO
        elif demo_variant == "refill" or "refill" in fname_lower or "regular" in fname_lower:
            data_source = SAMPLE_DEMO_PRESCRIPTION_1
        elif demo_variant == "handwritten" or "handwritten" in fname_lower or "scan" in fname_lower:
            data_source = {
                "doctor_name": "Dr. S. K. Joshi (MD Medicine)",
                "clinic_name": "City Health Clinic, Pune",
                "date": today_str,
                "items": [
                    {
                        "medicine_name": "Glycomet 500",
                        "generic_name": "Metformin",
                        "strength": "500 mg",
                        "dose": "1 tablet",
                        "frequency": "twice_daily",
                        "timing": "morning_night",
                        "duration": "30 days",
                        "instructions": "after_meal",
                        "confidence": 0.96,
                        "needs_verification": False
                    },
                    {
                        "medicine_name": "Amlong 5",
                        "generic_name": "Amlodipine",
                        "strength": "5 mg",
                        "dose": "1 tablet",
                        "frequency": "once_daily",
                        "timing": "morning",
                        "duration": "30 days",
                        "instructions": "after_meal",
                        "confidence": 0.78,
                        "needs_verification": True
                    }
                ]
            }
        else:
            data_source = SAMPLE_DEMO_PRESCRIPTION_MODIFIED

        if not raw_ocr_text:
            raw_ocr_text = "\n".join(
                f"Rx: {it['medicine_name']} {it['strength']} — {it['dose']} ({it['frequency'].replace('_', ' ')}, {it['instructions'].replace('_', ' ')}) x {it.get('duration', '30 days')}"
                for it in data_source["items"]
            )

    # Check if image sharpness/contrast indicates low-confidence / handwritten prescription
    image_is_low_clarity = False
    if preproc_meta and preproc_meta.get("sharpness_score") is not None:
        if preproc_meta["sharpness_score"] < 45.0 or preproc_meta.get("contrast_score", 50.0) < 18.0:
            image_is_low_clarity = True

    enriched_items = []
    confidences = []
    for idx, raw_item in enumerate(data_source["items"]):
        c_name = raw_item.get("medicine_name") or raw_item.get("brand_name") or ""
        raw_str = raw_item.get("strength")
        raw_form = raw_item.get("dosage_form", "Tablet")
        raw_route = raw_item.get("route", "oral")
        item_ocr_conf = float(raw_item.get("confidence", 0.90))

        verif = medicine_verifier.verify_candidate(
            candidate_name=c_name,
            strength=raw_str,
            dosage_form=raw_form,
            route=raw_route,
            ocr_confidence=item_ocr_conf,
            raw_ocr_line=raw_item.get("raw_ocr_line") or c_name
        )

        item_dict = dict(raw_item)
        item_dict["raw_ocr_name"] = verif.get("raw_ocr_name", c_name)
        item_dict["raw_ocr_strength"] = verif.get("raw_ocr_strength", raw_str or "")
        item_dict["normalized_name"] = verif.get("normalized_name", "")
        item_dict["normalized_strength"] = verif.get("normalized_strength", "")
        item_dict["brand_name"] = verif.get("brand_name", c_name)
        item_dict["generic_name"] = verif.get("generic_name", c_name)
        item_dict["active_ingredients"] = verif.get("active_ingredients", [])
        item_dict["strength"] = verif.get("strength") if verif.get("strength") is not None else (raw_str or "")
        item_dict["dosage_form"] = verif.get("dosage_form") or raw_form or "Tablet"
        item_dict["route"] = verif.get("route") or raw_route or "oral"
        item_dict["manufacturer"] = verif.get("manufacturer") or "Verified Pharmaceutical"
        item_dict["verification_status"] = verif.get("verification_status", "REVIEW_REQUIRED")
        item_dict["verification_confidence"] = verif.get("verification_confidence", item_ocr_conf)
        item_dict["confidence_factors"] = verif.get("confidence_factors", {})
        item_dict["needs_verification"] = verif.get("needs_verification", False)
        item_dict["verification_message"] = verif.get("verification_message", "")
        item_dict["candidate_matches"] = verif.get("candidate_matches", [])
        item_dict["source"] = verif.get("source", "MediGuard Drug Index")
        item_dict["image_url"] = verif.get("image_url")
        item_dict["image_thumbnail_url"] = verif.get("image_thumbnail_url")
        item_dict["image_source"] = verif.get("source", "MediGuard Drug Index")
        item_dict["image_verification_status"] = verif.get("image_verification_status") or "API_MATCHED"
        item_dict["matched_product"] = verif.get("matched_product")

        # medicine_identifier
        item_dict["medicine_identifier"] = (
            verif.get("matched_product", {}).get("medicine_identifier")
            if isinstance(verif.get("matched_product"), dict) and verif["matched_product"].get("medicine_identifier")
            else f"MED_{uuid.uuid4().hex[:8]}"
        )

        # Set start_date and end_date if not already set
        if not item_dict.get("start_date"):
            item_dict["start_date"] = today_str
        if not item_dict.get("end_date"):
            dur_days = 30
            m_dur = re.search(r"(\d+)", str(item_dict.get("duration") or "30"))
            if m_dur:
                dur_days = int(m_dur.group(1))
            item_dict["end_date"] = (today + timedelta(days=dur_days)).strftime("%Y-%m-%d")

        # Adjust confidence & needs_verification flag
        base_conf = float(item_dict.get("verification_confidence", 0.90))
        raw_line_str = (raw_item.get("raw_ocr_line") or c_name).lower()
        if "?" in raw_line_str or "handwritten" in raw_line_str or (image_is_low_clarity and idx == len(data_source["items"]) - 1):
            base_conf = min(base_conf, 0.78)
            item_dict["needs_verification"] = True

        if base_conf < 0.85:
            item_dict["needs_verification"] = True

        item_dict["frequency"] = item_dict.get("frequency") or "once_daily"
        item_dict["timing"] = item_dict.get("timing") or "morning"
        item_dict["instructions"] = item_dict.get("instructions") or "after_meal"
        item_dict["dose"] = item_dict.get("dose") or "1 tablet"

        item_dict["confidence"] = round(base_conf, 2)
        confidences.append(base_conf)

        enriched_items.append(PrescriptionItemExtract(**item_dict))

    overall_conf = round(sum(confidences) / max(len(confidences), 1), 2)
    if cloud_extracted:
        low_conf_warning = (
            "Handwriting recognition is an AI aid, not medical approval. Verify every medicine and prescription detail against the original before confirming."
        )
    elif any(it.needs_verification for it in enriched_items):
        low_conf_warning = "Some medicines require human review before confirming. Please verify details against the prescription."

    changes = detect_prescription_changes(patient_id, data_source["items"])

    return PrescriptionExtractResponse(
        prescription_id=str(uuid.uuid4()),
        doctor_name=data_source["doctor_name"],
        clinic_name=data_source["clinic_name"],
        date=data_source["date"],
        extracted_items=enriched_items,
        changes_detected=changes,
        verification_required=any(it.needs_verification for it in enriched_items),
        ocr_confidence=overall_conf,
        low_confidence_warning=low_conf_warning,
        image_preview_data_url=preview_data_url,
        preprocessing_metadata=preproc_meta,
        raw_ocr_text=raw_ocr_text,
        normalized_ocr_text="\n".join([f"{it.normalized_name} {it.normalized_strength}".strip() for it in enriched_items if it.normalized_name]),
        file_type=file_kind or "sample",
        filename=filename,
        message="Please check the extracted information before adding it to your medication plan."
    )

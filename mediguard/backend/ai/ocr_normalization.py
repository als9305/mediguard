import re
from typing import Dict, Any, Optional, Tuple, List

# Common dosage form patterns
DOSAGE_FORM_MAP = {
    "tab": "tablet",
    "tabs": "tablet",
    "tablet": "tablet",
    "tablets": "tablet",
    "cap": "capsule",
    "caps": "capsule",
    "capsule": "capsule",
    "capsules": "capsule",
    "syp": "syrup",
    "syrup": "syrup",
    "susp": "suspension",
    "suspension": "suspension",
    "inj": "injection",
    "injection": "injection",
    "drp": "drops",
    "drop": "drops",
    "drops": "drops",
    "oint": "ointment",
    "ointment": "ointment",
    "crm": "cream",
    "cr": "cream",
    "cream": "cream",
    "gel": "gel",
    "inh": "inhaler",
    "inhaler": "inhaler",
    "spray": "spray",
    "pwd": "powder",
    "powder": "powder",
    "sol": "solution",
    "soln": "solution",
    "solution": "solution",
    "patch": "patch",
    "supp": "suppository",
    "suppository": "suppository"
}

ROUTE_MAP = {
    "oral": "oral",
    "po": "oral",
    "p.o.": "oral",
    "mouth": "oral",
    "topical": "topical",
    "skin": "topical",
    "external": "topical",
    "ophthalmic": "ophthalmic",
    "eye": "ophthalmic",
    "otic": "otic",
    "ear": "otic",
    "nasal": "nasal",
    "nose": "nasal",
    "inhalation": "inhalation",
    "inhale": "inhalation",
    "sublingual": "sublingual",
    "iv": "intravenous",
    "im": "intramuscular",
    "sc": "subcutaneous",
    "injection": "injection"
}

FREQUENCY_MAP = {
    "once_daily": ("once_daily", "morning"),
    "once daily": ("once_daily", "morning"),
    "1 daily": ("once_daily", "morning"),
    "od": ("once_daily", "morning"),
    "o.d.": ("once_daily", "morning"),
    "qd": ("once_daily", "morning"),
    "q.d.": ("once_daily", "morning"),
    "1-0-0": ("once_daily", "morning"),
    "0-1-0": ("once_daily", "afternoon"),
    "0-0-1": ("once_daily", "night"),
    "twice_daily": ("twice_daily", "morning_night"),
    "twice daily": ("twice_daily", "morning_night"),
    "2 times daily": ("twice_daily", "morning_night"),
    "bd": ("twice_daily", "morning_night"),
    "b.d.": ("twice_daily", "morning_night"),
    "bid": ("twice_daily", "morning_night"),
    "b.i.d.": ("twice_daily", "morning_night"),
    "1-0-1": ("twice_daily", "morning_night"),
    "1 - 0 - 1": ("twice_daily", "morning_night"),
    "1 0 1": ("twice_daily", "morning_night"),
    "1-1": ("twice_daily", "morning_night"),
    "1 - 1": ("twice_daily", "morning_night"),
    "1 1": ("twice_daily", "morning_night"),
    "thrice_daily": ("thrice_daily", "morning_afternoon_night"),
    "thrice daily": ("thrice_daily", "morning_afternoon_night"),
    "three times daily": ("thrice_daily", "morning_afternoon_night"),
    "tds": ("thrice_daily", "morning_afternoon_night"),
    "t.d.s.": ("thrice_daily", "morning_afternoon_night"),
    "tid": ("thrice_daily", "morning_afternoon_night"),
    "t.i.d.": ("thrice_daily", "morning_afternoon_night"),
    "1-1-1": ("thrice_daily", "morning_afternoon_night"),
    "1 - 1 - 1": ("thrice_daily", "morning_afternoon_night"),
    "1 1 1": ("thrice_daily", "morning_afternoon_night"),
    "weekly_once": ("weekly_once", "morning"),
    "once_weekly": ("weekly_once", "morning"),
    "once weekly": ("weekly_once", "morning"),
    "weekly once": ("weekly_once", "morning"),
    "qw": ("weekly_once", "morning"),
    "as_needed": ("as_needed", "as_needed"),
    "as needed": ("as_needed", "as_needed"),
    "sos": ("as_needed", "as_needed"),
    "s.o.s.": ("as_needed", "as_needed"),
    "prn": ("as_needed", "as_needed"),
    "p.r.n.": ("as_needed", "as_needed")
}


def clean_ocr_noise(text: str) -> str:
    """Removes common OCR artefacts without altering drug semantics."""
    if not text:
        return ""
    # Strip leading bullets, numbers like '1.', '2)', 'Rx:', '#', etc.
    cleaned = re.sub(r"^\s*(?:rx[:\s]*|[\d]+[\.\)\-\:\s]+|[•\*\-\#\|]+)\s*", "", text, flags=re.IGNORECASE)
    # Separate word from number when stuck together e.g., 'Syrup500' -> 'Syrup 500'
    cleaned = re.sub(r"([a-zA-Z]{3,})(\d+)", r"\1 \2", cleaned)
    # Separate unit from next word when stuck together e.g., '5mlonce' -> '5 ml once'
    cleaned = re.sub(r"\b(\d+)\s*(mg|ml|mcg|g)([a-zA-Z]{3,})\b", r"\1 \2 \3", cleaned, flags=re.IGNORECASE)
    # Normalize multiple whitespaces, tabs, newlines
    cleaned = re.sub(r"[\t\r]+", " ", cleaned)
    cleaned = re.sub(r"[ ]{2,}", " ", cleaned)
    # Remove stray pipes or unclosed symbols
    cleaned = re.sub(r"[\|\{\}\[\]~`]+", " ", cleaned)
    return cleaned.strip()


def normalize_strength(raw_strength: Optional[str]) -> Tuple[Optional[float], Optional[str], Optional[str]]:
    """
    Standardizes strength strings like '500mg', '500 mg', '500-MG', '0.5 g', '5/500 mg'.
    Returns (numerical_value, unit, canonical_string).
    For combination strengths like 5/500 mg, returns (5.0, 'mg', '5/500 mg').
    """
    if not raw_strength:
        return None, None, None
    s = raw_strength.strip().lower()
    s = re.sub(r"[\-_]", " ", s)

    # Combination strength check like 5/500 mg or 500/125 mg
    combo_m = re.search(r"(\d+(?:\.\d+)?)\s*/\s*(\d+(?:\.\d+)?)\s*(mg|mcg|g|ml|iu)?", s)
    if combo_m:
        unit = combo_m.group(3) or "mg"
        canonical = f"{combo_m.group(1)}/{combo_m.group(2)} {unit}"
        return float(combo_m.group(1)), unit, canonical

    # Standard single strength
    m = re.search(r"(\d+(?:\.\d+)?)\s*(mg|mcg|µg|g|ml|iu|%)\b", s)
    if m:
        val = float(m.group(1))
        unit = m.group(2)
        if unit == "µg":
            unit = "mcg"
        canonical = f"{int(val) if val.is_integer() else val} {unit}"
        return val, unit, canonical

    # If only numbers present
    num_m = re.search(r"\b(\d+(?:\.\d+)?)\b", s)
    if num_m:
        val = float(num_m.group(1))
        return val, "mg", f"{int(val) if val.is_integer() else val} mg"

    return None, None, raw_strength.strip()


def normalize_dosage_form(form: Optional[str]) -> Optional[str]:
    """Standardizes dosage form strings (e.g. Tab -> Tablet, Cap -> Capsule)."""
    if not form:
        return None
    cleaned = re.sub(r"[^\w]", "", form.lower().strip())
    canonical = DOSAGE_FORM_MAP.get(cleaned, form.strip())
    return canonical.capitalize()


def normalize_route(route: Optional[str], dosage_form: Optional[str] = None) -> str:
    """Determines canonical route (oral, topical, ophthalmic, etc.)."""
    if route:
        cleaned = re.sub(r"[^\w]", "", route.lower().strip())
        if cleaned in ROUTE_MAP:
            return ROUTE_MAP[cleaned]
    if dosage_form:
        f = dosage_form.lower()
        if any(w in f for w in ["drop", "ophthalmic"]):
            return "ophthalmic"
        if any(w in f for w in ["cream", "ointment", "gel", "patch"]):
            return "topical"
        if any(w in f for w in ["inhaler", "spray"]):
            return "inhalation"
        if "injection" in f:
            return "injection"
    return "oral"


def normalize_frequency_and_timing(
    text: str,
    raw_frequency: Optional[str] = None,
    raw_timing: Optional[str] = None
) -> Tuple[Optional[str], Optional[str]]:
    """Extracts or normalizes frequency and timing without guessing when absent."""
    input_str = f"{raw_frequency or ''} {raw_timing or ''} {text}".lower()

    for pattern, (freq, timing) in FREQUENCY_MAP.items():
        # Word boundary match for short codes like od, bd, tds, sos, 1-0-1
        escaped = re.escape(pattern)
        if re.search(rf"(?:\b|_){escaped}(?:\b|_)", input_str):
            return freq, timing

    # Specific timing keywords
    timing = None
    if any(k in input_str for k in ["morning and night", "morning + night", "morning-night"]):
        timing = "morning_night"
    elif any(k in input_str for k in ["morning afternoon night", "morning-afternoon-night"]):
        timing = "morning_afternoon_night"
    elif "night" in input_str or "bedtime" in input_str or "hs" in input_str:
        timing = "night"
    elif "afternoon" in input_str or "lunch" in input_str:
        timing = "afternoon"
    elif "morning" in input_str:
        timing = "morning"

    freq = None
    if "twice" in input_str or "2 times" in input_str or re.search(r"\b1\s*[-–]\s*1\b", input_str) or re.search(r"\b1\s*[-–]\s*0\s*[-–]\s*1\b", input_str):
        freq = "twice_daily"
        if not timing or timing in ("morning", "night"):
            timing = "morning_night"
    elif "thrice" in input_str or "3 times" in input_str or re.search(r"\b1\s*[-–]\s*1\s*[-–]\s*1\b", input_str):
        freq = "thrice_daily"
        if not timing or timing in ("morning", "night", "afternoon"):
            timing = "morning_afternoon_night"
    elif "daily" in input_str or "once" in input_str:
        freq = "once_daily"
        if not timing:
            timing = "morning"
    elif "weekly" in input_str:
        freq = "weekly_once"
        if not timing:
            timing = "morning"
    elif "as needed" in input_str or "sos" in input_str:
        freq = "as_needed"
        timing = "as_needed"

    return freq, timing


def normalize_instructions(text: str, raw_inst: Optional[str] = None) -> Optional[str]:
    """Normalizes food/water instructions without inventing when absent."""
    combined = f"{raw_inst or ''} {text}".lower()
    if any(k in combined for k in ["before food", "before meal", "empty stomach", "ac", "a.c."]):
        return "before_meal"
    if any(k in combined for k in ["after food", "after meal", "pc", "p.c."]):
        return "after_meal"
    if any(k in combined for k in ["with food", "with meal"]):
        return "with_meal"
    if any(k in combined for k in ["with water", "glass of water"]):
        return "with_water"
    return None


def normalize_duration(text: str, raw_dur: Optional[str] = None) -> Optional[str]:
    """Extracts duration without assuming arbitrary days when absent."""
    combined = f"{raw_dur or ''} {text}".lower()
    m = re.search(r"(\d+)\s*(day|days|week|weeks|month|months)\b", combined)
    if m:
        num = int(m.group(1))
        unit = m.group(2)
        days = num * 30 if "month" in unit else num * 7 if "week" in unit else num
        return f"{days} days"
    return None


def normalize_medicine_name(raw_name: str) -> str:
    """
    Standardizes a medicine name string (lowercased, punctuation cleaned, prefixes stripped)
    for lookup and matching purposes while never modifying the original OCR name.
    """
    if not raw_name:
        return ""
    cleaned = clean_ocr_noise(raw_name).lower()
    # Strip form prefixes
    cleaned = re.sub(r"^(?:tab(?:let)?\.?|cap(?:sule)?\.?|syp(?:rup)?\.?|inj(?:ection)?\.?|drops?|cream|gel)\s+", "", cleaned)
    # Strip embedded strength if attached e.g., 'augmentin 625mg' -> 'augmentin'
    cleaned = re.sub(r"\b\d+(?:\.\d+)?\s*(?:mg|mcg|µg|g|ml|iu|%)\b", "", cleaned)
    cleaned = re.sub(r"\b\d+\b", "", cleaned)  # trailing numbers like 625, 500
    cleaned = re.sub(r"[^\w\s\+]", " ", cleaned)
    return " ".join(cleaned.split()).strip()

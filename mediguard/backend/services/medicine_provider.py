import os
import re
import json
import urllib.request
import urllib.parse
import urllib.error
from abc import ABC, abstractmethod
from typing import List, Dict, Any, Optional

from backend.config import settings
from backend.database import get_db
from backend.services.medicine_lookup_service import (
    VERIFIED_MEDICINE_CATALOG,
    _generate_verified_pack_svg,
    _enrich_item_with_image
)


class BaseMedicineProvider(ABC):
    """Abstract base class for medicine database/API providers."""

    @abstractmethod
    def search_medicines(self, query: str, limit: int = 10) -> List[Dict[str, Any]]:
        pass

    @abstractmethod
    def get_medicine(self, medicine_id: str) -> Optional[Dict[str, Any]]:
        pass

    @abstractmethod
    def search_by_brand(self, query: str, limit: int = 10) -> List[Dict[str, Any]]:
        pass

    @abstractmethod
    def search_by_generic(self, query: str, limit: int = 10) -> List[Dict[str, Any]]:
        pass

    @abstractmethod
    def search_by_ingredient(self, query: str, limit: int = 10) -> List[Dict[str, Any]]:
        pass

    @abstractmethod
    def search_by_strength(self, query: str, strength: str, limit: int = 10) -> List[Dict[str, Any]]:
        pass


class LocalMedicineDatabaseProvider(BaseMedicineProvider):
    """
    Local medicine provider that queries the verified drug catalog
    and SQLite database for registered pharmaceuticals.
    """

    def __init__(self):
        self.catalog = VERIFIED_MEDICINE_CATALOG

    def _normalize(self, text: str) -> str:
        return re.sub(r"[^\w\s]", "", (text or "").lower()).strip()

    def search_medicines(self, query: str, limit: int = 10) -> List[Dict[str, Any]]:
        q = self._normalize(query)
        if not q:
            return [_enrich_item_with_image(item, 1.0, "CATALOG") for item in self.catalog[:limit]]

        matches = []
        for item in self.catalog:
            searchable = f"{item['brand_name']} {item['generic_name']} {item.get('active_ingredients', '')} {item['strength']} {item.get('manufacturer', '')}".lower()
            if q in searchable:
                score = 1.0 if self._normalize(item['brand_name']) == q else 0.85
                matches.append(_enrich_item_with_image(item, score, "LOCAL_CATALOG_MATCH"))

        # Fallback fuzzy matching if exact substring search returned nothing
        if not matches:
            import difflib
            q_clean = re.sub(r"\b(tablet|tablets|tab|capsule|capsules|cap|syrup|syp|injection|inj)\b", "", q, flags=re.IGNORECASE).strip()
            q_tokens = [t for t in q_clean.split() if len(t) > 2]
            for item in self.catalog:
                brand_norm = self._normalize(item['brand_name'])
                gen_norm = self._normalize(item['generic_name'])
                brand_clean = re.sub(r"\b(tablet|tablets|tab|capsule|capsules|cap|syrup|syp|injection|inj)\b", "", brand_norm, flags=re.IGNORECASE).strip()
                r1 = difflib.SequenceMatcher(None, q_clean, brand_clean).ratio()
                r2 = difflib.SequenceMatcher(None, q, brand_norm).ratio()
                r3 = difflib.SequenceMatcher(None, q, gen_norm).ratio()
                tok_match = False
                for qt in q_tokens:
                    for bt in brand_clean.split() + gen_norm.split():
                        if difflib.SequenceMatcher(None, qt, bt).ratio() >= 0.75:
                            tok_match = True
                            break
                best_r = max(r1, r2, r3)
                if best_r >= 0.65 or tok_match:
                    score = max(best_r, 0.75 if tok_match else 0.65)
                    matches.append(_enrich_item_with_image(item, score, "FUZZY_CATALOG_MATCH"))

        # Also search in SQLite medications table for previously prescribed/stored medicines
        try:
            with get_db() as conn:
                cursor = conn.cursor()
                cursor.execute(
                    "SELECT DISTINCT brand_name, generic_name, strength, dosage_form, route, manufacturer FROM medications WHERE brand_name LIKE ? OR generic_name LIKE ? LIMIT ?",
                    (f"%{query}%", f"%{query}%", limit)
                )
                rows = cursor.fetchall()
                for r in rows:
                    brand = r["brand_name"] or r["generic_name"]
                    gen = r["generic_name"]
                    strn = r["strength"] or "Standard"
                    form = r.get("dosage_form") or "Tablet"
                    mfr = r.get("manufacturer") or "Registered Pharmaceutical"
                    med_id = f"LOCAL_{re.sub(r'[^A-Z0-9]', '_', brand.upper())[:16]}"
                    if not any(m["brand_name"].lower() == brand.lower() for m in matches):
                        matches.append({
                            "medicine_identifier": med_id,
                            "medicine_name": brand,
                            "brand_name": brand,
                            "generic_name": gen,
                            "active_ingredients": [gen],
                            "strength": strn,
                            "dosage_form": form,
                            "manufacturer": mfr,
                            "source": "Local MediGuard Patient Registry",
                            "image_url": _generate_verified_pack_svg(brand, gen, strn, mfr),
                            "verification_status": "LOCAL_VERIFIED",
                            "match_confidence": 0.85
                        })
        except Exception:
            pass

        return matches[:limit]

    def get_medicine(self, medicine_id: str) -> Optional[Dict[str, Any]]:
        for item in self.catalog:
            if item.get("medicine_identifier", "").lower() == medicine_id.strip().lower():
                return _enrich_item_with_image(item, 1.0, "EXACT_ID")
        return None

    def search_by_brand(self, query: str, limit: int = 10) -> List[Dict[str, Any]]:
        import difflib
        q = self._normalize(query)
        matches = []
        for item in self.catalog:
            b_norm = self._normalize(item["brand_name"])
            if q in b_norm:
                matches.append(_enrich_item_with_image(item, 0.95, "BRAND_MATCH"))
            elif difflib.SequenceMatcher(None, q, b_norm).ratio() >= 0.70:
                matches.append(_enrich_item_with_image(item, 0.85, "BRAND_FUZZY_MATCH"))
        return matches[:limit]

    def search_by_generic(self, query: str, limit: int = 10) -> List[Dict[str, Any]]:
        q = self._normalize(query)
        matches = []
        for item in self.catalog:
            if q in self._normalize(item["generic_name"]):
                matches.append(_enrich_item_with_image(item, 0.90, "GENERIC_MATCH"))
        return matches[:limit]

    def search_by_ingredient(self, query: str, limit: int = 10) -> List[Dict[str, Any]]:
        q = self._normalize(query)
        matches = []
        for item in self.catalog:
            ingredients = [item["generic_name"].lower()]
            if "active_ingredients" in item:
                ingredients.extend([str(i).lower() for i in item["active_ingredients"]])
            if any(q in ing for ing in ingredients):
                matches.append(_enrich_item_with_image(item, 0.90, "INGREDIENT_MATCH"))
        return matches[:limit]

    def search_by_strength(self, query: str, strength: str, limit: int = 10) -> List[Dict[str, Any]]:
        q = self._normalize(query)
        s_norm = self._normalize(strength)
        matches = []
        for item in self.catalog:
            name_match = q in self._normalize(item["brand_name"]) or q in self._normalize(item["generic_name"])
            str_match = s_norm in self._normalize(item["strength"])
            if name_match and str_match:
                matches.append(_enrich_item_with_image(item, 0.99, "BRAND_STRENGTH_MATCH"))
        return matches[:limit]


class ExternalMedicineApiProvider(BaseMedicineProvider):
    """
    External Medicine API provider (eVitalRx / CDSCO / FHIR / OpenFDA / RxNorm).
    Gracefully handles network errors, timeouts, or unconfigured keys.
    """

    def __init__(self, base_url: Optional[str] = None, api_key: Optional[str] = None):
        self.base_url = (base_url or settings.MEDICINE_API_BASE_URL or "").strip()
        self.api_key = (api_key or settings.MEDICINE_API_KEY or "").strip()

    def is_configured(self) -> bool:
        return bool(self.base_url and self.api_key)

    def search_medicines(self, query: str, limit: int = 10) -> List[Dict[str, Any]]:
        if not self.is_configured():
            return []

        url = f"{self.base_url.rstrip('/')}/search?q={urllib.parse.quote(query)}&limit={limit}"
        req = urllib.request.Request(
            url,
            headers={
                "Authorization": f"Bearer {self.api_key}",
                "Accept": "application/json",
                "User-Agent": "MediGuardAI-Verifier/1.0"
            }
        )
        try:
            with urllib.request.urlopen(req, timeout=5) as response:
                if response.status == 200:
                    data = json.loads(response.read().decode("utf-8"))
                    results = data if isinstance(data, list) else data.get("data", data.get("medicines", []))
                    standardized = []
                    for item in results:
                        brand = item.get("brand_name") or item.get("name") or query
                        gen = item.get("generic_name") or item.get("composition") or "Unknown"
                        strn = item.get("strength") or "As prescribed"
                        form = item.get("dosage_form") or "Tablet"
                        mfr = item.get("manufacturer") or "Verified Manufacturer"
                        standardized.append({
                            "medicine_identifier": item.get("id") or item.get("code") or f"EXT_{brand[:10]}",
                            "medicine_name": brand,
                            "brand_name": brand,
                            "generic_name": gen,
                            "active_ingredients": item.get("active_ingredients", [gen]),
                            "strength": strn,
                            "dosage_form": form,
                            "manufacturer": mfr,
                            "source": "External Medicine API",
                            "verification_status": "API_VERIFIED",
                            "image_url": item.get("image_url") or _generate_verified_pack_svg(brand, gen, strn, mfr),
                            "match_confidence": 0.95
                        })
                    return standardized
        except Exception:
            # External API failure must never break prescription processing
            return []
        return []

    def get_medicine(self, medicine_id: str) -> Optional[Dict[str, Any]]:
        if not self.is_configured():
            return None
        url = f"{self.base_url.rstrip('/')}/{urllib.parse.quote(medicine_id)}"
        req = urllib.request.Request(
            url,
            headers={"Authorization": f"Bearer {self.api_key}", "Accept": "application/json"}
        )
        try:
            with urllib.request.urlopen(req, timeout=5) as response:
                if response.status == 200:
                    return json.loads(response.read().decode("utf-8"))
        except Exception:
            return None
        return None

    def search_by_brand(self, query: str, limit: int = 10) -> List[Dict[str, Any]]:
        return self.search_medicines(query, limit)

    def search_by_generic(self, query: str, limit: int = 10) -> List[Dict[str, Any]]:
        return self.search_medicines(query, limit)

    def search_by_ingredient(self, query: str, limit: int = 10) -> List[Dict[str, Any]]:
        return self.search_medicines(query, limit)

    def search_by_strength(self, query: str, strength: str, limit: int = 10) -> List[Dict[str, Any]]:
        return self.search_medicines(f"{query} {strength}", limit)


class CompositeMedicineProvider(BaseMedicineProvider):
    """
    Unified medicine provider that queries external API first if configured,
    and seamlessly falls back to the rich local pharmaceutical database.
    """

    def __init__(self):
        self.local = LocalMedicineDatabaseProvider()
        self.external = ExternalMedicineApiProvider()

    def search_medicines(self, query: str, limit: int = 10) -> List[Dict[str, Any]]:
        results = []
        if self.external.is_configured():
            ext_results = self.external.search_medicines(query, limit)
            if ext_results:
                results.extend(ext_results)
        
        # Local search
        local_results = self.local.search_medicines(query, limit)
        for loc in local_results:
            if not any(r["brand_name"].lower() == loc["brand_name"].lower() and r["strength"].lower() == loc["strength"].lower() for r in results):
                results.append(loc)

        return results[:limit]

    def get_medicine(self, medicine_id: str) -> Optional[Dict[str, Any]]:
        if self.external.is_configured():
            ext = self.external.get_medicine(medicine_id)
            if ext:
                return ext
        return self.local.get_medicine(medicine_id)

    def search_by_brand(self, query: str, limit: int = 10) -> List[Dict[str, Any]]:
        return self.search_medicines(query, limit)

    def search_by_generic(self, query: str, limit: int = 10) -> List[Dict[str, Any]]:
        results = []
        if self.external.is_configured():
            results.extend(self.external.search_by_generic(query, limit))
        for loc in self.local.search_by_generic(query, limit):
            if not any(r["generic_name"].lower() == loc["generic_name"].lower() for r in results):
                results.append(loc)
        return results[:limit]

    def search_by_ingredient(self, query: str, limit: int = 10) -> List[Dict[str, Any]]:
        return self.local.search_by_ingredient(query, limit)

    def search_by_strength(self, query: str, strength: str, limit: int = 10) -> List[Dict[str, Any]]:
        return self.local.search_by_strength(query, strength, limit)

    def search_by_brand_name(self, query: str, limit: int = 10) -> List[Dict[str, Any]]:
        return self.search_by_brand(query, limit)

    def search_by_generic_name(self, query: str, limit: int = 10) -> List[Dict[str, Any]]:
        return self.search_by_generic(query, limit)


# Global provider instance
medicine_provider = CompositeMedicineProvider()

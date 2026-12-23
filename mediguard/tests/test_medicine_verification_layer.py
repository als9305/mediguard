import unittest
from unittest.mock import patch, MagicMock
from backend.services.medicine_verifier import (
    medicine_verifier,
    _compute_string_similarity,
    _compare_strengths,
    _compare_dosage_forms
)
from backend.services.medicine_provider import (
    medicine_provider,
    LocalMedicineDatabaseProvider,
    ExternalMedicineApiProvider
)
from backend.ai.ocr_normalization import (
    normalize_medicine_name,
    normalize_strength,
    normalize_dosage_form,
    clean_ocr_noise
)


class TestMedicineVerificationLayer(unittest.TestCase):
    """
    Comprehensive verification tests covering all 20 clinical test scenarios:
    1. Exact medicine match
    2. Minor spelling error
    3. Severe OCR corruption
    4. Missing strength
    5. Wrong strength (strength mismatch)
    6. Dosage-form mismatch
    7. Combination medicine
    8. Multiple candidates / ambiguous match
    9. Unknown medicine (never guess)
    10. Low OCR confidence
    11. Empty OCR input
    12. Medicine database unavailable
    13. API timeout
    14. Invalid API response
    15. Search by brand name
    16. Search by generic name
    17. Different strengths comparison
    18. Different dosage forms comparison
    19. Handwritten / unclear text
    20. Printed text normalization and extraction
    """

    # 1. Exact medicine match
    def test_01_exact_medicine(self):
        res = medicine_verifier.verify_candidate("Dolo 650 Tablet", "650 mg", "Tablet", ocr_confidence=0.98)
        self.assertEqual(res["verification_status"], "VERIFIED")
        self.assertEqual(res["brand_name"], "Dolo 650 Tablet")
        self.assertEqual(res["generic_name"], "Paracetamol")
        self.assertFalse(res["needs_verification"])
        self.assertGreaterEqual(res["verification_confidence"], 0.90)

    # 2. Minor spelling error
    def test_02_minor_spelling_error(self):
        # OCR typo: 'Doolo 650' instead of 'Dolo 650'
        res = medicine_verifier.verify_candidate("Doolo 650", "650 mg", "Tablet", ocr_confidence=0.92)
        self.assertIn(res["verification_status"], ("VERIFIED", "LIKELY_MATCH"))
        self.assertEqual(res["brand_name"], "Dolo 650 Tablet")

    # 3. Severe OCR corruption
    def test_03_severe_ocr_corruption(self):
        res = medicine_verifier.verify_candidate("X#@99_z?!#", "500 mg", "Tablet", ocr_confidence=0.35)
        self.assertEqual(res["verification_status"], "UNRECOGNIZED")
        self.assertTrue(res["needs_verification"])
        # Name should never be silently guessed to a random drug
        self.assertIn("X#@99_z?!#", res["brand_name"])

    # 4. Missing strength
    def test_04_missing_strength(self):
        res = medicine_verifier.verify_candidate("Metformin", "", "Tablet", ocr_confidence=0.95)
        self.assertEqual(res["strength"], "")
        self.assertIsNone(res["image_url"])
        self.assertTrue(res["needs_verification"])

    # 5. Wrong strength (strength mismatch)
    def test_05_wrong_strength_mismatch(self):
        # Metformin is cataloged as 500 mg, OCR prescribes 250 mg
        res = medicine_verifier.verify_candidate("Glycomet 500", "250 mg", "Tablet", ocr_confidence=0.95)
        self.assertEqual(res["verification_status"], "STRENGTH_MISMATCH")
        self.assertTrue(res["needs_verification"])
        self.assertEqual(res["strength"], "250 mg")
        self.assertEqual(res["confidence_factors"]["strength_match"], 0.0)

    # 6. Dosage-form mismatch
    def test_06_dosage_form_mismatch(self):
        # Glycomet is cataloged as Tablet, OCR says Syrup
        res = medicine_verifier.verify_candidate("Glycomet 500", "500 mg", "Syrup", ocr_confidence=0.95)
        self.assertEqual(res["verification_status"], "FORM_MISMATCH")
        self.assertTrue(res["needs_verification"])
        self.assertEqual(res["dosage_form"], "Syrup")
        self.assertEqual(res["confidence_factors"]["dosage_form_match"], 0.0)

    # 7. Combination medicine
    def test_07_combination_medicine(self):
        # Augmented combination with two active ingredients
        res = medicine_verifier.verify_candidate("Augmentin 625 Duo", "625 mg", "Tablet", ocr_confidence=0.95)
        self.assertEqual(res["verification_status"], "VERIFIED")
        self.assertGreaterEqual(len(res["active_ingredients"]), 2)
        self.assertIn("Amoxicillin", res["active_ingredients"])
        self.assertIn("Clavulanic Acid", res["active_ingredients"])

    # 8. Multiple candidates / ambiguous match
    def test_08_multiple_candidates_ambiguous(self):
        # Amlodipine has multiple brand variants: Amlong 5, Amlokind 5
        res = medicine_verifier.verify_candidate("Amlodipine", "5 mg", "Tablet", ocr_confidence=0.95)
        self.assertGreaterEqual(len(res["candidate_matches"]), 2)
        self.assertEqual(res["verification_status"], "AMBIGUOUS")
        self.assertTrue(res["needs_verification"])

    # 9. Unknown medicine (safety first: never guess)
    def test_09_unknown_medicine_never_guess(self):
        res = medicine_verifier.verify_candidate("Opox-CV", "200 mg", "Tablet", ocr_confidence=0.92)
        self.assertEqual(res["verification_status"], "UNRECOGNIZED")
        self.assertTrue(res["needs_verification"])
        self.assertEqual(res["brand_name"], "Opox-CV")
        self.assertEqual(res["strength"], "200 mg")

    # 10. Low OCR confidence
    def test_10_low_ocr_confidence(self):
        res = medicine_verifier.verify_candidate("Glycomet 500", "500 mg", "Tablet", ocr_confidence=0.45)
        self.assertEqual(res["verification_status"], "OCR_LOW_CONFIDENCE")
        self.assertTrue(res["needs_verification"])

    # 11. Empty OCR input
    def test_11_empty_ocr(self):
        res = medicine_verifier.verify_candidate("", "", "Tablet", ocr_confidence=0.0)
        self.assertEqual(res["verification_status"], "UNRECOGNIZED")
        self.assertTrue(res["needs_verification"])

    # 12. Medicine database unavailable
    def test_12_medicine_database_unavailable(self):
        with patch.object(medicine_provider, "search_medicines", return_value=[]):
            res = medicine_verifier.verify_candidate("Metformin", "500 mg", "Tablet", ocr_confidence=0.90)
            self.assertEqual(res["verification_status"], "UNRECOGNIZED")
            self.assertTrue(res["needs_verification"])

    # 13. API timeout
    def test_13_api_timeout(self):
        api_prov = ExternalMedicineApiProvider()
        with patch("httpx.Client.get", side_effect=Exception("API Read Timeout")):
            results = api_prov.search_medicines("Metformin")
            # Must fail gracefully without raising unhandled exception
            self.assertEqual(results, [])

    # 14. Invalid API response
    def test_14_invalid_api_response(self):
        api_prov = ExternalMedicineApiProvider()
        mock_resp = MagicMock()
        mock_resp.status_code = 200
        mock_resp.json.return_value = {"error": "Malformed or unexpected response structure"}
        with patch("httpx.Client.get", return_value=mock_resp):
            results = api_prov.search_medicines("Metformin")
            self.assertEqual(results, [])

    # 15. Search by brand name
    def test_15_search_by_brand_name(self):
        results = medicine_provider.search_by_brand_name("Glycomet")
        self.assertTrue(len(results) > 0)
        self.assertEqual(results[0]["generic_name"], "Metformin")

    # 16. Search by generic name
    def test_16_search_by_generic_name(self):
        results = medicine_provider.search_by_generic_name("Paracetamol")
        self.assertTrue(len(results) > 0)
        self.assertTrue(any("Dolo" in r["brand_name"] for r in results))

    # 17. Different strengths comparison
    def test_17_different_strengths_comparison(self):
        factor, mismatch, _ = _compare_strengths("500 mg", "500 mg")
        self.assertEqual(factor, 1.0)
        self.assertFalse(mismatch)

        # 0.5g vs 500mg (equivalent units)
        factor, mismatch, _ = _compare_strengths("0.5 g", "500 mg")
        self.assertEqual(factor, 1.0)
        self.assertFalse(mismatch)

        # 250mg vs 500mg (mismatch)
        factor, mismatch, _ = _compare_strengths("250 mg", "500 mg")
        self.assertEqual(factor, 0.0)
        self.assertTrue(mismatch)

    # 18. Different dosage forms comparison
    def test_18_different_dosage_forms_comparison(self):
        factor, mismatch, _ = _compare_dosage_forms("Tablet", "Tablet")
        self.assertEqual(factor, 1.0)
        self.assertFalse(mismatch)

        factor, mismatch, _ = _compare_dosage_forms("Capsule", "Tablet")
        self.assertEqual(factor, 0.0)
        self.assertTrue(mismatch)

        factor, mismatch, _ = _compare_dosage_forms("Syrup", "Suspension")
        self.assertGreaterEqual(factor, 0.70)  # liquid family

    # 19. Handwritten / unclear text normalization
    def test_19_handwritten_unclear_text(self):
        raw = "Rx: Metformn ? 500mg (unclear handwriting)"
        cleaned = clean_ocr_noise(raw)
        norm_name = normalize_medicine_name("Metformn")
        sim = _compute_string_similarity(norm_name, "Metformin")
        self.assertGreaterEqual(sim, 0.85)

    # 20. Printed text normalization and candidate parsing
    def test_20_printed_text_normalization(self):
        raw = "1. Augmentin-625 Duo Tablet — 1 tab BD after food for 7 days"
        cleaned = clean_ocr_noise(raw)
        self.assertIn("augmentin", cleaned.lower())
        name, strength, form = normalize_medicine_name("Augmentin-625 Duo"), "625 mg", normalize_dosage_form("Tablet")
        self.assertEqual(form, "Tablet")
        res = medicine_verifier.verify_candidate(name, strength, form, ocr_confidence=0.97)
        self.assertEqual(res["verification_status"], "VERIFIED")


if __name__ == "__main__":
    unittest.main()

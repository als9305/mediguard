from typing import List, Dict, Any, Optional
import uuid
from backend.safety.rules_db import DRUG_INTERACTIONS, DRUG_CLASSES, ALLERGY_GROUPS, TIMING_RULES
from backend.models.schemas import RiskAlert, MedicationComplexity, SafetyAnalysisResponse

DISCLAIMER_TEXT = (
    "MediGuard AI provides medication organization, adherence support, information, and "
    "potential-risk screening. It does not diagnose conditions, prescribe medicines, or "
    "independently change prescribed doses. Always consult your qualified healthcare provider."
)

class MedicationSafetyEngine:
    def __init__(self):
        self.interactions = DRUG_INTERACTIONS
        self.classes = DRUG_CLASSES
        self.allergy_groups = ALLERGY_GROUPS
        self.timing_rules = TIMING_RULES

    def _clean_name(self, name: str) -> str:
        return name.lower().strip().split()[0] if name else ""

    def check_drug_interactions(self, medications: List[Dict[str, Any]]) -> List[Dict[str, Any]]:
        alerts = []
        med_names = [self._clean_name(m.get("generic_name", "")) for m in medications]
        
        # Check pairwise
        for i in range(len(med_names)):
            for j in range(i + 1, len(med_names)):
                m1, m2 = med_names[i], med_names[j]
                for rule in self.interactions:
                    target_pair = rule["drugs"]
                    if (m1 in target_pair[0] and m2 in target_pair[1]) or (m2 in target_pair[0] and m1 in target_pair[1]):
                        alerts.append({
                            "id": str(uuid.uuid4()),
                            "risk_type": "interaction",
                            "severity": rule["severity"],
                            "title": rule["title"],
                            "description": rule["description"],
                            "recommendation": rule["recommendation"],
                            "related_medications": [medications[i].get("generic_name"), medications[j].get("generic_name")],
                            "status": "active"
                        })
        return alerts

    def check_allergy_conflicts(self, medications: List[Dict[str, Any]], allergies: List[str]) -> List[Dict[str, Any]]:
        alerts = []
        if not allergies:
            return alerts

        normalized_allergies = [a.lower().strip() for a in allergies]
        for med in medications:
            med_clean = self._clean_name(med.get("generic_name", ""))
            brand_clean = self._clean_name(med.get("brand_name", ""))

            for allergy in normalized_allergies:
                # Direct match or group match
                matched = False
                if allergy in med_clean or med_clean in allergy:
                    matched = True
                
                # Check allergy group
                for group_key, members in self.allergy_groups.items():
                    if group_key in allergy:
                        if any(member in med_clean or member in brand_clean for member in members):
                            matched = True
                            break

                if matched:
                    alerts.append({
                        "id": str(uuid.uuid4()),
                        "risk_type": "allergy",
                        "severity": "critical",
                        "title": f"Allergy Conflict: {med.get('generic_name')} vs {allergy.capitalize()}",
                        "description": f"You have a recorded allergy to '{allergy}'. The medication '{med.get('generic_name')}' may cause an adverse reaction.",
                        "recommendation": "Review immediately with your doctor or pharmacist prior to taking this medication.",
                        "related_medications": [med.get("generic_name")],
                        "status": "active"
                    })
        return alerts

    def check_duplicate_therapy(self, medications: List[Dict[str, Any]]) -> List[Dict[str, Any]]:
        alerts = []
        class_map: Dict[str, List[Dict[str, Any]]] = {}

        for med in medications:
            med_name = self._clean_name(med.get("generic_name", ""))
            for class_name, members in self.classes.items():
                if any(member in med_name for member in members):
                    if class_name not in class_map:
                        class_map[class_name] = []
                    class_map[class_name].append(med)

        for class_name, meds in class_map.items():
            if len(meds) > 1:
                names = [m.get("generic_name") for m in meds]
                alerts.append({
                    "id": str(uuid.uuid4()),
                    "risk_type": "duplicate",
                    "severity": "medium",
                    "title": f"Duplicate Therapy Class: {class_name}",
                    "description": f"Multiple medications ({', '.join(names)}) belong to the same therapeutic class ({class_name}).",
                    "recommendation": "Verify with your prescriber that both medications are intended to be taken concurrently.",
                    "related_medications": names,
                    "status": "active"
                })
        return alerts

    def check_timing_conflicts(self, medications: List[Dict[str, Any]]) -> List[Dict[str, Any]]:
        alerts = []
        for med in medications:
            name = self._clean_name(med.get("generic_name", ""))
            instructions = (med.get("instructions") or "").lower()
            timing = (med.get("timing") or "").lower()

            if name in self.timing_rules:
                rule = self.timing_rules[name]
                if rule["preferred"] == "after_meal" and "before" in instructions:
                    alerts.append({
                        "id": str(uuid.uuid4()),
                        "risk_type": "timing",
                        "severity": "low",
                        "title": f"Timing Notice: {med.get('generic_name')}",
                        "description": f"{rule['rationale']}",
                        "recommendation": "Confirm meal instructions with your pharmacist.",
                        "related_medications": [med.get("generic_name")],
                        "status": "active"
                    })
        return alerts

    def calculate_complexity(self, medications: List[Dict[str, Any]]) -> MedicationComplexity:
        total_medicines = len(medications)
        daily_doses = 0
        timings_set = set()
        factors = []

        for med in medications:
            freq = med.get("frequency", "once_daily").lower()
            if "weekly" in freq:
                daily_doses += 1
            elif "once" in freq:
                daily_doses += 1
            elif "twice" in freq:
                daily_doses += 2
            elif "thrice" in freq or "three" in freq:
                daily_doses += 3
            else:
                daily_doses += 1
            
            timing = med.get("timing", "morning")
            for t in timing.split("_"):
                if t:
                    timings_set.add(t)

        distinct_times = max(1, len(timings_set))

        # Calculate score (1-100)
        score = (total_medicines * 8) + (daily_doses * 6) + (distinct_times * 10)
        if total_medicines >= 3:
            factors.append(f"{total_medicines} active medications requiring coordination")
        if daily_doses >= 4:
            factors.append(f"{daily_doses} total doses across the day")
        if distinct_times >= 2:
            factors.append(f"{distinct_times} distinct time slots (e.g. morning, night)")

        if score < 35:
            level = "Low"
        elif score < 60:
            level = "Moderate"
        elif score < 85:
            level = "High"
        else:
            level = "Very High"

        return MedicationComplexity(
            score=min(100, score),
            level=level,
            total_medicines=total_medicines,
            daily_doses_count=daily_doses,
            distinct_times_count=distinct_times,
            complexity_factors=factors or ["Standard single-dose daily regimen"]
        )

    def analyze(self, medications: List[Dict[str, Any]], allergies: List[str], patient_id: str) -> SafetyAnalysisResponse:
        all_alerts: List[RiskAlert] = []

        interaction_alerts = self.check_drug_interactions(medications)
        allergy_alerts = self.check_allergy_conflicts(medications, allergies)
        duplicate_alerts = self.check_duplicate_therapy(medications)
        timing_alerts = self.check_timing_conflicts(medications)

        raw_alerts = allergy_alerts + duplicate_alerts + interaction_alerts + timing_alerts
        
        for raw in raw_alerts:
            all_alerts.append(RiskAlert(
                id=raw["id"],
                patient_id=patient_id,
                risk_type=raw["risk_type"],
                severity=raw["severity"],
                title=raw["title"],
                description=raw["description"],
                recommendation=raw["recommendation"],
                related_medications=raw.get("related_medications", []),
                status=raw.get("status", "active"),
                created_at="Just now"
            ))

        complexity = self.calculate_complexity(medications)

        return SafetyAnalysisResponse(
            allergy_screening_status="completed",
            duplicate_therapy_status="completed",
            interaction_screening_status="completed",
            timing_conflict_status="completed",
            total_issues=len(all_alerts),
            requires_review=len(all_alerts) > 0,
            alerts=all_alerts,
            complexity=complexity,
            disclaimer=DISCLAIMER_TEXT
        )

safety_engine = MedicationSafetyEngine()

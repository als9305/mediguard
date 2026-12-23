import json
from typing import Dict, Any, List
from backend.database import get_db
from backend.models.schemas import RiskScoreResponse
from backend.safety.engine import safety_engine
from backend.services.adherence_service import calculate_adherence

DISCLAIMER_TEXT = (
    "This Medication Safety Screening Score is a deterministic risk and complexity indicator based on structured "
    "regimen data. It is NOT a clinical diagnosis and must not be interpreted as claiming a patient is medically safe. "
    "Always consult your doctor or pharmacist."
)

def calculate_risk_score(patient_id: str) -> RiskScoreResponse:
    with get_db() as conn:
        cursor = conn.cursor()
        
        # 1. Fetch active medicines
        cursor.execute("SELECT * FROM medications WHERE patient_id = ? AND status = 'active'", (patient_id,))
        medications = cursor.fetchall()
        
        # 2. Fetch patient profile
        cursor.execute("SELECT allergies FROM patient_profiles WHERE id = ?", (patient_id,))
        profile = cursor.fetchone()
        allergies = json.loads(profile["allergies"] or "[]") if profile else []

        # 3. Fetch active risk alerts
        cursor.execute("SELECT * FROM risk_alerts WHERE patient_id = ? AND status = 'active'", (patient_id,))
        db_alerts = cursor.fetchall()

    # Run safety engine
    analysis = safety_engine.analyze(medications, allergies, patient_id)
    
    # Merge titles from DB and engine
    all_alerts = list(analysis.alerts)
    existing_titles = {a.title for a in all_alerts}
    for row in db_alerts:
        if row["title"] not in existing_titles:
            existing_titles.add(row["title"])
            all_alerts.append(row)

    total_meds = len(medications)
    daily_doses = analysis.complexity.daily_doses_count
    distinct_times = analysis.complexity.distinct_times_count

    # Complexity score calculation
    complexity_deduction = min(25, (total_meds * 2) + (daily_doses * 2) + (distinct_times * 3))

    # Risk deductions
    interactions_deduction = 0
    allergy_deduction = 0
    duplicate_deduction = 0

    for a in all_alerts:
        rtype = a.risk_type if hasattr(a, "risk_type") else a.get("risk_type", "")
        if rtype == "interaction":
            interactions_deduction += 12
        elif rtype == "allergy":
            allergy_deduction += 25
        elif rtype == "duplicate":
            duplicate_deduction += 15
        elif rtype == "timing":
            interactions_deduction += 6

    # Adherence risk
    adh = calculate_adherence(patient_id)
    adherence_risk = 0
    if adh.weekly_percentage < 85.0 or (adh.missed_doses >= 2):
        adherence_risk = 8

    total_deductions = complexity_deduction + interactions_deduction + allergy_deduction + duplicate_deduction + adherence_risk
    raw_score = 100 - total_deductions
    final_score = max(0, min(100, raw_score))

    # Label assignment
    if final_score >= 80:
        label = "LOW COMPLEXITY"
        status_text = "Low complexity - routine monitoring recommended"
    elif final_score >= 60:
        label = "MODERATE RISK"
        status_text = "Moderate complexity & risk - regimen review advised"
    elif final_score >= 40:
        label = "HIGH RISK"
        status_text = "High risk - schedule & interaction review recommended"
    else:
        label = "VERY HIGH RISK"
        status_text = "Very high risk - prioritize doctor consultation"

    # Reasons list
    reasons = [
        f"{total_meds} active medicines requiring daily coordination",
        f"{daily_doses} daily dose events across {distinct_times} time slots"
    ]

    if adh.pattern_insight:
        reasons.append("Evening adherence below morning adherence")

    if len(all_alerts) > 0:
        reasons.append(f"{len(all_alerts)} potential medication issue(s) require professional review")
    else:
        reasons.append("No critical drug-drug or allergy conflicts detected")

    components = {
        "complexity": complexity_deduction,
        "interactions": interactions_deduction,
        "allergy_conflicts": allergy_deduction,
        "duplicate_therapy": duplicate_deduction,
        "adherence_risk": adherence_risk
    }

    deductions = []
    if complexity_deduction > 0:
        deductions.append({"category": "Polypharmacy Complexity", "deduction": complexity_deduction, "reason": f"{total_meds} active meds / {daily_doses} doses daily"})
    if interactions_deduction > 0:
        deductions.append({"category": "Drug Interactions", "deduction": interactions_deduction, "reason": "Identified drug-drug interaction warning"})
    if allergy_deduction > 0:
        deductions.append({"category": "Allergy Flags", "deduction": allergy_deduction, "reason": "Potential allergy contraindication"})
    if duplicate_deduction > 0:
        deductions.append({"category": "Duplicate Therapy", "deduction": duplicate_deduction, "reason": "Overlapping therapeutic classes"})
    if adherence_risk > 0:
        deductions.append({"category": "Adherence Lapse", "deduction": adherence_risk, "reason": "Missed evening doses detected"})

    return RiskScoreResponse(
        score=final_score,
        label=label,
        status_text=status_text,
        components=components,
        deductions=deductions,
        reasons=reasons,
        active_medications_count=total_meds,
        active_alerts_count=len(all_alerts),
        requires_review=len(all_alerts) > 0 or final_score < 80,
        disclaimer=DISCLAIMER_TEXT
    )

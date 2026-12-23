import json
from fastapi import APIRouter, Depends
from backend.models.schemas import SafetyAnalysisResponse, RiskAlert
from backend.safety.engine import safety_engine
from backend.database import get_db
from backend.auth_context import resolve_patient_id

router = APIRouter(prefix="/api/safety", tags=["safety"])

@router.post("/analyze", response_model=SafetyAnalysisResponse)
@router.get("/alerts", response_model=SafetyAnalysisResponse)
def analyze_safety(patient_id: str = Depends(resolve_patient_id)):
    with get_db() as conn:
        cursor = conn.cursor()
        # Fetch active medications
        cursor.execute("SELECT * FROM medications WHERE patient_id = ? AND status = 'active'", (patient_id,))
        medications = cursor.fetchall()

        # Fetch patient profile
        cursor.execute("SELECT allergies FROM patient_profiles WHERE id = ?", (patient_id,))
        profile = cursor.fetchone()
        allergies = json.loads(profile["allergies"] or "[]") if profile else []

        # Run safety engine
        analysis = safety_engine.analyze(medications, allergies, patient_id)

        # Sync alerts to database
        for alert in analysis.alerts:
            cursor.execute("""
            INSERT OR REPLACE INTO risk_alerts 
            (id, patient_id, risk_type, severity, title, description, recommendation, related_medications, status)
            VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
            """, (
                alert.id, alert.patient_id, alert.risk_type, alert.severity,
                alert.title, alert.description, alert.recommendation,
                json.dumps(alert.related_medications), alert.status
            ))

        # Also retrieve any active alerts in database (e.g. from simulation triggers or manual reports)
        cursor.execute("""
        SELECT id, patient_id, risk_type, severity, title, description, recommendation, related_medications, status, created_at
        FROM risk_alerts
        WHERE patient_id = ? AND status = 'active'
        """, (patient_id,))
        db_rows = cursor.fetchall()

        # Merge unique alerts
        existing_titles = {a.title for a in analysis.alerts}
        for row in db_rows:
            if row["title"] not in existing_titles:
                analysis.alerts.append(RiskAlert(
                    id=row["id"],
                    patient_id=row["patient_id"],
                    risk_type=row["risk_type"],
                    severity=row["severity"],
                    title=row["title"],
                    description=row["description"],
                    recommendation=row["recommendation"],
                    related_medications=json.loads(row["related_medications"] or "[]"),
                    status=row["status"],
                    created_at=row["created_at"]
                ))
                existing_titles.add(row["title"])

        analysis.total_issues = len(analysis.alerts)
        analysis.requires_review = analysis.total_issues > 0

        return analysis

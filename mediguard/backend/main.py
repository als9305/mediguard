import os
import sys
from pathlib import Path

# Ensure project root is in sys.path so running from inside /backend works seamlessly
ROOT_DIR = Path(__file__).resolve().parent.parent
if str(ROOT_DIR) not in sys.path:
    sys.path.insert(0, str(ROOT_DIR))

from contextlib import asynccontextmanager
from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from backend.config import settings

from backend.database import init_db
from backend.data.seed import seed_database

# Routers
from backend.routers import (
    auth,
    patient,
    medications,
    schedule,
    adherence,
    safety,
    caregiver,
    prescription,
    assistant,
    notifications,
    demo,
    risk_score,
    reminder_intelligence,
    prescription_timeline,
    professional_review,
    medication_card,
    privacy,
    reports,
    audit,
    inventory,
    symptoms,
    escalation,
    preferences,
    doctor
)

@asynccontextmanager
async def lifespan(app: FastAPI):
    # Startup: Initialize SQLite DB and seed demo records
    init_db()
    if settings.APP_MODE == "demo":
        seed_database()
    yield
    # Shutdown

app = FastAPI(
    title=settings.PROJECT_NAME,
    version=settings.VERSION,
    description="MediGuard AI - Personalized Medication Safety, Adherence & Caregiver Support",
    lifespan=lifespan
)

# CORS Middleware
app.add_middleware(
    CORSMiddleware,
    allow_origins=settings.CORS_ORIGINS,
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# Mount Routers
app.include_router(auth.router)
app.include_router(patient.router)
app.include_router(medications.router)
app.include_router(schedule.router)
app.include_router(adherence.router)
app.include_router(safety.router)
app.include_router(caregiver.router)
app.include_router(prescription.router)
app.include_router(assistant.router)
app.include_router(notifications.router)
app.include_router(demo.router)
app.include_router(risk_score.router)
app.include_router(reminder_intelligence.router)
app.include_router(prescription_timeline.router)
app.include_router(professional_review.router)
app.include_router(medication_card.router)
app.include_router(privacy.router)
app.include_router(reports.router)
app.include_router(audit.router)
app.include_router(inventory.router)
app.include_router(symptoms.router)
app.include_router(escalation.router)
app.include_router(preferences.router)
app.include_router(doctor.router)



@app.get("/")
def root():
    return {
        "app": settings.PROJECT_NAME,
        "version": settings.VERSION,
        "status": "online",
        "app_mode": settings.APP_MODE,
        "tagline": "Understand. Remember. Stay Safe. Stay Connected."
    }

@app.get("/api/health")
def health():
    return {"status": "ok", "database": "connected", "app_mode": settings.APP_MODE}

if __name__ == "__main__":
    import uvicorn
    uvicorn.run("backend.main:app", host="0.0.0.0", port=8000, reload=True)

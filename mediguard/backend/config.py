import os
from pathlib import Path
from pydantic import BaseModel
from dotenv import load_dotenv

BASE_DIR = Path(__file__).resolve().parent
DB_PATH = BASE_DIR / "mediguard.db"
load_dotenv(BASE_DIR.parent / ".env", override=False)


def _read_csv_list(value: str | None, fallback: list[str]) -> list[str]:
    if value is None or value == "":
        return fallback
    return [item.strip() for item in value.split(",") if item.strip()]


def _resolve_db_path() -> str:
    raw = os.getenv("DATABASE_URL")
    if not raw:
        return str(DB_PATH)
    raw = raw.strip()
    if raw.startswith("sqlite:///"):
        raw = raw[len("sqlite:///"):]
    p = Path(raw)
    if not p.is_absolute():
        if (BASE_DIR.parent / p).exists():
            resolved = BASE_DIR.parent / p
        elif (BASE_DIR / p).exists():
            resolved = BASE_DIR / p
        elif p.parts and p.parts[0] == "backend":
            resolved = BASE_DIR.parent / p
        else:
            resolved = BASE_DIR / p
    else:
        resolved = p
    resolved.parent.mkdir(parents=True, exist_ok=True)
    return str(resolved.resolve())


class Settings(BaseModel):
    PROJECT_NAME: str = "MediGuard AI"
    VERSION: str = "1.0.0"
    APP_MODE: str = os.getenv("APP_MODE", "real").strip().lower()
    DATABASE_PATH: str = _resolve_db_path()
    SECRET_KEY: str = os.getenv("SECRET_KEY", "mediguard-super-secret-key-2026")
    GEMINI_API_KEY: str = os.getenv("GEMINI_API_KEY", "")
    GEMINI_VISION_MODEL: str = os.getenv("GEMINI_VISION_MODEL", "gemini-3.5-flash")
    MEDICINE_API_KEY: str = os.getenv("EXTERNAL_MEDICINE_API_KEY", os.getenv("MEDICINE_API_KEY", ""))
    MEDICINE_API_BASE_URL: str = os.getenv(
        "EXTERNAL_MEDICINE_API_URL",
        os.getenv("MEDICINE_API_BASE_URL", "https://api.mediguard.ai/v1/medicines"),
    )
    API_BASE_URL: str = os.getenv("API_BASE_URL", "http://localhost:8000")
    CORS_ORIGINS: list[str] = _read_csv_list(
        os.getenv("CORS_ORIGINS"),
        [
            "http://localhost:5173",
            "http://127.0.0.1:5173",
            "http://localhost:3000",
            "http://127.0.0.1:3000",
            "*",
        ],
    )


settings = Settings()

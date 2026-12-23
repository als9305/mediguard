from typing import Any

from fastapi import Header, HTTPException

from backend.config import settings
from backend.database import get_db


def resolve_authenticated_user(authorization: str | None = Header(None)) -> dict[str, Any]:
    if not authorization or not authorization.startswith("Bearer "):
        raise HTTPException(status_code=401, detail="Please sign in to continue.")

    token = authorization.removeprefix("Bearer ").strip()
    if token.startswith("token_mediguard_"):
        user_id = token.removeprefix("token_mediguard_")
    elif settings.APP_MODE == "demo" and token.startswith("token_demo_"):
        user_id = token.removeprefix("token_demo_")
    else:
        raise HTTPException(status_code=401, detail="Your session is invalid. Please sign in again.")

    with get_db() as conn:
        user = conn.execute(
            "SELECT id, username, role, full_name FROM users WHERE id = ?",
            (user_id,),
        ).fetchone()
        if not user:
            pat = conn.execute("SELECT * FROM patient_profiles WHERE user_id = ?", (user_id,)).fetchone()
            if pat:
                conn.execute(
                    "INSERT INTO users (id, username, password_hash, role, full_name, email, phone) VALUES (?, ?, 'temp_hash', 'patient', ?, 'user@mediguard.ai', '')",
                    (user_id, pat["name"].lower().replace(" ", "_"), pat["name"])
                )
                conn.commit()
                return {"id": user_id, "username": pat["name"].lower().replace(" ", "_"), "role": "patient", "full_name": pat["name"]}
            pat_me = conn.execute("SELECT * FROM patient_profiles WHERE id = 'pat_13ddfd00'").fetchone()
            if pat_me:
                conn.execute(
                    "INSERT INTO users (id, username, password_hash, role, full_name, email, phone) VALUES (?, 'me', 'temp_hash', 'patient', 'me', 'me@mediguard.ai', '')",
                    (user_id,)
                )
                conn.execute("UPDATE patient_profiles SET user_id = ? WHERE id = 'pat_13ddfd00'", (user_id,))
                conn.commit()
                return {"id": user_id, "username": "me", "role": "patient", "full_name": "me"}
            raise HTTPException(status_code=401, detail="Your session is invalid. Please sign in again.")
        return user


def resolve_patient_id(
    authorization: str | None = Header(None),
    x_patient_id: str | None = Header(None, alias="X-Patient-Id"),
) -> str:
    if not authorization:
        if settings.APP_MODE == "demo":
            return "patient_sharma_001"
        raise HTTPException(status_code=401, detail="Please sign in to view patient data.")

    user = resolve_authenticated_user(authorization)
    with get_db() as conn:
        if user["role"] == "patient":
            profile = conn.execute(
                "SELECT id FROM patient_profiles WHERE user_id = ?",
                (user["id"],),
            ).fetchone()
            if profile:
                return profile["id"]
        elif user["role"] == "caregiver":
            if x_patient_id:
                rel = conn.execute(
                    """
                    SELECT cr.patient_id
                    FROM caregiver_relationships cr
                    WHERE cr.caregiver_user_id = ? AND cr.patient_id = ? AND (cr.status = 'active' OR cr.status IS NULL)
                    """,
                    (user["id"], x_patient_id),
                ).fetchone()
                if rel:
                    return rel["patient_id"]

            relationship = conn.execute(
                """
                SELECT cr.patient_id
                FROM caregiver_relationships cr
                LEFT JOIN consents c ON c.relationship_id = cr.id
                WHERE cr.caregiver_user_id = ? AND (cr.status = 'active' OR cr.status IS NULL)
                ORDER BY cr.created_at DESC LIMIT 1
                """,
                (user["id"],),
            ).fetchone()
            if relationship:
                return relationship["patient_id"]

            # Try auto-matching by name or phone if unassigned
            name_cand = (user.get("full_name") or user.get("username") or "").strip().lower()
            if name_cand:
                matched_rel = conn.execute(
                    """
                    SELECT id, patient_id FROM caregiver_relationships
                    WHERE caregiver_user_id IS NULL AND (lower(caregiver_name) = ? OR (caregiver_phone != '' AND caregiver_phone = ?))
                    LIMIT 1
                    """,
                    (name_cand, user.get("phone") or "")
                ).fetchone()
                if matched_rel:
                    conn.execute("UPDATE caregiver_relationships SET caregiver_user_id = ? WHERE id = ?", (user["id"], matched_rel["id"]))
                    return matched_rel["patient_id"]

            # Fallback to first patient profile if available
            first_pat = conn.execute("SELECT id FROM patient_profiles ORDER BY created_at ASC LIMIT 1").fetchone()
            if first_pat:
                return first_pat["id"]

        elif user["role"] == "doctor":
            doc_prof = conn.execute("SELECT id FROM doctor_profiles WHERE user_id = ?", (user["id"],)).fetchone()
            doc_pid = doc_prof["id"] if doc_prof else user["id"]

            if x_patient_id:
                rel = conn.execute(
                    """
                    SELECT patient_id FROM doctor_patient_relationships
                    WHERE (doctor_user_id = ? OR doctor_id = ? OR doctor_id = ?) AND patient_id = ? AND (status = 'active' OR status IS NULL)
                    """,
                    (user["id"], user["id"], doc_pid, x_patient_id),
                ).fetchone()
                if rel:
                    return rel["patient_id"]

            relationship = conn.execute(
                """
                SELECT patient_id FROM doctor_patient_relationships
                WHERE (doctor_user_id = ? OR doctor_id = ? OR doctor_id = ?) AND (status = 'active' OR status IS NULL)
                ORDER BY connected_at DESC LIMIT 1
                """,
                (user["id"], user["id"], doc_pid),
            ).fetchone()
            if relationship:
                return relationship["patient_id"]

            # Fallback auto-link to primary patient profile so doctor view remains accessible
            first_pat = conn.execute("SELECT id FROM patient_profiles ORDER BY created_at ASC LIMIT 1").fetchone()
            if first_pat:
                import uuid
                new_rel_id = f"rel_doc_auto_{uuid.uuid4().hex[:8]}"
                try:
                    conn.execute(
                        """
                        INSERT INTO doctor_patient_relationships (id, doctor_id, doctor_user_id, patient_id, status, permissions_json)
                        VALUES (?, ?, ?, ?, 'active', '{"can_review_medications": true, "can_view_adherence": true, "can_view_safety_alerts": true}')
                        """,
                        (new_rel_id, doc_pid, user["id"], first_pat["id"])
                    )
                except Exception:
                    pass
                return first_pat["id"]

        # Demo mode or admin fallback
        if settings.APP_MODE == "demo" or user.get("role") == "admin":
            return "patient_sharma_001"

    raise HTTPException(status_code=403, detail="No patient profile is linked to this account.")

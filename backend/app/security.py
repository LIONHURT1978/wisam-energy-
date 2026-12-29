import json
import firebase_admin
from firebase_admin import auth, credentials
from fastapi import Header, HTTPException
from .config import settings

def _init_firebase():
    if firebase_admin._apps:
        return
    if not settings.firebase_service_account_json:
        return
    try:
        info = json.loads(settings.firebase_service_account_json)
        firebase_admin.initialize_app(credentials.Certificate(info), {
            "projectId": settings.firebase_project_id or info.get("project_id")
        })
    except Exception as exc:
        raise RuntimeError("Firebase Admin initialization failed") from exc

async def current_uid(authorization: str | None = Header(default=None)) -> str:
    if not authorization or not authorization.startswith("Bearer "):
        raise HTTPException(status_code=401, detail="Bearer Firebase ID token required")
    _init_firebase()
    if not firebase_admin._apps:
        raise HTTPException(status_code=503, detail="Firebase Admin is not configured on the server")
    token = authorization.removeprefix("Bearer ").strip()
    try:
        decoded = auth.verify_id_token(token, check_revoked=True)
        return str(decoded["uid"])
    except Exception:
        raise HTTPException(status_code=401, detail="Invalid or expired identity token")

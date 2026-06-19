# ─────────────────────────────────────────────────────────
# Vector RMS — auth.py
# Author: J. Fuentes
# Created: 2026-06-18
# Last updated: 2026-06-19
# v5.1
#
# JWT auth + role-based access control. Four roles, ascending:
#   engineer -> project_manager -> manager -> admin
# ─────────────────────────────────────────────────────────

"""
Roles (ascending privilege):
  engineer         — own tasks + comments only
  project_manager  — program write, no resources page
  manager          — read-only programs, full intelligence, workforce analytics
  admin            — everything including Access Control

Note: there used to be a "viewer" role in earlier versions. It's gone
now — if you see it referenced anywhere (old tokens, stale seed data),
treat it as a bug and report it. ROLE_LEVELS below is the source of truth.
"""

import os
from datetime import datetime, timedelta
from typing import Optional

from fastapi import Depends, HTTPException, status
from fastapi.security import OAuth2PasswordBearer
from jose import JWTError, jwt
from passlib.context import CryptContext
from sqlalchemy.orm import Session

from .database import get_db
from . import models

# ── Config ────────────────────────────────────────────────────────────────────

# heads up: this fallback secret is fine for local dev but you really
# want to set VECTOR_SECRET_KEY before this goes anywhere near a shared server
SECRET_KEY         = os.environ.get("VECTOR_SECRET_KEY", "vector-rms-dev-secret-change-in-prod")
ALGORITHM          = "HS256"
TOKEN_EXPIRE_HOURS = 12

# sha256_crypt instead of bcrypt on purpose — bcrypt's native bindings
# kept hitting Windows Defender file-lock issues during pip install.
# sha256_crypt is pure python, no native deps, works everywhere.
pwd_context   = CryptContext(schemes=["sha256_crypt", "md5_crypt"], deprecated="auto")
oauth2_scheme = OAuth2PasswordBearer(tokenUrl="/api/auth/login", auto_error=False)

# manager sits ABOVE project_manager on purpose — they get read access to
# Resources/Teams/Intelligence that PMs don't need day to day. admin is
# the only one who can touch Access Control.
ROLE_LEVELS = {
    "engineer":        1,
    "project_manager": 2,
    "manager":         3,
    "admin":           4,
}

VALID_ROLES = list(ROLE_LEVELS.keys())


# ── Password helpers ──────────────────────────────────────────────────────────

def hash_password(plain: str) -> str:
    return pwd_context.hash(plain)


def verify_password(plain: str, hashed: str) -> bool:
    return pwd_context.verify(plain, hashed)


# ── JWT helpers ───────────────────────────────────────────────────────────────

def create_access_token(user_id: int, username: str, role: str) -> str:
    expire = datetime.utcnow() + timedelta(hours=TOKEN_EXPIRE_HOURS)
    return jwt.encode(
        {"sub": str(user_id), "username": username, "role": role, "exp": expire},
        SECRET_KEY, algorithm=ALGORITHM,
    )


def decode_token(token: str) -> dict:
    try:
        return jwt.decode(token, SECRET_KEY, algorithms=[ALGORITHM])
    except JWTError:
        # bad/expired token, just treat it like there's nothing there —
        # whoever calls this will bounce the user to login
        return {}


# ── Dependency: get current user ──────────────────────────────────────────────

def get_current_user(
    token: str = Depends(oauth2_scheme),
    db: Session = Depends(get_db),
) -> models.User:
    credentials_error = HTTPException(
        status_code=status.HTTP_401_UNAUTHORIZED,
        detail="Not authenticated",
        headers={"WWW-Authenticate": "Bearer"},
    )
    if not token:
        raise credentials_error
    payload = decode_token(token)
    user_id = payload.get("sub")
    if not user_id:
        raise credentials_error
    user = db.get(models.User, int(user_id))
    if not user or not user.is_active:
        raise credentials_error
    return user


def get_current_user_optional(
    # kept around for future public/optional-auth endpoints — nothing
    # uses this yet but it's a one-liner and worth having on hand
    token: str = Depends(oauth2_scheme),
    db: Session = Depends(get_db),
) -> Optional[models.User]:
    if not token:
        return None
    payload = decode_token(token)
    user_id = payload.get("sub")
    if not user_id:
        return None
    return db.get(models.User, int(user_id))


# ── Role guards ───────────────────────────────────────────────────────────────

def require_role(minimum_role: str):
    """
    Returns a FastAPI dependency that enforces a minimum role level.

    Unknown role strings (e.g. a stale "viewer" token from before that
    role got removed) map to level 0, so they fail every check and the
    user just gets bounced to log back in. That's intentional — better
    than silently treating an unknown role as something it isn't.
    """
    def dependency(current_user: models.User = Depends(get_current_user)):
        user_level = ROLE_LEVELS.get(current_user.role, 0)
        min_level  = ROLE_LEVELS.get(minimum_role, 0)
        if user_level < min_level:
            raise HTTPException(
                status_code=status.HTTP_403_FORBIDDEN,
                detail=f"Requires role '{minimum_role}' (your role: '{current_user.role}')",
            )
        return current_user
    return dependency


# handy pre-built guards so routes don't have to call require_role() inline every time
require_engineer = require_role("engineer")
require_pm       = require_role("project_manager")
require_manager  = require_role("manager")
require_admin    = require_role("admin")

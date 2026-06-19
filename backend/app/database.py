# ─────────────────────────────────────────────────────────
# Vector RMS — database.py
# Author: J. Fuentes
# Created: 2026-06-14
# Last updated: 2026-06-19
# v5.1
#
# SQLite engine + session setup. Nothing fancy here on purpose.
# ─────────────────────────────────────────────────────────

"""
SQLite for now since it's zero-setup and handles our write volume
fine (~20 engineers, mostly weekly updates). If this ever needs to
move to Postgres for a bigger team, swap SQLALCHEMY_DATABASE_URL
below and drop the sqlite-only connect_args — that's basically it.
"""

from sqlalchemy import create_engine
from sqlalchemy.orm import declarative_base, sessionmaker

SQLALCHEMY_DATABASE_URL = "sqlite:///./rms.db"

engine = create_engine(
    SQLALCHEMY_DATABASE_URL,
    connect_args={"check_same_thread": False},  # sqlite needs this for FastAPI's threaded requests
)

SessionLocal = sessionmaker(autocommit=False, autoflush=False, bind=engine)

Base = declarative_base()


def get_db():
    # standard FastAPI dependency pattern — yield a session, always close it after
    db = SessionLocal()
    try:
        yield db
    finally:
        db.close()

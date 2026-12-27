"""Standalone NOTEMETQ membership/licensing API application."""
from __future__ import annotations

import os

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

from ultron.server.notemetq_licensing import _connect, _init_db, router

app = FastAPI(
    title="NOTEMETQ Membership API",
    version="1.0.0",
    description="Membership, premium activation, and Developer Authority Card identity API.",
)

_origins = [item.strip() for item in os.environ.get("NOTEMETQ_ALLOWED_ORIGINS", "").split(",") if item.strip()]
if _origins:
    app.add_middleware(
        CORSMiddleware,
        allow_origins=_origins,
        allow_credentials=False,
        allow_methods=["GET", "POST", "OPTIONS"],
        allow_headers=["Authorization", "Content-Type"],
    )

app.include_router(router)


@app.on_event("startup")
def initialize_membership_database():
    _init_db()


@app.get("/health/ready")
def ready():
    try:
        with _connect() as con:
            con.execute("SELECT 1")
        return {"status": "ready", "database": "connected"}
    except Exception as exc:
        # Do not leak connection strings or database exception details to clients.
        from fastapi import HTTPException
        raise HTTPException(status_code=503, detail="Membership database unavailable") from exc


@app.get("/health")
def health():
    return {"status": "ok", "service": "NOTEMETQ Membership API"}

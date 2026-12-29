"""NOTEMETQ membership, premium activation, and Developer Authority cards.

The premium activation secret is supplied only through the server environment;
never put it in the desktop bundle or frontend build variables.
"""
from __future__ import annotations

import hashlib
import hmac
import html
import os
import re
import secrets
import sqlite3
import time
from pathlib import Path
from typing import Any, Literal

from fastapi import APIRouter, Depends, Header, HTTPException, Request
from fastapi.responses import HTMLResponse
from pydantic import BaseModel, Field, field_validator

router = APIRouter(prefix="/v1/notemetq", tags=["NOTEMETQ membership"])


def _database_url() -> str | None:
    return os.environ.get("NOTEMETQ_DATABASE_URL") or os.environ.get("DATABASE_URL")


def _is_postgres() -> bool:
    return bool(_database_url())


def _db_path() -> Path:
    configured = os.environ.get("NOTEMETQ_DB_PATH")
    if configured:
        path = Path(configured).expanduser()
    else:
        home = Path(os.environ.get("OPENJARVIS_HOME", Path.home() / ".openjarvis"))
        path = home / "notemetq" / "membership.sqlite3"
    path.parent.mkdir(parents=True, exist_ok=True)
    return path


def _connect():
    """Open Neon/PostgreSQL when configured, otherwise local SQLite for development."""
    url = _database_url()
    if url:
        try:
            import psycopg
            from psycopg.rows import dict_row
        except ImportError as exc:  # pragma: no cover - exercised in deployment image
            raise RuntimeError("Install the server extra with psycopg to use Neon PostgreSQL") from exc
        return psycopg.connect(url, row_factory=dict_row, connect_timeout=10)
    con = sqlite3.connect(_db_path(), timeout=15)
    con.row_factory = sqlite3.Row
    con.execute("PRAGMA journal_mode=WAL")
    con.execute("PRAGMA foreign_keys=ON")
    return con


def _execute(con: Any, sql: str, params: tuple = ()):
    if _is_postgres():
        sql = sql.replace("?", "%s")
    return con.execute(sql, params)


def _init_db() -> None:
    with _connect() as con:
        if _is_postgres():
            statements = [
                """CREATE TABLE IF NOT EXISTS members (
                    id TEXT PRIMARY KEY,
                    name TEXT NOT NULL,
                    age INTEGER NOT NULL CHECK (age >= 13 AND age <= 120),
                    token_hash TEXT NOT NULL UNIQUE,
                    plan TEXT NOT NULL DEFAULT 'unselected' CHECK (plan IN ('unselected','free','premium')),
                    created_at BIGINT NOT NULL,
                    activated_at BIGINT
                )""",
                """CREATE TABLE IF NOT EXISTS authority_cards (
                    id TEXT PRIMARY KEY,
                    member_id TEXT NOT NULL REFERENCES members(id) ON DELETE CASCADE,
                    display_name TEXT NOT NULL,
                    age INTEGER NOT NULL,
                    work TEXT NOT NULL,
                    photo_url TEXT,
                    signature_url TEXT,
                    theme TEXT NOT NULL,
                    background TEXT NOT NULL,
                    created_at BIGINT NOT NULL
                )""",
                "CREATE INDEX IF NOT EXISTS idx_cards_member ON authority_cards(member_id)",
            ]
            for statement in statements:
                con.execute(statement)
        else:
            con.executescript(
                """
                CREATE TABLE IF NOT EXISTS members (
                    id TEXT PRIMARY KEY,
                    name TEXT NOT NULL,
                    age INTEGER NOT NULL,
                    token_hash TEXT NOT NULL UNIQUE,
                    plan TEXT NOT NULL DEFAULT 'unselected',
                    created_at INTEGER NOT NULL,
                    activated_at INTEGER
                );
                CREATE TABLE IF NOT EXISTS authority_cards (
                    id TEXT PRIMARY KEY,
                    member_id TEXT NOT NULL REFERENCES members(id) ON DELETE CASCADE,
                    display_name TEXT NOT NULL,
                    age INTEGER NOT NULL,
                    work TEXT NOT NULL,
                    photo_url TEXT,
                    signature_url TEXT,
                    theme TEXT NOT NULL,
                    background TEXT NOT NULL,
                    created_at INTEGER NOT NULL
                );
                CREATE INDEX IF NOT EXISTS idx_cards_member ON authority_cards(member_id);
                """
            )


def _token_hash(token: str) -> str:
    return hashlib.sha256(token.encode("utf-8")).hexdigest()


class RegisterRequest(BaseModel):
    name: str = Field(min_length=2, max_length=80)
    age: int = Field(ge=13, le=120)


class MembershipRequest(BaseModel):
    plan: Literal["free"]


class PremiumActivationRequest(BaseModel):
    activation_code: str = Field(min_length=4, max_length=256)


class CardRequest(BaseModel):
    display_name: str = Field(min_length=1, max_length=80)
    age: int = Field(ge=13, le=120)
    work: str = Field(default="", max_length=120)
    photo_url: str | None = Field(default=None, max_length=1_500_000)
    signature_url: str | None = Field(default=None, max_length=1_500_000)
    theme: str = Field(default="midnight", min_length=1, max_length=16)
    background: str = Field(default="", max_length=500)

    @field_validator("theme", mode="before")
    @classmethod
    def normalize_card_theme(cls, value: Any) -> Any:
        # Accept named palettes, custom HEX colors, and legacy product-name values.
        if not isinstance(value, str):
            return "midnight"
        candidate = value.strip().casefold()
        if candidate in {"midnight", "royal", "emerald", "crimson"}:
            return candidate
        if re.fullmatch(r"#[0-9a-f]{6}", candidate):
            return candidate
        if candidate == "not3metq":
            return "midnight"
        raise ValueError("Theme must be a supported palette or a six-digit HEX color")

    @field_validator("photo_url", "signature_url")
    @classmethod
    def validate_image_reference(cls, value: str | None) -> str | None:
        if value is None:
            return value
        if value.startswith("https://"):
            return value
        if re.fullmatch(r"data:image/(?:png|jpeg|webp);base64,[A-Za-z0-9+/]+={0,2}", value):
            return value
        raise ValueError("Image must be HTTPS or a PNG, JPEG, or WebP data URL")


def _member(authorization: str | None = Header(default=None)) -> Any:
    if not authorization or not authorization.startswith("Bearer "):
        raise HTTPException(status_code=401, detail="A member access token is required")
    token = authorization[7:].strip()
    if len(token) < 32:
        raise HTTPException(status_code=401, detail="Invalid member access token")
    with _connect() as con:
        row = _execute(
            con, "SELECT * FROM members WHERE token_hash = ?", (_token_hash(token),)
        ).fetchone()
    if row is None:
        raise HTTPException(status_code=401, detail="Invalid member access token")
    return row


@router.post("/register")
def register(payload: RegisterRequest):
    """Create a membership identity and return its one-time client token."""
    _init_db()
    member_id = "ntq_" + secrets.token_urlsafe(12)
    token = secrets.token_urlsafe(36)
    with _connect() as con:
        _execute(
            con, "INSERT INTO members(id,name,age,token_hash,created_at) VALUES(?,?,?,?,?)",
            (member_id, payload.name.strip(), payload.age, _token_hash(token), int(time.time())),
        )
    return {
        "member_id": member_id,
        "access_token": token,
        "name": payload.name.strip(),
        "age": payload.age,
        "plan": "unselected",
        "message": "Save this access token securely. It cannot be retrieved later.",
    }


@router.get("/membership")
def membership(member: Any = Depends(_member)):
    return {
        "member_id": member["id"],
        "name": member["name"],
        "age": member["age"],
        "plan": member["plan"],
        "premium": member["plan"] == "premium",
        "activated_at": member["activated_at"],
    }


@router.post("/membership/select")
def select_membership(payload: MembershipRequest, member: Any = Depends(_member)):
    with _connect() as con:
        _execute(con, "UPDATE members SET plan='free' WHERE id=?", (member["id"],))
    return {"plan": "free", "next": "zip", "message": "FREE membership selected."}


@router.post("/membership/activate")
def activate_premium(
    payload: PremiumActivationRequest, member: Any = Depends(_member)
):
    expected = os.environ.get("NOTEMETQ_PREMIUM_ACTIVATION_CODE", "")
    if not expected:
        raise HTTPException(status_code=503, detail="Premium activation is not configured")
    if not hmac.compare_digest(payload.activation_code.strip(), expected):
        raise HTTPException(status_code=403, detail="Activation code is invalid")
    with _connect() as con:
        _execute(
            con, "UPDATE members SET plan='premium', activated_at=? WHERE id=?",
            (int(time.time()), member["id"]),
        )
    return {"plan": "premium", "next": "authority-card", "message": "Premium membership activated."}


@router.post("/cards")
def create_authority_card(payload: CardRequest, request: Request, member: Any = Depends(_member)):
    if member["plan"] != "premium":
        raise HTTPException(status_code=403, detail="Premium membership is required")
    card_id = "NTQ-CARD-" + secrets.token_hex(8).upper()
    with _connect() as con:
        _execute(
            con, """INSERT INTO authority_cards
            (id,member_id,display_name,age,work,photo_url,signature_url,theme,background,created_at)
            VALUES(?,?,?,?,?,?,?,?,?,?)""",
            (
                card_id, member["id"], payload.display_name.strip(), payload.age,
                payload.work.strip(), str(payload.photo_url) if payload.photo_url else None,
                str(payload.signature_url) if payload.signature_url else None,
                payload.theme, payload.background, int(time.time()),
            ),
        )
    identity_api_url = str(request.url_for("public_identity", card_id=card_id))
    identity_url = str(request.url_for("public_identity_view", card_id=card_id))
    return {
        "card_id": card_id,
        "identity_url": identity_url,
        "identity_api_url": identity_api_url,
        "qr_payload": identity_url,
        "message": "Developer Authority Card created.",
    }


@router.get("/identity/{card_id}", name="public_identity")
def public_identity(card_id: str):
    with _connect() as con:
        card = _execute(
            con, """SELECT id,display_name,age,work,photo_url,signature_url,theme,background,created_at
            FROM authority_cards WHERE id=?""",
            (card_id,),
        ).fetchone()
    if card is None:
        raise HTTPException(status_code=404, detail="Card identity not found")
    return dict(card)


@router.get("/identity/{card_id}/view", response_class=HTMLResponse, name="public_identity_view")
def public_identity_view(card_id: str):
    with _connect() as con:
        card = _execute(
            con, """SELECT id,display_name,age,work,photo_url,signature_url,theme,background,created_at
            FROM authority_cards WHERE id=?""",
            (card_id,),
        ).fetchone()
    if card is None:
        raise HTTPException(status_code=404, detail="Card identity not found")

    palettes = {
        "midnight": ("#111a31", "#25204a", "#f5f6fb"),
        "royal": ("#20133c", "#49306f", "#fffaff"),
        "emerald": ("#082c29", "#145d4d", "#f0fff9"),
        "crimson": ("#35151d", "#762c42", "#fff5f6"),
    }
    start, end, foreground = palettes.get(card["theme"], palettes["midnight"])
    name = html.escape(str(card["display_name"]))
    work = html.escape(str(card["work"] or "Developer"))
    background = html.escape(str(card["background"] or ""))
    card_number = html.escape(str(card["id"]))
    photo = html.escape(str(card["photo_url"] or ""), quote=True)
    signature = html.escape(str(card["signature_url"] or ""), quote=True)
    photo_html = f'<img class="photo" src="{photo}" alt="Profile photo">' if photo else ""
    signature_html = f'<img class="signature" src="{signature}" alt="Signature">' if signature else ""
    background_html = f'<p class="description">{background}</p>' if background else ""
    return f"""<!doctype html>
<html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>{name} — NOTEMETQ Developer Authority</title>
<style>
*{{box-sizing:border-box}}body{{margin:0;min-height:100vh;display:grid;place-items:center;padding:24px;background:#080b12;color:{foreground};font-family:Inter,Segoe UI,Arial,sans-serif}}
.card{{width:min(760px,100%);padding:clamp(24px,5vw,48px);border:1px solid #ffffff30;border-radius:28px;background:linear-gradient(135deg,{start},{end});box-shadow:0 24px 80px #0008}}
.brand{{font-size:12px;letter-spacing:.24em;font-weight:800;opacity:.75}}h1{{font-size:clamp(30px,6vw,52px);margin:18px 0 8px}}.role{{opacity:.8;font-size:18px}}.photo{{width:112px;height:112px;object-fit:cover;border-radius:18px;margin-top:24px;border:1px solid #ffffff55}}.signature{{display:block;max-width:220px;max-height:72px;object-fit:contain;margin-top:18px}}.id{{display:block;margin-top:30px;font:12px ui-monospace,monospace;opacity:.65}}.verified{{margin-top:22px;padding:10px 14px;border:1px solid #ffffff40;border-radius:999px;display:inline-block;font-size:12px;letter-spacing:.08em}}
</style></head><body><main class="card"><div class="brand">NOTQSHO / NOTEMETQ</div><h1>{name}</h1><div class="role">{work} · Age {int(card['age'])}</div>{photo_html}{signature_html}{background_html}<div class="verified">DEVELOPER AUTHORITY IDENTITY</div><small class="id">{card_number}</small></main></body></html>"""


@router.get("/cards")
def list_cards(member: Any = Depends(_member)):
    with _connect() as con:
        rows = _execute(
            con, "SELECT id,display_name,age,work,theme,created_at FROM authority_cards WHERE member_id=? ORDER BY created_at DESC",
            (member["id"],),
        ).fetchall()
    return {"cards": [dict(row) for row in rows]}

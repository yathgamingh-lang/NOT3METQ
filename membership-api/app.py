import os, time, secrets, hashlib, hmac, html, re
from typing import Literal, Optional
from fastapi import FastAPI, HTTPException, Header, Request
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import HTMLResponse
from pydantic import BaseModel, Field, HttpUrl
import psycopg
from psycopg.rows import dict_row

DATABASE_URL = os.environ["DATABASE_URL"]
ACTIVATION_CODE = os.environ["NOTEMETQ_PREMIUM_ACTIVATION_CODE"]
def db():
    return psycopg.connect(DATABASE_URL, row_factory=dict_row, connect_timeout=10)

app = FastAPI(title="NOTEMETQ Membership API", version="1.0.0")
origins = [x.strip() for x in os.getenv("ALLOWED_ORIGINS", "https://notemetq-portal.onrender.com").split(",") if x.strip()]
app.add_middleware(CORSMiddleware, allow_origins=origins, allow_credentials=False, allow_methods=["GET","POST","OPTIONS"], allow_headers=["Authorization","Content-Type"])

@app.on_event("startup")
def init_db():
    with db() as c:
        c.execute("""CREATE TABLE IF NOT EXISTS members(
          id TEXT PRIMARY KEY, name TEXT NOT NULL, age INTEGER NOT NULL CHECK(age BETWEEN 13 AND 120),
          token_hash TEXT NOT NULL UNIQUE, plan TEXT NOT NULL DEFAULT 'unselected'
          CHECK(plan IN ('unselected','free','premium')), created_at BIGINT NOT NULL, activated_at BIGINT)""")
        c.execute("""CREATE TABLE IF NOT EXISTS authority_cards(
          id TEXT PRIMARY KEY, member_id TEXT NOT NULL REFERENCES members(id) ON DELETE CASCADE,
          display_name TEXT NOT NULL, age INTEGER NOT NULL, work TEXT NOT NULL DEFAULT '',
          photo_url TEXT, signature_url TEXT, theme TEXT NOT NULL, background TEXT NOT NULL, created_at BIGINT NOT NULL, show_age BOOLEAN NOT NULL DEFAULT FALSE)""")
        c.execute("ALTER TABLE authority_cards ADD COLUMN IF NOT EXISTS show_age BOOLEAN NOT NULL DEFAULT FALSE")
        c.execute("CREATE INDEX IF NOT EXISTS idx_cards_member ON authority_cards(member_id)")

class Register(BaseModel):
    name: str = Field(min_length=2, max_length=80)
    age: int = Field(ge=13, le=120)
class Activate(BaseModel):
    activation_code: str = Field(min_length=4, max_length=256)
class Card(BaseModel):
    display_name: str = Field(min_length=1, max_length=80)
    age: int = Field(ge=13, le=120)
    work: str = Field(default="", max_length=120)
    photo_url: Optional[str] = Field(default=None, max_length=1500000)
    signature_url: Optional[str] = Field(default=None, max_length=1500000)
    theme: str = Field(default="midnight", max_length=32)
    background: str = Field(default="", max_length=1500000)
    show_age: bool = False

def digest(s): return hashlib.sha256(s.encode()).hexdigest()
def current_member(authorization: str = Header(default="")):
    if not authorization.startswith("Bearer "): raise HTTPException(401, "Member token required")
    token = authorization[7:].strip()
    if len(token) < 32: raise HTTPException(401, "Invalid member token")
    with db() as c: row = c.execute("SELECT * FROM members WHERE token_hash=%s", (digest(token),)).fetchone()
    if not row: raise HTTPException(401, "Invalid member token")
    return row

@app.get("/health")
def health(): return {"status":"ok","service":"NOTEMETQ Membership API"}
@app.get("/health/ready")
def ready():
    with db() as c: c.execute("SELECT 1")
    return {"status":"ready","database":"connected"}

@app.post("/v1/notemetq/register")
def register(p: Register):
    mid, token = "ntq_"+secrets.token_urlsafe(12), secrets.token_urlsafe(36)
    with db() as c:
        c.execute("INSERT INTO members(id,name,age,token_hash,created_at) VALUES(%s,%s,%s,%s,%s)",
                  (mid,p.name.strip(),p.age,digest(token),int(time.time())))
    return {"member_id":mid,"access_token":token,"name":p.name.strip(),"age":p.age,"plan":"unselected"}

@app.get("/v1/notemetq/membership")
def membership(m=__import__('fastapi').Depends(current_member)):
    return {"member_id":m["id"],"name":m["name"],"age":m["age"],"plan":m["plan"],"premium":m["plan"]=="premium","activated_at":m["activated_at"]}

@app.post("/v1/notemetq/membership/select")
def select_free(m=__import__('fastapi').Depends(current_member)):
    with db() as c: c.execute("UPDATE members SET plan='free' WHERE id=%s",(m["id"],))
    return {"plan":"free","next":"zip"}

@app.post("/v1/notemetq/membership/activate")
def activate(p: Activate, m=__import__('fastapi').Depends(current_member)):
    if not hmac.compare_digest(p.activation_code.strip(), ACTIVATION_CODE):
        raise HTTPException(403,"Activation code is invalid")
    with db() as c: c.execute("UPDATE members SET plan='premium',activated_at=%s WHERE id=%s",(int(time.time()),m["id"]))
    return {"plan":"premium","next":"authority-card"}

@app.post("/v1/notemetq/cards")
def create_card(p: Card, request: Request, m=__import__('fastapi').Depends(current_member)):
    if m["plan"] != "premium": raise HTTPException(403,"Premium membership required")
    for image_value in (p.photo_url, p.signature_url):
        if image_value and not (
            image_value.startswith("https://")
            or re.fullmatch(r"data:image/(?:png|jpeg|webp);base64,[A-Za-z0-9+/]+={0,2}", image_value)
        ):
            raise HTTPException(422, "Images must be HTTPS URLs or PNG/JPEG/WebP image uploads.")

    allowed_themes = {"midnight", "royal", "emerald", "crimson"}
    if p.theme not in allowed_themes and not re.fullmatch(r"#[0-9A-Fa-f]{6}", p.theme):
        raise HTTPException(422, "Theme must be a built-in palette or a six-digit hex colour.")
    if p.background.startswith("data:image/") and not re.fullmatch(r"data:image/(?:png|jpeg|webp);base64,[A-Za-z0-9+/]+={0,2}", p.background):
        raise HTTPException(422, "Background images must be PNG/JPEG/WebP data URLs.")

    cid = "NTQ-CARD-"+secrets.token_hex(8).upper()
    with db() as c:
        c.execute("""INSERT INTO authority_cards(id,member_id,display_name,age,work,photo_url,signature_url,theme,background,created_at,show_age)
          VALUES(%s,%s,%s,%s,%s,%s,%s,%s,%s,%s,%s)""",
          (cid,m["id"],p.display_name,p.age,p.work,p.photo_url if p.photo_url else None,
           p.signature_url if p.signature_url else None,p.theme,p.background,int(time.time()),p.show_age))
    base = str(request.base_url).rstrip("/")
    api_url = base+"/v1/notemetq/identity/"+cid
    view_url = api_url+"/view"
    return {"card_id":cid,"identity_url":view_url,"identity_api_url":api_url,"qr_payload":view_url,"next":"zip"}

@app.get("/v1/notemetq/identity/{card_id}")
def identity(card_id: str):
    with db() as c:
        row=c.execute("""SELECT id,display_name,age,work,photo_url,signature_url,theme,background,created_at,show_age
          FROM authority_cards WHERE id=%s""",(card_id,)).fetchone()
    if not row: raise HTTPException(404,"Identity not found")
    result = dict(row)
    if not result.get("show_age"):
        result.pop("age", None)
    return result

@app.get("/v1/notemetq/identity/{card_id}/view", response_class=HTMLResponse)
def identity_view(card_id: str):
    with db() as c:
        row=c.execute("""SELECT id,display_name,age,work,photo_url,signature_url,theme,background,created_at
          FROM authority_cards WHERE id=%s""",(card_id,)).fetchone()
    if not row: raise HTTPException(404,"Identity not found")
    palettes = {
        "midnight": ("#111a31", "#25204a", "#f5f6fb"),
        "royal": ("#20133c", "#49306f", "#fffaff"),
        "emerald": ("#082c29", "#145d4d", "#f0fff9"),
        "crimson": ("#35151d", "#762c42", "#fff5f6"),
    }
    theme = str(row["theme"] or "midnight")
    if theme in palettes:
        start, end, foreground = palettes[theme]
    elif re.fullmatch(r"#[0-9A-Fa-f]{6}", theme):
        rgb = tuple(int(theme[i:i+2], 16) for i in (1, 3, 5))
        start = "#" + "".join(f"{int(v * 0.28):02x}" for v in rgb)
        end, foreground = theme, "#ffffff"
    else:
        start, end, foreground = palettes["midnight"]
    name = html.escape(str(row["display_name"]))
    work = html.escape(str(row["work"] or "Developer"))
    background_value = str(row["background"] or "")
    age = int(row["age"])
    show_age = bool(row.get("show_age", False))
    card_id_safe = html.escape(str(row["id"]))
    photo = html.escape(str(row["photo_url"] or ""), quote=True)
    signature = html.escape(str(row["signature_url"] or ""), quote=True)
    photo_html = f'<img class="photo" src="{photo}" alt="Profile photo">' if photo else ""
    signature_html = f'<img class="signature" src="{signature}" alt="Signature">' if signature else ""
    if background_value.startswith("data:image/"):
        background_html = f'<img class="backdrop" src="{html.escape(background_value, quote=True)}" alt="Card background">'
    else:
        background_html = f'<p class="description">{html.escape(background_value)}</p>' if background_value else ""
    age_html = f" · Age {age}" if show_age else ""
    return f"""<!doctype html><html lang="en"><head><meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<title>{name} — NOTEMETQ Developer Authority</title>
<style>
*{{box-sizing:border-box}}body{{margin:0;min-height:100vh;display:grid;place-items:center;padding:24px;background:#080b12;color:{foreground};font-family:Inter,Segoe UI,Arial,sans-serif}}
.card{{width:min(760px,100%);padding:clamp(24px,5vw,48px);border:1px solid #ffffff30;border-radius:28px;background:linear-gradient(135deg,{start},{end});box-shadow:0 24px 80px #0008}}
.brand{{font-size:12px;letter-spacing:.24em;font-weight:800;opacity:.75}}h1{{font-size:clamp(30px,6vw,52px);margin:18px 0 8px}}.role{{opacity:.8;font-size:18px}}
.photo{{width:112px;height:112px;object-fit:cover;border-radius:18px;margin-top:24px;border:1px solid #ffffff55}}
.backdrop{{display:block;width:100%;max-height:220px;object-fit:cover;border-radius:16px;margin-top:18px;opacity:.72}}
.signature{{display:block;max-width:220px;max-height:72px;object-fit:contain;margin-top:18px}}.description{{margin-top:18px;line-height:1.5;opacity:.8}}
.id{{display:block;margin-top:30px;font:12px ui-monospace,monospace;opacity:.65}}
.verified{{margin-top:22px;padding:10px 14px;border:1px solid #ffffff40;border-radius:999px;display:inline-block;font-size:12px;letter-spacing:.08em}}
</style></head><body><main class="card"><div class="brand">NOTQSHO / NOTEMETQ</div>
<h1>{name}</h1><div class="role">{work}{age_html}</div>{photo_html}{signature_html}{background_html}
<div class="verified">DEVELOPER AUTHORITY IDENTITY</div><small class="id">{card_id_safe}</small>
</main></body></html>"""

@app.get("/v1/notemetq/cards")
def cards(m=__import__('fastapi').Depends(current_member)):
    with db() as c:
        rows=c.execute("SELECT id,display_name,age,work,theme,created_at FROM authority_cards WHERE member_id=%s ORDER BY created_at DESC",(m["id"],)).fetchall()
    return {"cards":[dict(r) for r in rows]}

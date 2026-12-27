import os, time, secrets, hashlib, hmac
from typing import Optional
from fastapi import FastAPI, HTTPException, Header, Request
from fastapi.middleware.cors import CORSMiddleware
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
          photo_url TEXT, signature_url TEXT, theme TEXT NOT NULL, background TEXT NOT NULL, created_at BIGINT NOT NULL)""")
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
    theme: str = Field(default="midnight", max_length=40)
    background: str = Field(default="", max_length=500)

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
        if image_value and not (image_value.startswith("https://") or image_value.startswith("http://") or image_value.startswith("data:image/png;base64,") or image_value.startswith("data:image/jpeg;base64,") or image_value.startswith("data:image/webp;base64,")):
            raise HTTPException(422, "Images must be HTTPS URLs or PNG/JPEG/WebP image uploads.")

    cid = "NTQ-CARD-"+secrets.token_hex(8).upper()
    with db() as c:
        c.execute("""INSERT INTO authority_cards(id,member_id,display_name,age,work,photo_url,signature_url,theme,background,created_at)
          VALUES(%s,%s,%s,%s,%s,%s,%s,%s,%s,%s)""",
          (cid,m["id"],p.display_name,p.age,p.work,p.photo_url if p.photo_url else None,
           p.signature_url if p.signature_url else None,p.theme,p.background,int(time.time())))
    url = str(request.base_url).rstrip("/")+"/v1/notemetq/identity/"+cid
    return {"card_id":cid,"identity_url":url,"qr_payload":url,"next":"zip"}

@app.get("/v1/notemetq/identity/{card_id}")
def identity(card_id: str):
    with db() as c:
        row=c.execute("""SELECT id,display_name,age,work,photo_url,signature_url,theme,background,created_at
          FROM authority_cards WHERE id=%s""",(card_id,)).fetchone()
    if not row: raise HTTPException(404,"Identity not found")
    return dict(row)

@app.get("/v1/notemetq/cards")
def cards(m=__import__('fastapi').Depends(current_member)):
    with db() as c:
        rows=c.execute("SELECT id,display_name,age,work,theme,created_at FROM authority_cards WHERE member_id=%s ORDER BY created_at DESC",(m["id"],)).fetchall()
    return {"cards":[dict(r) for r in rows]}

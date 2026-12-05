"""Document reading with a LOCAL vision model (Qwen3-VL via Ollama) – photos never leave our machine.

POST /api/doc/extract  {image: dataURL|base64, doc_type: 'aadhaar'|'aadhaar_back'|'ration_card'|'voter_id'|'bank_passbook'}
→ {fields: {...partial Profile}, doc_type_detected, engine}
Full Aadhaar numbers are never returned – only the last 4 digits.
"""
import json
import os
import re
from datetime import date

import httpx
from fastapi import APIRouter, HTTPException
from pydantic import BaseModel

from ..services import config
from ..services.llm import extract_json_block

router = APIRouter()
VISION_MODEL = os.getenv("OLLAMA_VISION_MODEL", "qwen3-vl:8b")

PROMPTS = {
    "aadhaar": (
        "These are photos of ONE Indian Aadhaar card (front and/or back side, or an e-Aadhaar letter). "
        "The front has name, date of birth, gender and number; the back has the address (after 'Address:') and S/O, D/O, W/O or C/O. "
        "Real cards print text in BOTH Kannada/Hindi and English: always read the ENGLISH (Latin letters) version. "
        "Copy the name EXACTLY letter by letter as printed in English - do not correct or guess spellings. "
        "For the address, copy the full ENGLISH address block on the back (house, street, area, city, district, state, PIN). "
        "Return ONLY JSON with keys: "
        '{"name": str|null (English name), "dob": "YYYY-MM-DD"|null (if only year of birth, use YYYY-01-01 and set yob_only true), '
        '"yob_only": bool, "gender": "female"|"male"|"other"|null, "aadhaar_number": "12 digits"|null, '
        '"address": str|null (English address if visible, single line), "pincode": str|null}. '
        "Use null for anything not clearly visible. Do not guess."
    ),
    "aadhaar_back": (
        "This is the BACK side of an Indian Aadhaar card. Return ONLY JSON: "
        '{"address": str|null (the full English address after "Address:", single line, no S/O or W/O prefix), '
        '"relative_name": str|null (name after S/O, D/O, W/O, C/O), "relation": "S/O"|"D/O"|"W/O"|"C/O"|null, '
        '"pincode": str|null, "aadhaar_number": "12 digits"|null}. Use null if not visible. Do not guess.'
    ),
    "ration_card": (
        "This is a photo of a Karnataka/Indian ration card. Return ONLY JSON: "
        '{"card_type": "BPL"|"APL"|"AAY"|null (Priority Household/PHH = BPL; Antyodaya = AAY), '
        '"head_of_family": str|null, "family_members": int|null (count of member names listed), '
        '"address": str|null, "district": str|null}. Use null if not visible.'
    ),
    "voter_id": (
        "This is an Indian voter ID (EPIC) card. Return ONLY JSON: "
        '{"name": str|null, "relative_name": str|null, "gender": "female"|"male"|"other"|null, "dob": "YYYY-MM-DD"|null, '
        '"age": int|null, "address": str|null}. Use null if not visible.'
    ),
    "bank_passbook": (
        "This is the first page of an Indian bank passbook. Return ONLY JSON: "
        '{"account_holder": str|null, "account_number": str|null, "ifsc": str|null, "bank_name": str|null, "address": str|null}. '
        "Use null if not visible."
    ),
}

KA_DISTRICTS = ["Bagalkote", "Ballari", "Belagavi", "Bengaluru Rural", "Bengaluru Urban", "Bidar", "Chamarajanagar",
                "Chikkaballapura", "Chikkamagaluru", "Chitradurga", "Dakshina Kannada", "Davanagere", "Dharwad", "Gadag",
                "Hassan", "Haveri", "Kalaburagi", "Kodagu", "Kolar", "Koppal", "Mandya", "Mysuru", "Raichur", "Ramanagara",
                "Shivamogga", "Tumakuru", "Udupi", "Uttara Kannada", "Vijayapura", "Yadgir", "Vijayanagara"]
ALIASES = {"bangalore": "Bengaluru Urban", "bengaluru": "Bengaluru Urban", "mysore": "Mysuru", "belgaum": "Belagavi",
           "mangalore": "Dakshina Kannada", "mangaluru": "Dakshina Kannada", "shimoga": "Shivamogga", "tumkur": "Tumakuru",
           "gulbarga": "Kalaburagi", "bellary": "Ballari", "bijapur": "Vijayapura", "hubli": "Dharwad", "hubballi": "Dharwad"}


class DocIn(BaseModel):
    image: str | None = None          # single photo (old clients)
    images: list[str] = []            # several photos of the SAME document (front, back, pages)
    doc_type: str = "aadhaar"


def _district(text):
    t = (text or "").lower()
    for d in KA_DISTRICTS:
        if d.lower() in t:
            return d
    for k, v in ALIASES.items():
        if k in t:
            return v
    return None


def _age(dob):
    try:
        y, m, d = map(int, dob.split("-"))
        today = date.today()
        return today.year - y - ((today.month, today.day) < (m, d))
    except Exception:
        return None


def _last4(num):
    digits = re.sub(r"\D", "", str(num or ""))
    return digits[-4:] if len(digits) >= 4 else None


def _clean_str(v):
    if v is None:
        return None
    s = re.sub(r"\s+", " ", str(v)).strip(" ,;")
    return s or None


def to_profile(doc_type, raw):
    f = {}
    if doc_type in ("aadhaar", "voter_id"):
        if _clean_str(raw.get("name")):
            f["name"] = _clean_str(raw["name"]).title() if raw["name"].isupper() else _clean_str(raw["name"])
        dob = raw.get("dob")
        if dob and re.fullmatch(r"\d{4}-\d{2}-\d{2}", str(dob)):
            if not raw.get("yob_only"):
                f["dob"] = dob
            a = _age(dob)
            if a is not None and 0 < a < 120:
                f["age"] = a
        elif isinstance(raw.get("age"), int):
            f["age"] = raw["age"]
        g = str(raw.get("gender") or "").lower()
        if g in ("female", "male", "other"):
            f["gender"] = g
    if doc_type in ("aadhaar", "aadhaar_back"):
        l4 = _last4(raw.get("aadhaar_number"))
        if l4:
            f["aadhaarLast4"] = l4
    if doc_type in ("aadhaar", "aadhaar_back") and _clean_str(raw.get("relative_name")) and raw.get("relation") in ("W/O", "D/O", "S/O", "C/O"):
        f["father_or_husband_name"] = _clean_str(raw["relative_name"])
    if doc_type == "ration_card":
        ct = str(raw.get("card_type") or "").upper()
        if ct in ("BPL", "APL", "AAY"):
            f["ration_card"] = ct
        if isinstance(raw.get("family_members"), int) and 0 < raw["family_members"] < 30:
            f["family_members"] = raw["family_members"]
    if doc_type == "bank_passbook":
        l4 = _last4(raw.get("account_number"))
        if l4:
            f["bank_account_last4"] = l4
    addr = _clean_str(raw.get("address"))
    if addr and doc_type in ("aadhaar", "aadhaar_back", "voter_id"):   # ration-card addresses are vague; keep Aadhaar's
        addr = re.sub(r"^(address|ವಿಳಾಸ)\s*[:\-]\s*", "", addr, flags=re.I)
        addr = re.sub(r"\b\d{4}\s?\d{4}\s?\d{4}\b", "", addr).strip(" ,")
        m = re.match(r"^\s*(S|D|W|C)\s*/\s*O\s*[:.\-]?\s*([^,]+),\s*(.*)$", addr, flags=re.I)
        if m:   # "W/O: Ramesh Kumar, 27, 4th Main..." -> relative name + clean address
            f.setdefault("father_or_husband_name", m.group(2).strip())
            addr = m.group(3).strip(" ,")
        f["address"] = addr
    dist = _district(addr or raw.get("district"))
    if dist:
        f["district"] = dist
    return f


@router.post("/doc/extract")
def extract(body: DocIn):
    dt = body.doc_type if body.doc_type in PROMPTS else "aadhaar"
    imgs = [i for i in ([body.image] if body.image else []) + list(body.images or []) if i][:4]
    if not imgs:
        raise HTTPException(400, "No image")
    b64s = [i.split(",", 1)[1] if i.startswith("data:") else i for i in imgs]
    if sum(len(b) for b in b64s) > 16_000_000:
        raise HTTPException(413, "Images too large")
    prompt = PROMPTS[dt]

    def ask_one(b64):
        payload = {
            "model": VISION_MODEL, "stream": False, "think": False, "format": "json",
            "options": {"temperature": 0, "num_ctx": 8192},   # big enough for one high-res photo + answer
            "messages": [{"role": "user", "content": prompt, "images": [b64]}],
        }
        r = httpx.post(f"{config.OLLAMA_URL}/api/chat", json=payload, timeout=180)
        r.raise_for_status()
        msg = r.json().get("message", {})
        # qwen3-vl + format=json: Ollama may put the JSON answer in "thinking" instead of "content"
        text = msg.get("content") or msg.get("thinking") or ""
        out = json.loads(extract_json_block(text))
        return out if isinstance(out, dict) else {}

    # Read EACH photo on its own (full attention per photo), then merge front/back results.
    results, failures = [], 0
    for b in b64s:
        try:
            results.append(ask_one(b))
        except httpx.HTTPError as e:
            raise HTTPException(503, f"Vision model unavailable: {type(e).__name__}")
        except Exception:
            failures += 1
    if not results:
        raise HTTPException(502, "Could not read the document clearly – please retake the photo")

    def has(v):
        return v not in (None, "", [], {}) and str(v).strip().lower() not in ("null", "none", "n/a")

    raw = {}
    # the photo that has a date of birth is the front: trust its name/dob/gender first
    results.sort(key=lambda r: 0 if has(r.get("dob")) else 1)
    for r in results:
        for k, v in r.items():
            if not has(v):
                continue
            if k == "address":   # keep the most complete address
                if len(str(v)) > len(str(raw.get("address") or "")):
                    raw["address"] = v
            elif not has(raw.get(k)):
                raw[k] = v
    return {"fields": to_profile(dt, raw), "engine": VISION_MODEL, "photos_read": len(results)}


class FaceIn(BaseModel):
    image: str


@router.post("/doc/face")
def face(body: FaceIn):
    """Locate the printed photo of the person on an ID card. Returns box as fractions (0..1) of width/height."""
    b64 = body.image.split(",", 1)[1] if body.image.startswith("data:") else body.image
    prompt = ('Find the photo of the person printed on this ID card. Return ONLY JSON {"found": bool, "box": [x1, y1, x2, y2]} '
              "with integer coordinates from 0 to 1000 relative to the image width and height, covering the whole printed photo. "
              'If there is no printed photo, return {"found": false, "box": null}.')
    payload = {"model": VISION_MODEL, "stream": False, "think": False, "format": "json",
               "options": {"temperature": 0, "num_ctx": 8192},
               "messages": [{"role": "user", "content": prompt, "images": [b64]}]}
    try:
        r = httpx.post(f"{config.OLLAMA_URL}/api/chat", json=payload, timeout=120)
        r.raise_for_status()
        msg = r.json().get("message", {})
        out = json.loads(extract_json_block(msg.get("content") or msg.get("thinking") or ""))
    except Exception as e:
        raise HTTPException(503, f"Could not find a photo: {type(e).__name__}")
    box = out.get("box") if isinstance(out, dict) else None
    if not (isinstance(box, list) and len(box) == 4 and all(isinstance(v, (int, float)) for v in box)):
        return {"found": False, "box": None}
    x1, y1, x2, y2 = [max(0.0, min(1.0, v / 1000)) for v in box]
    w, h = x2 - x1, y2 - y1
    plausible = 0.05 < w < 0.6 and 0.1 < h < 0.9 and 0.4 < (h / max(w, 1e-6)) < 3.5   # a portrait-ish photo, not the whole card
    return {"found": bool(plausible), "box": [x1, y1, x2, y2] if plausible else None}

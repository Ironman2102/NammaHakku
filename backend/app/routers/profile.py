"""POST /api/profile/extract  {text, field?, language_code?} -> {fields:{...partial Profile}}"""
import re
from typing import Optional

from fastapi import APIRouter, HTTPException
from fastapi.concurrency import run_in_threadpool
from pydantic import BaseModel

from ..services.llm import ask_json
from .voice import cached_translate

router = APIRouter()

ENUMS = {
    "gender": ["female", "male", "other"],
    "marital_status": ["married", "widow", "single", "divorced", "separated"],
    "ration_card": ["BPL", "APL", "AAY", "none"],
    "caste_category": ["SC", "ST", "OBC", "GM"],
    "family_pension_type": ["ordinary", "special"],
    "relation": ["self", "spouse", "son", "daughter", "father", "mother", "other"],
}
BOOLS = {"ex_serviceman_family", "is_student", "disability", "receiving_pension",
         "owns_business", "is_farmer", "spouse_died_in_service", "death_due_to_service"}
INTS = {"age", "family_members", "monthly_income", "annual_income"}
STRINGS = {"name", "district", "address", "occupation", "education_level",
           "father_or_husband_name", "dob"}
ALL_FIELDS = set(ENUMS) | BOOLS | INTS | STRINGS

SCHEMA_DOC = """Fields (include a field ONLY if the text clearly states it):
- name: string
- age: integer years
- dob: "YYYY-MM-DD"
- gender: one of "female","male","other" (a widow/wife/mother is female)
- marital_status: one of "married","widow","single","divorced","separated" (widower -> "widow")
- ex_serviceman_family: true/false (true if the person OR their husband/wife/father served in the army/navy/air force/military, e.g. "widow of an army soldier" -> true)
- monthly_income: integer rupees per month (family income)
- annual_income: integer rupees per year (only if stated yearly)
- family_members: integer number of people in family
- ration_card: one of "BPL","APL","AAY" (yellow/Antyodaya card -> "AAY", BPL card -> "BPL")
- occupation: short string
- is_student: true/false
- education_level: short string
- caste_category: one of "SC","ST","OBC","GM" (general -> "GM")
- disability: true/false
- receiving_pension: true/false (currently receiving any pension)
- district: string (Karnataka district)
- father_or_husband_name: string"""

SYSTEM = ("You extract structured facts for an Indian welfare-scheme eligibility profile. "
          "Output a single JSON object only. Never guess: omit anything not stated. "
          "Numbers must be plain numbers (\"about eight thousand\" -> 8000, \"1.2 lakh\" -> 120000).")

YES = {"yes", "y", "yeah", "yep", "haan", "han", "ha", "haa", "ji", "sure", "correct", "true",
       "ಹೌದು", "ಹೌದ", "ಹೂಂ", "ಹೂ", "houdu", "haudu", "howdu", "how do", "hoon", "hu", "ಇದೆ", "ಇದ್ದಾರೆ", "ಹೌದು.", "हाँ", "हां", "हा", "जी", "जी हाँ", "है"}
NO = {"no", "n", "nope", "nahi", "nahin", "na", "false", "illa", "illaa", "ella", "ಇಲ್ಲ", "ಇಲ್ಲಾ", "ಇಲ್ಲಿ", "not", "no no", "ಬೇಡ",
      "नहीं", "नही", "ना", "नहीं है"}


class ExtractReq(BaseModel):
    text: str
    field: Optional[str] = None
    language_code: Optional[str] = None


def _to_int(v):
    if isinstance(v, bool) or v is None:
        return None
    if isinstance(v, (int, float)):
        return int(round(v))
    s = str(v).lower().replace(",", "").replace("₹", "").replace("rs", "").strip()
    m = re.search(r"(\d+(?:\.\d+)?)\s*(lakh|lac|k|thousand)?", s)
    if not m:
        return None
    n = float(m.group(1))
    mult = {"lakh": 100000, "lac": 100000, "k": 1000, "thousand": 1000}.get(m.group(2) or "", 1)
    return int(round(n * mult))


def _to_bool(v):
    if isinstance(v, bool):
        return v
    if isinstance(v, (int, float)):
        return bool(v)
    s = str(v).strip().lower()
    if s in ("true", "yes", "y", "1"):
        return True
    if s in ("false", "no", "n", "0"):
        return False
    return None


def clean_fields(raw: dict) -> dict:
    out = {}
    for k, v in (raw or {}).items():
        if k not in ALL_FIELDS or v is None or v == "":
            continue
        if k in BOOLS:
            b = _to_bool(v)
            if b is not None:
                out[k] = b
        elif k in INTS:
            n = _to_int(v)
            if n is not None and n >= 0:
                out[k] = n
        elif k in ENUMS:
            s = str(v).strip()
            opts = ENUMS[k]
            hit = next((o for o in opts if o.lower() == s.lower()), None)
            if hit is None and k == "marital_status" and s.lower() in ("widowed", "widower"):
                hit = "widow"
            if hit is None and k == "caste_category" and s.lower() in ("general", "gen"):
                hit = "GM"
            if hit:
                out[k] = hit
        elif k == "dob":
            if re.fullmatch(r"\d{4}-\d{2}-\d{2}", str(v).strip()):
                out[k] = str(v).strip()
        else:
            if isinstance(v, (str, int, float)):
                out[k] = str(v).strip()
    if "age" in out and not (0 < out["age"] < 120):
        out.pop("age")
    return out


def _yes_no(text: str):
    s = re.sub(r"[.!?,।]+", " ", text.strip().lower()).strip()
    if s in YES:
        return True
    if s in NO:
        return False
    words = s.split()
    if words and len(words) <= 3:
        if words[0] in YES and not any(w in NO for w in words):
            return True
        if words[0] in NO:
            return False
    return None


def _is_english(text: str, lang: Optional[str]) -> bool:
    if lang and not lang.lower().startswith("en"):
        # still treat pure-ASCII text as English (romanised input / English answer)
        return all(ord(c) < 128 for c in text)
    return all(ord(c) < 0x0900 for c in text)


@router.post("/profile/extract")
async def extract(req: ExtractReq):
    text = (req.text or "").strip()
    if not text:
        raise HTTPException(400, "text is required")
    field = req.field if req.field in ALL_FIELDS else None

    # cheap rule-based pass (no LLM / Sarvam credits)
    if field in BOOLS:
        yn = _yes_no(text)
        if yn is not None:
            return {"fields": {field: yn}}
    if field in INTS and re.fullmatch(r"[\d,\s.₹]+(k|lakh)?", text.lower()):
        n = _to_int(text)
        if n is not None:
            return {"fields": {field: n}}
    if field in ENUMS:
        for o in ENUMS[field]:
            if text.lower().strip(" .") == o.lower():
                return {"fields": {field: o}}

    en = text
    if not _is_english(text, req.language_code):
        src = req.language_code if req.language_code and not req.language_code.startswith("en") else "auto"
        try:
            en = await cached_translate(text, src, "en-IN")
        except Exception as e:
            raise HTTPException(502, f"Translation to English failed: {e}")
        if field in BOOLS:
            yn = _yes_no(en)
            if yn is not None:
                return {"fields": {field: yn}}

    if field:
        if field in BOOLS:
            hint = "true or false"
        elif field in INTS:
            hint = "an integer"
        elif field in ENUMS:
            hint = "one of " + ", ".join(f'"{o}"' for o in ENUMS[field])
        else:
            hint = "a short string"
        prompt = (f"The person was asked about their '{field}'. Their answer: \"{en}\"\n"
                  f"Return JSON {{\"{field}\": <value>}} where value is {hint}. "
                  f"If the answer is yes/no to a question about {field}, use true/false. "
                  f"If the answer does not give the value, return {{}}.\n"
                  f"Other fields may be added only if clearly stated.\n\n{SCHEMA_DOC}")
    else:
        prompt = f"Text: \"{en}\"\n\nExtract the profile as JSON.\n\n{SCHEMA_DOC}"

    try:
        raw = await run_in_threadpool(ask_json, prompt, SYSTEM)
    except Exception as e:
        raise HTTPException(502, f"LLM failed: {e}")
    fields = clean_fields(raw)
    return {"fields": fields}

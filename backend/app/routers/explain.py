"""POST /api/explain {scheme_name, met:[str], language_code} -> {text_en, text}"""
import re
from typing import List

from fastapi import APIRouter, HTTPException
from fastapi.concurrency import run_in_threadpool
from pydantic import BaseModel

from ..services.llm import ask
from .voice import cached_translate

router = APIRouter()
_CACHE: dict = {}

SYSTEM = ("You write for a low-literacy citizen in Karnataka. Use very simple, warm English. "
          "Write exactly ONE short sentence (max 30 words), addressed to 'you'. "
          "Never write the scheme's name; call it 'this scheme'. No quotes, no lists, no emojis.")


class ExplainReq(BaseModel):
    scheme_name: str = ""
    met: List[str] = []
    language_code: str = "kn-IN"


def _fallback(met):
    if not met:
        return "You may qualify for this scheme based on what you told us."
    return "You may qualify for this scheme because " + ", ".join(m.lower() for m in met) + "."


@router.post("/explain")
async def explain(req: ExplainReq):
    met = [m.strip() for m in req.met if m and m.strip()]
    key_en = (req.scheme_name, tuple(met))
    text_en = _CACHE.get(key_en)
    if text_en is None:
        prompt = (f"Scheme (do NOT mention its name): {req.scheme_name}\n"
                  f"Conditions this person meets: {'; '.join(met) or 'none listed'}\n"
                  "Write one warm sentence telling them why they qualify for this scheme.")
        try:
            text_en = await run_in_threadpool(ask, prompt, SYSTEM, False, 60)
        except Exception:
            text_en = ""
        text_en = re.sub(r"\s+", " ", (text_en or "").strip().strip('"').strip())
        if req.scheme_name and req.scheme_name.lower() in text_en.lower():
            text_en = re.sub(re.escape(req.scheme_name), "this scheme", text_en, flags=re.I)
        if not text_en:
            text_en = _fallback(met)
        _CACHE[key_en] = text_en
    lang = req.language_code or "en-IN"
    try:
        text = await cached_translate(text_en, "en-IN", lang) if not lang.startswith("en") else text_en
    except Exception as e:
        raise HTTPException(502, f"Translation failed: {e}")
    return {"text_en": text_en, "text": text}

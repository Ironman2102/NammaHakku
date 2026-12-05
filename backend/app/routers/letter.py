"""POST /api/letter {text (redacted), language_code}
-> {en:{says,todo,deadline}, local:{says,todo,deadline}}"""
import asyncio

from fastapi import APIRouter, HTTPException
from fastapi.concurrency import run_in_threadpool
from pydantic import BaseModel

from ..services.llm import ask_json
from .voice import cached_translate

router = APIRouter()

SYSTEM = ("You explain official government letters to a citizen who cannot read well. "
          "Use very simple English words and short sentences. Output a JSON object only.")

PROMPT = """Letter (personal details replaced with placeholders like [NAME]):
\"\"\"{text}\"\"\"

Return JSON with exactly these keys:
- "says": 1-2 short sentences: what this letter is about / what it says.
- "todo": 1-2 short sentences: what the person must do next (which document, where to go).
- "deadline": the last date to act, written like "20 December 2026", or null if no date is given.
"""


class LetterReq(BaseModel):
    text: str
    language_code: str = "kn-IN"


def _s(v):
    if v is None:
        return None
    if isinstance(v, list):
        v = " ".join(str(x) for x in v)
    v = str(v).strip()
    return None if v.lower() in ("", "null", "none", "n/a") else v


@router.post("/letter")
async def letter(req: LetterReq):
    text = (req.text or "").strip()
    if not text:
        raise HTTPException(400, "text is required")
    try:
        raw = await run_in_threadpool(ask_json, PROMPT.format(text=text[:6000]), SYSTEM)
    except Exception as e:
        raise HTTPException(502, f"LLM failed: {e}")
    en = {"says": _s(raw.get("says")) or "", "todo": _s(raw.get("todo")) or "",
          "deadline": _s(raw.get("deadline"))}
    lang = req.language_code or "en-IN"
    if lang.startswith("en"):
        return {"en": en, "local": dict(en)}

    async def tr(v):
        return await cached_translate(v, "en-IN", lang) if v else v

    try:
        says, todo, deadline = await asyncio.gather(tr(en["says"]), tr(en["todo"]), tr(en["deadline"]))
    except Exception as e:
        raise HTTPException(502, f"Translation failed: {e}")
    return {"en": en, "local": {"says": says, "todo": todo, "deadline": deadline}}

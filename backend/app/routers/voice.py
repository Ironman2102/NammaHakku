import base64
from typing import Optional

from fastapi import APIRouter, File, Form, HTTPException, UploadFile
from fastapi.concurrency import run_in_threadpool
from pydantic import BaseModel

from ..services import sarvam

router = APIRouter()

_TTS_CACHE: dict = {}
_TR_CACHE: dict = {}


class TtsReq(BaseModel):
    text: str
    language_code: str = "kn-IN"


class TranslateReq(BaseModel):
    text: str
    source: str = "en-IN"
    target: str = "kn-IN"


@router.post("/stt")
async def stt(audio: UploadFile = File(...), language_code: Optional[str] = Form(None)):
    data = await audio.read()
    if not data:
        raise HTTPException(400, "Empty audio upload")
    lang = language_code or None
    if lang in ("", "auto", "unknown"):
        lang = None
    try:
        text, code = await run_in_threadpool(sarvam.stt, data, audio.filename or "audio.webm", lang)
    except Exception as e:
        raise HTTPException(502, f"Speech-to-text failed: {e}")
    return {"text": text, "language_code": code}


@router.post("/tts")
async def tts(req: TtsReq):
    text = (req.text or "").strip()
    if not text:
        raise HTTPException(400, "text is required")
    key = (text, req.language_code)
    if key not in _TTS_CACHE:
        try:
            wav = await run_in_threadpool(sarvam.tts, text, req.language_code)
        except Exception as e:
            raise HTTPException(502, f"Text-to-speech failed: {e}")
        _TTS_CACHE[key] = base64.b64encode(wav).decode("ascii")
    return {"audio_base64": _TTS_CACHE[key], "mime": "audio/wav"}


async def cached_translate(text: str, source: str, target: str) -> str:
    if not text or source == target:
        return text or ""
    key = (text, source, target)
    if key not in _TR_CACHE:
        _TR_CACHE[key] = await run_in_threadpool(sarvam.translate, text, source, target)
    return _TR_CACHE[key]


@router.post("/translate")
async def translate(req: TranslateReq):
    try:
        out = await cached_translate(req.text, req.source, req.target)
    except Exception as e:
        raise HTTPException(502, f"Translation failed: {e}")
    return {"text": out}

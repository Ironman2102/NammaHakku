"""Sarvam AI helpers: translate, tts, stt (and ffmpeg conversion fallback).

    from app.services.sarvam import translate, tts, stt
"""
import base64
import io
import json
import logging
import re
import subprocess
import tempfile
import os
import wave

import httpx

from . import config

log = logging.getLogger("nammahakku.sarvam")


class SarvamError(RuntimeError):
    pass


def _headers(json_body=True):
    if not config.SARVAM_API_KEY:
        raise SarvamError("SARVAM_API_KEY is not configured in backend/.env")
    h = {"api-subscription-key": config.SARVAM_API_KEY}
    if json_body:
        h["Content-Type"] = "application/json; charset=utf-8"
    return h


def _post_json(path: str, body: dict, timeout: float = 60) -> dict:
    r = httpx.post(
        f"{config.SARVAM_BASE}{path}",
        content=json.dumps(body, ensure_ascii=False).encode("utf-8"),
        headers=_headers(),
        timeout=timeout,
    )
    if r.status_code >= 400:
        raise SarvamError(f"Sarvam {path} failed ({r.status_code}): {r.text[:300]}")
    return r.json()


def _split(text: str, limit: int) -> list:
    """Split text into chunks <= limit, preferring sentence boundaries."""
    text = text.strip()
    if len(text) <= limit:
        return [text] if text else []
    parts = re.split(r"(?<=[.!?।\n])\s+", text)
    chunks, cur = [], ""
    for p in parts:
        while len(p) > limit:  # very long sentence: hard split on spaces
            cut = p.rfind(" ", 0, limit)
            cut = cut if cut > 0 else limit
            if cur:
                chunks.append(cur)
                cur = ""
            chunks.append(p[:cut].strip())
            p = p[cut:].strip()
        if not cur:
            cur = p
        elif len(cur) + 1 + len(p) <= limit:
            cur = cur + " " + p
        else:
            chunks.append(cur)
            cur = p
    if cur:
        chunks.append(cur)
    return [c for c in chunks if c]


# ---------------- translate ----------------
def translate(text: str, source: str = "en-IN", target: str = "kn-IN") -> str:
    if not text or not text.strip():
        return text or ""
    source = source or "auto"
    if source == target:
        return text
    out = []
    for chunk in _split(text, 900):
        data = _post_json("/translate", {
            "input": chunk,
            "source_language_code": source,
            "target_language_code": target,
            "model": config.TRANSLATE_MODEL,
        })
        out.append(data.get("translated_text", ""))
    return " ".join(o for o in out if o).strip()


# ---------------- text to speech ----------------
def _concat_wavs(wavs: list) -> bytes:
    if len(wavs) == 1:
        return wavs[0]
    params, frames = None, []
    for w in wavs:
        with wave.open(io.BytesIO(w), "rb") as wf:
            if params is None:
                params = wf.getparams()
            frames.append(wf.readframes(wf.getnframes()))
    buf = io.BytesIO()
    with wave.open(buf, "wb") as out:
        out.setnchannels(params.nchannels)
        out.setsampwidth(params.sampwidth)
        out.setframerate(params.framerate)
        for f in frames:
            out.writeframes(f)
    return buf.getvalue()


def tts(text: str, language_code: str = "kn-IN", max_chunks: int = 6) -> bytes:
    """Return WAV bytes for text. Long text is chunked (<=450 chars) and joined."""
    if not text or not text.strip():
        raise SarvamError("tts: empty text")
    chunks = _split(text, 450)[:max_chunks]
    wavs = []
    for chunk in chunks:
        body = {
            "text": chunk,
            "target_language_code": language_code,
            "language_code": language_code,
            "model": config.TTS_MODEL,
        }
        if config.TTS_SPEAKER:
            body["speaker"] = config.TTS_SPEAKER
        data = _post_json("/text-to-speech", body, timeout=90)
        audios = data.get("audios") or []
        if not audios:
            raise SarvamError("tts: Sarvam returned no audio")
        wavs.append(b"".join(base64.b64decode(a) for a in audios[:1]))
    return _concat_wavs(wavs)


# ---------------- speech to text ----------------
def to_wav16k(audio_bytes: bytes, suffix: str = ".webm") -> bytes:
    """Convert any audio to 16 kHz mono WAV via ffmpeg."""
    with tempfile.TemporaryDirectory() as d:
        src = os.path.join(d, "in" + (suffix or ".bin"))
        dst = os.path.join(d, "out.wav")
        with open(src, "wb") as f:
            f.write(audio_bytes)
        p = subprocess.run(
            ["ffmpeg", "-y", "-loglevel", "error", "-i", src, "-ac", "1", "-ar", "16000", dst],
            capture_output=True, timeout=60,
        )
        if p.returncode != 0 or not os.path.exists(dst):
            raise SarvamError("ffmpeg conversion failed: " + p.stderr.decode("utf-8", "ignore")[:200])
        with open(dst, "rb") as f:
            return f.read()


_MIME = {".wav": "audio/wav", ".webm": "audio/webm", ".ogg": "audio/ogg", ".mp3": "audio/mpeg",
         ".m4a": "audio/mp4", ".mp4": "audio/mp4", ".flac": "audio/flac", ".opus": "audio/ogg"}


def _stt_call(audio_bytes, filename, mime, language_code):
    data = {"language_code": language_code or "unknown"}
    r = httpx.post(
        f"{config.SARVAM_BASE}/speech-to-text",
        headers=_headers(json_body=False),
        files={"file": (filename, audio_bytes, mime)},
        data=data,
        timeout=90,
    )
    return r


def stt(audio_bytes: bytes, filename: str = "audio.webm", language_code: str | None = None):
    """Transcribe audio -> (text, language_code). webm/ogg are converted to 16k wav
    with ffmpeg (robust: MediaRecorder webm often lacks duration headers)."""
    if not audio_bytes:
        raise SarvamError("stt: empty audio")
    filename = filename or "audio.webm"
    ext = os.path.splitext(filename)[1].lower() or ".webm"
    if ext != ".wav":
        try:
            audio_bytes = to_wav16k(audio_bytes, ext)
            filename, ext = "audio.wav", ".wav"
        except Exception as e:
            log.warning("ffmpeg conversion failed, sending original: %s", e)
    r = _stt_call(audio_bytes, filename, _MIME.get(ext, "application/octet-stream"), language_code)
    if r.status_code >= 400:
        raise SarvamError(f"Sarvam speech-to-text failed ({r.status_code}): {r.text[:300]}")
    j = r.json()
    return (j.get("transcript") or "").strip(), (j.get("language_code") or language_code or "")

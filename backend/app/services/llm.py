"""LLM access: local Ollama (qwen3:8b) first, Sarvam sarvam-105b as fallback.

Usage (also for A7):
    from app.services.llm import ask, ask_json
    ask(prompt, system='', json_mode=False) -> str
    ask_json(prompt, system='') -> dict
"""
import json
import logging
import re

import httpx

from . import config

log = logging.getLogger("nammahakku.llm")

_THINK_RE = re.compile(r"<think>.*?</think>", re.S | re.I)


def _clean(text: str) -> str:
    text = _THINK_RE.sub("", text or "")
    # unterminated think block
    if "<think>" in text.lower():
        text = re.split(r"(?i)<think>", text)[0]
    return text.strip()


def extract_json_block(text: str) -> str:
    """Return the first balanced {...} block in text (or text itself)."""
    text = _clean(text)
    text = re.sub(r"^```(?:json)?\s*|\s*```$", "", text.strip())
    start = text.find("{")
    if start < 0:
        return text
    depth, in_str, esc = 0, False, False
    for i in range(start, len(text)):
        c = text[i]
        if in_str:
            if esc:
                esc = False
            elif c == "\\":
                esc = True
            elif c == '"':
                in_str = False
            continue
        if c == '"':
            in_str = True
        elif c == "{":
            depth += 1
        elif c == "}":
            depth -= 1
            if depth == 0:
                return text[start:i + 1]
    return text[start:]


def ollama_up(timeout: float = 2.0) -> bool:
    try:
        r = httpx.get(f"{config.OLLAMA_URL}/api/tags", timeout=timeout)
        return r.status_code == 200
    except Exception:
        return False


def _messages(prompt: str, system: str):
    msgs = []
    if system:
        msgs.append({"role": "system", "content": system})
    msgs.append({"role": "user", "content": prompt})
    return msgs


def _ask_ollama(prompt, system, json_mode, timeout):
    body = {
        "model": config.OLLAMA_MODEL,
        "messages": _messages(prompt, system),
        "stream": False,
        "think": False,
        "options": {"temperature": 0.2},
    }
    if json_mode:
        body["format"] = "json"
    r = httpx.post(f"{config.OLLAMA_URL}/api/chat", json=body, timeout=timeout)
    r.raise_for_status()
    return _clean(r.json().get("message", {}).get("content", ""))


def _ask_sarvam(prompt, system, json_mode, timeout):
    if not config.SARVAM_API_KEY:
        raise RuntimeError("Ollama unavailable and SARVAM_API_KEY not set")
    sys_msg = system or ""
    if json_mode:
        sys_msg = (sys_msg + "\nRespond with a single valid JSON object only.").strip()
    body = {
        "model": "sarvam-105b",
        "messages": _messages(prompt, sys_msg),
        "temperature": 0.2,
    }
    r = httpx.post(
        f"{config.SARVAM_BASE}/v1/chat/completions",
        content=json.dumps(body, ensure_ascii=False).encode("utf-8"),
        headers={"api-subscription-key": config.SARVAM_API_KEY,
                 "Content-Type": "application/json; charset=utf-8"},
        timeout=timeout,
    )
    if r.status_code >= 400:
        raise RuntimeError(f"Sarvam chat error {r.status_code}: {r.text[:300]}")
    msg = r.json()["choices"][0]["message"]
    out = _clean(msg.get("content") or "")
    return extract_json_block(out) if json_mode else out


def ask(prompt: str, system: str = "", json_mode: bool = False, timeout: float = 120) -> str:
    try:
        return _ask_ollama(prompt, system, json_mode, timeout)
    except Exception as e:  # unreachable / model error -> fallback
        log.warning("Ollama failed (%s); falling back to Sarvam sarvam-105b", type(e).__name__)
        return _ask_sarvam(prompt, system, json_mode, timeout)


def ask_json(prompt: str, system: str = "", timeout: float = 120) -> dict:
    last = ""
    for attempt in range(2):
        p = prompt if attempt == 0 else prompt + "\n\nReturn ONLY a valid JSON object, no other text."
        last = ask(p, system=system, json_mode=True, timeout=timeout)
        try:
            data = json.loads(extract_json_block(last))
            if isinstance(data, dict):
                return data
        except Exception:
            pass
    log.warning("LLM JSON parse failed twice")
    return {}

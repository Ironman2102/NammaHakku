# NammaHakku backend (FastAPI)

## Setup
```
cd backend
pip install -r requirements.txt
# backend/.env  (never commit)
SARVAM_API_KEY=...
# optional: OLLAMA_URL=http://127.0.0.1:11434  OLLAMA_MODEL=qwen3:8b
#           SARVAM_TTS_MODEL=bulbul:v3  SARVAM_TTS_SPEAKER=priya  SARVAM_TRANSLATE_MODEL=mayura:v1
```
Local LLM: install Ollama, `ollama pull qwen3:8b`, keep `ollama serve` running (port 11434).
If Ollama is down, LLM calls fall back to Sarvam `sarvam-105b`. `ffmpeg` must be on PATH (STT converts browser webm/ogg to 16 kHz mono wav).

## Run
```
cd backend
python -m uvicorn app.main:app --port 8000
```
Vite proxies `/api` to port 8000.

## Endpoints (prefix /api)
| Method | Path | Body | Response |
|---|---|---|---|
| GET | /health | - | `{ok, ollama, sarvam_key}` |
| POST | /stt | multipart `audio`, form `language_code?` | `{text, language_code}` |
| POST | /tts | `{text, language_code}` | `{audio_base64, mime:"audio/wav"}` (memory-cached) |
| POST | /translate | `{text, source, target}` | `{text}` (memory-cached) |
| POST | /profile/extract | `{text, field?, language_code?}` | `{fields:{...}}` |
| POST | /explain | `{scheme_name, met:[str], language_code}` | `{text_en, text}` |
| POST | /letter | `{text, language_code}` | `{en:{says,todo,deadline}, local:{...}}` |
| POST | /rti/draft | see CONTRACT.md (A7) | |

Python helpers: `from app.services.llm import ask, ask_json`; `from app.services.sarvam import translate, tts, stt`.
Errors are returned as HTTP 4xx/5xx with `{detail}`.

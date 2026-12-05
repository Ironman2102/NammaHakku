"""NammaHakku FastAPI app. Run: cd backend && python -m uvicorn app.main:app --port 8000"""
import logging

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

from .services import config
from .services.llm import ollama_up
from .routers import voice, profile, explain, letter, doc

logging.basicConfig(level=logging.INFO)
log = logging.getLogger("nammahakku")

try:
    # fastapi>=0.165 native OpenTelemetry crashes with the installed opentelemetry-api; disable it
    app = FastAPI(title="NammaHakku API", telemetry={"tracing": False, "metrics": False, "logs": False})
except TypeError:  # older fastapi without the telemetry kwarg
    app = FastAPI(title="NammaHakku API")
app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=False,
    allow_methods=["*"],
    allow_headers=["*"],
)

for r in (voice, profile, explain, letter, doc):
    app.include_router(r.router, prefix="/api")

try:
    from .routers import rti  # written by A7
    app.include_router(rti.router, prefix="/api")
except Exception as e:  # missing or broken file must never break startup
    log.warning("RTI router not loaded: %s", e)


@app.get("/api/health")
def health():
    return {"ok": True, "ollama": ollama_up(2.0), "sarvam_key": bool(config.SARVAM_API_KEY)}

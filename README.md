# The-Merge-Conflicts – NammaHakku (ನಮ್ಮ ಹಕ್ಕು)

**3xRV Hackathon 2026 – Citizen-First Bengaluru.** Team *The Merge Conflicts*: Chalasani Chandra Sriyanth, Koushaik Sannapaneni.

> Your rights, in your language, in your pocket.

NammaHakku is a Kannada-first web app that tells a citizen which Karnataka government benefits they are owed, why, what documents they are missing, and helps them claim them – and when a benefit stops, drafts an RTI application by voice.

## What it does
1. **Snap & fill** – photograph Aadhaar + ration card; text is read **on the phone** (OCR), Aadhaar is kept as last 4 digits only.
2. **Smart questions** – 5–7 questions (tap or speak in Kannada), each chosen by what still changes the result.
3. **Scheme matching** – rules over curated Seva Sindhu services; 🟢 Likely / 🟡 Possible / ⚪ Check at office, with "why you qualify" read aloud.
4. **Unclaimed money counter** – ₹ per year from *Likely* benefits only, every amount with a source.
5. **Ready-to-Apply pack** – document checklist with gaps, copy-ready form details, downloadable documents, Seva Sindhu login guide (citizen submits herself).
6. **Voice → RTI** – speak the problem, get a proper RTI under Section 6(1), RTI Act 2005, routed to the right PIO (state or central, e.g. defence pensions), BPL = no fee; 8 guided, spoken Kannada screens for sending it (illiterate-friendly).
7. **Tracker, life events, family profiles, letter explainer.**
8. **Privacy by design** – profile and documents stay in the phone's browser storage; names/Aadhaar/phone are replaced with placeholders before any AI call; the LLM runs locally.

## Architecture
```
frontend/  React 19 + Vite (PWA, HTTPS dev server)  – screens, matching engine, OCR (tesseract.js), local storage
backend/   FastAPI                                  – AI routes: speech, translation, profile extraction, explanations, RTI drafting
LLM        Qwen3 8B running locally via Ollama      – English reasoning/JSON (never writes Kannada)
Sarvam AI  speech-to-text, text-to-speech, translation (Kannada/Hindi), sarvam-105b as fallback LLM
```
See `CONTRACT.md` for the full API and data contract.

## Run it
Prerequisites: Node 20+, Python 3.11+, ffmpeg, [Ollama](https://ollama.com) with `ollama pull qwen3:8b`, a Sarvam API key.

```bash
# backend
cd backend
pip install -r requirements.txt
echo SARVAM_API_KEY=your_key > .env          # never commit this file
python -m uvicorn app.main:app --port 8000

# frontend (new terminal)
cd frontend
npm install
npx vite --port 5173                          # open https://localhost:5173 (phones: https://<laptop-ip>:5173)
```
Demo tip: on the document wallet tap **"Use sample documents (demo)"** – clearly-marked fake sample documents for persona *Lakshmi Devi*.

## Data
- `backend/data/sevasindhu_services.json` – public Seva Sindhu service catalogue (1,624 services) from `https://sevasindhu.karnataka.gov.in/api/Service/`.
- `frontend/public/data/schemes.json` – 19 curated schemes (exact official names, hand-written rules, sourced amounts; unverified amounts shown as "check official page"). Rebuild: `python backend/scripts/build_schemes.py`.

## Disclosure (as required by the hackathon rules)
- **Public data/APIs:** Seva Sindhu public service catalogue API (Govt. of Karnataka).
- **AI APIs:** Sarvam AI (speech-to-text, text-to-speech, translation, `sarvam-105b` fallback).
- **Pre-trained models:** Qwen3 8B (Alibaba, open weights) via Ollama; Tesseract OCR (tesseract.js).
- **Open-source libraries:** React, Vite, react-router, FastAPI, Uvicorn, httpx, python-dotenv, Pillow, Playwright (testing).
- **AI coding tools:** Claude Code (Anthropic) was used to help write and test code during the hackathon.
- All development was done during the hackathon hours on 5 Dec 2026.

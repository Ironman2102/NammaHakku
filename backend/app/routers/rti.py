"""A7 - RTI draft endpoint.

POST /api/rti/draft  {complaint, language_code, bpl, facts}
 -> {category, department, pio_hint, pio_address_lines, is_central, months, letter_en, summary_en,
     summary, letter_local, fee_text_en, fee_text}

Privacy: the complaint arrives already redacted ([NAME] [ADDRESS] [AADHAAR] [PHONE]).
Qwen only works in English; Kannada/Hindi come from Sarvam translate (or fixed hand-written strings).
The letter itself is assembled here from a fixed legal template; Qwen supplies classification,
a subject line and the 4 numbered questions (JSON), so format/placeholders are always correct.
"""
from __future__ import annotations

import asyncio
import json
import os
import re
import urllib.request
from datetime import date
from pathlib import Path

from fastapi import APIRouter, HTTPException
from pydantic import BaseModel

router = APIRouter()

# ---------------------------------------------------------------- helpers (prefer A1's services)
try:  # pragma: no cover - depends on A1
    from app.services.llm import ask as _ask
except Exception:  # noqa: BLE001
    _ask = None
try:  # pragma: no cover
    from app.services.llm import ask_json as _ask_json
except Exception:  # noqa: BLE001
    _ask_json = None
try:  # pragma: no cover
    from app.services.sarvam import translate as _translate
except Exception:  # noqa: BLE001
    _translate = None

_ENV = Path(__file__).resolve().parents[2] / ".env"


def _key() -> str:
    k = os.environ.get("SARVAM_API_KEY")
    if not k and _ENV.exists():
        for line in _ENV.read_text(encoding="utf-8").splitlines():
            if line.strip().startswith("SARVAM_API_KEY="):
                k = line.split("=", 1)[1].strip().strip('"').strip("'")
    return k or ""


def _ollama(prompt: str, system: str = "", json_mode: bool = False) -> str:
    body = {"model": "qwen3:8b", "stream": False, "think": False,
            "messages": [{"role": "system", "content": system}, {"role": "user", "content": prompt}],
            "options": {"temperature": 0.2}}
    if json_mode:
        body["format"] = "json"
    req = urllib.request.Request("http://127.0.0.1:11434/api/chat", json.dumps(body).encode(),
                                 {"Content-Type": "application/json"})
    return json.load(urllib.request.urlopen(req, timeout=150))["message"]["content"]


def _sarvam_translate(text: str, src: str, tgt: str) -> str:
    body = {"input": text, "source_language_code": src, "target_language_code": tgt}
    req = urllib.request.Request("https://api.sarvam.ai/translate", json.dumps(body, ensure_ascii=False).encode("utf-8"),
                                 {"api-subscription-key": _key(), "Content-Type": "application/json; charset=utf-8"})
    return json.load(urllib.request.urlopen(req, timeout=60))["translated_text"]


def _parse_json(raw: str) -> dict:
    raw = (raw or "").strip()
    raw = re.sub(r"^```(?:json)?|```$", "", raw, flags=re.M).strip()
    try:
        return json.loads(raw)
    except Exception:  # noqa: BLE001
        m = re.search(r"\{.*\}", raw, re.S)
        if m:
            return json.loads(m.group(0))
        raise


def llm_json(prompt: str, system: str) -> dict:
    if _ask_json is not None:
        try:
            out = _ask_json(prompt, system=system)
            if isinstance(out, dict):
                return out
            return _parse_json(str(out))
        except TypeError:
            pass
    if _ask is not None:
        return _parse_json(_ask(prompt, system=system, json_mode=True))
    return _parse_json(_ollama(prompt, system, json_mode=True))


def tr(text: str, src: str, tgt: str) -> str:
    if not text.strip() or src == tgt:
        return text
    if _translate is not None:
        try:
            out = _translate(text, src, tgt)
        except TypeError:
            out = _translate(text=text, source=src, target=tgt)
        return out.get("text", "") if isinstance(out, dict) else str(out)
    return _sarvam_translate(text, src, tgt)


def tr_long(text: str, src: str, tgt: str, limit: int = 900) -> str:
    """Translate paragraph-grouped chunks (Sarvam input limit ~1000 chars)."""
    paras = text.split("\n\n")
    chunks, cur = [], ""
    for p in paras:
        if cur and len(cur) + len(p) + 2 > limit:
            chunks.append(cur)
            cur = p
        else:
            cur = f"{cur}\n\n{p}" if cur else p
    if cur:
        chunks.append(cur)
    return "\n\n".join(tr(c, src, tgt) for c in chunks)


# ---------------------------------------------------------------- domain knowledge
CATEGORIES = ["pension_delay", "pension_stopped", "ration", "certificate_delay", "scholarship", "other"]

DEFAULT_PIO = {
    "pension_delay": ("Directorate of Social Security and Pensions", "Public Information Officer, Directorate of Social Security and Pensions, Bengaluru"),
    "pension_stopped": ("Directorate of Social Security and Pensions", "Public Information Officer, Directorate of Social Security and Pensions, Bengaluru"),
    "ration": ("Department of Food, Civil Supplies and Consumer Affairs", "Public Information Officer, Department of Food, Civil Supplies and Consumer Affairs, Bengaluru"),
    "certificate_delay": ("Revenue Department (Office of the Tahsildar)", "Public Information Officer, Office of the Tahsildar, Revenue Department, Bengaluru"),
    "scholarship": ("Department of Social Welfare", "Public Information Officer, Department of Social Welfare, Bengaluru"),
    "other": ("Concerned Department, Government of Karnataka", "Public Information Officer, Concerned Department, Government of Karnataka, Bengaluru"),
}
DEFENCE_PIO = ("Principal Controller of Defence Accounts (Pensions)",
               "Central Public Information Officer, Office of the Principal Controller of Defence Accounts (Pensions), Prayagraj")

SPOKEN_DEPT = {
    "pension_delay": "the pension department", "pension_stopped": "the pension department",
    "ration": "the food and civil supplies department", "certificate_delay": "the Tahsildar's office",
    "scholarship": "the social welfare department", "other": "the department",
}

FALLBACK_Q = {
    "pension": [
        "The date-wise details of pension payments credited to me during the last {m} months, and the dates on which payment was stopped or delayed.",
        "The reasons for the delay or stoppage of my pension, with copies of the file notings and any order passed in this regard.",
        "The name and designation of the officer responsible for processing and releasing my pension.",
        "The date by which the pending pension amount, including arrears, will be credited to my bank account.",
    ],
    "ration": [
        "The current status of my ration card application, with the date it was received and each stage it has passed.",
        "The reasons for the delay, with copies of the file notings and any inspection report.",
        "The name and designation of the officer responsible for deciding my application.",
        "The date by which my ration card will be issued.",
    ],
    "other": [
        "The current status of my application or grievance, with the date it was received and each stage it has passed.",
        "The reasons for the delay, with copies of the file notings and any order passed.",
        "The name and designation of the officer responsible for my case.",
        "The date by which a decision will be taken and communicated to me.",
    ],
}

FEE_EN = {
    True: "I belong to the Below Poverty Line category; a copy of my BPL ration card is enclosed, so no fee is payable.",
    False: "The application fee of ₹10 is enclosed.",
}
# Hand-written (not LLM) so they are always correct and cost no Sarvam credits.
FEE_LOCAL = {
    "kn-IN": {True: "ನೀವು BPL ಕಾರ್ಡ್ ಹೊಂದಿರುವುದರಿಂದ ಯಾವುದೇ ಶುಲ್ಕ ಇಲ್ಲ. ನಿಮ್ಮ BPL ರೇಷನ್ ಕಾರ್ಡ್‌ನ ಒಂದು ಜೆರಾಕ್ಸ್ ಪ್ರತಿಯನ್ನು ಪತ್ರಕ್ಕೆ ಲಗತ್ತಿಸಿ.",
              False: "ಅರ್ಜಿ ಶುಲ್ಕ ಹತ್ತು ರೂಪಾಯಿ. ಕಚೇರಿಯಲ್ಲಿ ನಗದು ಕೊಡಿ, ಅಥವಾ ಅಂಚೆ ಮೂಲಕ ಕಳುಹಿಸುವಾಗ ಹತ್ತು ರೂಪಾಯಿಯ ಪೋಸ್ಟಲ್ ಆರ್ಡರ್ ಇಡಿ."},
    "hi-IN": {True: "आप BPL कार्ड धारक हैं, इसलिए कोई शुल्क नहीं है। अपने BPL राशन कार्ड की एक फोटोकॉपी पत्र के साथ लगाएँ।",
              False: "आवेदन शुल्क दस रुपये है। दफ़्तर में नकद दें, या डाक से भेजते समय दस रुपये का पोस्टल ऑर्डर रखें।"},
}

# Hand-written letter frame for the "to understand" copy; only the 4 questions + summary are machine-translated.
FRAME = {
    "kn-IN": {
        "to": "ಗೆ,\nಸಾರ್ವಜನಿಕ ಮಾಹಿತಿ ಅಧಿಕಾರಿ,",
        "subject": "ವಿಷಯ: {topic} – ಮಾಹಿತಿ ಹಕ್ಕು ಕಾಯ್ದೆ, 2005ರ ಸೆಕ್ಷನ್ 6(1)ರ ಅಡಿಯಲ್ಲಿ ಅರ್ಜಿ",
        "topics": {"pension_delay": "ನನ್ನ ಪಿಂಚಣಿ ಬಾರದಿರುವ ಬಗ್ಗೆ ಮಾಹಿತಿ", "pension_stopped": "ನನ್ನ ಪಿಂಚಣಿ ನಿಲ್ಲಿಸಿರುವ ಬಗ್ಗೆ ಮಾಹಿತಿ",
                   "ration": "ನನ್ನ ರೇಷನ್ ಕಾರ್ಡ್ ಅರ್ಜಿಯ ಬಗ್ಗೆ ಮಾಹಿತಿ", "certificate_delay": "ನನ್ನ ಪ್ರಮಾಣಪತ್ರ ಅರ್ಜಿಯ ವಿಳಂಬದ ಬಗ್ಗೆ ಮಾಹಿತಿ",
                   "scholarship": "ನನ್ನ ವಿದ್ಯಾರ್ಥಿ ವೇತನದ ಬಗ್ಗೆ ಮಾಹಿತಿ", "other": "ನನ್ನ ಅರ್ಜಿಯ ಬಗ್ಗೆ ಮಾಹಿತಿ"},
        "sir": "ಮಾನ್ಯರೇ,",
        "intro": "ನಾನು, [NAME], [ADDRESS] ನಿವಾಸಿ, ಮಾಹಿತಿ ಹಕ್ಕು ಕಾಯ್ದೆ, 2005ರ ಸೆಕ್ಷನ್ 6(1)ರ ಅಡಿಯಲ್ಲಿ ಈ ಕೆಳಗಿನ ಮಾಹಿತಿಯನ್ನು ಕೋರುತ್ತೇನೆ:",
        "fee": {True: "ನಾನು ಬಡತನ ರೇಖೆಗಿಂತ ಕೆಳಗಿನ (BPL) ವರ್ಗಕ್ಕೆ ಸೇರಿದ್ದೇನೆ; ನನ್ನ BPL ರೇಷನ್ ಕಾರ್ಡ್‌ನ ಪ್ರತಿಯನ್ನು ಲಗತ್ತಿಸಲಾಗಿದೆ, ಆದ್ದರಿಂದ ಯಾವುದೇ ಶುಲ್ಕ ಪಾವತಿಸಬೇಕಾಗಿಲ್ಲ.",
                False: "ಅರ್ಜಿ ಶುಲ್ಕ ₹10 ಅನ್ನು ಲಗತ್ತಿಸಲಾಗಿದೆ."},
        "closing": "ದಯವಿಟ್ಟು ಕಾಯ್ದೆಯ ಸೆಕ್ಷನ್ 7(1)ರ ಪ್ರಕಾರ 30 ದಿನಗಳೊಳಗೆ ಮಾಹಿತಿಯನ್ನು ಒದಗಿಸಿ. ಈ ಅರ್ಜಿ ಬೇರೆ ಸಾರ್ವಜನಿಕ ಪ್ರಾಧಿಕಾರಕ್ಕೆ ಸಂಬಂಧಿಸಿದ್ದರೆ, ಸೆಕ್ಷನ್ 6(3)ರ ಅಡಿಯಲ್ಲಿ ಅದನ್ನು ವರ್ಗಾಯಿಸಿ.",
        "place": "ಸ್ಥಳ: {place}\nದಿನಾಂಕ: {date}",
        "sign": "[NAME] ಅವರ ಸಹಿ / ಹೆಬ್ಬೆರಳಿನ ಗುರುತು\nವಿಳಾಸ: [ADDRESS]\nದೂರವಾಣಿ: [PHONE]",
    },
    "hi-IN": {
        "to": "सेवा में,\nलोक सूचना अधिकारी,",
        "subject": "विषय: {topic} – सूचना का अधिकार अधिनियम, 2005 की धारा 6(1) के तहत आवेदन",
        "topics": {"pension_delay": "मेरी पेंशन न मिलने के संबंध में सूचना", "pension_stopped": "मेरी पेंशन बंद होने के संबंध में सूचना",
                   "ration": "मेरे राशन कार्ड आवेदन के संबंध में सूचना", "certificate_delay": "मेरे प्रमाणपत्र आवेदन में देरी के संबंध में सूचना",
                   "scholarship": "मेरी छात्रवृत्ति के संबंध में सूचना", "other": "मेरे आवेदन के संबंध में सूचना"},
        "sir": "महोदय/महोदया,",
        "intro": "मैं, [NAME], निवासी [ADDRESS], सूचना का अधिकार अधिनियम, 2005 की धारा 6(1) के तहत निम्नलिखित सूचना का अनुरोध करता/करती हूँ:",
        "fee": {True: "मैं गरीबी रेखा से नीचे (BPL) की श्रेणी में आता/आती हूँ; मेरे BPL राशन कार्ड की प्रति संलग्न है, इसलिए कोई शुल्क देय नहीं है।",
                False: "₹10 का आवेदन शुल्क संलग्न है।"},
        "closing": "कृपया अधिनियम की धारा 7(1) के अनुसार 30 दिनों के भीतर सूचना प्रदान करें। यदि यह आवेदन किसी अन्य लोक प्राधिकरण से संबंधित है, तो कृपया इसे धारा 6(3) के तहत स्थानांतरित करें।",
        "place": "स्थान: {place}\nदिनांक: {date}",
        "sign": "[NAME] के हस्ताक्षर / अंगूठे का निशान\nपता: [ADDRESS]\nफ़ोन: [PHONE]",
    },
}


_DIGITS = str.maketrans("०१२३४५६७८९೦೧೨೩೪೫೬೭೮೯", "01234567890123456789")


def _split_numbered(text: str, n: int):
    """'1. a 2. b ...' -> [a, b, ...] or None if the numbering did not survive translation."""
    text = text.translate(_DIGITS)
    pieces = re.split(r"(?:^|\s)(?=[1-9][.)]\s)", text.strip())
    pieces = [re.sub(r"^[1-9][.)]\s*", "", p).strip() for p in pieces if p.strip()]
    return pieces if len(pieces) == n else None


def _restore_placeholders(text: str) -> str:
    for local, ph in (("ಹೆಸರು", "[NAME]"), ("ವಿಳಾಸ", "[ADDRESS]"), ("ಫೋನ್", "[PHONE]"), ("ದೂರವಾಣಿ", "[PHONE]"),
                      ("नाम", "[NAME]"), ("पता", "[ADDRESS]"), ("फ़ोन", "[PHONE]"), ("फोन", "[PHONE]")):
        text = text.replace(f"[{local}]", ph)
    return text


ALLOWED = {"[NAME]", "[ADDRESS]", "[PHONE]"}
PLACEHOLDER_MAP = [
    (r"\[(?:your|applicant'?s?|full|my)?\s*name[^\]]*\]", "[NAME]"),
    (r"\[(?:your|applicant'?s?|full|my|residential)?\s*address[^\]]*\]", "[ADDRESS]"),
    (r"\[(?:your|applicant'?s?|my|mobile|contact)?\s*(?:phone|mobile|contact)[^\]]*\]", "[PHONE]"),
]


def clean_placeholders(text: str) -> str:
    for pat, rep in PLACEHOLDER_MAP:
        text = re.sub(pat, rep, text, flags=re.I)
    text = re.sub(r"\[AADHAAR\]", "", text)  # Aadhaar never goes into an RTI letter

    def _drop(m: re.Match) -> str:
        return m.group(0) if m.group(0) in ALLOWED else ""
    text = re.sub(r"\[[^\]\n]{1,40}\]", _drop, text)
    return re.sub(r"[ \t]{2,}", " ", text).replace(" ,", ",").replace(" .", ".").strip()


# ---------------------------------------------------------------- prompts
SYS = ("You help Indian citizens use the Right to Information Act, 2005. Always answer in English, "
       "with valid JSON only. The applicant is always called [NAME]. Never invent personal details, "
       "names, dates, application numbers or addresses.")

CLASSIFY = """A citizen of Karnataka describes a problem (personal details are replaced by [NAME], [ADDRESS], [PHONE]):
\"\"\"{c}\"\"\"
Return JSON with keys:
- "category": one of {cats}
  (pension_delay = pension late/not credited for some months; pension_stopped = pension cancelled/stopped permanently;
   ration = ration card/ration supply; certificate_delay = income/caste/other certificate pending; scholarship; other)
- "department": the Government department responsible (e.g. "Directorate of Social Security and Pensions, Government of Karnataka")
- "pio_hint": who the RTI goes to, starting with "Public Information Officer, " then the office and city
  (e.g. "Public Information Officer, Directorate of Social Security and Pensions, Bengaluru").
  For army/defence family pension use "Central Public Information Officer, Office of the Principal Controller of Defence Accounts (Pensions), Prayagraj".
- "is_central": true only for army/defence/central-government pensions or central schemes, else false
- "months": number of months of delay if mentioned, else null
- "problem_short": the problem in at most 8 English words (e.g. "widow pension not credited for six months")"""

QUESTIONS = """Write the information requests for an RTI application.
Problem: "{p}" (category: {cat}; delay: {m}; office: {pio}).
Return JSON: {{"subject": "...", "questions": ["...", "...", "...", "..."]}}
Rules:
- subject: one line, starts with "Information regarding", names the specific problem (max 15 words).
- exactly 4 items, each a noun phrase describing the INFORMATION wanted (not a complaint, no "Please"),
  specific to THIS problem, in this order: (1) dates / record of what happened, (2) reasons with certified copies
  of file notings and orders, (3) name and designation of the officer responsible, (4) expected date of resolution.
- Refer to the applicant as "me"/"my". No brackets or placeholders. Each item 15-35 words.
Example for "old age pension not credited for 4 months":
{{"subject": "Information regarding non-credit of my old age pension for the last four months",
 "questions": [
  "The month-wise details of old age pension amounts credited to my bank account during the last twelve months, and the date from which payment was stopped.",
  "The reasons for stopping or delaying my pension, along with certified copies of the file notings, verification reports and any order passed on my pension file.",
  "The name and designation of the officer responsible for sanctioning and releasing my pension, and the present status of my file.",
  "The date by which my pending pension, including all arrears for the months not paid, will be credited to my bank account."]}}
Now write it for the problem above (adapt the wording to the actual problem; do not copy the example's scheme name)."""


class DraftIn(BaseModel):
    complaint: str
    language_code: str = "kn-IN"
    bpl: bool = False
    facts: dict = {}


def _norm_lang(code: str) -> str:
    code = (code or "en-IN").strip()
    if len(code) == 2:
        code = f"{code}-IN"
    return code


def _build(body: DraftIn) -> dict:
    lang = _norm_lang(body.language_code)
    complaint = body.complaint.strip()
    if not complaint:
        raise HTTPException(400, "Please tell us your problem first.")
    facts = body.facts or {}

    # 0. Non-English complaint -> English (Sarvam). Skip if it is already Latin script.
    complaint_en = complaint
    if re.search(r"[ऀ-෿]", complaint):
        src = facts.get("source_language") or lang
        for rng, code in ((r"[ಀ-೿]", "kn-IN"), (r"[ऀ-ॿ]", "hi-IN"), (r"[஀-௿]", "ta-IN"),
                          (r"[ఀ-౿]", "te-IN"), (r"[ഀ-ൿ]", "ml-IN")):
            if re.search(rng, complaint):
                src = code
                break
        try:
            complaint_en = tr(complaint, src if src != "en-IN" else "kn-IN", "en-IN")
        except Exception as e:  # noqa: BLE001
            raise HTTPException(502, f"Could not translate your complaint ({type(e).__name__}). Please try again.")

    # 1. classify
    try:
        cls = llm_json(CLASSIFY.format(c=complaint_en, cats=", ".join(CATEGORIES)), SYS)
    except Exception as e:  # noqa: BLE001
        raise HTTPException(503, f"The AI model is not responding ({type(e).__name__}). Is Ollama running?")
    cat = cls.get("category") if cls.get("category") in CATEGORIES else "other"
    low = complaint_en.lower()
    is_central = bool(cls.get("is_central")) or any(w in low for w in ("army", "defence", "defense", "military", "soldier", "jawan"))
    if is_central and cat.startswith("pension"):
        department, pio = DEFENCE_PIO
    else:
        department = str(cls.get("department") or DEFAULT_PIO[cat][0])
        pio = str(cls.get("pio_hint") or DEFAULT_PIO[cat][1])
        if not pio.lower().startswith(("public information officer", "central public information officer")):
            pio = DEFAULT_PIO[cat][1]
    pio = clean_placeholders(pio)
    department = clean_placeholders(department)
    months = cls.get("months")
    try:
        months = int(months) if months not in (None, "", "null") else None
    except (TypeError, ValueError):
        months = None
    if months is None and isinstance(facts.get("months"), int):
        months = facts["months"]
    problem = str(cls.get("problem_short") or complaint_en)[:120]

    # 2. subject + 4 questions
    subject, questions = None, None
    try:
        q = llm_json(QUESTIONS.format(p=problem, cat=cat, m=f"{months} months" if months else "not stated", pio=pio), SYS)
        qs = [clean_placeholders(str(x)).strip() for x in (q.get("questions") or []) if str(x).strip()]
        if len(qs) >= 4:
            questions = [re.sub(r"^\s*\d+[.)]\s*", "", x) for x in qs[:4]]
        subject = clean_placeholders(str(q.get("subject") or "")).rstrip(".") or None
    except Exception:  # noqa: BLE001
        pass
    if not questions:
        key = "pension" if cat.startswith("pension") else ("ration" if cat == "ration" else "other")
        questions = [x.format(m=months or "six") for x in FALLBACK_Q[key]]
    if not subject:
        subject = f"Information regarding {problem}"

    # 3. assemble the letter (fixed legal format)
    pio_lines = [p.strip() for p in pio.split(",") if p.strip()]
    if pio_lines and not pio_lines[0].lower().startswith("the "):
        pio_lines[0] = "The " + pio_lines[0]
    place = str(facts.get("district") or facts.get("place") or "Bengaluru")
    fee_en = FEE_EN[bool(body.bpl)]
    letter_en = "\n\n".join([
        "To,\n" + ",\n".join(pio_lines),
        f"Subject: {subject} – Application under Section 6(1) of the Right to Information Act, 2005",
        "Sir/Madam,",
        "I, [NAME], resident of [ADDRESS], request the following information under Section 6(1) "
        "of the Right to Information Act, 2005:",
        "\n".join(f"{i}. {x}" for i, x in enumerate(questions, 1)),
        fee_en,
        "Kindly provide the information within 30 days as required under Section 7(1) of the Act. "
        "If this application concerns another public authority, please transfer it under Section 6(3).",
        f"Place: {place}\nDate: {date.today().strftime('%d/%m/%Y')}",
        "Signature / thumb impression of [NAME]\nAddress: [ADDRESS]\nPhone: [PHONE]",
    ])
    letter_en = clean_placeholders(letter_en)

    # 4. spoken summary (template – 4 short sentences)
    where = ("the Office of the " + DEFENCE_PIO[0]) if (is_central and cat.startswith("pension")) else SPOKEN_DEPT[cat]
    fee_spoken = ("You do not need to pay any fee. Attach a photocopy of your BPL ration card."
                  if body.bpl else "The fee is ten rupees.")
    summary_en = (f"Your RTI application is ready. Send it to the Public Information Officer of {where}. "
                  f"{fee_spoken} You should get a reply within 30 days, and we will remind you.")

    # 5. translate for the user
    if lang == "en-IN":
        summary, letter_local, fee_text = summary_en, letter_en, fee_en
    else:
        try:
            frame = FRAME.get(lang)
            parts = None
            if frame:  # ONE Sarvam call: 4 questions + summary, numbered, then split back
                joined = "\n".join(f"{i}. {x}" for i, x in enumerate(questions + [summary_en], 1))
                parts = _split_numbered(tr(joined, "en-IN", lang), 5)
            if frame and parts:
                summary = parts[4]
                letter_local = "\n\n".join([
                    frame["to"] + "\n" + ",\n".join(pio_lines[1:] or pio_lines),
                    frame["subject"].format(topic=frame["topics"][cat]),
                    frame["sir"], frame["intro"],
                    "\n".join(f"{i}. {x}" for i, x in enumerate(parts[:4], 1)),
                    frame["fee"][bool(body.bpl)], frame["closing"],
                    frame["place"].format(place=place, date=date.today().strftime("%d/%m/%Y")),
                    frame["sign"],
                ])
            else:
                summary = tr(summary_en, "en-IN", lang)
                letter_local = _restore_placeholders(tr_long(letter_en, "en-IN", lang))
        except Exception as e:  # noqa: BLE001
            raise HTTPException(502, f"Could not translate the letter ({type(e).__name__}). Please try again.")
        fee_text = FEE_LOCAL.get(lang, {}).get(bool(body.bpl)) or tr(fee_en, "en-IN", lang)

    return {
        "category": cat, "department": department, "pio_hint": pio, "pio_address_lines": pio_lines,
        "is_central": is_central, "months": months, "subject": subject,
        "letter_en": letter_en, "summary_en": summary_en, "summary": summary,
        "letter_local": letter_local, "fee_text_en": fee_en, "fee_text": fee_text,
        "complaint_en": complaint_en, "language_code": lang,
    }


@router.post("/rti/draft")
async def rti_draft(body: DraftIn):
    try:
        return await asyncio.wait_for(asyncio.to_thread(_build, body), timeout=240)
    except asyncio.TimeoutError:
        raise HTTPException(504, "Writing the RTI took too long. Please try again.")

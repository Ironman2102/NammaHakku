"""Build the document-flowchart data from the real Seva Sindhu catalogue.

Input : backend/data/sevasindhu_services.json  (1,624 services)
Output: frontend/public/data/services_docs.json (services that list documents OR eligibility)
        frontend/public/data/doc_catalog.json   (canonical documents)

Pipeline
  1. clean HTML, split supporting_documents into fragments (numbered lists, <br>, newlines, ';', top-level commas)
  2. map fragments -> canonical doc keys with the regex dictionary RULES below
  3. leftovers -> local Qwen via Ollama (qwen3:8b, think:false, format:json, temperature 0), batched + cached in
     backend/scripts/.docmap_cache.json  (skip with --no-llm)
  4. coverage report + random spot-check

Run:  python backend/scripts/build_doc_graph.py [--no-llm] [--seed N]
"""
import html
import json
import random
import re
import sys
import time
import urllib.request
from collections import Counter
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
CATALOGUE = ROOT / "backend" / "data" / "sevasindhu_services.json"
OUT_DIR = ROOT / "frontend" / "public" / "data"
OUT_SERVICES = OUT_DIR / "services_docs.json"
OUT_CATALOG = OUT_DIR / "doc_catalog.json"
CACHE = Path(__file__).resolve().parent / ".docmap_cache.json"

OLLAMA = "http://127.0.0.1:11434/api/chat"
MODEL = "qwen3:8b"
NA = {"", "na", "nil"}  # values meaning "not listed" (gives 685 with docs / 729 with docs or eligibility)
NULLISH = {"", "na", "nil", "null", "n/a", "-", "none", "not applicable", "no", "nill"}

# ---------------------------------------------------------------- canonical documents
# key: (en, kn, hi, icon, how_to_get_en, how_to_get_kn, [regex aliases])
CATALOG = {
    "aadhaar": ("Aadhaar card", "ಆಧಾರ್ ಕಾರ್ಡ್", "आधार कार्ड", "🪪",
                "UIDAI Aadhaar Seva Kendra / Bangalore One / Karnataka One (free enrolment)",
                "ಆಧಾರ್ ಸೇವಾ ಕೇಂದ್ರ / ಬೆಂಗಳೂರು ಒನ್ / ಕರ್ನಾಟಕ ಒನ್ (ಉಚಿತ ನೋಂದಣಿ)",
                [r"(?<!udyog )(?<!udyog-)(?<!udyam )\baa?dh?aa?r\b", r"\buid\b", r"ಆಧಾರ್"]),
    "ration_card": ("Ration card", "ಪಡಿತರ ಚೀಟಿ", "राशन कार्ड", "🍚",
                    "Food & Civil Supplies dept – ahara.kar.nic.in / Grama One",
                    "ಆಹಾರ ಮತ್ತು ನಾಗರಿಕ ಸರಬರಾಜು ಇಲಾಖೆ – ahara.kar.nic.in / ಗ್ರಾಮ ಒನ್",
                    [r"ration\s*-?\s*card", r"\bration\b", r"\bbpl\b", r"\bapl\b", r"antyodaya", r"\baay\b", r"ಪಡಿತರ"]),
    "photo": ("Passport-size photo", "ಪಾಸ್‌ಪೋರ್ಟ್ ಅಳತೆಯ ಭಾವಚಿತ್ರ", "पासपोर्ट साइज फोटो", "📷",
              "Any photo studio (recent colour photo)", "ಯಾವುದೇ ಫೋಟೋ ಸ್ಟುಡಿಯೋ (ಇತ್ತೀಚಿನ ಬಣ್ಣದ ಫೋಟೋ)",
              [r"photo(graph)?s?\b", r"passport\s*size", r"ಭಾವಚಿತ್ರ", r"ಫೋಟೋ"]),
    "signature": ("Signature", "ಸಹಿ", "हस्ताक्षर", "✍️",
                  "Your own signature (scanned)", "ನಿಮ್ಮ ಸಹಿ (ಸ್ಕ್ಯಾನ್ ಮಾಡಿದ)",
                  [r"signature", r"ಸಹಿ"]),
    "address_proof": ("Address proof", "ವಿಳಾಸ ಪುರಾವೆ", "पते का प्रमाण", "🏠",
                      "Electricity / water bill, rent agreement or Aadhaar with current address",
                      "ವಿದ್ಯುತ್ / ನೀರಿನ ಬಿಲ್, ಬಾಡಿಗೆ ಒಪ್ಪಂದ ಅಥವಾ ಪ್ರಸ್ತುತ ವಿಳಾಸದ ಆಧಾರ್",
                      [r"address(?!ed)", r"electricity\s*bill", r"water\s*bill", r"utility\s*bill", r"telephone\s*bill",
                       r"gas\s*(connection|bill)", r"rent(al)?\s*agreement", r"\blatest\s*bill", r"ವಿಳಾಸ"]),
    "id_proof": ("Identity proof", "ಗುರುತಿನ ಪುರಾವೆ", "पहचान प्रमाण", "🆔",
                 "Any government photo ID (Aadhaar, voter ID, PAN, passport, DL)",
                 "ಯಾವುದೇ ಸರ್ಕಾರಿ ಫೋಟೋ ಗುರುತಿನ ಚೀಟಿ (ಆಧಾರ್, ಮತದಾರರ ಚೀಟಿ, ಪ್ಯಾನ್)",
                 [r"\bid\b", r"identi(ty|fy|fication)", r"indentity", r"\bpassport\b(?!\s*size)", r"ಗುರುತಿನ"]),
    "voter_id": ("Voter ID (EPIC)", "ಮತದಾರರ ಗುರುತಿನ ಚೀಟಿ", "मतदाता पहचान पत्र", "🗳️",
                 "Election Commission – voters.eci.gov.in / BLO", "ಚುನಾವಣಾ ಆಯೋಗ – voters.eci.gov.in / ಬಿಎಲ್‌ಒ",
                 [r"\bepic\b", r"voter", r"electoral", r"election\s*(id|identity|card|photo)", r"ಮತದಾರ"]),
    "pan": ("PAN card", "ಪ್ಯಾನ್ ಕಾರ್ಡ್", "पैन कार्ड", "💳",
            "Income Tax dept – NSDL / UTIITSL online (₹107)", "ಆದಾಯ ತೆರಿಗೆ ಇಲಾಖೆ – NSDL / UTIITSL ಆನ್‌ಲೈನ್ (₹107)",
            [r"\bpan\b", r"permanent\s*account", r"ಪ್ಯಾನ್"]),
    "driving_licence": ("Driving licence", "ಚಾಲನಾ ಪರವಾನಗಿ", "ड्राइविंग लाइसेंस", "🚗",
                        "RTO – parivahan.gov.in", "ಆರ್‌ಟಿಒ – parivahan.gov.in",
                        [r"driving\s*licen[cs]e", r"\bd\.?l\.?\b", r"learner'?s?\s*licen"]),
    "bank_passbook": ("Bank passbook", "ಬ್ಯಾಂಕ್ ಪಾಸ್‌ಬುಕ್", "बैंक पासबुक", "🏦",
                      "Your bank branch (first page of passbook / cancelled cheque)",
                      "ನಿಮ್ಮ ಬ್ಯಾಂಕ್ ಶಾಖೆ (ಪಾಸ್‌ಬುಕ್ ಮೊದಲ ಪುಟ / ರದ್ದುಪಡಿಸಿದ ಚೆಕ್)",
                      [r"pass\s*-?\s*book", r"bank\s*(account|a/c|details|statement)", r"cancell?ed\s*cheque", r"bank\s*(certificate|letter)", r"solvency", r"\bifsc\b",
                       r"ಪಾಸ್‌?ಬುಕ್", r"ಬ್ಯಾಂಕ್"]),
    "income_certificate": ("Income certificate", "ಆದಾಯ ಪ್ರಮಾಣಪತ್ರ", "आय प्रमाण पत्र", "💰",
                           "Seva Sindhu → Income Certificate (Revenue dept), ₹40, ~21 days",
                           "ಸೇವಾ ಸಿಂಧು → ಆದಾಯ ಪ್ರಮಾಣಪತ್ರ (ಕಂದಾಯ ಇಲಾಖೆ), ₹40, ~21 ದಿನ",
                           [r"income", r"\bi\.?t\.?\s*returns?", r"\bitr\b", r"returns?\s*filed", r"form\s*-?\s*16\b", r"ಆದಾಯ"]),
    "caste_certificate": ("Caste certificate", "ಜಾತಿ ಪ್ರಮಾಣಪತ್ರ", "जाति प्रमाण पत्र", "📜",
                          "Seva Sindhu → Caste Certificate (Revenue dept / Nadakacheri), ~21 days",
                          "ಸೇವಾ ಸಿಂಧು → ಜಾತಿ ಪ್ರಮಾಣಪತ್ರ (ಕಂದಾಯ ಇಲಾಖೆ / ನಾಡಕಚೇರಿ), ~21 ದಿನ",
                          [r"caste", r"\bsc\s*/\s*st\b", r"community\s*certificate", r"belong\w*\s*to\s*.{0,40}communit", r"tribe", r"category\s*certificate",
                           r"\bobc\b", r"ಜಾತಿ"]),
    "birth_certificate": ("Birth certificate", "ಜನನ ಪ್ರಮಾಣಪತ್ರ", "जन्म प्रमाण पत्र", "👶",
                          "Municipality / Gram Panchayat birth & death registrar (e-Janma)",
                          "ನಗರಸಭೆ / ಗ್ರಾಮ ಪಂಚಾಯಿತಿ ಜನನ-ಮರಣ ನೋಂದಣಾಧಿಕಾರಿ (ಇ-ಜನ್ಮ)",
                          [r"birth\s*certificate", r"\bbirth\b", r"ಜನನ"]),
    "death_certificate": ("Death certificate", "ಮರಣ ಪ್ರಮಾಣಪತ್ರ", "मृत्यु प्रमाण पत्र", "🕯️",
                          "Municipality / Gram Panchayat birth & death registrar (e-Janma)",
                          "ನಗರಸಭೆ / ಗ್ರಾಮ ಪಂಚಾಯಿತಿ ಜನನ-ಮರಣ ನೋಂದಣಾಧಿಕಾರಿ (ಇ-ಜನ್ಮ)",
                          [r"death", r"deceased", r"ಮರಣ"]),
    "age_proof": ("Age proof", "ವಯಸ್ಸಿನ ಪುರಾವೆ", "आयु प्रमाण", "🎂",
                  "Birth certificate, SSLC marks card or Seva Sindhu → Age Certificate",
                  "ಜನನ ಪ್ರಮಾಣಪತ್ರ, ಎಸ್‌ಎಸ್‌ಎಲ್‌ಸಿ ಅಂಕಪಟ್ಟಿ ಅಥವಾ ಸೇವಾ ಸಿಂಧು → ವಯಸ್ಸಿನ ಪ್ರಮಾಣಪತ್ರ",
                  [r"\bage\b", r"date\s*of\s*birth", r"\bdob\b", r"ವಯಸ್ಸ"]),
    "study_certificate": ("Marks card / study certificate", "ಅಂಕಪಟ್ಟಿ / ವ್ಯಾಸಂಗ ಪ್ರಮಾಣಪತ್ರ", "अंकपत्र / अध्ययन प्रमाण पत्र", "🎓",
                          "Your school / college / university (SSLC, PUC, degree marks cards, TC)",
                          "ನಿಮ್ಮ ಶಾಲೆ / ಕಾಲೇಜು / ವಿಶ್ವವಿದ್ಯಾಲಯ (ಎಸ್‌ಎಸ್‌ಎಲ್‌ಸಿ, ಪಿಯುಸಿ, ಪದವಿ ಅಂಕಪಟ್ಟಿ, ಟಿಸಿ)",
                          [r"marks?\s*-?\s*(card|sheet|list|memo)", r"\bmarks\b", r"\bsslc\b", r"\bpuc\b", r"\bp\.u\.c", r"\bs\.s\.l\.c",
                           r"\btc\b", r"transfer\s*certificate", r"study\s*certificate", r"\bstudy\b", r"\bdegree\b",
                           r"diploma", r"educational\s*qualification", r"education(al)?\s*certificates?", r"headmaster", r"qualification\s*certificate", r"convocation", r"provisional", r"semester",
                           r"\b(10|12)th\b", r"school\s*leaving", r"migration", r"hall\s*ticket", r"admission\s*ticket",
                           r"\bb\.?\s*sc\b", r"\bm\.?\s*sc\b", r"\bmbbs\b", r"\bb\.\s*e\.?(?=\s|$|,|/)(?!\s*(the|a|an|of|in|to|and|made|submitted|uploaded|attested|signed|issued|provided|enclosed|produced|accompanied)\b)", r"\bb\.?\s*tech\b", r"college\s*(id|certificate)", r"(letter|certificate)\s*from\s*(the\s*)?(college\s*)?principal",
                           r"school\s*(certificate|admission)", r"\bid\s*card\s*of\s*the\s*institut", r"bonafide", r"rural\s*certificate",
                           r"kannada\s*medium", r"bachelor", r"master\s*of", r"midwi", r"course\s*completion", r"passing\s*certificate", r"merit\s*(and\s*participation\s*)?certificate", r"academic", r"ph\.?\s*d\b", r"m\.?\s*phil", r"thesis", r"ಅಂಕಪಟ್ಟಿ", r"ವ್ಯಾಸಂಗ"]),
    "land_records": ("Land records (RTC / Pahani)", "ಪಹಣಿ / ಆರ್‌ಟಿಸಿ (ಭೂ ದಾಖಲೆ)", "भूमि अभिलेख (आरटीसी / पहाणी)", "🌾",
                     "Bhoomi (landrecords.karnataka.gov.in) / Nadakacheri / Grama One",
                     "ಭೂಮಿ (landrecords.karnataka.gov.in) / ನಾಡಕಚೇರಿ / ಗ್ರಾಮ ಒನ್",
                     [r"\brtcs?\b", r"r\.t\.c", r"pahani", r"pahan", r"record\s*of\s*rights", r"land\s*records?", r"\bland\b",
                      r"mutation", r"\bm\.?r\.?\s*copy", r"survey\s*(no|number|sketch|map)", r"\bphodi\b", r"tippan",
                      r"akarband", r"\bhissa\b", r"\b11\s*-?\s*e\b", r"atlas", r"\bfarmer", r"agricultur", r"ಪಹಣಿ", r"ಭೂಮಿ"]),
    "property_documents": ("Property documents (deed / khata / tax)", "ಆಸ್ತಿ ದಾಖಲೆಗಳು (ಪತ್ರ / ಖಾತಾ / ತೆರಿಗೆ)", "संपत्ति दस्तावेज़", "🏘️",
                           "Sub-Registrar office (Kaveri) / ULB or Gram Panchayat (khata, tax receipt)",
                           "ಉಪ ನೋಂದಣಾಧಿಕಾರಿ ಕಚೇರಿ (ಕಾವೇರಿ) / ನಗರಸ್ಥಳೀಯ ಸಂಸ್ಥೆ ಅಥವಾ ಗ್ರಾಮ ಪಂಚಾಯಿತಿ (ಖಾತಾ, ತೆರಿಗೆ ರಸೀದಿ)",
                           [r"\bdeed\b", r"property", r"kh?ath?a", r"commencement\s*certificate", r"allotted\s*(site|flat)", r"encumbrance", r"\bec\b(?!\s*meeting)", r"\bdeeds?\b", r"agreement", r"tenan", r"allotment", r"house\s*tax",
                            r"tax\s*paid", r"building\s*plan", r"approved\s*(plan|layout)", r"\blayout\b", r"site\s*plan",
                            r"possession", r"\bsketch\b", r"blue\s*print", r"\bplan\s*copy", r"ownership", r"\bsite\b",
                            r"lease", r"\bwill\b", r"\bbuilding\b", r"\bplot\b", r"form\s*-?\s*(3|9|11\s*-?\s*b)\b", r"ಖಾತ", r"ಆಸ್ತಿ"]),
    "disability_certificate": ("Disability certificate / UDID", "ಅಂಗವಿಕಲತೆ ಪ್ರಮಾಣಪತ್ರ / ಯುಡಿಐಡಿ", "दिव्यांगता प्रमाण पत्र / UDID", "♿",
                               "District hospital medical board → UDID card (swavlambancard.gov.in)",
                               "ಜಿಲ್ಲಾ ಆಸ್ಪತ್ರೆ ವೈದ್ಯಕೀಯ ಮಂಡಳಿ → ಯುಡಿಐಡಿ ಕಾರ್ಡ್ (swavlambancard.gov.in)",
                               [r"disab", r"\budid\b", r"handicap", r"specially\s*-?\s*abled", r"differently\s*-?\s*abled", r"physically\s*challenged",
                                r"\bpwd\b", r"blind", r"deaf", r"ಅಂಗವಿಕಲ"]),
    "residence_certificate": ("Residence certificate", "ವಾಸಸ್ಥಳ ಪ್ರಮಾಣಪತ್ರ", "निवास प्रमाण पत्र", "📍",
                              "Seva Sindhu → Residence Certificate (Revenue dept / Nadakacheri)",
                              "ಸೇವಾ ಸಿಂಧು → ವಾಸಸ್ಥಳ ಪ್ರಮಾಣಪತ್ರ (ಕಂದಾಯ ಇಲಾಖೆ / ನಾಡಕಚೇರಿ)",
                              [r"residen(ce|t|tial)\s*(certificate|proof)", r"proof\s*of\s*residence", r"domic(i)?le", r"nativity", r"\b371\s*\(?j", r"hyderabad\s*-?\s*karnataka", r"kalyana\s*karnataka",
                               r"ವಾಸಸ್ಥಳ"]),
    "family_tree": ("Family tree (genealogy) certificate", "ವಂಶವೃಕ್ಷ ಪ್ರಮಾಣಪತ್ರ", "वंशावली प्रमाण पत्र", "🌳",
                    "Nadakacheri / Village Accountant (Vamshavruksha)", "ನಾಡಕಚೇರಿ / ಗ್ರಾಮ ಲೆಕ್ಕಾಧಿಕಾರಿ (ವಂಶವೃಕ್ಷ)",
                    [r"genealog", r"family\s*tree", r"vamsha", r"family\s*member", r"legal\s*heir", r"surviv", r"ವಂಶವೃಕ್ಷ"]),
    "self_declaration": ("Self-declaration", "ಸ್ವಯಂ ಘೋಷಣೆ", "स्व-घोषणा", "📝",
                         "Write & sign it yourself (format on Seva Sindhu)", "ನೀವೇ ಬರೆದು ಸಹಿ ಮಾಡಿ (ನಮೂನೆ ಸೇವಾ ಸಿಂಧುನಲ್ಲಿ)",
                         [r"declaration", r"undertaking", r"self\s*-?\s*attest", r"ಘೋಷಣೆ"]),
    "application_form": ("Application form / covering letter", "ಅರ್ಜಿ ನಮೂನೆ / ಮನವಿ ಪತ್ರ", "आवेदन पत्र", "📄",
                         "Filled on Seva Sindhu (download the form if asked)", "ಸೇವಾ ಸಿಂಧುನಲ್ಲಿ ಭರ್ತಿ ಮಾಡಿ (ಅಗತ್ಯವಿದ್ದರೆ ನಮೂನೆ ಡೌನ್‌ಲೋಡ್)",
                         [r"application", r"\bform\b", r"covering\s*letter", r"request\s*letter", r"letter\s*(of|from)\s*(the\s*)?applicant",
                          r"\bletter\b", r"ಅರ್ಜಿ"]),
    "affidavit": ("Affidavit (notarised)", "ಪ್ರಮಾಣ ಪತ್ರ (ಅಫಿಡವಿಟ್)", "शपथ पत्र", "⚖️",
                  "Notary / stamp paper (₹20–100)", "ನೋಟರಿ / ಸ್ಟಾಂಪ್ ಪೇಪರ್ (₹20–100)",
                  [r"aff[ia]davit", r"notar", r"indemnity", r"stamp\s*paper", r"ಅಫಿಡವಿಟ್"]),
    "ppo": ("Pension papers (PPO)", "ಪಿಂಚಣಿ ದಾಖಲೆ (ಪಿಪಿಒ)", "पेंशन पेपर (PPO)", "👴",
            "Your pension-sanctioning office / treasury (Khajane-2)", "ಪಿಂಚಣಿ ಮಂಜೂರು ಕಚೇರಿ / ಖಜಾನೆ (ಖಜಾನೆ-2)",
            [r"\bppo\b", r"\b(life|living)\s*certificate", r"pension", r"ಪಿಂಚಣಿ"]),
    "salary_certificate": ("Salary / employment certificate", "ವೇತನ / ಉದ್ಯೋಗ ಪ್ರಮಾಣಪತ್ರ", "वेतन / रोजगार प्रमाण पत्र", "💼",
                           "Your employer / HR office (salary slip, appointment order, service certificate)",
                           "ನಿಮ್ಮ ಉದ್ಯೋಗದಾತ / ಕಚೇರಿ (ವೇತನ ಚೀಟಿ, ನೇಮಕಾತಿ ಆದೇಶ, ಸೇವಾ ಪ್ರಮಾಣಪತ್ರ)",
                           [r"salary", r"pay\s*-?\s*slip", r"employ", r"service\s*(certificate|records?|register|book|particulars)",
                            r"appointment", r"experience", r"working\s*certificate", r"\bworker", r"labou?r\s*card", r"e\s*-?\s*shram", r"ವೇತನ"]),
    "business_registration": ("Business registration / trade licence", "ವ್ಯಾಪಾರ ನೋಂದಣಿ / ಉದ್ದಿಮೆ ಪರವಾನಗಿ", "व्यवसाय पंजीकरण / ट्रेड लाइसेंस", "🏪",
                              "ULB trade licence / Udyam (udyamregistration.gov.in) / GST portal",
                              "ನಗರಸ್ಥಳೀಯ ಸಂಸ್ಥೆ ಉದ್ದಿಮೆ ಪರವಾನಗಿ / ಉದ್ಯಮ್ ನೋಂದಣಿ / ಜಿಎಸ್‌ಟಿ ಪೋರ್ಟಲ್",
                              [r"trade\s*licen", r"\bgst", r"g\.s\.t", r"incorporation", r"partnership", r"memorandum",
                               r"articles\s*of\s*association", r"udyog", r"udyam", r"\bmsme\b", r"\bssi\b", r"\bfirm\b",
                               r"shops?\s*(and|&)\s*(commercial\s*)?establishment", r"company", r"\bfssai\b", r"\bproprietor",
                               r"\bsociety", r"constitution", r"\bvat\b", r"\btin\b", r"\bgmp\b", r"\btrust\b", r"\bbye?\s*-?\s*laws?\b", r"\bcin\b",
                               r"\bfactory\b", r"\bindustr", r"\bunit\b", r"\bshop\b", r"\bdealer", r"\bboard\s*resolution",
                               r"\bdirectors?\b", r"\bfirms?\b", r"ಉದ್ದಿಮೆ"]),
    "medical_certificate": ("Medical / fitness certificate", "ವೈದ್ಯಕೀಯ ಪ್ರಮಾಣಪತ್ರ", "चिकित्सा प्रमाण पत्र", "🩺",
                            "Government hospital / registered medical practitioner",
                            "ಸರ್ಕಾರಿ ಆಸ್ಪತ್ರೆ / ನೋಂದಾಯಿತ ವೈದ್ಯರು",
                            [r"medical", r"doctor", r"hospital", r"fitness", r"health", r"physician", r"blood", r"\bvaccin",
                             r"surgeon", r"x\s*-?\s*ray", r"discharge\s*summary", r"pregnan", r"\bdelivery\s*(certificate|record)", r"ವೈದ್ಯಕೀಯ"]),
    "marriage_certificate": ("Marriage certificate", "ವಿವಾಹ ಪ್ರಮಾಣಪತ್ರ", "विवाह प्रमाण पत्र", "💍",
                             "Sub-Registrar office (Kaveri) – marriage registration",
                             "ಉಪ ನೋಂದಣಾಧಿಕಾರಿ ಕಚೇರಿ (ಕಾವೇರಿ) – ವಿವಾಹ ನೋಂದಣಿ",
                             [r"marriage", r"wedding", r"\bspouse", r"\bhusband\b", r"\bwife\b", r"widow", r"divorc", r"ವಿವಾಹ"]),
    "police_noc": ("Police / NOC clearance", "ಪೊಲೀಸ್ / ನಿರಾಕ್ಷೇಪಣಾ ಪತ್ರ (ಎನ್‌ಒಸಿ)", "पुलिस / अनापत्ति प्रमाण पत्र (NOC)", "🛡️",
                   "Issuing department / police station (Seva Sindhu → Police verification)",
                   "ಸಂಬಂಧಿತ ಇಲಾಖೆ / ಪೊಲೀಸ್ ಠಾಣೆ (ಸೇವಾ ಸಿಂಧು → ಪೊಲೀಸ್ ಪರಿಶೀಲನೆ)",
                   [r"\bnoc\b", r"no\s*-?\s*dues?\b", r"\bcbfc\b", r"no\s*-?\s*objection", r"police", r"\bf\.?\s*i\.?\s*r\b", r"character", r"clearance",
                    r"consent\s*(for|to)\s*(operat|establish)", r"\bcfo\b", r"\bcfe\b", r"court", r"ನಿರಾಕ್ಷೇಪಣ"]),
    "previous_certificate": ("Previous certificate / licence copy", "ಹಿಂದಿನ ಪ್ರಮಾಣಪತ್ರ / ಪರವಾನಗಿ ಪ್ರತಿ", "पिछला प्रमाण पत्र / लाइसेंस प्रति", "🗂️",
                             "Copy of the certificate / licence you already hold", "ನಿಮ್ಮ ಬಳಿ ಈಗಾಗಲೇ ಇರುವ ಪ್ರಮಾಣಪತ್ರ / ಪರವಾನಗಿಯ ಪ್ರತಿ",
                             [r"previous", r"\bold\b", r"original", r"existing", r"earlier", r"renewal", r"\blost\b",
                              r"duplicate", r"\blicen[cs]e", r"\bregist(ration|ry|ered)\b", r"permission", r"authori[sz]ation", r"nomination", r"\border\s*copy", r"government\s*order", r"\bsanction", r"occupational\s*certificate", r"discharge\s*book", r"certificate\s*issued", r"\bvalid\b",
                              r"\bpermit\b", r"\brc\b", r"\bcopy\s*of\s*(the\s*)?certificate", r"\bcard\b"]),
    "fee_receipt": ("Fee receipt / challan", "ಶುಲ್ಕ ರಸೀದಿ / ಚಲನ್", "शुल्क रसीद / चालान", "🧾",
                    "Pay online on Seva Sindhu / Khajane-2 challan / bank DD",
                    "ಸೇವಾ ಸಿಂಧುನಲ್ಲಿ ಆನ್‌ಲೈನ್ ಪಾವತಿ / ಖಜಾನೆ-2 ಚಲನ್ / ಬ್ಯಾಂಕ್ ಡಿಡಿ",
                    [r"challan", r"chalan", r"receipt", r"demand\s*draft", r"\bd\.?d\.?\b", r"\bfees?\b", r"treasury",
                     r"payment", r"\bpaid\b", r"khaja?ne", r"bank\s*guarantee", r"ರಸೀದಿ"]),
    "project_report": ("Project report / quotation / plans", "ಯೋಜನಾ ವರದಿ / ದರಪಟ್ಟಿ", "परियोजना रिपोर्ट / कोटेशन", "📊",
                       "Prepare yourself / chartered accountant / engineer", "ನೀವೇ / ಲೆಕ್ಕಪರಿಶೋಧಕರು / ಎಂಜಿನಿಯರ್ ತಯಾರಿಸಿ",
                       [r"project\s*report", r"\bdpr\b", r"business\s*plan", r"quotation", r"estimate", r"invoice",
                        r"\bbills?\s*(of|regarding|for)\s*(the\s*)?(purchase|equipment|machinery)", r"structural", r"manufactur", r"\bprocess\b", r"waste", r"pollution", r"water\s*balance", r"\blist\s*of", r"\blabel", r"\bsamples?\b", r"write\s*-?\s*up", r"proforma", r"template", r"instrument", r"first\s*aid", r"navigation", r"\bcost\b", r"survey\s*certificate", r"\binsurance\b", r"synopsis", r"builders?\s*certificate", r"elevation", r"schematic", r"floor\s*plan", r"script", r"\bdetails\b", r"balance\s*sheet", r"audit", r"\bca\b", r"chartered\s*accountant", r"route\s*map",
                        r"\bmap\b", r"drawing", r"\blayout\s*of", r"list\s*of\s*(equipment|machinery|staff|members)",
                        r"equipment", r"machinery", r"technical", r"specification", r"report", r"\bplan\b", r"\bdetails\s*of\b",
                        r"capacity", r"\bstatement\b", r"ವರದಿ"]),
}
KEYS = list(CATALOG) + ["other"]
COMPILED = {k: [re.compile(p, re.I) for p in v[6]] for k, v in CATALOG.items()}

# keys whose match is suppressed by a more specific key in the same fragment
SUPPRESS = {
    "id_proof": {"aadhaar", "voter_id", "pan", "driving_licence", "disability_certificate", "study_certificate", "salary_certificate"},
    "previous_certificate": {"business_registration", "driving_licence", "disability_certificate", "caste_certificate",
                             "income_certificate", "birth_certificate", "death_certificate", "marriage_certificate",
                             "residence_certificate", "study_certificate", "medical_certificate", "police_noc", "ration_card",
                             "voter_id", "aadhaar", "pan", "salary_certificate", "property_documents", "land_records",
                             "family_tree", "fee_receipt"},
    "application_form": {"affidavit", "self_declaration", "fee_receipt", "income_certificate", "police_noc", "property_documents",
                         "business_registration", "medical_certificate", "salary_certificate", "previous_certificate",
                         "photo", "land_records", "address_proof"},
    "project_report": {"property_documents", "land_records", "business_registration", "income_certificate", "bank_passbook",
                       "medical_certificate", "police_noc", "study_certificate", "salary_certificate", "fee_receipt"},
    "age_proof": {"birth_certificate"},
    "photo": {"aadhaar", "voter_id", "id_proof", "driving_licence"},  # "photo ID" / "photo voter id"
    "fee_receipt": {"property_documents"},
    "land_records": {"business_registration"},
    "property_documents": set(),
}
# "photo" stays when the fragment is really a photo: only suppress for 'photo id' style phrases
PHOTO_ID = re.compile(r"photo\s*-?\s*(id|identity)|photo\s*voter|with\s*photo", re.I)

SKIP_FRAG = re.compile(
    r"^(non[- ]?mandatory|mandatory|optional|other)?\s*(documents?|docs)?\s*(required|to be (uploaded|submitted|enclosed))?\s*:?\s*$"
    r"|^(and|or|etc\.?|if any|if applicable|as applicable)$"
    r"|^(any\s*)?others?(\s*documents?)?(\s*if\s*any)?$|^file\s*(size|type)|^[\d/,.\s-]+$|^(head\s*office|bengaluru|bangalore)$"
    r"|^if you have|^no need to submit|^no documents?\s*(are\s*)?required|^https?://|^certificates?$|^documents?$|^k\.?m\b", re.I)


def clean(t):
    t = html.unescape(t or "")
    t = re.sub(r"<\s*br\s*/?\s*>|</\s*(p|li|div|tr|h\d)\s*>", "\n", t, flags=re.I)
    t = re.sub(r"<[^>]+>", " ", t)
    t = t.replace("�", " ").replace("\xa0", " ").replace("\r", "\n")
    t = re.sub(r"[ \t]+", " ", t)
    t = re.sub(r"\s*\n\s*", "\n", t)
    return t.strip()


def flat(t):
    return re.sub(r"\s+", " ", clean(t)).strip()


NUM_SPLIT = re.compile(r"(?:^|(?<=[\s.,;:]))(?:\(?\d{1,2}\s*[.)]|\(?[a-hivx]{1,4}\))(?=\s*[A-Za-z(ಀ-೿])", re.I)


def split_top_commas(s):
    out, depth, cur = [], 0, ""
    for ch in s:
        if ch in "([":
            depth += 1
        elif ch in ")]":
            depth = max(0, depth - 1)
        if ch == "," and depth == 0:
            out.append(cur); cur = ""
        else:
            cur += ch
    out.append(cur)
    return out


def fragments(raw):
    t = clean(raw)
    if t.lower() in NULLISH:
        return []
    parts = []
    for line in re.split(r"[\n;•]+", t):
        for p in NUM_SPLIT.split(line):
            for q in split_top_commas(p):
                q = q.strip(" .-:*\t")
                if q and not SKIP_FRAG.match(q) and q.lower() not in NULLISH and len(q) > 1:
                    parts.append(q)
    return parts


def rule_keys(frag):
    hits = []
    for k, pats in COMPILED.items():
        pos = min((m.start() for p in pats for m in [p.search(frag)] if m), default=None)
        if pos is not None:
            hits.append((pos, k))
    keys = {k for _, k in hits}
    out = []
    for pos, k in sorted(hits):
        if k == "photo":
            if PHOTO_ID.search(frag) and not re.search(r"passport\s*size|photographs?\b|photos\b", frag, re.I):
                continue
        elif SUPPRESS.get(k, set()) & keys:
            continue
        out.append(k)
    return out


# ---------------------------------------------------------------- LLM fallback
# human review of the LLM answers (qwen3:8b sometimes misaligns items): fragment -> keys
LLM_OVERRIDES = {
    "Scheme for artists to conduct art exhibitions": ["other"],
    "Work Order": ["other"],
    "duly signed by the promoter": ["other"],
    "Documents required to apply": ["other"],
    "Educational Certificates": ["study_certificate"],
}


def load_cache():
    try:
        c = json.loads(CACHE.read_text(encoding="utf-8"))
        c.update(LLM_OVERRIDES)
        return c
    except Exception:
        return {}


def save_cache(c):
    CACHE.write_text(json.dumps(c, ensure_ascii=False, indent=0), encoding="utf-8")


def ollama(messages, timeout=180):
    body = json.dumps({"model": MODEL, "messages": messages, "stream": False, "think": False, "format": "json",
                       "options": {"temperature": 0, "num_ctx": 8192}}).encode()
    req = urllib.request.Request(OLLAMA, data=body, headers={"Content-Type": "application/json"})
    with urllib.request.urlopen(req, timeout=timeout) as r:
        return json.loads(json.loads(r.read())["message"]["content"])


KEY_HELP = "\n".join(f"- {k}: {v[0]}" for k, v in CATALOG.items()) + "\n- other: none of the above"


def llm_map(frags, cache, budget_s=600):
    todo = [f for f in dict.fromkeys(frags) if f not in cache]
    t0 = time.time()
    B = 12
    for i in range(0, len(todo), B):
        if time.time() - t0 > budget_s:
            print(f"  LLM budget reached, {len(todo) - i} fragments left unmapped (rerun to continue)")
            break
        batch = todo[i:i + B]
        prompt = ("Map each Indian government-service supporting-document text to the canonical document keys it refers to.\n"
                  "Allowed keys (use ONLY these):\n" + KEY_HELP + "\n\n"
                  "Return JSON {\"results\":[{\"i\":<index>,\"keys\":[...]}]} with one entry per item. Use [\"other\"] if "
                  "it is not one of the listed documents.\n\nItems:\n" +
                  "\n".join(f"{j}. {f[:300]}" for j, f in enumerate(batch)))
        try:
            res = ollama([{"role": "user", "content": prompt}])
            got = {int(r.get("i", -1)): r.get("keys") or [] for r in res.get("results", []) if isinstance(r, dict)}
        except Exception as e:
            print("  LLM error:", e)
            got = {}
        for j, f in enumerate(batch):
            ks = [k for k in got.get(j, []) if isinstance(k, str) and k in KEYS] if j in got else None
            if ks is None:
                continue  # leave uncached -> retried next run
            cache[f] = ks or ["other"]
        save_cache(cache)
        print(f"  LLM {min(i + B, len(todo))}/{len(todo)} ({time.time() - t0:.0f}s)", flush=True)
    return cache


# ---------------------------------------------------------------- fields
def delivery_days(s):
    t = flat(s).lower()
    if t in NULLISH:
        return None
    if re.search(r"same\s*day|immediate|instant|real\s*time|online\s*approval", t) and not re.search(r"\d", t):
        return 0
    m = re.search(r"(\d+(?:\.\d+)?)", t)
    if not m:
        return None
    n = float(m.group(1))
    if re.search(r"month", t):
        n *= 30
    elif re.search(r"week", t):
        n *= 7
    elif re.search(r"hour|hrs|minute|min\b", t):
        n = 1 if n >= 1 else 0
    elif re.search(r"year", t):
        n *= 365
    return int(round(n))


def fee_text(s):
    a, c = flat(s.get("Applicationfee")), flat(s.get("chargers"))
    ok = lambda x: x and x.lower() not in NULLISH
    if ok(a) and ok(c) and a.replace(" ", "").lower() != c.replace(" ", "").lower():
        return f"{a} (service charge {c})"
    return a if ok(a) else (c if ok(c) else "")


def main():
    use_llm = "--no-llm" not in sys.argv
    seed = int(sys.argv[sys.argv.index("--seed") + 1]) if "--seed" in sys.argv else 7
    data = json.loads(CATALOGUE.read_text(encoding="utf-8"))
    cache = load_cache()

    rows = []
    for idx, s in enumerate(data):
        d_raw, el = flat(s.get("supporting_documents")), flat(s.get("eligibility"))
        if d_raw.lower() in NA and el.lower() in NA:
            continue
        frs = fragments(s.get("supporting_documents"))
        src = "docs"
        if not frs and el.lower() not in NULLISH:
            # no document list: only take documents the eligibility text clearly implies (rules only)
            src = "elig"
            frs = [f for f in fragments(s.get("eligibility")) if rule_keys(f)]
        rows.append((idx, s, d_raw, el, frs, src))

    # LLM pass on doc fragments with no rule hit
    unmatched_all = [f for (_, _, _, _, frs, src) in rows if src == "docs" for f in frs if not rule_keys(f)]
    if use_llm and unmatched_all:
        print(f"LLM pass on {len(set(unmatched_all))} unique unmatched fragments ...")
        llm_map(unmatched_all, cache)

    out, stat = [], Counter()
    for idx, s, d_raw, el, frs, src in rows:
        keys, unmatched, used = [], [], set()
        for f in frs:
            rk = rule_keys(f)
            if rk:
                keys += rk; used.add("rules"); stat["rules"] += 1
            elif f in cache and cache[f] != ["other"]:
                keys += [k for k in cache[f] if k != "other"]; used.add("llm"); stat["llm"] += 1
            else:
                unmatched.append(f); stat["other"] += 1
        aad = "aadhaar" in keys
        docs = list(dict.fromkeys(keys))
        out.append({
            "id": f"ss-{idx:04d}", "name": (s.get("Service_name") or "").strip(), "dept": (s.get("dept_name") or "").strip(),
            "docs": docs, "docs_raw": "" if d_raw.lower() in NA else d_raw, "eligibility": "" if el.lower() in NA else el,
            "delivery_days": delivery_days(s.get("delivery")), "fee": fee_text(s),
            "extraction": "mixed" if len(used) == 2 else ("llm" if used == {"llm"} else "rules"),
            "unmatched": unmatched, "aadhaar_listed": aad,
        })

    counts = Counter(k for r in out for k in r["docs"])
    counts["aadhaar"] = len(out)  # root: implicitly required by every service (Seva Sindhu login / e-KYC)
    listed_aad = sum(r["aadhaar_listed"] for r in out)
    catalog = []
    for k, v in CATALOG.items():
        if k != "aadhaar" and not counts.get(k):
            continue
        catalog.append({"key": k, "label": {"en": v[0], "kn": v[1], "hi": v[2]}, "icon": v[3],
                        "how_to_get": {"en": v[4], "kn": v[5]}, "count": counts.get(k, 0),
                        "count_listed": listed_aad if k == "aadhaar" else counts.get(k, 0), "aliases": v[6]})
    catalog.append({"key": "other", "label": {"en": "Other documents", "kn": "ಇತರ ದಾಖಲೆಗಳು", "hi": "अन्य दस्तावेज़"},
                    "icon": "📎", "how_to_get": {"en": "See the service's document list", "kn": "ಸೇವೆಯ ದಾಖಲೆ ಪಟ್ಟಿ ನೋಡಿ"},
                    "count": sum(1 for r in out if r["unmatched"]), "count_listed": 0, "aliases": []})

    OUT_DIR.mkdir(parents=True, exist_ok=True)
    OUT_SERVICES.write_text(json.dumps(out, ensure_ascii=False, indent=1), encoding="utf-8")
    OUT_CATALOG.write_text(json.dumps(catalog, ensure_ascii=False, indent=1), encoding="utf-8")

    # ------------------------------------------------------------ report
    tot = sum(stat.values()) or 1
    print(f"\nservices written: {len(out)} (with doc list: {sum(1 for r in out if r['docs_raw'])}); "
          f"with >=1 doc key: {sum(1 for r in out if r['docs'])}; aadhaar listed: {listed_aad}")
    print(f"fragments: {tot}  rules {stat['rules'] / tot:.1%}  llm {stat['llm'] / tot:.1%}  other {stat['other'] / tot:.1%}")
    print("extraction:", Counter(r["extraction"] for r in out))
    print("\nTop documents:")
    for k, n in counts.most_common(25):
        print(f"  {n:4d}  {k}")
    um = Counter(f.lower()[:80] for r in out for f in r["unmatched"])
    print("\nTop unmatched fragments:")
    for f, n in um.most_common(int(dict(enumerate(sys.argv)).get(sys.argv.index("--um") + 1, 30)) if "--um" in sys.argv else 30):
        print(f"  {n:3d}  {f}")
    print("\nSpot check:")
    rnd = random.Random(seed)
    for r in rnd.sample([r for r in out if r["docs_raw"]], 10):
        print(f"- [{r['id']}] {r['name'][:60]}\n    raw : {r['docs_raw'][:220]}\n    keys: {r['docs']}  unmatched: {r['unmatched'][:3]}")


if __name__ == "__main__":
    main()

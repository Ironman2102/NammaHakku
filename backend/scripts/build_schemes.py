"""Build the curated demo scheme set (frontend/public/data/schemes.json)
from the real Seva Sindhu catalogue (backend/data/sevasindhu_services.json).

Text fields (eligibility, documents, fee, delivery) are extracted from the
catalogue and cleaned of HTML. Rules, document-type mapping and benefit
amounts are curated by hand below (human-checked; amounts only where a
public source was found, otherwise null).

Run:  python backend/scripts/build_schemes.py
"""
import html
import json
import re
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
CATALOGUE = ROOT / "backend" / "data" / "sevasindhu_services.json"
OUT = ROOT / "frontend" / "public" / "data" / "schemes.json"

BPL = ["BPL", "AAY"]
SRC_PENSION_2021 = "https://www.thehansindia.com/karnataka/new-cm-basavaraj-bommai-announces-scholarship-for-children-of-farmers-698602"
SRC_GRUHA = "https://www.myscheme.gov.in/schemes/gls"


def R(field, op, value, label):
    return {"field": field, "op": op, "value": value, "label_en": label}


R_BPL = R("ration_card", "in", BPL, "Your family has a BPL / Antyodaya ration card")
# Aug 2026: income ceiling for social security pensions raised from Rs 32,000 to Rs 1.20 lakh a year
SRC_INCOME_2026 = "https://sarkariyojana.com/shorts/karnataka-increases-income-limit-for-social-security-pensions-to-rs-1-20-lakh/"
R_INCOME = R("annual_income", "lte", 120000, "Family income is under Rs 1.2 lakh a year")
# Demo heuristic (not from catalogue text): scholarships are for young students; keeps them out of
# a 58-year-old's results while is_student is still unknown.
R_STUDENT_AGE = R("age", "lte", 35, "You are of student age")
R_NO_PENSION = R("receiving_pension", "false", None, "You are not already getting a government pension")
CHECK_AMT = "Amount: check the official page"

# (service_name, dept_name) -> curated fields
CURATED = [
    {
        "id": "widow-pension", "name": "Destitute Widow Pension sanction",
        "dept": "Directorate of social security and pensions", "category": "pension",
        "rules": [R("marital_status", "eq", "widow", "You are a widow"),
                  R("age", "gte", 18, "You are 18 or older"), R_BPL, R_INCOME, R_NO_PENSION],
        "benefit": {"amount_per_year": 9600, "text_en": "Rs 800 per month pension (raised from Rs 600 in 2021)",
                    "source_url": SRC_PENSION_2021},
        "verified": True,
    },
    {
        "id": "old-age-pension", "drop_docs": ["death_certificate"], "name": "Indira Gandhi National Old Age Pension",
        "dept": "Directorate of social security and pensions", "category": "pension",
        "rules": [R("age", "gte", 60, "You are 60 or older"), R_BPL, R_INCOME, R_NO_PENSION],
        "benefit": {"amount_per_year": None, "text_en": CHECK_AMT, "source_url": None},
        "verified": True,
    },
    {
        "id": "sandhya-suraksha", "drop_docs": ["death_certificate"], "name": "Sandhya Suraksha Yojane",
        "dept": "Directorate of social security and pensions", "category": "pension",
        "rules": [R("age", "gte", 65, "You are 65 or older"), R_BPL, R_INCOME, R_NO_PENSION],
        "benefit": {"amount_per_year": 14400, "text_en": "Rs 1,200 per month pension (raised from Rs 1,000 in 2021)",
                    "source_url": SRC_PENSION_2021},
        "verified": True,
    },
    {
        "id": "manaswini", "name": "Manaswini Yojane",
        "dept": "Directorate of social security and pensions", "category": "pension",
        "rules": [R("gender", "eq", "female", "You are a woman"),
                  R("marital_status", "in", ["single", "divorced", "separated"], "You are unmarried, divorced or separated"),
                  R("age", "gte", 40, "You are 40 or older"), R("age", "lte", 64, "You are 64 or younger"),
                  R_BPL, R_INCOME, R_NO_PENSION],
        "benefit": {"amount_per_year": None, "text_en": CHECK_AMT, "source_url": None},
        "verified": True,
    },
    {
        "id": "disability-pension", "name": "Physically Handicapped Pension",
        "dept": "Directorate of social security and pensions", "category": "pension",
        "rules": [R("disability", "true", None, "You have a disability (40% or more)"), R_BPL, R_INCOME, R_NO_PENSION],
        "benefit": {"amount_per_year": 9600, "text_en": "Rs 800 per month for 40-75% disability (raised from Rs 600 in 2021)",
                    "source_url": SRC_PENSION_2021},
        "verified": True,
    },
    {
        "id": "gruha-lakshmi", "name": "Gruha Lakshmi",
        "dept": "Women and Child Development", "category": "welfare",
        # Real rule: woman head of family, one per family, no income-tax/GST payer in family.
        # Profile has no "head of family" field -> proxy: adult woman who is/was married.
        "rules": [R("gender", "eq", "female", "You are a woman"),
                  R("age", "gte", 18, "You are 18 or older"),
                  R("marital_status", "in", ["married", "widow", "divorced", "separated"],
                    "You can be the woman head of your family (one woman per family)")],
        "benefit": {"amount_per_year": 24000, "text_en": "Rs 2,000 per month to the woman head of the family",
                    "source_url": SRC_GRUHA},
        "verified": False,
    },
    {
        "id": "arogya-karnataka", "name": "Issue of Ayushmaan Bharat Arogya Karnataka Health Card",
        "dept": "Health And Family Welfare", "category": "health",
        "rules": [R_BPL],
        "benefit": {"amount_per_year": None,
                    "text_en": "Free treatment at listed hospitals (cover amount: check the official page)",
                    "source_url": None},
        "documents": ["aadhaar", "ration_card"],
        "verified": False,
    },
    {
        "id": "ex-servicemen-widow-id", "name": "Issue of Identity Card to Widow of Ex-Servicemen",
        "dept": "Sainik Welfare & Resettlement", "category": "welfare",
        "rules": [R("marital_status", "eq", "widow", "You are a widow"),
                  R("ex_serviceman_family", "true", None, "Your husband served in the armed forces")],
        "benefit": {"amount_per_year": None,
                    "text_en": "ID card that opens Sainik Welfare benefits for ex-servicemen widows",
                    "source_url": None},
        "verified": True,
    },
    {
        "id": "senior-citizen-card", "name": "Application for Senior Citizen Card",
        "dept": "Empowerment of Differently Abled and Senior Citizen", "category": "certificate",
        "rules": [R("age", "gte", 60, "You are 60 or older")],
        "benefit": {"amount_per_year": None, "text_en": "Card for senior citizen concessions and exemptions",
                    "source_url": None},
        "verified": True,
    },
    {
        "id": "death-certificate", "name": "Application for Death Certificate",
        "dept": "Planning, Programme Monitoring & Statistics Department", "category": "certificate",
        "rules": [R("marital_status", "eq", "widow", "Needed for widow pension (husband's death certificate)")],
        "benefit": {"amount_per_year": None, "text_en": "Husband's death certificate - needed for widow pension",
                    "source_url": None},
        "verified": True,
    },
    {
        "id": "income-certificate", "name": "Income Certificate", "dept": "Revenue Department",
        "category": "certificate", "rules": [],
        "benefit": {"amount_per_year": None, "text_en": "Needed for pensions and scholarships", "source_url": None},
        "verified": True,
    },
    {
        "id": "caste-certificate", "drop_docs": ["caste_certificate"], "name": "Caste Certificate", "dept": "Revenue Department",
        "category": "certificate", "rules": [],
        "benefit": {"amount_per_year": None, "text_en": "Needed for caste-based scholarships and reservations",
                    "source_url": None},
        "verified": True,
    },
    {
        "id": "residence-certificate", "name": "Residence Certificate", "dept": "Revenue Department",
        "category": "certificate", "rules": [],
        "benefit": {"amount_per_year": None, "text_en": "Needed for pension applications", "source_url": None},
        "verified": True,
    },
    {
        "id": "new-ration-card", "name": "New Ration Card", "dept": "Food And Civil Supplies Department",
        "category": "welfare", "rules": [],
        "benefit": {"amount_per_year": None, "text_en": "Ration card for subsidised food grains (if you don't have one)",
                    "source_url": None},
        "documents": ["aadhaar", "photo", "address_proof"],
        "verified": False,
    },
    {
        "id": "ssp-post-matric", "name": "State Scholarship Portal (Post-Matric)", "dept": "Centre for e-Governance",
        "category": "scholarship",
        "rules": [R("is_student", "true", None, "You are a student"), R_STUDENT_AGE,
                  R("age", "gte", 15, "You are studying after 10th (PUC / degree)")],
        "benefit": {"amount_per_year": None, "text_en": CHECK_AMT, "source_url": None},
        "documents": ["aadhaar", "caste_certificate", "income_certificate", "study_certificate", "bank_passbook"],
        "verified": False,
    },
    {
        "id": "bc-post-matric", "name": "Post-matric Scholarship to  BC Students",
        "dept": "Backward Classes Welfare Department", "category": "scholarship",
        "rules": [R("is_student", "true", None, "You are a student"), R_STUDENT_AGE,
                  R("age", "gte", 15, "You are studying after 10th (PUC / degree)"),
                  R("caste_category", "eq", "OBC", "You belong to a Backward Class (OBC)"),
                  R("annual_income", "lte", 250000, "Family income is under Rs 2.5 lakh a year")],
        "benefit": {"amount_per_year": None, "text_en": CHECK_AMT, "source_url": None},
        "verified": False,
    },
    {
        "id": "girl-tuition-fee", "name": "Tuition Fee Reimbursement for girl students pursuing general degree courses in government and aided",
        "dept": "Collegiate Education", "category": "scholarship",
        "rules": [R("gender", "eq", "female", "You are a girl student"),
                  R("is_student", "true", None, "You are a student"), R_STUDENT_AGE,
                  R("age", "gte", 17, "You are of degree-college age")],
        "benefit": {"amount_per_year": None, "text_en": "Tuition fee paid back for girls in government / aided degree colleges",
                    "source_url": None},
        "documents": ["aadhaar", "study_certificate", "bank_passbook"],
        "verified": False,
    },
    {
        "id": "soldier-children-scholarship", "name": "Scholarship to SC ST students and children of soldiers",
        "dept": "Collegiate Education", "category": "scholarship",
        "rules": [R("is_student", "true", None, "You are a student"), R_STUDENT_AGE,
                  R("ex_serviceman_family", "true", None, "Your parent served in the armed forces")],
        "benefit": {"amount_per_year": None, "text_en": CHECK_AMT, "source_url": None},
        "documents": ["aadhaar", "study_certificate", "bank_passbook", "ppo"],
        "verified": False,
    },
    {
        "id": "defence-kin-fee", "name": "Fee reimbursement for kin of defense personnel", "dept": "Technical Education",
        "category": "scholarship",
        "rules": [R("is_student", "true", None, "You are a student"), R_STUDENT_AGE,
                  R("ex_serviceman_family", "true", None, "Your parent served in the armed forces")],
        "benefit": {"amount_per_year": None, "text_en": "Fee paid back for technical courses (amount: check the official page)",
                    "source_url": None},
        "documents": ["aadhaar", "study_certificate", "bank_passbook", "ppo"],
        "verified": False,
    },
]

# catalogue document text -> contract docType (order matters: first match wins per line)
DOC_PATTERNS = [
    (r"death", "death_certificate"),
    (r"caste", "caste_certificate"),
    (r"income", "income_certificate"),
    (r"residence certificate", "residence_certificate"),
    (r"residential proof", "address_proof"),
    (r"age (certificate|proof)", "age_certificate"),
    (r"pension payment order|\bppo\b", "ppo"),
    (r"ration\s*card", "ration_card"),
    (r"\bepic\b|voter", "voter_id"),
    (r"aadh?aa?r|\bid proof|photo id", "aadhaar"),
    (r"address proof", "address_proof"),
    (r"bank|pass ?book", "bank_passbook"),
    (r"photo", "photo"),
    (r"marks card|school certificate|study", "study_certificate"),
    (r"disab|udid", "disability_certificate"),
]


def clean(x):
    x = "" if x is None else str(x)
    x = re.sub(r"<br\s*/?>|</p>|</li>", "\n", x, flags=re.I)
    x = re.sub(r"<[^>]+>", "", x)
    x = html.unescape(x).replace("�", "")
    x = re.sub(r"[ \t\r\xa0]+", " ", x)
    x = re.sub(r"\n\s*", "\n", x)
    return x.strip()


def map_docs(text):
    out = []
    for line in re.split(r"\n|(?=\b\d+\s*[.)])", text):
        low = line.lower()
        if "caste" in low and "income" in low:  # "Caste And Income Certificate"
            hits = ["caste_certificate", "income_certificate"]
        else:
            hits = [dt for pat, dt in DOC_PATTERNS if re.search(pat, low)][:1]
        for dt in hits:
            if dt not in out:
                out.append(dt)
    return out


def parse_days(x):
    m = re.match(r"\s*(\d+)", clean(x))
    return int(m.group(1)) if m else None


def is_na(x):
    return x.strip().upper() in ("", "NA", "N/A", "NONE", "NIL")


def fee_text(svc):
    fee, chg = clean(svc.get("Applicationfee")), clean(svc.get("chargers"))
    if is_na(fee) and is_na(chg):
        return "Fee: check at office"
    parts = []
    if is_na(fee) or re.fullmatch(r"rs\.?\s*0", fee.lower()):
        parts.append("No application fee")
    else:
        parts.append(f"Application fee: {fee}")
    if not is_na(chg):
        chg = chg if chg.lower().startswith("rs") else f"Rs. {chg}"
        parts.append(f"Service charge (at centre): {chg}")
    return " · ".join(parts) if parts else "Check at office"


# Central-government benefits that are NOT Seva Sindhu services (written in full here, not looked up).
# "apply_via": "rti" -> the Results card sends the citizen to the RTI flow instead of the Seva Sindhu pack.
SRC_SFP_CASE = "https://www.tribuneindia.com/news/india/soldiers-widow-gets-higher-pension-37-yrs-after-his-death"
NON_CATALOGUE = [
    {
        "id": "special-family-pension",
        "name": "Special Family Pension (Armed Forces)",
        "dept": "Ministry of Defence – Department of Ex-Servicemen Welfare (Central Govt)",
        "category": "pension",
        "for_relation": None,
        "benefit": {
            "amount_per_year": None,  # depends on the soldier's last pay
            "text_en": "Higher than ordinary family pension (60% of the soldier's last pay under the 7th Pay Commission), "
                       "with arrears from the date of death. Exact amount: ask the Record Office / SPARSH.",
            "source_url": SRC_SFP_CASE,
        },
        "delivery_days": None,
        "fee_text": "No fee · Ask through the unit Record Office, Zila Sainik Board or an RTI",
        "documents": ["death_certificate", "ppo", "aadhaar", "bank_passbook"],
        "documents_text": "Husband's death certificate · Medical Board proceedings (death attributable to / aggravated by service) · "
                          "Pension Payment Order (PPO) · Aadhaar · Bank passbook",
        "definition": "Paid to the family of a soldier whose death was attributable to or aggravated by military service, "
                      "instead of the lower ordinary family pension.",
        "eligibility_text": "Widow of a serving soldier whose death was caused or aggravated by military service.",
        "rules": [
            R("marital_status", "eq", "widow", "You are a widow"),
            R("ex_serviceman_family", "true", None, "Your husband served in the armed forces"),
            R("spouse_died_in_service", "true", None, "Your husband died while in service"),
            R("death_due_to_service", "true", None, "His illness was caused or made worse by military service"),
            R("family_pension_type", "neq", "special", "You are not yet getting the special family pension"),
        ],
        "verified": False,
        "source": "Govt of India",
        "apply_via": "rti",
    },
]


def main():
    cat = json.loads(CATALOGUE.read_text(encoding="utf-8"))
    out = []
    for c in CURATED:
        svc = next((s for s in cat if s.get("Service_name") == c["name"] and s.get("dept_name") == c["dept"]), None)
        if svc is None:
            raise SystemExit(f"not found in catalogue: {c['name']} / {c['dept']}")
        docs_text = clean(svc.get("supporting_documents"))
        elig = clean(svc.get("eligibility"))
        out.append({
            "id": c["id"],
            "name": svc["Service_name"],
            "dept": svc["dept_name"],
            "category": c["category"],
            "for_relation": None,
            "benefit": c["benefit"],
            "delivery_days": parse_days(svc.get("delivery")),
            "fee_text": fee_text(svc),
            "documents": [d for d in (c.get("documents") or map_docs(docs_text)) if d not in c.get("drop_docs", [])],
            "documents_text": docs_text if not is_na(docs_text) else "",
            "definition": clean(svc.get("definition")),
            "eligibility_text": elig if not is_na(elig) else "",
            "rules": c["rules"],
            "verified": c["verified"],
            "source": "Seva Sindhu",
        })
    out.extend(NON_CATALOGUE)
    OUT.parent.mkdir(parents=True, exist_ok=True)
    OUT.write_text(json.dumps(out, ensure_ascii=False, indent=2), encoding="utf-8")
    print(f"wrote {len(out)} schemes -> {OUT}")


if __name__ == "__main__":
    main()

# CONTRACT v5 – Full scheme catalogue (Seva Sindhu 1,624 + Central + Karnataka)

## Problem
Only the 20 hand-checked schemes in `schemes.json` have eligibility rules. The other ~1,600 Seva Sindhu services
(and every central / Karnataka scheme not on Seva Sindhu) are invisible to matching, so a person ends with 2–5 results.

## Goal
Every Seva Sindhu service + every major Central and Karnataka scheme gets machine-readable eligibility rules,
so the quick check can say "You may be eligible for N schemes", with a reality-check funnel that shrinks as you answer.

## Honesty rule (non-negotiable)
- Rules written from the official eligibility text = `rules_source: "official"`.
- Rules inferred from the service name / department / description = `rules_source: "ai_inferred"`;
  the UI shows "Eligibility estimated by AI – confirm at the office". Never present an estimate as official.
- Money: `amount_per_year` ONLY for a recurring cash benefit whose amount is published (pension, monthly allowance ×12,
  yearly scholarship). One-time grants → `amount_one_time`. Unknown → null. Never invent an amount.

## Profile fields rules may use (exact names)
| field | type / values |
|---|---|
| age | integer years |
| gender | "female" \| "male" \| "other" |
| marital_status | "married" \| "widow" \| "single" \| "divorced" \| "separated" |
| ration_card | "BPL" \| "AAY" \| "APL" \| "none" |
| annual_income | integer ₹ per year (family) |
| caste_category | "SC" \| "ST" \| "OBC" \| "GM" |
| is_student | bool |
| disability | bool |
| ex_serviceman_family | bool |
| receiving_pension | bool (already gets a govt pension) |
| owns_business | bool (runs a shop / business / factory) |
| is_farmer | bool (family farms or owns farm land) |
| occupation | "construction_worker" \| "unorganised_worker" \| "street_vendor" \| "fisher" \| "weaver_artisan" \| "driver" \| "govt_employee" \| "private_job" \| "none" |
| is_minority | bool (Muslim, Christian, Sikh, Buddhist, Jain, Parsi) |
| residence | "rural" \| "urban" |
| pregnant_or_new_mother | bool |

Ops: `eq`, `neq`, `in` (value = array), `gte`, `lte`, `gt`, `lt`, `true`, `false` (no value).
Each rule: `{ "field", "op", "value", "label_en" }` – label_en is a short plain-English line: "You are 60 or older".
Only add a rule when the condition is clearly implied. "Citizens in need of this service" → `rules: []` (open to all).

## Entry kinds
- `kind: "benefit"` – money, pension, scholarship, subsidy, loan subsidy, insurance, free item, housing, health cover.
- `kind: "service"` – certificate, licence, registration, permission, utility connection, record copy, grievance.
- `category`: pension | scholarship | welfare | health | housing | agriculture | employment | insurance | loan_subsidy |
  education | women_child | disability | food | transport | certificate | licence | registration | utility | other

## Agent output format (compact – manager merges with source data)
Seva Sindhu batches: `nammahakku/.builds/catalog/ss_<k>.json` = array of
`{ "i": <index in sevasindhu_services_clean.json>, "kind", "category", "rules": [...], "rules_source",
   "amount_per_year": n|null, "amount_one_time": n|null, "benefit_en": "one short line or null" }`

Central / Karnataka research: `nammahakku/.builds/catalog/central.json`, `karnataka.json` = array of
`{ "id": "kebab-case", "name", "dept", "level": "central"|"state", "kind", "category", "rules": [...],
   "rules_source": "official"|"ai_inferred", "amount_per_year", "amount_one_time", "benefit_en",
   "eligibility_text", "apply_url", "source_url" }`
Skip anything already on Seva Sindhu (same scheme) – the manager also de-duplicates by name.

## Manager (main session)
1. Questions for the new fields (kn/en/hi), engine update, merge script → `public/data/schemes.json` (curated 20 win).
2. Quick check: headline ₹ = Likely recurring cash only; count = Likely + Possible benefits; services counted separately.
3. Funnel = whole catalogue; Results paged + filters; "AI-estimated" badge.
4. Tests, phone + PC journeys, small commits.

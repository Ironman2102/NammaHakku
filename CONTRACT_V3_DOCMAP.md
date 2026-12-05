# NammaHakku v3 – Document flowchart map (READ FULLY)
Live hackathon (~45–60 min per agent). Manager = main session. Agents: do NOT git commit, do NOT start Vite (dev server runs at https://localhost:5173; it hot-reloads). Theme: use CSS variables from `frontend/src/index.css` only (Sanzo Wada No. 271: `--accent` pomegranate, `--primary/--success` green-blue, `--gray` cobalt green, `--bg-stage` deep slate, `--font-*`).

## What the user wants
A flowchart that starts at **Aadhaar** and branches by documents: each extra document narrows the set of Seva Sindhu services
(e.g. Aadhaar → 729 services → + Ration card → 222 → + Income certificate → … → leaf lists the actual services). It must cover
**every service in the catalogue that lists documents or eligibility (729 of 1,624)** – the other 895 list neither and go in one
"documents not listed – check at office" bucket. Implemented IN the project as an interactive page `/map`.

## Data (A-Docs) – source `backend/data/sevasindhu_services.json` (fields: dept_name, Service_name, definition, chargers, delivery, eligibility, procedure, supporting_documents, Applicationfee; HTML inside – strip)
`frontend/public/data/services_docs.json` – array, one per service that lists documents OR eligibility (729):
```
{ id:'ss-0001' (stable: index in catalogue), name:<exact Service_name>, dept, docs:[docKey...] (canonical, deduped, order as listed),
  docs_raw:<cleaned supporting_documents>, eligibility:<cleaned eligibility or ''>, delivery_days:number|null, fee:<cleaned text>,
  extraction:'rules'|'llm'|'mixed', unmatched:[raw fragments not mapped] }
```
`frontend/public/data/doc_catalog.json` – array of canonical documents:
```
{ key:'aadhaar', label:{en,kn,hi}, icon:'🪪', how_to_get:{en,kn}, count:<#services needing it>, aliases:[regex strings used] }
```
Aadhaar is the ROOT: treat `aadhaar` as required by every service (Seva Sindhu login/e-KYC), but keep a flag `aadhaar_listed:true|false` per service.
Canonical keys must include at least: aadhaar, ration_card, photo, address_proof, voter_id, pan, bank_passbook, income_certificate,
caste_certificate, birth_certificate, death_certificate, age_proof, study_certificate (marks cards/SSLC/TC), land_records (RTC/pahani/khata),
disability_certificate, residence_certificate, self_declaration, application_form, affidavit, ppo/pension_papers, salary_certificate,
property_documents, business_registration/trade_licence, medical_certificate, marriage_certificate, police/NOC, previous_certificate, other.
Mapping = keyword/regex rules first; leftovers via local Qwen (Ollama http://127.0.0.1:11434 `qwen3:8b`, `think:false`, `format:'json'`) in batches; report coverage.

## Tree (A-Tree) – `frontend/src/lib/docTree.js` (pure ES module) + `docTree.test.mjs`
```
buildTree(services, catalog, {leafMax=12, maxDepth=8}) → node
node = { id, doc:<key added at this node | 'aadhaar' at root | '__other' for remainder>, path:[docKeys], label:{en,kn,hi},
         count:<services under node>, children:[node], services:[serviceId] (only on leaves) }
```
Algorithm: root = all services (path ['aadhaar']). At a node, pick the document D (not in path) that appears in the most of the node's
services; child "+D" = those services that require D (recurse with path+[D]); remainder (services NOT requiring D) continues splitting
at the same level as sibling branches "+D2", "+D3"… so siblings are disjoint and counts add up to the parent; stop when ≤ leafMax services
or no more documents → leaf. Every service appears in exactly one leaf. Also export:
`walletMatch(services, walletDocKeys)` → `{ready:[ids] (all required docs held), oneAway:[{id, missing}], twoPlus:number}` (aadhaar counts as held),
`pathTo(tree, serviceId)`, `searchServices(services, query)`, `docKeyForWallet(walletType)` mapping store doc types (aadhaar, ration_card, voter_id, bank_passbook, photo, income_certificate, death_certificate, ppo, caste_certificate, age_certificate, residence_certificate, address_proof, disability_certificate, study_certificate) → catalog keys.

## Page (A-MapUI) – route `/map` (manager registers it) → `frontend/src/screens/map/DocMap.jsx` (+ `docmap.css`, optional subcomponents in `screens/map/`)
- **Laptop (≥960px):** full-bleed (`className="full-bleed"` on root) interactive flowchart: left-to-right tree from **Aadhaar (729)**; nodes are document chips with icon + label + count bubble; click to expand/collapse; pan (drag) + zoom (wheel/buttons) + "fit"; leaf nodes show "N services" → side panel listing the services (name, dept, docs as chips, delivery days, fee) with search; the user's wallet documents (from `src/lib/store.js` → `state.docs[activeProfileId]`) are highlighted, and a top banner "With your documents you can apply for X services · Y are one document away" (walletMatch). Breadcrumb of the current path. Draw edges with SVG (curved), animate expand.
- **Phone (<768px):** NO long scrolling: a drill-down "narrowing" UI – big current count ("729 services"), the current path as chips, and the next 4–6 documents as big buttons ("+ Ration card → 222"); tap to narrow; back; when ≤12 show the service list (compact, this list may scroll); same wallet banner.
- Service detail (both): exact name, dept, required docs with ✅ (held) / ⚠️ (missing) vs wallet, delivery days, fee, "Open Seva Sindhu" (https://sevaone.karnataka.gov.in/services/) + "Copy service name"; if the service id matches a curated scheme in `/data/schemes.json` by name, also "Ready-to-apply pack" → `/apply/:schemeId`.
- Strings en/kn/hi in `frontend/src/i18n/docmap.js` (manager wires it into i18n index). Data loaded from `/data/services_docs.json`, `/data/doc_catalog.json` and `buildTree` from `src/lib/docTree.js`.

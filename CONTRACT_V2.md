# NammaHakku v2 – "Money first" redesign (READ FULLY, then also CONTRACT.md for shared modules)

Live hackathon, time-critical (~45–60 min per agent). Manager = main session (integrates, tests, commits). Agents: **do not git commit**.

## Goal (from the user)
1. Opening the app must NOT start with navigating/uploading photos. It immediately asks a short set of questions (tap or speak),
   then shows the **total ₹ the person is eligible for (all schemes combined)** – the hook. Only AFTER they see the amount do we ask
   for document photos ("Claim it") → wallet → confirm → Ready-to-Apply pack.
2. **Two separate UIs**: a **phone** UI and a **laptop** UI (an interactive, impressive demo page for judges on a big screen).
3. **New theme – no RVU gold/navy.** Any modern theme; user will send reference designs later, so ALL colours must come from CSS
   variables (no hard-coded hex in components) so the theme can be swapped in one file.

## NEW (user, latest): MRE-style scroll landing + Sanzo Wada palette
- **Palette (REPLACED No. 340 – its orange-on-black looked like MRE): Sanzo Wada, "A Dictionary of Color Combinations" (配色総鑑), Combination No. 271:**
  Pomegranite Purple `#b71f57` · Cobalt Green `#96d1aa` · Green Blue `#099197` · Deep Slate Green `#112f2c`.
  Mapping: `--ink` / `--text` = Deep Slate Green; `--bg-stage` = deep shade of it (≈#0c211f); `--accent` = Pomegranite tint ≈#c54c79
  (money, CTAs, ₹ numbers; inside `.dark` it becomes `--accent-on-dark` ≈#d4799a with stage-coloured `--on-accent`); `--accent-strong` /
  `--danger` = Pomegranite `#b71f57`; `--primary` ≈#0b787c / `--success` = Green Blue (eligible, progress, "Likely"); `--gray` / borders /
  light tints = Cobalt Green. Light screens: pale mint paper (≈#eef3ec) with Deep Slate Green text. Only tints/shades of these four
  (color-mix allowed). Raw colours: `--wada-pomegranate --wada-cobalt --wada-greenblue --wada-slate --wada-deep` (old `--wada-peach/sea/gray/black`
  are aliases). Credit in a footer: "Colours: Sanzo Wada, A Dictionary of Color Combinations, No. 271".
- **Scroll reference:** the user's Merchant Reality Engine landing. Read these before building:
  `C:/Users/sriya/Documents/MRE/Merchant-RealityEngine/frontend/src/components/home/Landing.tsx` (`SceneHero`),
  `.../frontend/src/hooks/useHomeMotion.ts`, and CSS `.mre-scene-*`, `.mre-chapter`, `.mre-progress`, `.mre-hero-title` in `.../frontend/src/styles/index.css`.
  Pattern: a tall track (~500vh) + a sticky 100svh stage. Scroll progress p∈[0,1] drives numbered chapters ("01 / 04") that fade and rise in bands,
  side progress ticks, an animated visual on the stage, and at the end a giant hero title (bold display + *serif italic* emphasis word) with CTAs.
  Below it, sections reveal on scroll via GSAP (`gsap` + ScrollTrigger installed) using `data-reveal` / `data-stagger`. `prefers-reduced-motion` = no animation.
- **New agent A-Story** owns the landing page `/` (Home.jsx). A-Flow no longer owns Home.jsx.

## Ownership (edit ONLY your files)
| Agent | Owns |
|---|---|
| A-Story | `frontend/src/screens/Home.jsx`, `frontend/src/screens/home/*` (scroll scene components + `home.css`), `frontend/src/i18n/home.js` |
| A-Theme | `frontend/src/index.css`, `frontend/src/components/{ui,Layout}.jsx`, `frontend/index.html`, `frontend/public/{logo.svg,favicon.svg,icon-maskable.svg,manifest.webmanifest,icon-192.png,icon-512.png}`, and ONLY colour literals inside: `screens/{Privacy,Who,Settings,Wallet,Confirm,Letter,Family,LifeEvents,Apply,LoginGuide,Tracker,Rti,RtiResult,RtiSend,RtiPrint}.jsx` |
| A-Flow | `frontend/src/lib/quickcheck.js` (the engine), `frontend/src/screens/check/Check.jsx` (route wrapper choosing Phone/Laptop), `frontend/src/screens/{Questions,Results}.jsx`, `frontend/src/lib/{matching,questions}.js` (+ `matching.test.mjs`), `frontend/src/i18n/{results,check}.js` |
| A-Phone | `frontend/src/screens/check/CheckPhone.jsx`, `frontend/src/screens/check/phone.css` |
| A-Laptop | `frontend/src/screens/check/CheckLaptop.jsx`, `frontend/src/screens/check/laptop.css` |
| Manager | `CONTRACT*.md`, `frontend/src/routes.js`, `frontend/vite.config.js`, `frontend/src/lib/{store,api,privacy}.js` |

## Theme tokens (A-Theme defines in index.css; everyone uses ONLY these)
`--primary --primary-strong --primary-soft --on-primary --accent --accent-soft --on-accent --ink --bg --bg-elev --card --text --muted --border --success --success-soft --warning --warning-soft --danger --danger-soft --info --radius --radius-lg --shadow --shadow-lg --font --font-kn --grad-hero` (a gradient for hero/meter areas).
Keep old names (`--navy --gold --gold-soft --green --green-soft --amber --amber-soft --red --red-soft --grey --grey-soft`) as **aliases** pointing to the new tokens so untouched code keeps working. Utility classes from CONTRACT.md stay (`.btn .card .chip ...`).
Phone/Laptop CSS must use `var(--…)` only. Kannada text must stay very legible.

## Routes (manager adds to routes.js)
- `/check` → `screens/check/Check.jsx` (A-Flow): renders `<CheckLaptop/>` when viewport ≥ 960px wide, else `<CheckPhone/>`; `?view=phone|laptop` forces one (handy for demo). Both receive no props – they call the hook.
- Home (`/`, A-Story) = scroll story landing; its CTAs go to `/check` directly (no privacy gate; one-line privacy note on the check screen instead). `/questions` redirects to `/check`.
- After the reveal: CTA "Claim ₹X – add your documents" → `/wallet` → `/confirm` → `/results`. Results keeps the "Apply" buttons → `/apply/:id`.

## The engine – `useQuickCheck()` from `src/lib/quickcheck.js` (A-Flow implements; UIs consume EXACTLY this)
```js
const qc = useQuickCheck()
qc.lang                 // 'kn'|'en'|'hi'
qc.t(key)               // i18n lookup (dict src/i18n/check.js, falls back to common)
qc.profile              // active profile (auto-created relation 'self' if none)
qc.schemesLoaded        // bool
qc.question             // current question {field, type:'yesno'|'number'|'choice', options?:[{value,label:{en,kn,hi}}], q:{en,kn,hi}} | null
qc.questionText         // q[lang] convenience
qc.step, qc.maxSteps    // 1-based index of current question, planned max (e.g. 10)
qc.history              // [{field, questionText, value, valueLabel}] answered so far (for a timeline)
qc.answer(value)        // save answer (value per type; null = "don't know") → advances
qc.dontKnow()           // = answer(null)
qc.back()               // undo last answer
qc.voice(text, lang)    // async: interpret spoken text for the CURRENT question via api.extractProfile → returns {value, valueLabel} (does NOT save; UI confirms then calls answer(value))
qc.matches              // matchSchemes(profile) without 'check' entries: [{scheme, status:'likely'|'possible', met:[label_en], unknown:[field]}]
qc.likely, qc.possible  // filtered arrays
qc.totalLikely          // ₹/year from Likely benefits (number)
qc.totalPossible        // ₹/year extra if Possible ones are confirmed (number)
qc.newlyAdded           // [schemeId] that became likely/possible with the LAST answer (for pop-in animations)
qc.done                 // true when no more questions (or user pressed finish)
qc.finish()             // mark done (shows reveal); qc.reset() restart; qc.goClaim() → navigate('/wallet')
qc.goResults()          // navigate('/results')
```
Questions asked document-free FIRST: age, gender, marital_status, ration_card (BPL/APL/AAY/don't know), monthly_income, ex_serviceman_family,
receiving_pension, is_student, disability, caste_category … chosen by usefulness (nextQuestion), stop after ~10 or when nothing left.
Each answer re-runs matching locally (instant, no network). Voice uses `api.extractProfile(text, field, LANG_CODE[lang])`.

## UI requirements
**Phone (A-Phone):** one question per screen, huge tap targets, mic button (A3's `MicButton`), 🔊 `SpeakButton` for the question, sticky live
**₹ meter** at top that animates up when money is added, small "schemes found: N" pill, progress dots, back. On `qc.done`: full-screen
**reveal** – count-up animation to ₹ total, confetti-ish burst (CSS only), list of top schemes (name + ₹ + Likely/Possible chip),
big CTA "Claim ₹X – add your documents" (qc.goClaim) + secondary "See all details" (qc.goResults). Kannada default.
**Laptop (A-Laptop):** demo-grade split screen. Left 55%: current question large (presenter can read from across a room), answer buttons,
mic, history timeline of answers (editable via back). Right 45%: **live eligibility panel** – big animated ₹ counter (count-up on change),
scheme cards that **pop/slide in** (use qc.newlyAdded) with status chips and ₹, "possible +₹Y if confirmed" line, maybe a progress ring.
Top bar: logo, language switch (kn/en/hi), a "Demo persona" button that auto-answers Lakshmi's answers with ~1s delay each
(age 58, female, widow, BPL, 8000/month, army family yes, receiving pension no, student no, disability no) so the judges see the
meter climb live. On done: right panel becomes the reveal + CTAs (same as phone). Must look great at 1366×768 and 1920×1080.
Both: no hard-coded colours, smooth CSS transitions, `prefers-reduced-motion` respected, works without backend (voice just shows an error).

## Verify (each agent)
`cd frontend && npx vite build --outDir ../.builds/<agent> --emptyOutDir` must pass. Visual check with Playwright (python, `p.chromium.launch(channel="msedge")`,
`ignore_https_errors=True`) against the manager's running dev server **https://localhost:5173** (do NOT start your own Vite; it hot-reloads your edits).
Phone at 390×844, laptop at 1366×768 and 1920×1080. Final report: files, screenshots, what works, gaps.

# NammaHakku v4 – Two separate devices: PC app + phone app (READ FULLY)
Live hackathon (~45 min per agent). Manager = main session. Agents: do NOT git commit, do NOT start Vite (dev server https://localhost:5173 hot-reloads).

## User feedback
On a laptop, after the money-first check (which is full-screen), every following screen (documents, confirm, results, apply, RTI…) shrinks
into a ~480px phone strip in the middle of the screen – "very unpleasant". The user wants **two separate devices: one PC app and one phone app,
NOT merged** – same theme only. PC screens must fully cover the screen like a real desktop web app. Phone screens stay EXACTLY as they are.
Also: the questions are unclear (handled by A-Questions).

## How it works (manager glue – already done)
- `src/lib/device.js`: `useDevice()` → 'pc' (≥960px) | 'phone'; `?view=pc|phone` forces it for the session.
- `src/routes.js`: for every route, if a file `src/screens/pc/<Name>PC.jsx` exists it is used on PC automatically, else the phone screen.
  Names: Privacy, Who, Settings, Wallet, Confirm, Letter, Results, Family, LifeEvents, Apply, LoginGuide, Tracker, Rti, RtiResult, RtiSend, RtiPrint.
  (`/`, `/check`, `/map` already have their own PC versions.)
- **NEVER edit the phone screens** (`src/screens/*.jsx`). You may IMPORT their exported helpers (e.g. Results.jsx exports `M, useSchemes, useT, SchemeCard, inr`; Apply.jsx exports `useSchemes, tr, appIdFor, docLabel, docFileName, formRows, toJpeg, downloadDataUrl, CopyButton`; RtiResult.jsx exports helpers used by RtiSend/RtiPrint) or copy logic into your PC file. Reuse `src/lib/*` (store, api, privacy, matching, quickcheck, ocr, docTree) and `src/components/*` (SpeakButton, MicButton, ui.jsx).

## PC shell – `src/components/pc/PCLayout.jsx` + `src/components/pc/pc.css` (A-PCShell owns)
Props (stable contract): `<PCLayout title subtitle? actions? aside? wide? back?>{children}</PCLayout>`
- Full viewport, root has `className="full-bleed"` (lifts the 480px #root cap). Left **sidebar** (≈248px, deep slate `--bg-stage`): logo/wordmark, nav
  links with icons + active state: Home `/`, Check what I'm owed `/check`, My benefits `/results`, Documents `/wallet`, Document map `/map`,
  Applications `/tracker`, Pension stopped? (RTI) `/rti`, Explain a letter `/letter`, Family `/family`, Life changes `/life`, Settings `/settings`;
  bottom: language switch ಕನ್ನಡ | English | हिंदी (`actions.setLang`), active profile name, palette credit "Sanzo Wada No. 271".
- Main area: top bar (breadcrumb/back, page `title` big display type, `subtitle`, `actions` slot on the right), content max-width ~1280px with
  generous padding; optional right `aside` column (≈360px) for summaries/sticky panels. Light background `--bg`, cards `--card`.
- Utility classes in pc.css for PC screens: `.pc-grid-2`, `.pc-grid-3`, `.pc-card`, `.pc-section`, `.pc-sticky`, `.pc-table`, `.pc-kpi`, `.pc-toolbar`.
- Colours ONLY via CSS variables (Sanzo Wada No. 271 tokens in index.css). Kannada via `--font-kn`.

## Questions (A-Questions)
Make every question crystal-clear for a low-literacy citizen and a judge: short plain question + one-line helper ("why we ask" / example),
clear answer labels with icons, consistent "Don't know". Update `src/lib/questions.js` (add `help:{en,kn,hi}` per question; may refine `q` and
option labels – keep `field`/values unchanged) and show `help` under the question in BOTH `screens/check/CheckLaptop.jsx` and `CheckPhone.jsx`
(A-Questions may edit only the question/help rendering lines in those two files).

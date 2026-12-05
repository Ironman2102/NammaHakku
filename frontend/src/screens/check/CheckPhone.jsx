// Owner: A-Phone. Phone UI for the money-first quick check (see CONTRACT_V2.md "Phone").
// Question mode: sticky live ₹ meter + one big question per screen (tap / speak).
// Reveal mode (qc.done): dark full-screen celebration of the yearly ₹ total, then "Claim it".
import { useEffect, useRef, useState } from 'react'
import * as QC from '../../lib/quickcheck.js'
import MicButton from '../../components/MicButton.jsx'
import SpeakButton from '../../components/SpeakButton.jsx'
import { LANG_CODE } from '../../lib/api.js'
import { REASON, biggestCut } from '../../lib/funnel.js'
import './phone.css'

const { useQuickCheck } = QC

// ---- local fallback strings (used only when qc.t(key) has no translation) ----
const L = {
  en: {
    qc_meter: 'You could get', qc_per_year: '/ year', qc_possible_more: '+₹{x} possible',
    qc_found_n: '{n} schemes found', qc_progress: 'Question {n} of {x}', qc_back: 'Back',
    qc_yes: 'Yes', qc_no: 'No', qc_dont_know: "Don't know", qc_next: 'Next',
    qc_speak: 'or say your answer', qc_heard: 'I heard: {x}', qc_confirm: 'Yes, correct', qc_retry: 'Try again',
    qc_voice_error: "Sorry, I couldn't understand. Please tap an answer.", qc_voice_busy: 'Understanding…',
    qc_privacy: 'Your answers stay on this phone. Nothing is uploaded.',
    qc_loading: 'Getting schemes ready…', qc_finish: 'Show my money',
    qc_age_unit: 'years', qc_income_unit: '₹ per month', qc_income_hint: 'Whole family, every month',
    qc_reveal_kicker: 'Your hakku', qc_meter_label: 'a year you could be getting',
    qc_reveal_schemes: '{n} schemes you may be eligible for',
    qc_reveal_extra: '+₹{x} more a year if the “Possible” ones are confirmed',
    qc_top: 'Top schemes for you', qc_likely: 'Likely', qc_possible: 'Possible', qc_amount_check: 'amount: check',
    qc_claim_cta: 'Claim ₹{x} – add your documents', qc_claim_plain: 'Claim it – add your documents',
    qc_see_details: 'See all details', qc_start_again: 'Start again', qc_and_more: '+ {n} more schemes', qc_ph_speak: 'Speak', qc_none: 'No schemes found yet. Try again with more answers.',
    fn_label: 'Still open to you', fn_of: 'of {x} schemes & services', fn_start: '{x} Central and Karnataka schemes and services. Let’s see which are really for you.',
    fn_cut: 'ruled out', fn_reason: 'That removes {r}.', fn_same: 'No change – your answer keeps these open.', fn_left: '{n} still open to you', fn_continue: 'Continue',
    fn_reality: 'Reality check: {x} → {n} are really for you',
    fn_services: '+ {n} services you can use (certificates, cards, records)',
  },
  kn: {
    qc_meter: 'ನಿಮಗೆ ಸಿಗಬಹುದು', qc_per_year: '/ ವರ್ಷ', qc_possible_more: '+₹{x} ಸಾಧ್ಯತೆ',
    qc_found_n: '{n} ಯೋಜನೆಗಳು ಸಿಕ್ಕಿವೆ', qc_progress: 'ಪ್ರಶ್ನೆ {n} / {x}', qc_back: 'ಹಿಂದೆ',
    qc_yes: 'ಹೌದು', qc_no: 'ಇಲ್ಲ', qc_dont_know: 'ಗೊತ್ತಿಲ್ಲ', qc_next: 'ಮುಂದೆ',
    qc_speak: 'ಅಥವಾ ಉತ್ತರ ಹೇಳಿ', qc_heard: 'ನಾನು ಕೇಳಿದ್ದು: {x}', qc_confirm: 'ಹೌದು, ಸರಿ', qc_retry: 'ಮತ್ತೆ ಹೇಳಿ',
    qc_voice_error: 'ಕ್ಷಮಿಸಿ, ಅರ್ಥವಾಗಲಿಲ್ಲ. ದಯವಿಟ್ಟು ಉತ್ತರ ಒತ್ತಿ.', qc_voice_busy: 'ಅರ್ಥ ಮಾಡಿಕೊಳ್ಳುತ್ತಿದೆ…',
    qc_privacy: 'ನಿಮ್ಮ ಉತ್ತರಗಳು ಈ ಫೋನ್‌ನಲ್ಲೇ ಇರುತ್ತವೆ. ಏನೂ ಅಪ್‌ಲೋಡ್ ಆಗುವುದಿಲ್ಲ.',
    qc_loading: 'ಯೋಜನೆಗಳನ್ನು ಸಿದ್ಧಪಡಿಸುತ್ತಿದೆ…', qc_finish: 'ನನ್ನ ಹಣ ತೋರಿಸಿ',
    qc_age_unit: 'ವರ್ಷ', qc_income_unit: '₹ ತಿಂಗಳಿಗೆ', qc_income_hint: 'ಇಡೀ ಕುಟುಂಬ, ಪ್ರತಿ ತಿಂಗಳು',
    qc_reveal_kicker: 'ನಿಮ್ಮ ಹಕ್ಕು', qc_meter_label: 'ಪ್ರತಿ ವರ್ಷ ನಿಮಗೆ ಸಿಗಬಹುದಾದ ಹಣ',
    qc_reveal_schemes: 'ನಿಮಗೆ ಸಿಗಬಹುದಾದ {n} ಯೋಜನೆಗಳು',
    qc_reveal_extra: '“ಸಾಧ್ಯತೆ” ಯೋಜನೆಗಳು ಖಚಿತವಾದರೆ ವರ್ಷಕ್ಕೆ +₹{x} ಹೆಚ್ಚು',
    qc_top: 'ನಿಮಗಾಗಿ ಮುಖ್ಯ ಯೋಜನೆಗಳು', qc_likely: 'ಸಿಗುವ ಸಾಧ್ಯತೆ ಹೆಚ್ಚು', qc_possible: 'ಸಾಧ್ಯತೆ', qc_amount_check: 'ಮೊತ್ತ: ಪರಿಶೀಲಿಸಿ',
    qc_claim_cta: '₹{x} ಪಡೆಯಿರಿ – ದಾಖಲೆ ಸೇರಿಸಿ', qc_claim_plain: 'ಪಡೆಯಿರಿ – ದಾಖಲೆ ಸೇರಿಸಿ',
    qc_see_details: 'ಎಲ್ಲಾ ವಿವರ ನೋಡಿ', qc_start_again: 'ಮತ್ತೆ ಶುರು ಮಾಡಿ', qc_and_more: '+ ಇನ್ನೂ {n} ಯೋಜನೆಗಳು', qc_ph_speak: 'ಹೇಳಿ', qc_none: 'ಇನ್ನೂ ಯೋಜನೆಗಳು ಸಿಕ್ಕಿಲ್ಲ. ಮತ್ತೆ ಪ್ರಯತ್ನಿಸಿ.',
    fn_label: 'ನಿಮಗೆ ಇನ್ನೂ ತೆರೆದಿರುವ ಸೇವೆಗಳು', fn_of: '{x} ಯೋಜನೆ ಮತ್ತು ಸೇವೆಗಳಲ್ಲಿ', fn_start: 'ಕೇಂದ್ರ ಮತ್ತು ಕರ್ನಾಟಕದ {x} ಯೋಜನೆ ಮತ್ತು ಸೇವೆಗಳು. ನಿಜವಾಗಿ ನಿಮಗೆ ಯಾವುವು ಎಂದು ನೋಡೋಣ.',
    fn_cut: 'ಹೊರಗಿಡಲಾಗಿದೆ', fn_reason: 'ಇದರಿಂದ {r} ಹೊರಗೆ.', fn_same: 'ಬದಲಾವಣೆ ಇಲ್ಲ – ಈ ಸೇವೆಗಳು ಇನ್ನೂ ತೆರೆದಿವೆ.', fn_left: 'ಇನ್ನೂ {n} ನಿಮಗೆ ತೆರೆದಿವೆ', fn_continue: 'ಮುಂದೆ',
    fn_reality: 'ನಿಜಸ್ಥಿತಿ: {x} → ನಿಮಗೆ ನಿಜವಾಗಿ {n}',
    fn_services: '+ ನೀವು ಬಳಸಬಹುದಾದ {n} ಸೇವೆಗಳು (ಪ್ರಮಾಣಪತ್ರ, ಕಾರ್ಡ್, ದಾಖಲೆ)',
  },
  hi: {
    qc_meter: 'आपको मिल सकता है', qc_per_year: '/ साल', qc_possible_more: '+₹{x} संभव',
    qc_found_n: '{n} योजनाएँ मिलीं', qc_progress: 'प्रश्न {n} / {x}', qc_back: 'पीछे',
    qc_yes: 'हाँ', qc_no: 'नहीं', qc_dont_know: 'पता नहीं', qc_next: 'आगे',
    qc_speak: 'या जवाब बोलिए', qc_heard: 'मैंने सुना: {x}', qc_confirm: 'हाँ, सही है', qc_retry: 'फिर से बोलें',
    qc_voice_error: 'माफ़ कीजिए, समझ नहीं आया। कृपया जवाब दबाएँ।', qc_voice_busy: 'समझ रहे हैं…',
    qc_privacy: 'आपके जवाब इसी फ़ोन में रहते हैं। कुछ भी अपलोड नहीं होता।',
    qc_loading: 'योजनाएँ तैयार हो रही हैं…', qc_finish: 'मेरा पैसा दिखाएँ',
    qc_age_unit: 'साल', qc_income_unit: '₹ हर महीने', qc_income_hint: 'पूरा परिवार, हर महीने',
    qc_reveal_kicker: 'आपका हक़', qc_meter_label: 'हर साल जो आपको मिल सकता है',
    qc_reveal_schemes: '{n} योजनाएँ जिनके आप पात्र हो सकते हैं',
    qc_reveal_extra: '“संभव” योजनाएँ पक्की हों तो हर साल +₹{x} और',
    qc_top: 'आपके लिए मुख्य योजनाएँ', qc_likely: 'संभावित', qc_possible: 'संभव', qc_amount_check: 'राशि: जाँचें',
    qc_claim_cta: '₹{x} पाएँ – दस्तावेज़ जोड़ें', qc_claim_plain: 'पाएँ – दस्तावेज़ जोड़ें',
    qc_see_details: 'सभी विवरण देखें', qc_start_again: 'फिर से शुरू करें', qc_and_more: '+ {n} और योजनाएँ', qc_ph_speak: 'बोलें', qc_none: 'अभी कोई योजना नहीं मिली।',
    fn_label: 'आपके लिए अब भी खुली', fn_of: '{x} योजनाओं और सेवाओं में से', fn_start: 'केंद्र और कर्नाटक की {x} योजनाएँ और सेवाएँ। देखें कौन-सी सच में आपके लिए हैं।',
    fn_cut: 'हटाई गईं', fn_reason: 'इससे {r} हट गईं।', fn_same: 'कोई बदलाव नहीं – ये सेवाएँ अब भी खुली हैं।', fn_left: '{n} अब भी आपके लिए खुली', fn_continue: 'आगे',
    fn_reality: 'सच्चाई: {x} → {n} सच में आपके लिए',
    fn_services: '+ {n} सेवाएँ जो आप इस्तेमाल कर सकते हैं (प्रमाणपत्र, कार्ड, रिकॉर्ड)',
  },
}

const fill = QC.fmt || ((s, vars = {}) => String(s ?? '').replace(/\{(\w+)\}/g, (m, k) => (vars[k] ?? m)))
const inr = n => Math.round(Number(n) || 0).toLocaleString('en-IN')

const ICONS = {
  female: '👩', male: '👨', other: '🧑',
  married: '💍', widow: '🕊️', single: '🙋', divorced: '💔', separated: '↔️',
  BPL: '🟨', AAY: '🟥', APL: '⬜', none: '🚫',
  SC: '🏷️', ST: '🏷️', OBC: '🏷️', GM: '🏷️',
  ordinary: '📄', special: '⭐',
}
const FIELD_ICON = {
  age: '🎂', gender: '🧍', marital_status: '💍', ration_card: '🪪', monthly_income: '💰',
  ex_serviceman_family: '🎖️', spouse_died_in_service: '🎖️', death_due_to_service: '🎖️', family_pension_type: '📜',
  receiving_pension: '🧾', is_student: '🎓', disability: '♿', caste_category: '🏷️',
}

const reducedMotion = () => typeof window !== 'undefined' && window.matchMedia?.('(prefers-reduced-motion: reduce)').matches

/** Animated number that counts from its previous value (or `from`) to `value`. */
function useCountUp(value, { from, ms = 900 } = {}) {
  const target = Number(value) || 0
  const [shown, setShown] = useState(from ?? target)
  const cur = useRef(from ?? target)
  useEffect(() => {
    if (reducedMotion()) { cur.current = target; setShown(target); return }
    const start = cur.current, t0 = performance.now()
    let raf
    const tick = now => {
      const p = Math.min(1, (now - t0) / ms)
      const e = 1 - Math.pow(1 - p, 3)
      cur.current = start + (target - start) * e
      setShown(cur.current)
      if (p < 1) raf = requestAnimationFrame(tick)
    }
    raf = requestAnimationFrame(tick)
    return () => cancelAnimationFrame(raf)
  }, [target, ms])
  return shown
}

/** Manager: compact option labels on phones – drop a trailing (explanation) */
const shortLabel = t => String(t).replace(/\s*[（(][^)）]*[)）]\s*$/, '') || String(t)

export default function CheckPhone() {
  const qc = useQuickCheck({ funnel: true }) || {}
  const lang = qc.lang || 'kn'
  const T = (key, vars) => {
    let s = qc.t?.(key)
    if (!s || s === key) s = L[lang]?.[key] ?? L.en[key] ?? key
    return vars ? fill(s, vars) : s
  }
  return (
    <div className={`ph ph-lang-${lang}`} lang={lang}>
      {qc.done ? <Reveal qc={qc} T={T} lang={lang} /> : <Ask qc={qc} T={T} lang={lang} />}
    </div>
  )
}

// ------------------------------------------------------------------ question mode
// Layout (A-PhoneLite): .ph is a 100svh flex column – compact sticky meter, question + Listen in one block,
// answers flex to fill, bottom action row (Don't know · [Next] · mic). Nothing below the fold.
function Meter({ qc, T }) {
  const total = useCountUp(qc.totalLikely)
  const n = (qc.likely?.length || 0) + (qc.possible?.length || 0)
  const fresh = (qc.newlyAdded?.length || 0) > 0
  const [bump, setBump] = useState(0)
  const prev = useRef(qc.totalLikely || 0)
  useEffect(() => {
    if ((qc.totalLikely || 0) > prev.current) setBump(b => b + 1)
    prev.current = qc.totalLikely || 0
  }, [qc.totalLikely])
  return (
    <div className="ph-meter" aria-live="polite">
      <div className="ph-meter-main">
        <div className="ph-mono ph-meter-label">
          {T('qc_meter')}
          {qc.totalPossible > 0 ? <span className="ph-meter-possible"> · {T('qc_possible_more', { x: inr(qc.totalPossible) })}</span> : null}
        </div>
        <div key={bump} className={`ph-meter-amt${bump ? ' bump' : ''}`}>
          <span className="ph-rupee">₹</span>{inr(total)}<span className="ph-meter-per">{T('qc_per_year')}</span>
        </div>
      </div>
      <div key={fresh ? qc.newlyAdded.join(',') : 'idle'} className={`ph-pill${fresh ? ' pulse' : ''}`}>
        <span className="ph-pill-dot" aria-hidden="true" />{T('qc_found_n', { n })}
      </div>
    </div>
  )
}

/** Reality-check meter: services still open (only goes down) + a shrinking bar. */
function FunnelMeter({ qc, T }) {
  const f = qc.funnel
  const shown = useCountUp(f.open, { ms: 1100 })
  const pct = f.total ? (f.open / f.total) * 100 : 100
  return (
    <div className="ph-meter fn-meter" aria-live="polite">
      <div className="ph-meter-main">
        <div className="ph-mono ph-meter-label">{T('fn_label')}</div>
        <div className="ph-meter-amt fn-amt">{Math.round(shown).toLocaleString('en-IN')}
          <span className="ph-meter-per">{T('fn_of', { x: f.total.toLocaleString('en-IN') })}</span>
        </div>
        <div className="fn-bar" aria-hidden="true"><i style={{ width: pct + '%' }} /></div>
        {!(qc.history?.length) ? <div className="fn-start">🪪 {T('fn_start', { x: f.total.toLocaleString('en-IN') })}</div> : null}
      </div>
    </div>
  )
}

/** Noom-style insight card after each answer: big "−184", why, and what's left. Tap or wait to continue. */
function Insight({ qc, T, lang }) {
  const f = qc.funnel
  const prev = useRef(null)
  const [card, setCard] = useState(null)
  const answered = qc.history?.length || 0
  const lastAns = useRef(answered)
  useEffect(() => {
    if (!f) return
    const before = prev.current
    prev.current = f
    const grew = answered > lastAns.current
    lastAns.current = answered
    if (!before || !grew) { if (!grew) setCard(null); return }
    const cutN = before.open - f.open
    const why = biggestCut(before, f)
    setCard({ k: answered, cutN, open: f.open, why })
    const id = setTimeout(() => setCard(c => (c && c.k === answered ? null : c)), cutN > 0 ? 2600 : 1200)
    return () => clearTimeout(id)
  }, [f, answered])
  if (!f) return null
  if (!card) return null
  const reason = card.why ? REASON[card.why.tag]?.[lang] || REASON[card.why.tag]?.en : null
  if (card.cutN <= 0) return <div className="fn-toast" role="status" onClick={() => setCard(null)}>✓ {T('fn_same')}</div>
  return (
    <div className="fn-card" role="dialog" aria-live="assertive" onClick={() => setCard(null)}>
      <div className="fn-card-in">
        <div className="ph-mono fn-k">{T('fn_label')}</div>
        <div className="fn-big">−{card.cutN.toLocaleString('en-IN')} <small>{T('fn_cut')}</small></div>
        {reason ? <p className="fn-why">{T('fn_reason', { r: reason })}</p> : null}
        <div className="fn-left">{T('fn_left', { n: card.open.toLocaleString('en-IN') })}</div>
        <div className="fn-bar big" aria-hidden="true"><i style={{ width: (card.open / f.total) * 100 + '%' }} /></div>
        <button type="button" className="ph-cta">{T('fn_continue')} →</button>
      </div>
    </div>
  )
}

function Dots({ step = 1, max = 10 }) {
  const m = Math.max(1, max || 1)
  return (
    <div className="ph-dots" role="progressbar" aria-valuemin={1} aria-valuemax={m} aria-valuenow={step}>
      {Array.from({ length: m }, (_, i) => (
        <i key={i} className={i + 1 < step ? 'done' : i + 1 === step ? 'cur' : ''} />
      ))}
    </div>
  )
}

function Ask({ qc, T, lang }) {
  const q = qc.question
  const canBack = (qc.history?.length || 0) > 0
  return (
    <>
      <header className="ph-top">
        <div className="ph-top-row">
          <button type="button" className="ph-back" onClick={() => qc.back?.()} disabled={!canBack} aria-label={T('qc_back')}>
            <span aria-hidden="true">←</span>
          </button>
          <Dots step={qc.step} max={qc.maxSteps} />
          <span className="ph-mono ph-stepno">{String(qc.step || 1).padStart(2, '0')} / {String(qc.maxSteps || 10).padStart(2, '0')}</span>
        </div>
        {qc.funnel ? <FunnelMeter qc={qc} T={T} /> : <Meter qc={qc} T={T} />}
      </header>

      <main className="ph-main">
        {q ? (
          <section key={q.field} className="ph-q">
            <div className="ph-q-head">
              <span className="ph-q-icon" aria-hidden="true">{q.icon || FIELD_ICON[q.field] || '❓'}</span>
              <span className="ph-mono ph-q-kicker">{T('qc_progress', { n: qc.step || 1, x: qc.maxSteps || 10 })}</span>
              <span className="ph-q-speak"><SpeakButton text={qc.questionText} lang={LANG_CODE[lang] || 'kn-IN'} /></span>
            </div>
            <h1 className="ph-q-text">{qc.questionText || q.q?.[lang] || q.q?.en}</h1>
            {q.help && (typeof window === 'undefined' || window.innerHeight >= 600) ? (
              <p className="ph-q-help" style={{ flex: 'none', margin: '-4px 0 10px', fontSize: 14, lineHeight: lang === 'en' ? 1.35 : 1.6, color: 'var(--ph-gray)', display: '-webkit-box', WebkitBoxOrient: 'vertical', WebkitLineClamp: window.innerHeight < 700 && q.type === 'choice' ? 1 : 2, overflow: 'hidden' }}>
                {q.help[lang] || q.help.en}
              </p>
            ) : null}
            <Answers qc={qc} q={q} T={T} lang={lang} voice={<Voice qc={qc} q={q} T={T} lang={lang} />} />
          </section>
        ) : (
          <section className="ph-q ph-wait">
            <span className="ph-spin" aria-hidden="true" />
            <p>{T('qc_loading')}</p>
            {qc.schemesLoaded ? <button type="button" className="ph-cta" onClick={() => qc.finish?.()}>{T('qc_finish')}</button> : null}
          </section>
        )}
      </main>

      <footer className="ph-privacy">🔒 {T('qc_privacy')}</footer>
      <Insight qc={qc} T={T} lang={lang} />
    </>
  )
}

function Actions({ dk, next, voice }) {
  return <div className="ph-actions">{dk}{next}{voice}</div>
}

function Answers({ qc, q, T, lang, voice }) {
  const dk = <button type="button" className="ph-dk" onClick={() => (qc.dontKnow ? qc.dontKnow() : qc.answer?.(null))}><span aria-hidden="true">❔</span> {T('qc_dont_know')}</button>
  if (q.type === 'yesno') {
    return (
      <>
        <div className="ph-ans">
          <div className="ph-yn">
            <button type="button" className="ph-yn-btn yes" onClick={() => qc.answer?.(true)}>
              <span className="ph-yn-ico" aria-hidden="true">✅</span><span>{T('qc_yes')}</span>
            </button>
            <button type="button" className="ph-yn-btn no" onClick={() => qc.answer?.(false)}>
              <span className="ph-yn-ico" aria-hidden="true">❌</span><span>{T('qc_no')}</span>
            </button>
          </div>
        </div>
        <Actions dk={dk} voice={voice} />
      </>
    )
  }
  if (q.type === 'choice') {
    const n = q.options?.length || 0
    return (
      <>
        <div className="ph-ans">
          <div className={`ph-opts${n <= 3 ? ' few' : ''}${n > 3 && n % 2 ? ' odd' : ''}`} style={{ '--rows': n <= 3 ? n : Math.ceil(n / 2) }}>
            {(q.options || []).map(o => (
              <button type="button" key={String(o.value)} className="ph-opt" onClick={() => qc.answer?.(o.value)}>
                <span className="ph-opt-ico" aria-hidden="true">{ICONS[o.value] || '•'}</span>
                <span className="ph-opt-txt">{shortLabel(o.label?.[lang] || o.label?.en || String(o.value))}</span>
              </button>
            ))}
          </div>
        </div>
        <Actions dk={dk} voice={voice} />
      </>
    )
  }
  return <NumberAnswer qc={qc} q={q} T={T} dk={dk} voice={voice} />
}

function NumberAnswer({ qc, q, T, dk, voice }) {
  const isAge = q.field === 'age'
  const isIncome = /income/.test(q.field || '')
  const [v, setV] = useState('')
  const num = v === '' ? null : Number(v)
  const step = d => setV(s => String(Math.max(0, Math.min(120, (Number(s) || (isAge ? 50 : 0)) + d))))
  const chips = isIncome ? [0, 5000, 10000, 20000] : isAge ? [18, 40, 60, 70] : []
  const submit = () => { if (num !== null && !Number.isNaN(num)) qc.answer?.(num) }
  return (
    <>
      <div className="ph-ans ph-ans-num">
        <div className="ph-num">
          {isAge ? <button type="button" className="ph-step" onClick={() => step(-1)} aria-label="−1">−</button> : null}
          <label className="ph-num-field">
            {isIncome ? <span className="ph-num-pre">₹</span> : null}
            <input inputMode="numeric" pattern="[0-9]*" value={v} placeholder={isAge ? '58' : '0'}
              onChange={e => setV(e.target.value.replace(/[^0-9]/g, '').slice(0, isAge ? 3 : 7))}
              onKeyDown={e => e.key === 'Enter' && submit()} aria-label={qc.questionText} />
            <span className="ph-num-unit">{isAge ? T('qc_age_unit') : isIncome ? T('qc_income_unit') : q.unit || ''}</span>
          </label>
          {isAge ? <button type="button" className="ph-step" onClick={() => step(1)} aria-label="+1">+</button> : null}
        </div>
        {isIncome ? <div className="ph-hint">{T('qc_income_hint')}</div> : null}
        {chips.length ? (
          <div className="ph-chips">
            {chips.map((c, i) => (
              <button type="button" key={c} className={`ph-chip${num === c ? ' on' : ''}`} onClick={() => setV(String(c))}>
                {isIncome ? `₹${inr(c)}${i === chips.length - 1 ? '+' : ''}` : c}
              </button>
            ))}
          </div>
        ) : null}
      </div>
      <Actions dk={dk} voice={voice}
        next={<button type="button" className="ph-cta ph-next" onClick={submit} disabled={num === null}>{T('qc_next')} →</button>} />
    </>
  )
}

/** Mic for the bottom action row; "I heard …" confirm + notes float above the row (no layout shift). */
function Voice({ qc, q, T, lang }) {
  const [st, setSt] = useState({ k: 'idle' })  // idle | busy | heard {value,valueLabel} | err
  useEffect(() => { setSt({ k: 'idle' }) }, [q.field])
  const onResult = async ({ text }) => {
    setSt({ k: 'busy', text })
    try {
      const r = await qc.voice?.(text, lang)
      if (!r || ((r.value === null || r.value === undefined) && !r.dontKnow)) { setSt({ k: 'err', text }); return }
      setSt({ k: 'heard', ...r, text })
    } catch (e) {
      console.warn('qc.voice', e); setSt({ k: 'err', text })
    }
  }
  return (
    <div className="ph-voice">
      {st.k === 'heard' ? (
        <div className="ph-float ph-heard" role="status">
          <div className="ph-heard-txt"><strong>{T('qc_heard', { x: '“' + (st.valueLabel || String(st.value)) + '”' })}</strong></div>
          <div className="ph-heard-btns">
            <button type="button" className="ph-cta sm" onClick={() => { const v = st.value; setSt({ k: 'idle' }); qc.answer?.(v) }}>✅ {T('qc_confirm')}</button>
            <button type="button" className="ph-ghost sm" onClick={() => setSt({ k: 'idle' })}>🔁 {T('qc_retry')}</button>
          </div>
        </div>
      ) : null}
      {st.k === 'busy' ? <div className="ph-float ph-voice-note" role="status">{T('qc_voice_busy')}</div> : null}
      {st.k === 'err' ? (
        <div className="ph-float ph-voice-note err" role="alert" onClick={() => setSt({ k: 'idle' })}>
          {st.text ? <>“{st.text}” · </> : null}{T('qc_voice_error')}
        </div>
      ) : null}
      <MicButton lang={LANG_CODE[lang] || 'kn-IN'} onResult={onResult} label={T('qc_ph_speak')} />
    </div>
  )
}

// ------------------------------------------------------------------ reveal mode
// One screen: big ₹, top 3 compact rows (+ "N more" → /results), pinned Claim CTA.
function Reveal({ qc, T, lang }) {
  const total = qc.totalLikely || 0
  const shown = useCountUp(total, { from: 0, ms: 1800 })
  const likely = qc.likely || [], possible = qc.possible || []
  const n = likely.length + possible.length
  const all = [...likely.map(m => ({ ...m, status: 'likely' })), ...possible.map(m => ({ ...m, status: 'possible' }))]
  const top = all.slice(0, 3)
  const more = Math.max(0, all.length - top.length)
  useEffect(() => { window.scrollTo?.(0, 0) }, [])
  return (
    <div className="ph-reveal">
      <div className="ph-burst" aria-hidden="true">
        {Array.from({ length: 18 }, (_, i) => <i key={i} style={{ '--i': i }} />)}
      </div>
      <div className="ph-reveal-top">
        <button type="button" className="ph-link ph-reveal-again" onClick={() => qc.reset?.()}>↺ {T('qc_start_again')}</button>
        <SpeakButton lang={LANG_CODE[lang] || 'kn-IN'}
          text={total > 0 ? `₹${inr(total)} ${T('qc_meter_label')}. ${T('qc_reveal_schemes', { n })}` : T('qc_reveal_schemes', { n })} />
      </div>
      <div className="ph-reveal-hero">
        <div className="ph-mono ph-reveal-kicker">✦ {T('qc_reveal_kicker')} ✦</div>
        {total > 0 ? (
          <>
            <div className="ph-reveal-amt" aria-label={`₹${inr(total)}`}><span className="ph-rupee">₹</span>{inr(shown)}</div>
            <div className="ph-reveal-sub">{T('qc_meter_label')}</div>
          </>
        ) : (
          <>
            <div className="ph-reveal-amt count">{n}</div>
            <div className="ph-reveal-sub">{n ? T('qc_reveal_schemes', { n }) : T('qc_none')}</div>
          </>
        )}
        {qc.totalPossible > 0 ? <p className="ph-reveal-extra">{T('qc_reveal_extra', { x: inr(qc.totalPossible) })}</p> : null}
        {qc.funnel ? <p className="ph-reveal-extra fn-reality">🔎 {T('fn_reality', { x: qc.funnel.total.toLocaleString('en-IN'), n: qc.funnel.open.toLocaleString('en-IN') })}</p> : null}
        {qc.servicesOpen > 0 ? <p className="ph-reveal-extra fn-reality">📄 {T('fn_services', { n: qc.servicesOpen.toLocaleString('en-IN') })}</p> : null}
      </div>

      {top.length ? (
        <section className="ph-reveal-list">
          <h2 className="ph-mono">{total > 0 && n ? T('qc_reveal_schemes', { n }) : T('qc_top')}</h2>
          <ol>
            {top.map((m, i) => {
              const amt = m.scheme?.benefit?.amount_per_year
              return (
                <li key={m.scheme?.id || i} className={`ph-sch ${m.status}`} style={{ '--d': i }}>
                  <div className="ph-sch-body">
                    <div className="ph-sch-name" lang="en">{m.scheme?.name}</div>
                    <span className={`ph-tag ${m.status}`}>{m.status === 'likely' ? T('qc_likely') : T('qc_possible')}</span>
                  </div>
                  <div className="ph-sch-amt">
                    {amt ? <><b>₹{inr(amt)}</b><small>{T('qc_per_year')}</small></> : <small className="ph-mono">{T('qc_amount_check')}</small>}
                  </div>
                </li>
              )
            })}
          </ol>
          <button type="button" className="ph-reveal-moreln" onClick={() => qc.goResults?.()}>
            {more > 0 ? T('qc_and_more', { n: more }) : T('qc_see_details')} <span aria-hidden="true">→</span>
          </button>
        </section>
      ) : null}

      <div className="ph-reveal-ctas">
        <button type="button" className="ph-cta big" onClick={() => qc.goClaim?.()}>
          {total > 0 ? T('qc_claim_cta', { x: inr(total) }) : T('qc_claim_plain')} <span aria-hidden="true">→</span>
        </button>
        <p className="ph-privacy dark">🔒 {T('qc_privacy')}</p>
      </div>
    </div>
  )
}

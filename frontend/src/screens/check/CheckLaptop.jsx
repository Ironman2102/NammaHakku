// Owner: A-Laptop. Judges' demo screen – split "question | live ₹ stage", reveal on done.
import { useEffect, useRef, useState } from 'react'
import { useQuickCheck } from '../../lib/quickcheck.js'
import { actions } from '../../lib/store.js'
import { LANG_CODE } from '../../lib/api.js'
import MicButton from '../../components/MicButton.jsx'
import SpeakButton from '../../components/SpeakButton.jsx'
import './laptop.css'

/* ── local fallback strings (used when qc.t(key) returns the key) ── */
const L = {
  en: {
    qc_live: 'Live eligibility check', qc_demo: 'Demo: Lakshmi', qc_stop: 'Stop demo', qc_restart: 'Start again',
    qc_question: 'Question', qc_dont_know: "Don't know", qc_yes: 'Yes', qc_no: 'No', qc_next: 'Next',
    qc_heard: 'I heard', qc_use: 'Yes, use this', qc_retry: 'Try again', qc_not_understood: "Sorry, I couldn't understand that. Please tap an answer.",
    qc_voice_error: 'Voice is not available right now. Please tap an answer.',
    qc_answers: 'Your answers', qc_undo: 'Undo', qc_none_yet: 'Answers appear here as you go.',
    qc_year_label: 'a year she could be getting', qc_year_label_you: 'a year you could be getting', qc_more: 'more if confirmed',
    qc_schemes_found: 'schemes found', qc_likely: 'Likely', qc_possible: 'Possible', qc_amount_check: 'amount: check',
    qc_per_year: '/yr', qc_why: 'Why', qc_empty_stage: 'Answer the questions – every scheme she qualifies for lands here, with its ₹.',
    qc_empty_stage_you: 'Answer the questions – every scheme you qualify for lands here, with its ₹.',
    qc_loading: 'Loading schemes…', qc_reveal_eyebrow: 'Result · all schemes combined',
    qc_reveal_pre_she: 'She could be getting', qc_reveal_pre_you: 'You could be getting', qc_reveal_post: 'a year',
    qc_claim: 'Claim {x} – add documents', qc_details: 'See all details', qc_finish: 'Show my total',
    qc_credit: 'Colours: Sanzo Wada, A Dictionary of Color Combinations, No. 271', qc_privacy_device: 'Your details stay with you. Documents are read by AI on our own laptop.',
    qc_type_number: 'Type a number', qc_demo_running: 'Demo running…', qc_progress: 'answered',
  },
  kn: {
    qc_live: 'ನೇರ ಅರ್ಹತೆ ಪರಿಶೀಲನೆ', qc_demo: 'ಡೆಮೊ: ಲಕ್ಷ್ಮಿ', qc_stop: 'ಡೆಮೊ ನಿಲ್ಲಿಸಿ', qc_restart: 'ಮತ್ತೆ ಪ್ರಾರಂಭಿಸಿ',
    qc_question: 'ಪ್ರಶ್ನೆ', qc_dont_know: 'ಗೊತ್ತಿಲ್ಲ', qc_yes: 'ಹೌದು', qc_no: 'ಇಲ್ಲ', qc_next: 'ಮುಂದೆ',
    qc_heard: 'ನಾನು ಕೇಳಿದ್ದು', qc_use: 'ಹೌದು, ಇದೇ ಸರಿ', qc_retry: 'ಮತ್ತೆ ಹೇಳಿ', qc_not_understood: 'ಕ್ಷಮಿಸಿ, ಅರ್ಥವಾಗಲಿಲ್ಲ. ದಯವಿಟ್ಟು ಉತ್ತರ ಒತ್ತಿ.',
    qc_voice_error: 'ಧ್ವನಿ ಈಗ ಲಭ್ಯವಿಲ್ಲ. ದಯವಿಟ್ಟು ಉತ್ತರ ಒತ್ತಿ.',
    qc_answers: 'ನಿಮ್ಮ ಉತ್ತರಗಳು', qc_undo: 'ರದ್ದು', qc_none_yet: 'ಉತ್ತರಗಳು ಇಲ್ಲಿ ಕಾಣುತ್ತವೆ.',
    qc_year_label: 'ಅವರಿಗೆ ವರ್ಷಕ್ಕೆ ಸಿಗಬಹುದು', qc_year_label_you: 'ನಿಮಗೆ ವರ್ಷಕ್ಕೆ ಸಿಗಬಹುದು', qc_more: 'ಖಚಿತವಾದರೆ ಇನ್ನೂ',
    qc_schemes_found: 'ಯೋಜನೆಗಳು ಸಿಕ್ಕಿವೆ', qc_likely: 'ಬಹುತೇಕ', qc_possible: 'ಸಾಧ್ಯ', qc_amount_check: 'ಮೊತ್ತ: ಪರಿಶೀಲಿಸಿ',
    qc_per_year: '/ವರ್ಷ', qc_why: 'ಏಕೆ', qc_empty_stage: 'ಪ್ರಶ್ನೆಗಳಿಗೆ ಉತ್ತರಿಸಿ – ಅರ್ಹ ಯೋಜನೆಗಳು ₹ ಜೊತೆ ಇಲ್ಲಿ ಬರುತ್ತವೆ.',
    qc_empty_stage_you: 'ಪ್ರಶ್ನೆಗಳಿಗೆ ಉತ್ತರಿಸಿ – ಅರ್ಹ ಯೋಜನೆಗಳು ₹ ಜೊತೆ ಇಲ್ಲಿ ಬರುತ್ತವೆ.',
    qc_loading: 'ಯೋಜನೆಗಳು ಬರುತ್ತಿವೆ…', qc_reveal_eyebrow: 'ಫಲಿತಾಂಶ · ಎಲ್ಲಾ ಯೋಜನೆಗಳು ಸೇರಿ',
    qc_reveal_pre_she: 'ಅವರಿಗೆ ಸಿಗಬಹುದು', qc_reveal_pre_you: 'ನಿಮಗೆ ಸಿಗಬಹುದು', qc_reveal_post: 'ವರ್ಷಕ್ಕೆ',
    qc_claim: '{x} ಪಡೆಯಿರಿ – ದಾಖಲೆ ಸೇರಿಸಿ', qc_details: 'ಎಲ್ಲಾ ವಿವರ ನೋಡಿ', qc_finish: 'ಒಟ್ಟು ಮೊತ್ತ ತೋರಿಸಿ',
    qc_credit: 'Colours: Sanzo Wada, A Dictionary of Color Combinations, No. 271', qc_privacy_device: 'ನಿಮ್ಮ ಮಾಹಿತಿ ನಿಮ್ಮ ಬಳಿಯೇ ಇರುತ್ತದೆ. ದಾಖಲೆಗಳನ್ನು ನಮ್ಮದೇ ಲ್ಯಾಪ್‌ಟಾಪ್‌ನಲ್ಲಿರುವ AI ಓದುತ್ತದೆ.',
    qc_type_number: 'ಸಂಖ್ಯೆ ಬರೆಯಿರಿ', qc_demo_running: 'ಡೆಮೊ ನಡೆಯುತ್ತಿದೆ…', qc_progress: 'ಉತ್ತರಿಸಲಾಗಿದೆ',
  },
  hi: {
    qc_live: 'लाइव पात्रता जाँच', qc_demo: 'डेमो: लक्ष्मी', qc_stop: 'डेमो रोकें', qc_restart: 'फिर से शुरू करें',
    qc_question: 'प्रश्न', qc_dont_know: 'पता नहीं', qc_yes: 'हाँ', qc_no: 'नहीं', qc_next: 'आगे',
    qc_heard: 'मैंने सुना', qc_use: 'हाँ, यही सही', qc_retry: 'फिर से बोलें', qc_not_understood: 'माफ़ कीजिए, समझ नहीं आया। कृपया उत्तर दबाएँ।',
    qc_voice_error: 'आवाज़ अभी उपलब्ध नहीं है। कृपया उत्तर दबाएँ।',
    qc_answers: 'आपके उत्तर', qc_undo: 'वापस', qc_none_yet: 'उत्तर यहाँ दिखेंगे।',
    qc_year_label: 'हर साल उन्हें मिल सकता है', qc_year_label_you: 'हर साल आपको मिल सकता है', qc_more: 'और, पुष्टि होने पर',
    qc_schemes_found: 'योजनाएँ मिलीं', qc_likely: 'संभावित', qc_possible: 'शायद', qc_amount_check: 'राशि: जाँचें',
    qc_per_year: '/साल', qc_why: 'क्यों', qc_empty_stage: 'प्रश्नों के उत्तर दें – हर योजना ₹ के साथ यहाँ आएगी।',
    qc_empty_stage_you: 'प्रश्नों के उत्तर दें – हर योजना ₹ के साथ यहाँ आएगी।',
    qc_loading: 'योजनाएँ लोड हो रही हैं…', qc_reveal_eyebrow: 'परिणाम · सभी योजनाएँ मिलाकर',
    qc_reveal_pre_she: 'उन्हें मिल सकता है', qc_reveal_pre_you: 'आपको मिल सकता है', qc_reveal_post: 'हर साल',
    qc_claim: '{x} पाएँ – दस्तावेज़ जोड़ें', qc_details: 'सारी जानकारी देखें', qc_finish: 'कुल राशि दिखाएँ',
    qc_credit: 'Colours: Sanzo Wada, A Dictionary of Color Combinations, No. 271', qc_privacy_device: 'आपकी जानकारी आपके पास ही रहती है। दस्तावेज़ हमारे अपने लैपटॉप पर AI पढ़ता है।',
    qc_type_number: 'संख्या लिखें', qc_demo_running: 'डेमो चल रहा है…', qc_progress: 'उत्तर दिए',
  },
}

const LANGS = [{ code: 'kn', label: 'ಕನ್ನಡ' }, { code: 'en', label: 'English' }, { code: 'hi', label: 'हिंदी' }]

/* Lakshmi – the demo persona */
const LAKSHMI = {
  age: 58, gender: 'female', marital_status: 'widow', ration_card: 'BPL', monthly_income: 8000,
  ex_serviceman_family: true, receiving_pension: false, is_student: false, disability: false,
  caste_category: null, spouse_died_in_service: null, death_due_to_service: null, family_pension_type: null,
}
const DEMO_GAP = 1100

const CHIPS = {
  age: [25, 40, 58, 65, 75],
  monthly_income: [0, 5000, 8000, 15000, 30000],
  annual_income: [0, 60000, 96000, 200000],
}
const ICONS = {
  female: '👩', male: '👨', other: '🧑', transgender: '🧑',
  married: '💍', widow: '🕊️', single: '🙋', divorced: '📄', separated: '↔️',
  BPL: '🪪', AAY: '🪪', APL: '🪪', none: '∅', NONE: '∅',
  SC: '◆', ST: '◆', OBC: '◆', GEN: '◆', general: '◆',
}

const fmt = n => '₹' + Math.round(Number(n) || 0).toLocaleString('en-IN')
const pad = n => String(Math.max(0, Number(n) || 0)).padStart(2, '0')
const reduced = () => typeof window !== 'undefined' && window.matchMedia?.('(prefers-reduced-motion: reduce)').matches

/** Smoothly counts from the previous value to `target`. */
function useCountUp(target, dur = 1100) {
  const [v, setV] = useState(target || 0)
  const cur = useRef(target || 0)
  useEffect(() => {
    const to = Number(target) || 0
    const from = cur.current
    if (from === to) return
    if (reduced()) { cur.current = to; setV(to); return }
    let raf; const t0 = performance.now()
    const tick = now => {
      const p = Math.min(1, (now - t0) / dur)
      const e = 1 - Math.pow(1 - p, 4)
      const x = from + (to - from) * e
      cur.current = x; setV(x)
      if (p < 1) raf = requestAnimationFrame(tick)
      else { cur.current = to; setV(to) }
    }
    raf = requestAnimationFrame(tick)
    return () => cancelAnimationFrame(raf)
  }, [target, dur])
  return v
}

/** Briefly true after `value` changes (for a "bump" flash). */
function usePulse(value, ms = 900) {
  const [on, setOn] = useState(false)
  const first = useRef(true)
  useEffect(() => {
    if (first.current) { first.current = false; return }
    setOn(true); const id = setTimeout(() => setOn(false), ms); return () => clearTimeout(id)
  }, [value, ms])
  return on
}

const optLabel = (o, lang) => (o?.label && typeof o.label === 'object' ? (o.label[lang] || o.label.en) : o?.label) ?? String(o?.value)

/** Find the option matching Lakshmi's intended value (tolerant to case). */
function pickOption(q, want) {
  if (want == null) return null
  const opts = q?.options || []
  if (!opts.length) return want
  const hit = opts.find(o => o.value === want) ||
    opts.find(o => String(o.value).toLowerCase() === String(want).toLowerCase()) ||
    opts.find(o => String(o?.label?.en || '').toLowerCase().startsWith(String(want).toLowerCase()))
  return hit ? hit.value : (q.type === 'yesno' ? want : null)
}

export default function CheckLaptop() {
  const qc = useQuickCheck() || {}
  const lang = qc.lang || 'kn'
  const tx = (k, vars) => {
    let s = typeof qc.t === 'function' ? qc.t(k) : k
    if (!s || s === k) s = L[lang]?.[k] ?? L.en[k] ?? k
    if (vars) for (const [a, b] of Object.entries(vars)) s = s.replace(`{${a}}`, b)
    return s
  }

  const q = qc.question || null
  const field = q?.field
  const done = !!qc.done
  const step = qc.step || 1
  const maxSteps = qc.maxSteps || 10
  const history = qc.history || []
  const likely = qc.likely || []
  const possible = qc.possible || []
  const newly = new Set(qc.newlyAdded || [])
  const totalLikely = Number(qc.totalLikely) || 0
  const totalPossible = Number(qc.totalPossible) || 0

  /* ── demo persona ── */
  const [demo, setDemo] = useState(false)
  const [demoUsed, setDemoUsed] = useState(false)
  const qcRef = useRef(qc); qcRef.current = qc
  useEffect(() => {
    if (!demo) return
    if (done) { setDemo(false); return }
    if (!q) return
    const id = setTimeout(() => {
      const cur = qcRef.current
      const cq = cur?.question
      if (!cq || cur.done) return
      const want = Object.prototype.hasOwnProperty.call(LAKSHMI, cq.field) ? LAKSHMI[cq.field] : null
      cur.answer?.(pickOption(cq, want))
    }, DEMO_GAP)
    return () => clearTimeout(id)
  }, [demo, done, field, step, !!q]) // eslint-disable-line react-hooks/exhaustive-deps -- Manager fix: depend on WHICH question, not the object identity (re-renders from the count-up were resetting the timer forever)
  const startDemo = () => {
    setHeard(null); setNum('')
    if (history.length || done) qc.reset?.()
    setDemoUsed(true); setDemo(true)
  }
  const restart = () => { setDemo(false); setDemoUsed(false); setHeard(null); setNum(''); qc.reset?.() }

  /* ── answering ── */
  const [num, setNum] = useState('')
  const [heard, setHeard] = useState(null) // {value, valueLabel, text, error?}
  const [busy, setBusy] = useState(false)
  useEffect(() => { setNum(''); setHeard(null) }, [field, step])
  const answer = v => { setHeard(null); qc.answer?.(v) }
  const dontKnow = () => { setHeard(null); qc.dontKnow ? qc.dontKnow() : qc.answer?.(null) }
  const submitNum = () => { const n = Number(String(num).replace(/[^\d.]/g, '')); if (num !== '' && Number.isFinite(n)) answer(n) }
  const onVoice = async ({ text }) => {
    if (!text) return
    setBusy(true)
    try {
      const r = await qc.voice?.(text, lang)
      if (r && r.value !== undefined && r.value !== null) setHeard({ value: r.value, valueLabel: r.valueLabel || String(r.value), text })
      else setHeard({ text, error: tx('qc_not_understood') })
    } catch (e) {
      console.warn('voice', e); setHeard({ text, error: tx('qc_voice_error') })
    } finally { setBusy(false) }
  }

  /* ── money ── */
  const shown = useCountUp(totalLikely, done ? 1800 : 1100)
  const bump = usePulse(totalLikely)
  const pct = done ? 1 : Math.min(1, Math.max(0, history.length / Math.max(1, maxSteps)))
  const R = 26, C = 2 * Math.PI * R
  const she = demoUsed
  const cards = [...likely.map(m => ({ ...m, status: 'likely' })), ...possible.map(m => ({ ...m, status: 'possible' }))]
  const qText = qc.questionText || (q?.q ? (q.q[lang] || q.q.en) : '')

  const card = (m, i) => {
    const s = m.scheme || {}
    const amt = s.benefit?.amount_per_year
    const why = (m.met || [])[0]
    return (
      <li key={m.scheme?.id || i} className={`lp-card is-${m.status}${newly.has(s.id) ? ' is-new' : ''}`} style={{ '--i': i }}>
        <div className="lp-card-top">
          <span className={`lp-chip is-${m.status}`}>{m.status === 'likely' ? tx('qc_likely') : tx('qc_possible')}</span>
          <span className="lp-card-amt">{amt ? <>{fmt(amt)}<small>{tx('qc_per_year')}</small></> : <em>{tx('qc_amount_check')}</em>}</span>
        </div>
        <div className="lp-card-name" lang="en">{s.name || s.id}</div>
        {why ? <div className="lp-card-why"><span>{tx('qc_why')}</span> {why}</div> : null}
      </li>
    )
  }

  return (
    <div className={`lp full-bleed lang-${lang}${done ? ' is-done' : ''}${demo ? ' is-demo' : ''}`}>
      {/* ── top bar ── */}
      <header className="lp-top">
        <div className="lp-brand">
          <img src="/logo.svg" alt="" className="lp-logo" />
          <span className="lp-word">Namma<b>Hakku</b></span>
          <span className="lp-live"><i aria-hidden="true" />{tx('qc_live')}</span>
        </div>
        <div className="lp-top-actions">
          <div className="lp-langs" role="group" aria-label="Language">
            {LANGS.map(l => (
              <button key={l.code} type="button" className={l.code === lang ? 'on' : ''} aria-pressed={l.code === lang}
                onClick={() => actions.setLang(l.code)} lang={l.code}>{l.label}</button>
            ))}
          </div>
          {demo
            ? <button type="button" className="lp-btn lp-btn-stop" onClick={() => setDemo(false)}>■ {tx('qc_stop')}</button>
            : null}
          <button type="button" className="lp-btn lp-btn-demo" onClick={startDemo} disabled={demo || !qc.schemesLoaded && !q}>
            ▶ {demo ? tx('qc_demo_running') : tx('qc_demo')}
          </button>
          <button type="button" className="lp-btn lp-btn-ghost" onClick={restart}>↺ {tx('qc_restart')}</button>
        </div>
      </header>

      <main className="lp-main">
        {/* ── LEFT: question ── */}
        <section className="lp-left" aria-hidden={done}>
          <div className="lp-left-inner">
            <div className="lp-step">
              <span>{tx('qc_question').toUpperCase()} {pad(step)} / {pad(maxSteps)}</span>
              <span className="lp-step-bar"><i style={{ width: `${pct * 100}%` }} /></span>
            </div>

            {!q ? (
              <div className="lp-q-wait">{done ? '' : (qc.schemesLoaded === false ? tx('qc_loading') : tx('qc_loading'))}</div>
            ) : (
              <div className="lp-q-block" key={`${field}-${step}`}>
                <h1 className="lp-q">{q.icon ? <span aria-hidden="true" style={{ marginRight: '.35em' }}>{q.icon}</span> : null}{qText}</h1>
                {q.help ? (
                  <p className="lp-q-help" style={{ margin: '6px 0 0', maxWidth: '62ch', fontSize: '1rem', lineHeight: 1.45, color: 'var(--lp-muted)', fontFamily: lang === 'kn' ? 'var(--font-kn, inherit)' : undefined }}>
                    {q.help[lang] || q.help.en}
                  </p>
                ) : null}
                <div className="lp-q-tools">
                  <SpeakButton text={qText} lang={LANG_CODE?.[lang] || 'kn-IN'} />
                  <div className="lp-mic">
                    <MicButton lang={LANG_CODE?.[lang] || 'kn-IN'} onResult={onVoice} />
                  </div>
                  {busy ? <span className="lp-spin" aria-hidden="true" /> : null}
                </div>

                {heard ? (
                  <div className={`lp-heard${heard.error ? ' is-err' : ''}`} role="status">
                    {heard.error ? <span>{heard.error}</span> : (
                      <>
                        <span className="lp-heard-lbl">{tx('qc_heard')}:</span>
                        <b>“{heard.valueLabel}”</b>
                        <button type="button" className="lp-btn lp-btn-accent" onClick={() => answer(heard.value)}>✓ {tx('qc_use')}</button>
                      </>
                    )}
                    <button type="button" className="lp-btn lp-btn-ghost-dark" onClick={() => setHeard(null)}>{tx('qc_retry')}</button>
                  </div>
                ) : null}

                <div className={`lp-answers type-${q.type}`}>
                  {q.type === 'yesno' ? (
                    <div className="lp-yn">
                      <button type="button" className="lp-yn-btn is-yes" onClick={() => answer(true)} disabled={demo}>
                        <span className="lp-yn-ico" aria-hidden="true">✓</span>
                        {optLabel(q.options?.find(o => o.value === true), lang) || tx('qc_yes')}
                      </button>
                      <button type="button" className="lp-yn-btn is-no" onClick={() => answer(false)} disabled={demo}>
                        <span className="lp-yn-ico" aria-hidden="true">✕</span>
                        {optLabel(q.options?.find(o => o.value === false), lang) || tx('qc_no')}
                      </button>
                    </div>
                  ) : q.type === 'choice' ? (
                    <div className={`lp-opts n-${Math.min(6, q.options?.length || 0)}`}>
                      {(q.options || []).map((o, i) => (
                        <button type="button" key={String(o.value)} className="lp-opt" onClick={() => answer(o.value)} disabled={demo}>
                          <span className="lp-opt-ico" aria-hidden="true">{ICONS[o.value] || String.fromCharCode(65 + i)}</span>
                          <span className="lp-opt-txt">{optLabel(o, lang)}</span>
                        </button>
                      ))}
                    </div>
                  ) : (
                    <form className="lp-num" onSubmit={e => { e.preventDefault(); submitNum() }}>
                      <div className="lp-num-row">
                        {/income/.test(field || '') ? <span className="lp-num-pre">₹</span> : null}
                        <input inputMode="numeric" className="lp-num-in" value={num} placeholder={tx('qc_type_number')}
                          onChange={e => setNum(e.target.value.replace(/[^\d]/g, ''))} disabled={demo} aria-label={qText} />
                        <button type="submit" className="lp-btn lp-btn-accent lp-num-go" disabled={demo || num === ''}>{tx('qc_next')} →</button>
                      </div>
                      {(CHIPS[field] || []).length ? (
                        <div className="lp-num-chips">
                          {CHIPS[field].map(c => (
                            <button type="button" key={c} className="lp-qchip" onClick={() => answer(c)} disabled={demo}>
                              {/income/.test(field) ? fmt(c) : c}
                            </button>
                          ))}
                        </div>
                      ) : null}
                    </form>
                  )}
                  <button type="button" className="lp-dk" onClick={dontKnow} disabled={demo}>{tx('qc_dont_know')}</button>
                </div>
              </div>
            )}

            {/* timeline */}
            <div className="lp-tl">
              <div className="lp-tl-head">
                <span>{tx('qc_answers').toUpperCase()} · {pad(history.length)}</span>
                {history.length ? <button type="button" className="lp-undo" onClick={() => { setHeard(null); qc.back?.() }} disabled={demo}>↶ {tx('qc_undo')}</button> : null}
                {history.length >= 3 && !done ? <button type="button" className="lp-undo lp-finish" onClick={() => qc.finish?.()} disabled={demo}>{tx('qc_finish')} →</button> : null}
              </div>
              {history.length ? (
                <ol className="lp-tl-list">
                  {history.map((h, i) => (
                    <li key={`${h.field}-${i}`} className={i === history.length - 1 ? 'is-last' : ''} title={h.questionText}>
                      <span className="lp-tl-n">{pad(i + 1)}</span>
                      <span className="lp-tl-f">{(h.field || '').replace(/_/g, ' ')}</span>
                      <b>{h.value === null || h.value === undefined ? tx('qc_dont_know') : (h.valueLabel ?? String(h.value))}</b>
                    </li>
                  ))}
                </ol>
              ) : <p className="lp-tl-empty">{tx('qc_none_yet')}</p>}
            </div>
          </div>
        </section>

        {/* ── RIGHT: the stage ── */}
        <section className="lp-stage" aria-live="polite">
          <div className="lp-stage-grid" aria-hidden="true" />
          {!done ? (
            <div className="lp-stage-inner">
              <div className="lp-meter">
                <div className="lp-meter-head">
                  <span className="lp-label">₹ · {tx('qc_live')}</span>
                  <div className="lp-ring" title={`${history.length}/${maxSteps}`}>
                    <svg viewBox="0 0 64 64" aria-hidden="true">
                      <circle cx="32" cy="32" r={R} className="lp-ring-bg" />
                      <circle cx="32" cy="32" r={R} className="lp-ring-fg" strokeDasharray={C} strokeDashoffset={C * (1 - pct)} />
                    </svg>
                    <span>{pad(history.length)}<small>/{pad(maxSteps)}</small></span>
                  </div>
                </div>
                <div className={`lp-total${bump ? ' is-bump' : ''}`}>{fmt(shown)}</div>
                <div className="lp-total-lbl">{she ? tx('qc_year_label') : tx('qc_year_label_you')}</div>
                <div className="lp-total-sub">
                  {totalPossible > 0 ? <span className="lp-more">+{fmt(totalPossible)} {tx('qc_more')}</span> : null}
                  <span className="lp-count"><b>{cards.length}</b> {tx('qc_schemes_found')}</span>
                </div>
              </div>
              {cards.length ? (
                <ul className="lp-stack">{cards.map(card)}</ul>
              ) : <p className="lp-stage-empty">{she ? tx('qc_empty_stage') : tx('qc_empty_stage_you')}</p>}
            </div>
          ) : (
            <div className="lp-reveal">
              <div className="lp-reveal-head">
                <span className="lp-label">{tx('qc_reveal_eyebrow')}</span>
                <h2 className="lp-reveal-title">
                  {she ? tx('qc_reveal_pre_she') : tx('qc_reveal_pre_you')} <em>{fmt(shown)}</em> {tx('qc_reveal_post')}
                </h2>
                <div className="lp-reveal-sub">
                  <span className="lp-count"><b>{cards.length}</b> {tx('qc_schemes_found')}</span>
                  {totalPossible > 0 ? <span className="lp-more">+{fmt(totalPossible)} {tx('qc_more')}</span> : null}
                </div>
                <div className="lp-ctas">
                  <button type="button" className="lp-pill lp-pill-solid" onClick={() => qc.goClaim?.()}>{tx('qc_claim', { x: fmt(totalLikely) })} →</button>
                  <button type="button" className="lp-pill lp-pill-ghost" onClick={() => qc.goResults?.()}>{tx('qc_details')}</button>
                  <button type="button" className="lp-pill lp-pill-ghost" onClick={restart}>↺ {tx('qc_restart')}</button>
                </div>
              </div>
              <ul className="lp-stack lp-stack-reveal">{cards.map(card)}</ul>
              <footer className="lp-credit"><span>{tx('qc_privacy_device')}</span><span lang="en">{L.en.qc_credit}</span></footer>
            </div>
          )}
        </section>
      </main>
    </div>
  )
}

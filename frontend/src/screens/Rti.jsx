// Owner: A7. /rti – speak your problem → confirm → redact → api.rtiDraft → /rti/result
import { useEffect, useState } from 'react'
import { useLocation, useNavigate } from 'react-router-dom'
import Layout from '../components/Layout.jsx'
import MicButton from '../components/MicButton.jsx'
import { Button, Card, Spinner } from '../components/ui.jsx'
import { useStore } from '../lib/store.js'
import { api, LANG_CODE } from '../lib/api.js'
import { redact } from '../lib/privacy.js'
import { useT } from '../i18n/index.js'

const NUM = { one: 1, two: 2, three: 3, four: 4, five: 5, six: 6, seven: 7, eight: 8, nine: 9, ten: 10, eleven: 11, twelve: 12,
  ಒಂದು: 1, ಎರಡು: 2, ಮೂರು: 3, ನಾಲ್ಕು: 4, ಐದು: 5, ಆರು: 6, ಏಳು: 7, ಎಂಟು: 8, ಒಂಬತ್ತು: 9, ಹತ್ತು: 10, ಹನ್ನೊಂದು: 11, ಹನ್ನೆರಡು: 12,
  एक: 1, दो: 2, तीन: 3, चार: 4, पाँच: 5, पांच: 5, छह: 6, छः: 6, सात: 7, आठ: 8, नौ: 9, दस: 10 }

/** Quick on-phone reading of the complaint for the "is that right?" screen (no AI). */
export function readComplaint(text) {
  const s = String(text || '').toLowerCase()
  const topic = /pension|ಪಿಂಚಣಿ|ಪಿಂಚಿಣಿ|पेंशन|पेन्शन/.test(s) ? 'pension'
    : /ration|ರೇಷನ್|ಪಡಿತರ|राशन/.test(s) ? 'ration'
    : /certificate|ಪ್ರಮಾಣ|प्रमाण/.test(s) ? 'cert'
    : /scholarship|ವಿದ್ಯಾರ್ಥಿ ವೇತನ|छात्रवृत्ति/.test(s) ? 'scholar' : 'other'
  let months = null
  const m = s.match(/(\d{1,2})\s*(month|ತಿಂಗಳ|महीन)/)
  if (m) months = +m[1]
  else for (const [w, n] of Object.entries(NUM)) if (s.includes(w + ' ') && /month|ತಿಂಗಳ|महीन/.test(s)) { months = n; break }
  return { topic, months }
}

const EMOJI = { pension: '👵', ration: '🍚', cert: '📜', scholar: '🎓', other: '🏛️' }

/** Pre-filled complaint for the special family pension (Results card / letter explainer → /rti).
 *  English on purpose: exact pension terms reach the model without a translation step. */
export const SFP_COMPLAINT = 'My husband was a soldier in the Indian Army and died while in service. His death certificate and the Medical Board ' +
  'say his illness was aggravated by military service. But I was sanctioned only the Ordinary Family Pension, not the Special Family Pension. ' +
  'I want to know why the Special Family Pension was not granted, and what I must do to get it with arrears from the date of his death.'

export default function Rti() {
  const nav = useNavigate()
  const preset = useLocation().state?.complaint || ''   // e.g. SFP_COMPLAINT from Results / Letter
  const [state, actions] = useStore()
  const tr = useT()
  const lang = state.lang || 'kn'
  const [text, setText] = useState(preset)
  const [heardLang, setHeardLang] = useState(null)
  const [step, setStep] = useState(preset ? 'confirm' : 'input') // input | confirm | loading | error
  const [err, setErr] = useState('')
  const [prog, setProg] = useState(0)

  useEffect(() => {
    if (step !== 'loading') return
    setProg(0)
    const id = setInterval(() => setProg(p => Math.min(p + 1, 3)), 2600)
    return () => clearInterval(id)
  }, [step])

  const onVoice = ({ text: t, language_code }) => {
    if (!t) return
    setText(t); setHeardLang(language_code || null); setStep('confirm')
  }

  async function submit() {
    const profile = actions.activeProfile() || {}
    setStep('loading'); setErr('')
    try {
      const complaint = redact(text.trim(), profile)
      const draft = await api.rtiDraft({
        complaint,
        language_code: LANG_CODE[lang] || 'kn-IN',
        bpl: profile.ration_card === 'BPL' || profile.ration_card === 'AAY',
        facts: { district: profile.district || null, source_language: heardLang },
      })
      actions.setRti({ complaint: text.trim(), draft, createdAt: new Date().toISOString(), profileId: profile.id || null, lang })
      nav('/rti/result')
    } catch (e) {
      setErr(e?.name === 'AbortError' ? 'Timeout' : (e?.message || String(e)))
      setStep('error')
    }
  }

  const read = readComplaint(text)
  const examples = ['rti_ex_pension', 'rti_ex_ration', 'rti_ex_cert']

  if (step === 'loading') {
    return (
      <Layout title={tr('rti_title')}>
        <div className="stack center" style={{ paddingTop: 40 }}>
          <div style={{ fontSize: 72 }} aria-hidden>✍️</div>
          <h2 style={{ margin: 0 }}>{tr('rti_writing')}</h2>
          <Spinner />
          <div className="stack" style={{ textAlign: 'left', width: '100%', maxWidth: 360, gap: 10 }}>
            {[1, 2, 3, 4].map((n, i) => (
              <div key={n} className="row" style={{ gap: 10, opacity: i <= prog ? 1 : 0.35, transition: 'opacity .4s' }}>
                <span style={{ width: 26, textAlign: 'center' }}>{i < prog ? '✅' : i === prog ? '⏳' : '○'}</span>
                <span>{tr('rti_prog_' + n)}</span>
              </div>
            ))}
          </div>
          <p className="muted small">🔒 {tr('rti_private')}</p>
        </div>
      </Layout>
    )
  }

  if (step === 'confirm' || step === 'error') {
    return (
      <Layout title={tr('rti_title')}>
        <div className="stack">
          <Card tone="gold">
            <div className="row" style={{ gap: 14, alignItems: 'center' }}>
              <div style={{ fontSize: 52 }} aria-hidden>{EMOJI[read.topic]}</div>
              <div>
                <div style={{ fontSize: '1.35rem', fontWeight: 700 }}>
                  {tr('rti_topic_' + read.topic)}{read.months ? ' · ' + tr('rti_months').replace('{n}', read.months) : ''}
                </div>
                <div style={{ fontSize: '1.15rem', marginTop: 4 }}>{tr('rti_is_right')}</div>
              </div>
            </div>
          </Card>
          <Card>
            <div className="muted small">{tr('rti_heard')}</div>
            <div className="kn" style={{ fontSize: '1.2rem', marginTop: 6 }}>“{text}”</div>
          </Card>
          {step === 'error' && (
            <Card tone="red">
              <b>{tr('rti_failed')}</b>
              <div className="small muted" style={{ marginTop: 4 }}>{err}</div>
            </Card>
          )}
          <Button big className="btn-block" onClick={submit}>✅ {step === 'error' ? tr('rti_retry') : tr('rti_yes')}</Button>
          <Button variant="secondary" big className="btn-block" onClick={() => setStep('input')}>✏️ {tr('rti_edit')}</Button>
        </div>
      </Layout>
    )
  }

  return (
    <Layout title={tr('rti_title')}>
      <div className="stack">
        <div className="center">
          <h2 style={{ marginBottom: 4 }}>{tr('rti_tell')}</h2>
          <p className="muted" style={{ marginTop: 0 }}>{tr('rti_tell_sub')}</p>
        </div>
        <div className="center" style={{ padding: '8px 0 4px' }}>
          <MicButton lang={LANG_CODE[lang]} onResult={onVoice} />
        </div>
        <label className="field">
          <span className="field-label"><span>{tr('rti_or_type')}</span></span>
          <textarea rows={3} value={text} onChange={e => setText(e.target.value)} placeholder={tr('rti_placeholder')}
            style={{ width: '100%', font: 'inherit', fontSize: '1.05rem', padding: 12, borderRadius: 12, border: '1.5px solid var(--border)', resize: 'vertical', boxSizing: 'border-box' }} />
        </label>
        <div>
          <div className="muted small" style={{ marginBottom: 6 }}>{tr('rti_examples')}</div>
          <div className="row" style={{ flexWrap: 'wrap', gap: 8 }}>
            {examples.map(k => (
              <button key={k} type="button" className="chip chip-grey" style={{ cursor: 'pointer', border: 'none', fontSize: '.95rem', padding: '8px 12px' }}
                onClick={() => { setText(tr(k)); setHeardLang(null); setStep('confirm') }}>
                {tr(k)}
              </button>
            ))}
          </div>
        </div>
        <Button big className="btn-block" disabled={!text.trim()} onClick={() => setStep('confirm')}>{tr('rti_continue')} →</Button>
        <p className="muted small center">🔒 {tr('rti_private')}</p>
      </div>
    </Layout>
  )
}

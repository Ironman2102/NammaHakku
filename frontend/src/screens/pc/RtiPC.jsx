// Owner: A-PCRti. /rti on PC – desktop composer: mic + text + examples, live "we understood", confirm → draft.
// Same flow/logic as the phone screen (redact → api.rtiDraft → actions.setRti → /rti/result).
import { useEffect, useState } from 'react'
import { useLocation, useNavigate } from 'react-router-dom'
import PCLayout from '../../components/pc/PCLayout.jsx'
import MicButton from '../../components/MicButton.jsx'
import { Button, Spinner } from '../../components/ui.jsx'
import { useStore } from '../../lib/store.js'
import { api, LANG_CODE } from '../../lib/api.js'
import { redact } from '../../lib/privacy.js'
import { useT } from '../../i18n/index.js'
import { readComplaint } from '../Rti.jsx'
import './rtipc.css'

const EMOJI = { pension: '👵', ration: '🍚', cert: '📜', scholar: '🎓', other: '🏛️' }

export function HowItWorks() {
  const tr = useT()
  return (
    <div className="pcr-stack">
      <div className="pcr-card">
        <div className="pcr-label" style={{ marginBottom: 14 }}>{tr('pcr_how')}</div>
        <ol className="pcr-how">
          {[['🎤', 'pcr_how_1'], ['✍️', 'pcr_how_2'], ['🖨️', 'pcr_how_3'], ['🔔', 'pcr_how_4']].map(([ic, k]) => (
            <li key={k}><span className="n" aria-hidden>{ic}</span><span>{tr(k)}</span></li>
          ))}
        </ol>
      </div>
      <div className="pcr-private">
        <div className="pcr-label" style={{ marginBottom: 8 }}>🔒 {tr('pcr_privacy')}</div>
        <div>{tr('rti_private')}</div>
      </div>
    </div>
  )
}

export default function RtiPC() {
  const nav = useNavigate()
  const preset = useLocation().state?.complaint || ''
  const [state, actions] = useStore()
  const tr = useT()
  const lang = state.lang || 'kn'
  const [text, setText] = useState(preset)
  const [heardLang, setHeardLang] = useState(null)
  const [step, setStep] = useState('input') // input | loading | error
  const [err, setErr] = useState('')
  const [prog, setProg] = useState(0)

  useEffect(() => {
    if (step !== 'loading') return
    setProg(0)
    const id = setInterval(() => setProg(p => Math.min(p + 1, 3)), 2600)
    return () => clearInterval(id)
  }, [step])

  const onVoice = ({ text: t, language_code }) => { if (t) { setText(t); setHeardLang(language_code || null) } }

  async function submit() {
    if (!text.trim()) return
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
  const has = !!text.trim()

  if (step === 'loading') {
    return (
      <PCLayout title={tr('rti_title')} subtitle={tr('pcr_sub')} aside={<HowItWorks />}>
        <div className="pcr-card pcr-stack" style={{ alignItems: 'center', padding: '48px 40px' }}>
          <div style={{ fontSize: 80 }} aria-hidden>✍️</div>
          <h2 style={{ margin: 0 }}>{tr('rti_writing')}</h2>
          <Spinner />
          <div className="pcr-progress" style={{ width: '100%', maxWidth: 720 }}>
            {[1, 2, 3, 4].map((n, i) => (
              <div key={n} className={`pcr-pstep${i < prog ? ' done' : i === prog ? ' on' : ''}`}>
                <span className="ic">{i < prog ? '✅' : i === prog ? '⏳' : '○'}</span>
                <span>{tr('rti_prog_' + n)}</span>
              </div>
            ))}
          </div>
          <div className="pcr-muted" style={{ maxWidth: 720, textAlign: 'center' }}>“{text}”</div>
        </div>
      </PCLayout>
    )
  }

  return (
    <PCLayout title={tr('rti_title')} subtitle={tr('pcr_sub')} aside={<HowItWorks />}>
      <div className="pcr-stack">
        <div className="pcr-card">
          <h2 style={{ margin: '0 0 4px' }}>{tr('rti_tell')}</h2>
          <p className="pcr-muted" style={{ margin: '0 0 22px' }}>{tr('rti_tell_sub')}</p>
          <div className="pcr-composer">
            <div className="pcr-micwrap">
              <MicButton lang={LANG_CODE[lang]} onResult={onVoice} />
            </div>
            <div className="pcr-stack" style={{ gap: 14 }}>
              <label htmlFor="pcr-text" className="pcr-label">{tr('rti_or_type')}</label>
              <textarea id="pcr-text" className={`pcr-textarea${lang === 'kn' ? ' kn' : ''}`} value={text} rows={5}
                onChange={e => { setText(e.target.value); if (step === 'error') setStep('input') }} placeholder={tr('rti_placeholder')}
                onKeyDown={e => { if (e.key === 'Enter' && (e.ctrlKey || e.metaKey)) submit() }} />
            </div>
          </div>
          <div className="pcr-row" style={{ marginTop: 20, alignItems: 'baseline', flexWrap: 'wrap', gap: 12 }}>
            <div className="pcr-label">{tr('rti_examples')}</div>
            <div className="pcr-chips">
              {['rti_ex_pension', 'rti_ex_ration', 'rti_ex_cert'].map(k => (
                <button key={k} type="button" className="pcr-chip" onClick={() => { setText(tr(k)); setHeardLang(null) }}>{tr(k)}</button>
              ))}
            </div>
          </div>
        </div>

        <div className={`pcr-understood${has ? '' : ' empty'}`} aria-live="polite">
          <div className="emo" aria-hidden>{has ? EMOJI[read.topic] : '💬'}</div>
          <div style={{ flex: 1 }}>
            <div className="pcr-label">{tr('pcr_understood')}</div>
            {has ? (
              <>
                <div className="big">{tr('rti_topic_' + read.topic)}{read.months ? ' · ' + tr('rti_months').replace('{n}', read.months) : ''}</div>
                <div style={{ marginTop: 2 }}>{tr('rti_is_right')}</div>
              </>
            ) : <div className="pcr-muted" style={{ marginTop: 4 }}>{tr('pcr_understood_none')}</div>}
          </div>
        </div>

        {step === 'error' && (
          <div className="pcr-error"><b>{tr('rti_failed')}</b><div style={{ marginTop: 4, fontSize: '.9rem' }}>{err}</div></div>
        )}

        <div className="pcr-actions">
          <Button big disabled={!has} onClick={submit} style={{ width: 'auto' }}>✅ {step === 'error' ? tr('rti_retry') : tr('rti_yes')}</Button>
          {has && <Button big variant="secondary" style={{ width: 'auto' }} onClick={() => document.getElementById('pcr-text')?.focus()}>✏️ {tr('rti_edit')}</Button>}
        </div>
      </div>
    </PCLayout>
  )
}

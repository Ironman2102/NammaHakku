// Owner: A-PCRti. /rti/result on PC – split view: paper letter (EN / local tabs) + side panel (ready, listen, send-to, fee, actions).
import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import PCLayout from '../../components/pc/PCLayout.jsx'
import SpeakButton from '../../components/SpeakButton.jsx'
import { Button, Chip } from '../../components/ui.jsx'
import { useStore } from '../../lib/store.js'
import { LANG_CODE } from '../../lib/api.js'
import { fill } from '../../lib/privacy.js'
import { useT } from '../../i18n/index.js'
import { pioLines, rtiProfile, isBpl } from '../RtiResult.jsx'
import './rtipc.css'

export function NoRtiPC() {
  const nav = useNavigate(); const tr = useT()
  return (
    <PCLayout title="RTI" subtitle={tr('pcr_sub')}>
      <div className="pcr-card pcr-stack" style={{ alignItems: 'center', padding: '56px 40px', textAlign: 'center' }}>
        <div style={{ fontSize: 72 }} aria-hidden>📝</div>
        <p style={{ fontSize: '1.2rem', margin: 0 }}>{tr('rti_none')}</p>
        <Button big style={{ width: 'auto', minWidth: 240 }} onClick={() => nav('/rti')}>{tr('rti_start')} →</Button>
      </div>
    </PCLayout>
  )
}

export default function RtiResultPC() {
  const nav = useNavigate()
  const [state] = useStore()
  const tr = useT()
  const rti = state.rti
  const [tab, setTab] = useState('en')
  if (!rti?.draft) return <NoRtiPC />
  const d = rti.draft
  const profile = rtiProfile(state, rti)
  const bpl = isBpl(profile, d)
  const lang = rti.lang || state.lang || 'kn'
  const speakLang = d.language_code || LANG_CODE[lang] || 'kn-IN'
  const knish = speakLang === 'kn-IN'
  const letterEn = fill(d.letter_en, profile)
  const letterLocal = fill(d.letter_local || d.letter_en, profile)
  const localLabel = speakLang === 'en-IN' ? null : tr('rti_tab_local')
  const summary = d.summary || d.summary_en

  const share = () => {
    const text = `${tr('rti_ready')}\n\n${letterEn}`
    if (navigator.share) navigator.share({ title: 'RTI application', text }).catch(() => {})
    else window.open('https://wa.me/?text=' + encodeURIComponent(text), '_blank')
  }

  const actionsBar = (
    <div className="pcr-row" style={{ gap: 10 }}>
      <Button variant="ghost" onClick={() => nav('/rti')}>＋ {tr('rti_new')}</Button>
      <Button variant="secondary" onClick={() => nav('/rti/print')}>🖨️ {tr('rti_print')}</Button>
    </div>
  )

  return (
    <PCLayout title={tr('rti_title')} subtitle={d.subject || tr('pcr_sub')} actions={actionsBar}>
      <div className="pcr-split">
        <section className="pcr-stack" style={{ gap: 14 }}>
          <div className="pcr-row" style={{ justifyContent: 'space-between' }}>
            <div className="pcr-label">📄 {tr('rti_letter')}</div>
            {localLabel && (
              <div className="pcr-tabs" role="tablist">
                {[['en', tr('rti_tab_en')], ['local', localLabel]].map(([k, label]) => (
                  <button key={k} type="button" role="tab" className="pcr-tab" aria-selected={tab === k} onClick={() => setTab(k)}>{label}</button>
                ))}
              </div>
            )}
          </div>
          <article className={`pcr-paper${tab === 'local' ? ' kn' : ''}`} role="tabpanel">{tab === 'en' ? letterEn : letterLocal}</article>
        </section>

        <aside className="pcr-side">
          <div className="pcr-card" style={{ borderLeft: '6px solid var(--success)' }}>
            <div className="pcr-ready"><span className="tick" aria-hidden>✅</span>{tr('rti_ready')}</div>
            <div className="pcr-row" style={{ alignItems: 'flex-start', marginTop: 14 }}>
              <SpeakButton text={summary} lang={speakLang} label={tr('rti_listen')} />
            </div>
            <div className={knish ? 'kn' : ''} style={{ marginTop: 10, lineHeight: 1.5 }}>{summary}</div>
          </div>

          <div className="pcr-card">
            <div className="pcr-label">📮 {tr('rti_send_to')}</div>
            <div className="pcr-addr">{pioLines(d).map((l, i) => <div key={i}>{l}</div>)}</div>
            {d.is_central && (
              <div style={{ marginTop: 12, fontSize: '.95rem' }}>
                🌐 {tr('rti_online')} – <a href="https://rtionline.gov.in" target="_blank" rel="noreferrer">rtionline.gov.in</a>
              </div>
            )}
            <div className="pcr-muted" style={{ marginTop: 10, fontSize: '.92rem' }}>⏳ {tr('rti_reply_30')}</div>
          </div>

          <div className="pcr-card" style={{ borderLeft: `6px solid ${bpl ? 'var(--success)' : 'var(--accent)'}` }}>
            <div className="pcr-fee">
              <div className="pcr-label">💰 {tr('rti_fee')}</div>
              <Chip tone={bpl ? 'green' : 'amber'}>{bpl ? tr('rti_no_fee') : '₹10'}</Chip>
            </div>
            <div className={knish ? 'kn' : ''} style={{ marginTop: 8, lineHeight: 1.5 }}>{d.fee_text || d.fee_text_en}</div>
          </div>

          <Button big className="btn-block" onClick={() => nav('/rti/send')}>🧭 {tr('rti_how_send')} →</Button>
          <div className="pcr-row" style={{ gap: 10 }}>
            <Button variant="secondary" style={{ flex: 1 }} onClick={() => nav('/rti/print')}>🖨️ {tr('rti_print')}</Button>
            <Button variant="secondary" style={{ flex: 1 }} onClick={share}>📲 {tr('rti_share')}</Button>
          </div>
        </aside>
      </div>
    </PCLayout>
  )
}

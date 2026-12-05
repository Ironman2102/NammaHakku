// Owner: A7. /rti/result – letter ready: spoken summary, where to send, fee, letter preview (EN formal / local to understand).
import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import Layout from '../components/Layout.jsx'
import SpeakButton from '../components/SpeakButton.jsx'
import { Button, Card, Chip } from '../components/ui.jsx'
import { useStore } from '../lib/store.js'
import { LANG_CODE } from '../lib/api.js'
import { fill } from '../lib/privacy.js'
import { useT } from '../i18n/index.js'

export function pioLines(draft) {
  if (draft?.pio_address_lines?.length) return draft.pio_address_lines
  return String(draft?.pio_hint || 'Public Information Officer').split(',').map(s => s.trim()).filter(Boolean)
}
export function rtiProfile(state, rti) {
  return state.profiles.find(p => p.id === rti?.profileId) || state.profiles.find(p => p.id === state.activeProfileId) || {}
}
export const isBpl = (profile, draft) => profile?.ration_card === 'BPL' || profile?.ration_card === 'AAY' || /Below Poverty/i.test(draft?.fee_text_en || '')

export function NoRti() {
  const nav = useNavigate(); const tr = useT()
  return (
    <Layout title="RTI">
      <div className="stack center" style={{ paddingTop: 40 }}>
        <div style={{ fontSize: 64 }}>📝</div>
        <p>{tr('rti_none')}</p>
        <Button big onClick={() => nav('/rti')}>{tr('rti_start')}</Button>
      </div>
    </Layout>
  )
}

const paper = {
  whiteSpace: 'pre-wrap', background: 'var(--card)', border: '1px solid var(--border)', borderRadius: 10, padding: '16px 16px 18px',
  fontFamily: 'Georgia, "Times New Roman", var(--font-kn), serif', fontSize: '.92rem', lineHeight: 1.55, color: 'var(--ink)',
  maxHeight: 420, overflowY: 'auto', boxShadow: 'inset 0 -12px 12px -12px color-mix(in srgb, var(--ink) 12%, transparent)',
}

export default function RtiResult() {
  const nav = useNavigate()
  const [state] = useStore()
  const tr = useT()
  const rti = state.rti
  const [tab, setTab] = useState('en')
  if (!rti?.draft) return <NoRti />
  const d = rti.draft
  const profile = rtiProfile(state, rti)
  const bpl = isBpl(profile, d)
  const lang = rti.lang || state.lang || 'kn'
  const speakLang = d.language_code || LANG_CODE[lang] || 'kn-IN'
  const letterEn = fill(d.letter_en, profile)
  const letterLocal = fill(d.letter_local || d.letter_en, profile)
  const localLabel = speakLang === 'en-IN' ? null : tr('rti_tab_local')

  const share = () => {
    const text = `${tr('rti_ready')}\n\n${letterEn}`
    if (navigator.share) navigator.share({ title: 'RTI application', text }).catch(() => {})
    else window.open('https://wa.me/?text=' + encodeURIComponent(text), '_blank')
  }

  return (
    <Layout title="RTI">
      <div className="stack">
        <Card tone="green">
          <div className="row" style={{ gap: 12, alignItems: 'center' }}>
            <div style={{ fontSize: 46, lineHeight: 1 }} aria-hidden>✅</div>
            <div style={{ fontSize: '1.3rem', fontWeight: 700, lineHeight: 1.3 }}>{tr('rti_ready')}</div>
          </div>
          <div className="row" style={{ gap: 12, alignItems: 'center', marginTop: 14 }}>
            <SpeakButton text={d.summary || d.summary_en} lang={speakLang} label={tr('rti_listen')} />
            <div className={speakLang === 'kn-IN' ? 'kn' : ''} style={{ fontSize: '1rem', lineHeight: 1.45 }}>{d.summary || d.summary_en}</div>
          </div>
        </Card>

        <Card>
          <div className="muted small">📮 {tr('rti_send_to')}</div>
          <div style={{ fontWeight: 600, fontSize: '1.05rem', marginTop: 4, lineHeight: 1.4 }}>
            {pioLines(d).map((l, i) => <div key={i}>{l}</div>)}
          </div>
          {d.is_central && (
            <div className="small" style={{ marginTop: 10 }}>
              🌐 {tr('rti_online')} – <a href="https://rtionline.gov.in" target="_blank" rel="noreferrer">rtionline.gov.in</a>
            </div>
          )}
          <div className="small muted" style={{ marginTop: 8 }}>⏳ {tr('rti_reply_30')}</div>
        </Card>

        <Card tone={bpl ? 'green' : 'gold'}>
          <div className="row spread" style={{ alignItems: 'center' }}>
            <div className="muted small">💰 {tr('rti_fee')}</div>
            <Chip tone={bpl ? 'green' : 'amber'}>{bpl ? tr('rti_no_fee') : '₹10'}</Chip>
          </div>
          <div className={speakLang === 'kn-IN' ? 'kn' : ''} style={{ marginTop: 8 }}>{d.fee_text || d.fee_text_en}</div>
        </Card>

        <div>
          <div className="section-title" style={{ marginBottom: 8 }}>📄 {tr('rti_letter')}</div>
          {localLabel && (
            <div className="row" style={{ gap: 6, marginBottom: 8 }} role="tablist">
              {[['en', tr('rti_tab_en')], ['local', localLabel]].map(([k, label]) => (
                <button key={k} type="button" role="tab" aria-selected={tab === k} onClick={() => setTab(k)}
                  style={{ flex: 1, padding: '10px 8px', borderRadius: 10, font: 'inherit', fontSize: '.9rem', cursor: 'pointer',
                    border: tab === k ? '2px solid var(--navy)' : '1.5px solid var(--border)',
                    background: tab === k ? 'var(--navy)' : 'var(--card)', color: tab === k ? 'var(--text-on-dark)' : 'var(--text)', fontWeight: 600 }}>
                  {label}
                </button>
              ))}
            </div>
          )}
          <div style={paper} className={tab === 'local' ? 'kn' : ''}>{tab === 'en' ? letterEn : letterLocal}</div>
        </div>

        <div className="stack" style={{ gap: 10 }}>
          <Button big className="btn-block" onClick={() => nav('/rti/send')}>🧭 {tr('rti_how_send')} →</Button>
          <div className="row" style={{ gap: 10 }}>
            <Button variant="secondary" style={{ flex: 1 }} onClick={() => nav('/rti/print')}>🖨️ {tr('rti_print')}</Button>
            <Button variant="secondary" style={{ flex: 1 }} onClick={share}>📲 {tr('rti_share')}</Button>
          </div>
          <Button variant="ghost" onClick={() => nav('/rti')}>＋ {tr('rti_new')}</Button>
        </div>
      </div>
    </Layout>
  )
}

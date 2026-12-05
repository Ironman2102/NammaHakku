// Owner: A6 – Seva Sindhu login guide (/login-guide/:schemeId)
import { useState } from 'react'
import { useNavigate, useParams } from 'react-router-dom'
import Layout from '../components/Layout.jsx'
import { Button, Card } from '../components/ui.jsx'
import SpeakButton from '../components/SpeakButton.jsx'
import { useStore, today, addDays } from '../lib/store.js'
import { missingDocs } from '../lib/matching.js'
import { t } from '../i18n/index.js'
import { useSchemes, tr, appIdFor, docLabel, formRows, CopyButton } from './Apply.jsx'

const LOGIN_URL = 'https://sevaone.karnataka.gov.in/services/'
const STEPS = [
  { icon: '🔢', key: 'lg.s1' },
  { icon: '📱', key: 'lg.s2' },
  { icon: '👍', key: 'lg.s3' },
  { icon: '✉️', key: 'lg.s4' },
  { icon: '🔑', key: 'lg.s5', extra: 'lg.s5.rules' },
  { icon: '✅', key: 'lg.s6' },
]

const Say = ({ k }) => <SpeakButton text={t(k, 'kn')} lang="kn-IN" />

export default function LoginGuide() {
  const { schemeId } = useParams()
  const nav = useNavigate()
  const [state, actions] = useStore()
  const lang = state.lang || 'kn'
  const schemes = useSchemes()
  const profile = state.profiles.find(p => p.id === state.activeProfileId) || state.profiles[0] || null
  const scheme = schemes?.find(s => s.id === schemeId) || null
  const appId = profile ? appIdFor(schemeId, profile.id) : null
  const app = state.applications.find(a => a.id === appId) || state.applications.find(a => a.schemeId === schemeId)
  const name = scheme?.name || app?.title || schemeId
  const [showSteps, setShowSteps] = useState(false)
  const [appNo, setAppNo] = useState(app?.appNo || '')

  const docs = scheme && profile ? (missingDocs(scheme, state.docs[profile.id] || {}) || []) : []
  const rows = formRows(profile, lang).filter(r => r.value)

  const submitted = () => {
    const d = today()
    const patch = { status: 'applied', appliedOn: d, expectedBy: addDays(d, scheme?.delivery_days || 30), ...(appNo.trim() ? { appNo: appNo.trim() } : {}) }
    if (app) actions.updateApplication(app.id, patch)
    else actions.addApplication({ id: appId || undefined, kind: 'scheme', schemeId, title: name, profileId: profile?.id || null, ...patch })
    nav('/tracker')
  }

  const share = () => {
    const lines = [
      t('lg.pack.title', lang), '',
      `${name}`, scheme?.dept ? scheme.dept : '', '',
      `${t('lg.pack.docs', lang)}:`,
      ...(docs.length ? docs.map(d => `${d.have ? '✅' : '⚠️'} ${docLabel(d.docType, lang)}`) : [t('ap.noDocsListed', lang)]), '',
      `${t('lg.pack.details', lang)}:`,
      ...rows.map(r => `${t(r.label, lang)}: ${r.value}`), '',
      t('lg.pack.help', lang),
    ].filter((l, i, a) => !(l === '' && a[i - 1] === ''))
    window.open('https://wa.me/?text=' + encodeURIComponent(lines.join('\n')), '_blank', 'noopener')
  }

  return (
    <Layout title={t('lg.title', lang)} back>
      <style>{`
        .a6-print{display:none}
        @media print{
          body *{visibility:hidden!important}
          .a6-print,.a6-print *{visibility:visible!important}
          .a6-print{display:block!important;position:absolute;left:0;top:0;width:100%;padding:16px;color:#000;background:#fff;font-size:13pt}
          .a6-print table{border-collapse:collapse;width:100%} .a6-print td{border:1px solid #999;padding:6px;vertical-align:top}
        }`}</style>
      <div className="stack">
        {/* You'll need */}
        <Card>
          <div className="row" style={{ justifyContent: 'space-between', alignItems: 'center' }}>
            <h3 style={{ margin: 0 }}>{t('lg.need', lang)}</h3><Say k="lg.need.say" />
          </div>
          <ul style={{ listStyle: 'none', padding: 0, margin: '8px 0 0', fontSize: '1.05rem', lineHeight: 1.9 }}>
            <li>📱 {t('lg.need.phone', lang)}</li>
            <li>🔢 {t('lg.need.aadhaar', lang)}</li>
            <li>🔑 {t('lg.need.password', lang)}</li>
          </ul>
        </Card>

        <Button big onClick={() => window.open(LOGIN_URL, '_blank', 'noopener')}>{t('lg.haveAccount', lang)} ↗</Button>
        <Button big variant="secondary" onClick={() => setShowSteps(s => !s)}>{showSteps ? t('lg.hide', lang) : t('lg.firstTime', lang)}</Button>
        <p className="muted" style={{ margin: 0, fontSize: '0.9rem' }}>🔒 {t('lg.openNote', lang)}</p>

        {showSteps && (
          <div className="stack">
            {STEPS.map((s, i) => (
              <Card key={s.key}>
                <div className="row" style={{ gap: 12, alignItems: 'flex-start' }}>
                  <div style={{ fontSize: 34, width: 56, height: 56, borderRadius: 28, background: 'var(--accent-soft)', display: 'flex', alignItems: 'center', justifyContent: 'center', flex: 'none' }}>{s.icon}</div>
                  <div style={{ flex: 1 }}>
                    <div className="muted" style={{ fontSize: '0.85rem' }}>{tr('lg.step', lang, { n: i + 1 })} / 6</div>
                    <div style={{ fontWeight: 600 }}>{t(s.key, lang)}</div>
                    {s.extra && <div style={{ marginTop: 4, fontSize: '0.95rem' }}>{t(s.extra, lang)}</div>}
                    <div style={{ marginTop: 6 }}><SpeakButton text={t(s.key, 'kn') + (s.extra ? ' ' + t(s.extra, 'kn') : '')} lang="kn-IN" /></div>
                  </div>
                </div>
              </Card>
            ))}
            <Button variant="secondary" onClick={() => window.open(LOGIN_URL, '_blank', 'noopener')}>{t('lg.title', lang)} ↗</Button>
          </div>
        )}

        <Card tone="red">
          <div className="row" style={{ gap: 8, alignItems: 'flex-start' }}>
            <div style={{ flex: 1, fontWeight: 600 }}>⚠️ {t('lg.warn', lang)}</div><Say k="lg.warn" />
          </div>
        </Card>

        {/* Search for */}
        <Card>
          <div className="row" style={{ justifyContent: 'space-between', alignItems: 'center' }}>
            <h3 style={{ margin: 0 }}>🔍 {t('lg.search', lang)}</h3><Say k="lg.search.say" />
          </div>
          <div style={{ margin: '10px 0', padding: 10, background: 'var(--bg)', borderRadius: 8, fontWeight: 700, fontSize: '1.1rem' }}>{name}</div>
          <CopyButton text={name} lang={lang} label={t('lg.copyName', lang)} />
        </Card>

        {/* Did you submit */}
        <Card tone="green">
          <div className="row" style={{ justifyContent: 'space-between', alignItems: 'center' }}>
            <h3 style={{ margin: 0 }}>{t('lg.submitted', lang)}</h3><Say k="lg.submitted.say" />
          </div>
          <label style={{ display: 'block', margin: '10px 0' }}>
            <span className="muted" style={{ fontSize: '0.9rem' }}>{t('lg.appNo', lang)}</span>
            <input value={appNo} onChange={e => setAppNo(e.target.value)} inputMode="text"
              style={{ display: 'block', width: '100%', boxSizing: 'border-box', padding: '10px', fontSize: '1rem', borderRadius: 8, border: '1px solid var(--border-strong)' }} />
          </label>
          <Button big onClick={submitted}>{t('lg.yesSubmitted', lang)}</Button>
        </Card>

        {/* No OTP */}
        <Card tone="amber">
          <div className="row" style={{ justifyContent: 'space-between', alignItems: 'center' }}>
            <h3 style={{ margin: 0 }}>{t('lg.noOtp', lang)}</h3><Say k="lg.noOtp.say" />
          </div>
          <p>🏢 {t('lg.noOtp.text', lang)}</p>
          <div className="row" style={{ gap: 8, flexWrap: 'wrap' }}>
            <Button variant="secondary" onClick={() => window.print()}>{t('lg.print', lang)}</Button>
            <Button variant="secondary" onClick={share}>{t('lg.share', lang)}</Button>
          </div>
        </Card>
      </div>

      {/* Print-only pack (English labels alongside the user's language so a centre operator can read it) */}
      <div className="a6-print">
        <h2 style={{ margin: '0 0 4px' }}>{t('lg.pack.title', lang)}</h2>
        <p style={{ margin: '0 0 12px' }}>{t('lg.pack.help', lang)}{lang !== 'en' ? ` / ${t('lg.pack.help', 'en')}` : ''}</p>
        <h3 style={{ margin: '0 0 4px' }}>{name}</h3>
        <p style={{ margin: '0 0 12px' }}>{scheme?.dept || ''}{scheme?.fee_text ? ` · ${scheme.fee_text}` : ''}{scheme?.delivery_days ? ` · ${scheme.delivery_days} days` : ''}</p>
        <h4>{t('lg.pack.docs', lang)}{lang !== 'en' ? ' / Documents' : ''}</h4>
        {docs.length ? (
          <table><tbody>{docs.map(d => (
            <tr key={d.docType}><td style={{ width: 30 }}>{d.have ? '☑' : '☐'}</td><td>{docLabel(d.docType, lang)}{lang !== 'en' ? ` (${docLabel(d.docType, 'en')})` : ''}</td></tr>
          ))}</tbody></table>
        ) : <p>{t('ap.noDocsListed', 'en')}</p>}
        <h4>{t('lg.pack.details', lang)}{lang !== 'en' ? ' / Form details' : ''}</h4>
        <table><tbody>{rows.map(r => (
          <tr key={r.key}><td style={{ width: '40%' }}>{t(r.label, 'en')}</td><td>{r.value}</td></tr>
        ))}</tbody></table>
        <p style={{ marginTop: 16, fontSize: '10pt' }}>Prepared with NammaHakku · {today()}</p>
      </div>
    </Layout>
  )
}

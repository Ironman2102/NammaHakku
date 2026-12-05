// Owner: A-PCApply – desktop Seva Sindhu login guide (/login-guide/:schemeId). Logic mirrors screens/LoginGuide.jsx (phone, untouched).
import { useState } from 'react'
import { useNavigate, useParams } from 'react-router-dom'
import PCLayout from '../../components/pc/PCLayout.jsx'
import { Button } from '../../components/ui.jsx'
import SpeakButton from '../../components/SpeakButton.jsx'
import { useStore, today, addDays } from '../../lib/store.js'
import { missingDocs } from '../../lib/matching.js'
import { t } from '../../i18n/index.js'
import { useSchemes, tr, appIdFor, docLabel, formRows } from '../Apply.jsx'
import { CopyBtn, Say, StatusChip, langCls } from './pcaShared.jsx'
import './pcapply.css'

const LOGIN_URL = 'https://sevaone.karnataka.gov.in/services/'
const STEPS = [
  { icon: '🔢', key: 'lg.s1' }, { icon: '📱', key: 'lg.s2' }, { icon: '👍', key: 'lg.s3' },
  { icon: '✉️', key: 'lg.s4' }, { icon: '🔑', key: 'lg.s5', extra: 'lg.s5.rules' }, { icon: '✅', key: 'lg.s6' },
]
const openSeva = () => window.open(LOGIN_URL, '_blank', 'noopener')

export default function LoginGuidePC() {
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
      t('lg.pack.title', lang), '', `${name}`, scheme?.dept ? scheme.dept : '', '',
      `${t('lg.pack.docs', lang)}:`,
      ...(docs.length ? docs.map(d => `${d.have ? '✅' : '⚠️'} ${docLabel(d.docType, lang)}`) : [t('ap.noDocsListed', lang)]), '',
      `${t('lg.pack.details', lang)}:`, ...rows.map(r => `${t(r.label, lang)}: ${r.value}`), '',
      t('lg.pack.help', lang),
    ].filter((l, i, a) => !(l === '' && a[i - 1] === ''))
    window.open('https://wa.me/?text=' + encodeURIComponent(lines.join('\n')), '_blank', 'noopener')
  }

  const aside = (
    <div className="pca pca-sticky pca-noprint">
      <div className="pca-card">
        <div className="pca-card-head"><h3 className={langCls(lang)}>{t('lg.need', lang)}</h3><Say k="lg.need.say" /></div>
        <ul className="pca-need">
          <li>📱 <span className={langCls(lang)}>{t('lg.need.phone', lang)}</span></li>
          <li>🔢 <span className={langCls(lang)}>{t('lg.need.aadhaar', lang)}</span></li>
          <li>🔑 <span className={langCls(lang)}>{t('lg.need.password', lang)}</span></li>
        </ul>
      </div>
      <div className="pca-card tone-amber">
        <div className="pca-card-head"><h3 className={langCls(lang)}>🔑 {t('pca_pwRules', lang)}</h3></div>
        <div className={langCls(lang)}>{t('lg.s5.rules', lang)}</div>
      </div>
      <div className="pca-card tone-red">
        <div className="pca-card-head" style={{ marginBottom: 0, alignItems: 'flex-start' }}>
          <div style={{ fontWeight: 700 }} className={langCls(lang)}>⚠️ {t('lg.warn', lang)}</div><Say k="lg.warn" />
        </div>
      </div>
      <Button big className="pca-cta" onClick={openSeva}>{t('pca_open', lang)}</Button>
      <p className="pca-muted" style={{ margin: 0 }}>🔒 {t('lg.openNote', lang)}</p>
    </div>
  )

  return (
    <PCLayout title={t('lg.title', lang)} subtitle={name} back aside={aside}
      actions={<StatusChip status={app?.status} lang={lang} />}>
      <div className="pca pca-noprint">
        {/* 6 illustrated first-time steps */}
        <section>
          <div className="pca-card-head">
            <h3 className={langCls(lang)}>{t('pca_firstSteps', lang)}</h3>
            <button type="button" className="btn btn-secondary pca-sm" onClick={openSeva}>{t('lg.haveAccount', lang)} ↗</button>
          </div>
          <div className="pca-stepper">
            {STEPS.map((s, i) => (
              <div className="pca-stepcard" key={s.key}>
                <span className="n">{i + 1}</span>
                <div className="ic">{s.icon}</div>
                <div className="pca-muted">{tr('lg.step', lang, { n: i + 1 })} / 6</div>
                <div className={`txt ${langCls(lang) || ''}`}>{t(s.key, lang)}</div>
                {s.extra && <div className={`extra ${langCls(lang) || ''}`}>{t(s.extra, lang)}</div>}
                <div><SpeakButton text={t(s.key, 'kn') + (s.extra ? ' ' + t(s.extra, 'kn') : '')} lang="kn-IN" /></div>
              </div>
            ))}
          </div>
        </section>

        <div className="pca-grid-2">
          {/* Search for */}
          <section className="pca-card">
            <div className="pca-card-head"><h3 className={langCls(lang)}>🔍 {t('lg.search', lang)}</h3><Say k="lg.search.say" /></div>
            <div className="pca-searchbox" lang="en">{name}</div>
            <CopyBtn text={name} lang={lang} label={t('lg.copyName', lang)} />
          </section>

          {/* Did you submit */}
          <section className="pca-card tone-green">
            <div className="pca-card-head"><h3 className={langCls(lang)}>{t('lg.submitted', lang)}</h3><Say k="lg.submitted.say" /></div>
            <form onSubmit={e => { e.preventDefault(); submitted() }}>
              <label style={{ display: 'block', margin: '0 0 12px' }}>
                <span className="pca-muted">{t('lg.appNo', lang)}</span>
                <input className="pca-input" value={appNo} onChange={e => setAppNo(e.target.value)} style={{ marginTop: 4 }} />
              </label>
              <Button type="submit">{t('lg.yesSubmitted', lang)}</Button>
            </form>
          </section>
        </div>

        {/* No OTP */}
        <section className="pca-card tone-amber">
          <div className="pca-card-head"><h3 className={langCls(lang)}>{t('lg.noOtp', lang)}</h3><Say k="lg.noOtp.say" /></div>
          <p style={{ marginTop: 0 }} className={langCls(lang)}>🏢 {t('lg.noOtp.text', lang)}</p>
          <div className="pca-btn-row">
            <button type="button" className="btn btn-secondary pca-sm" onClick={() => window.print()}>{t('lg.print', lang)}</button>
            <button type="button" className="btn btn-secondary pca-sm" onClick={share}>{t('lg.share', lang)}</button>
          </div>
        </section>
      </div>

      {/* Print-only pack (English labels alongside the user's language for the centre operator) */}
      <style>{`
        .pca-print{display:none}
        @media print{
          body *{visibility:hidden!important}
          .pca-print,.pca-print *{visibility:visible!important}
          .pca-print{display:block!important;position:absolute;left:0;top:0;width:100%;padding:16px;color:#000;background:#fff;font-size:13pt}
          .pca-print table{border-collapse:collapse;width:100%} .pca-print td{border:1px solid #999;padding:6px;vertical-align:top}
        }`}</style>
      <div className="pca-print">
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
    </PCLayout>
  )
}

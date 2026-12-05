// Owner: A-PCApply – desktop Ready-to-Apply pack (/apply/:schemeId). Logic mirrors screens/Apply.jsx (phone, untouched).
import { useEffect, useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import PCLayout from '../../components/pc/PCLayout.jsx'
import { Button } from '../../components/ui.jsx'
import { useStore, today, addDays } from '../../lib/store.js'
import { missingDocs } from '../../lib/matching.js'
import { t } from '../../i18n/index.js'
import { useSchemes, tr, appIdFor, docLabel, docFileName, formRows, toJpeg, downloadDataUrl } from '../Apply.jsx'
import { CopyBtn, Say, StatusChip, findService, langCls } from './pcaShared.jsx'
import './pcapply.css'

const EDITABLE = ['name', 'father_or_husband_name', 'address', 'mobile']

export default function ApplyPC() {
  const { schemeId } = useParams()
  const nav = useNavigate()
  const [state, actions] = useStore()
  const lang = state.lang || 'kn'
  const schemes = useSchemes()
  const profile = state.profiles.find(p => p.id === state.activeProfileId) || state.profiles[0] || null
  const scheme = schemes?.find(s => s.id === schemeId) || null
  const myDocs = (profile && state.docs[profile.id]) || {}
  const appId = scheme && profile ? appIdFor(scheme.id, profile.id) : null
  const app = state.applications.find(a => a.id === appId) ||
    state.applications.find(a => a.kind === 'scheme' && a.schemeId === schemeId && a.profileId === profile?.id) || null

  // Add to tracker once (idempotent per scheme + profile; also respects an existing entry for the same scheme)
  useEffect(() => {
    if (!scheme || !profile) return
    if (state.applications.some(a => a.id === appIdFor(scheme.id, profile.id) || (a.kind === 'scheme' && a.schemeId === scheme.id && a.profileId === profile.id))) return
    const d = today()
    actions.addApplication({ id: appIdFor(scheme.id, profile.id), kind: 'scheme', schemeId: scheme.id, title: scheme.name, profileId: profile.id,
      appliedOn: d, expectedBy: addDays(d, scheme.delivery_days || 30), status: 'ready' })
  }, [scheme?.id, profile?.id]) // eslint-disable-line react-hooks/exhaustive-deps

  const title = t('ap.title', lang)
  if (schemes === null) return <PCLayout title={title} back><p className="pca-muted">{t('ap.loading', lang)}</p></PCLayout>
  if (!scheme) return (
    <PCLayout title={title} back><div className="pca"><div className="pca-card"><p>{t('ap.notFound', lang)}</p>
      <Button onClick={() => nav('/results')}>{t('ap.backResults', lang)}</Button></div></div></PCLayout>)
  if (!profile) return (
    <PCLayout title={title} back><div className="pca"><div className="pca-card"><p>{t('ap.noProfile', lang)}</p>
      <Button onClick={() => nav('/who')}>{t('ap.addDetails', lang)}</Button></div></div></PCLayout>)

  const docs = missingDocs(scheme, myDocs) || []
  const haveN = docs.filter(d => d.have).length
  const pct = docs.length ? Math.round((haveN / docs.length) * 100) : 100
  const saved = Object.entries(myDocs).filter(([, d]) => d?.dataUrl)
  const rows = formRows(profile, lang)
  const filled = rows.filter(r => r.value)
  const allText = filled.map(r => `${t(r.label, lang)}: ${r.value}`).join('\n')
  const status = app?.status || null

  const stepDone = [docs.length > 0 && haveN === docs.length, filled.length === rows.length, !!status && status !== 'ready', status === 'approved' || status === 'rejected']
  const nowIdx = stepDone.findIndex(d => !d)
  const STEPS = [['pca_step_docs', tr('ap.haveCount', lang, { have: haveN, total: docs.length })],
    ['pca_step_details', `${filled.length}/${rows.length}`], ['pca_step_login', ''], ['pca_step_track', status ? t(`tr.st.${status}`, lang) : '']]

  const downloadAll = async () => {
    for (const [type, d] of saved) { await downloadDataUrl(d.dataUrl, docFileName(profile, type)); await new Promise(r => setTimeout(r, 400)) }
  }

  const aside = (
    <div className="pca pca-sticky">
      <div className="pca-card">
        <div className="pca-card-head"><h3 className={langCls(lang)}>{t('pca_yourSteps', lang)}</h3></div>
        <ol className="pca-steps">
          {STEPS.map(([k, note], i) => (
            <li key={k} className={stepDone[i] ? 'done' : i === nowIdx ? 'now' : ''}>
              <span className="dot">{stepDone[i] ? '✓' : i + 1}</span>
              <div><div className={`lbl ${langCls(lang) || ''}`}>{t(k, lang)}</div>{note ? <div className="note">{note}</div> : null}</div>
            </li>
          ))}
        </ol>
      </div>
      <Button big className="pca-cta" onClick={() => nav(`/login-guide/${scheme.id}`)}>{t('ap.next', lang)}</Button>
      <p className="pca-muted" style={{ margin: 0 }}>✓ {t('ap.addedTracker', lang)} <Link to="/tracker">{t('ap.openTracker', lang)}</Link></p>
    </div>
  )

  return (
    <PCLayout title={title} subtitle={`${t('ap.for', lang)}: ${profile.name || '—'}`} back aside={aside}
      actions={<Link className="btn btn-secondary pca-sm" to="/tracker">{t('ap.openTracker', lang)}</Link>}>
      <div className="pca">
        {/* header */}
        <div className="pca-hero">
          <div>
            <div className="pca-muted" style={{ color: 'var(--muted-on-dark)' }}>{t('pca_for', lang)}</div>
            <h2 lang="en">{scheme.name}</h2>
            <div className="who">👤 {profile.name || '—'}</div>
            <div className="pca-facts">
              {[['🏛️', 'ap.dept', scheme.dept || '—'], ['💰', 'ap.fee', scheme.fee_text || t('ap.checkOffice', lang)],
                ['⏳', 'ap.delivery', scheme.delivery_days ? `${scheme.delivery_days} ${t('ap.days', lang)}` : t('ap.checkOffice', lang)]].map(([ic, k, v]) => (
                <div className="pca-fact" key={k}><div className="k">{ic} {t(k, lang)}</div><div className="v" lang="en">{v}</div></div>
              ))}
              <div className="pca-fact"><div className="k">📍 {t('pca_status', lang)}</div><div className="v"><StatusChip status={status} lang={lang} /></div></div>
            </div>
          </div>
          <div className="pca-ring" style={{ '--p': pct }}><span>{haveN}/{docs.length}<small>{t('pca_col_doc', lang)}</small></span></div>
        </div>

        {/* A. Documents */}
          <section className="pca-card">
            <div className="pca-card-head">
              <div><h3 className={langCls(lang)}>A. {t('ap.secA', lang)}</h3>
                {docs.length ? <div className="sub">{tr('ap.haveCount', lang, { have: haveN, total: docs.length })}</div> : null}</div>
              <Say k="ap.secA.say" />
            </div>
            {docs.length === 0 ? (
              <div><p style={{ marginTop: 0 }}>ℹ️ {t('ap.noDocsListed', lang)}</p>
                {scheme.documents_text ? <p className="pca-muted">{scheme.documents_text}</p> : null}</div>
            ) : (
              <table className="pca-table">
                <thead><tr><th></th><th>{t('pca_col_doc', lang)}</th><th>{t('pca_col_todo', lang)}</th><th></th></tr></thead>
                <tbody>
                  {docs.map(({ docType, have }) => (
                    <DocRow key={docType} type={docType} have={have} doc={myDocs[docType]} lang={lang}
                      service={!have ? findService(schemes, scheme, docType) : null}
                      onSave={dataUrl => actions.saveDoc(profile.id, docType, { dataUrl, ocrText: '' })} />
                  ))}
                </tbody>
              </table>
            )}
          </section>

        <div className="pca-grid-bc">
          {/* B. Form details */}
          <section className="pca-card">
            <div className="pca-card-head">
              <h3 className={langCls(lang)}>B. {t('ap.secB', lang)}</h3>
              <Say k="ap.secB.say" />
            </div>
            <table className="pca-table">
              <thead><tr><th>{t('pca_col_field', lang)}</th><th>{t('pca_col_value', lang)}</th><th></th></tr></thead>
              <tbody>
                {rows.map(r => (
                  <FormRow key={r.key} row={r} lang={lang} editable={EDITABLE.includes(r.key)}
                    onSave={v => actions.upsertProfile({ id: profile.id, [r.key]: v })} />
                ))}
              </tbody>
            </table>
            <div style={{ marginTop: 14 }}><CopyBtn text={allText} lang={lang} label={t('pca_copyAll', lang)} variant="primary" /></div>
          </section>

          {/* C. Downloads */}
          <section className="pca-card">
            <div className="pca-card-head"><h3 className={langCls(lang)}>C. {t('ap.secC', lang)}</h3></div>
            <p className="pca-muted" style={{ marginTop: 0 }}>{t('ap.secC.note', lang)}</p>
            {saved.length === 0 ? <p className="pca-muted">{t('ap.noDocsSaved', lang)}</p> : (<>
              {saved.map(([type, d]) => (
                <div className="pca-file" key={type}>
                  <img className="pca-thumb" src={d.dataUrl} alt="" />
                  <span className="name">{docFileName(profile, type)}</span>
                  <button type="button" className="btn btn-ghost pca-sm" onClick={() => downloadDataUrl(d.dataUrl, docFileName(profile, type))}>{t('ap.download', lang)}</button>
                </div>
              ))}
              <div style={{ marginTop: 12 }}>
                <button type="button" className="btn btn-secondary pca-sm" onClick={downloadAll}>{tr('ap.downloadAll', lang, { n: saved.length })}</button>
              </div>
            </>)}
          </section>
        </div>
      </div>
    </PCLayout>
  )
}

function DocRow({ type, have, doc, lang, service, onSave }) {
  const [busy, setBusy] = useState(false)
  const hintKey = `ap.hint.${type}`
  const hint = t(hintKey, lang) === hintKey ? t('ap.hint.default', lang) : t(hintKey, lang)
  const onFile = async e => {
    const f = e.target.files?.[0]; e.target.value = ''
    if (!f) return
    setBusy(true)
    try { onSave(await toJpeg(f, { maxSide: 1200, maxBytes: 400_000, quality: 0.7 })) } finally { setBusy(false) }
  }
  return (
    <tr>
      <td style={{ width: 52 }}>
        {have && doc?.dataUrl ? <img className="pca-thumb" src={doc.dataUrl} alt="" /> : <span className={`pca-thumb-ph${have ? ' ok' : ''}`}>{have ? '✅' : '⚠️'}</span>}
      </td>
      <td>
        <div className={`pca-strong ${langCls(lang) || ''}`}>{docLabel(type, lang)}</div>
        <div style={{ fontSize: '.85rem', color: have ? 'var(--success-ink)' : 'var(--warning-ink)', fontWeight: 700 }}>{have ? `✅ ${t('ap.have', lang)}` : `⚠️ ${t('ap.missing', lang)}`}</div>
      </td>
      <td className={langCls(lang)} style={{ fontSize: '.9rem' }}>{have ? <span className="pca-muted">—</span> : hint}</td>
      <td style={{ width: 1 }}>
        {!have && (
          <div className="pca-actions" style={{ flexWrap: 'nowrap', justifyContent: 'flex-end' }}>
            {service && <Link className="btn btn-secondary pca-sm" style={{ whiteSpace: 'nowrap' }} to={`/apply/${service.id}`}>{t('ap.prepareToo', lang)}</Link>}
            <label className="btn btn-primary pca-sm" style={{ cursor: 'pointer', whiteSpace: 'nowrap' }}>
              {busy ? t('ap.saving', lang) : t('ap.addPhoto', lang)}
              <input type="file" accept="image/*" onChange={onFile} style={{ display: 'none' }} />
            </label>
          </div>
        )}
      </td>
    </tr>
  )
}

function FormRow({ row, lang, editable, onSave }) {
  const [val, setVal] = useState('')
  const empty = row.value == null
  return (
    <tr>
      <td className={`pca-muted ${langCls(lang) || ''}`} style={{ width: '34%' }}>{t(row.label, lang)}</td>
      {empty && editable ? (<>
        <td><input className="pca-input" value={val} onChange={e => setVal(e.target.value)} placeholder={t('ap.typeHere', lang)}
          onKeyDown={e => { if (e.key === 'Enter' && val.trim()) onSave(val.trim()) }} /></td>
        <td style={{ width: 1 }}><button type="button" className="btn btn-secondary pca-sm" disabled={!val.trim()} onClick={() => onSave(val.trim())}>{t('ap.save', lang)}</button></td>
      </>) : (<>
        <td className="pca-strong pca-wrap">{empty ? <span className="pca-muted">{t('ap.notGiven', lang)}</span> : row.value}</td>
        <td style={{ width: 1, whiteSpace: 'nowrap' }}>{!empty && <CopyBtn text={row.value} lang={lang} variant="ghost" />}</td>
      </>)}
    </tr>
  )
}

// Owner: A6 – Ready-to-Apply pack (/apply/:schemeId). Also exports small helpers used by LoginGuide/Tracker.
import { useEffect, useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import Layout from '../components/Layout.jsx'
import { Button, Card, Chip } from '../components/ui.jsx'
import SpeakButton from '../components/SpeakButton.jsx'
import { useStore, today, addDays } from '../lib/store.js'
import { missingDocs } from '../lib/matching.js'
import { t } from '../i18n/index.js'

/* ---------- shared helpers (named exports) ---------- */
let schemesCache = null
export function useSchemes() {
  const [list, setList] = useState(schemesCache)
  useEffect(() => {
    if (schemesCache) return
    fetch('/data/schemes.json').then(r => r.json()).then(d => { schemesCache = Array.isArray(d) ? d : []; setList(schemesCache) })
      .catch(() => { schemesCache = []; setList([]) })
  }, [])
  return list // null while loading
}

/** translate with {var} substitution */
export function tr(key, lang, vars) {
  let s = t(key, lang)
  if (vars) for (const [k, v] of Object.entries(vars)) s = s.replaceAll(`{${k}}`, v)
  return s
}

export const appIdFor = (schemeId, profileId) => `scheme-${schemeId}-${profileId}`

export function docLabel(type, lang) {
  const s = t(`ap.doc.${type}`, lang)
  return s === `ap.doc.${type}` ? type.replace(/_/g, ' ') : s
}

const DOC_FILE = {
  aadhaar: 'Aadhaar', ration_card: 'RationCard', voter_id: 'VoterID', bank_passbook: 'BankPassbook', photo: 'Photo',
  income_certificate: 'IncomeCertificate', death_certificate: 'DeathCertificate', ppo: 'PPO', caste_certificate: 'CasteCertificate',
  age_certificate: 'AgeProof', residence_certificate: 'ResidenceCertificate', address_proof: 'AddressProof',
  disability_certificate: 'DisabilityCertificate', study_certificate: 'StudyCertificate', other: 'Document',
}
export const docFileName = (profile, type) =>
  `${(profile?.name || 'Applicant').trim().split(/\s+/)[0].replace(/[^\w-]/g, '') || 'Applicant'}_${DOC_FILE[type] || type}.jpg`

/** Form fields shown in the pack (key, label key, value) */
export function formRows(p, lang) {
  if (!p) return []
  const g = p.gender ? t(`ap.g.${p.gender}`, lang) : null
  return [
    ['name', 'ap.f.name', p.name],
    ['father_or_husband_name', 'ap.f.father_or_husband_name', p.father_or_husband_name],
    ['dob', 'ap.f.dob', p.dob ? p.dob.split('-').reverse().join('/') : null],
    ['gender', 'ap.f.gender', g],
    ['address', 'ap.f.address', p.address],
    ['mobile', 'ap.f.mobile', p.mobile],
    ['ration_card', 'ap.f.ration_card', p.ration_card],
    ['annual_income', 'ap.f.annual_income', p.annual_income ?? (p.monthly_income != null ? p.monthly_income * 12 : null)],
    ['bank_account_last4', 'ap.f.bank', p.bank_account_last4 ? `XXXX ${p.bank_account_last4}` : null],
  ].map(([key, label, value]) => ({ key, label, value: value == null || value === '' ? null : String(value) }))
}

/** Load an image (File or dataUrl) → JPEG dataUrl scaled to maxSide, re-encoded until under maxBytes. */
export function toJpeg(src, { maxSide = 1400, maxBytes = 950_000, quality = 0.8 } = {}) {
  return new Promise((resolve, reject) => {
    const url = typeof src === 'string' ? src : URL.createObjectURL(src)
    const img = new Image()
    img.onload = () => {
      let scale = Math.min(1, maxSide / Math.max(img.width, img.height))
      let q = quality, out
      for (let i = 0; i < 8; i++) {
        const c = document.createElement('canvas')
        c.width = Math.max(1, Math.round(img.width * scale)); c.height = Math.max(1, Math.round(img.height * scale))
        const ctx = c.getContext('2d'); ctx.fillStyle = '#fff'; ctx.fillRect(0, 0, c.width, c.height); ctx.drawImage(img, 0, 0, c.width, c.height)
        out = c.toDataURL('image/jpeg', q)
        if (out.length * 0.75 <= maxBytes) break
        q = Math.max(0.4, q - 0.12); scale *= 0.85
      }
      if (typeof src !== 'string') URL.revokeObjectURL(url)
      resolve(out)
    }
    img.onerror = e => { if (typeof src !== 'string') URL.revokeObjectURL(url); reject(e) }
    img.src = url
  })
}

export async function downloadDataUrl(dataUrl, filename) {
  let jpg = dataUrl
  try { jpg = await toJpeg(dataUrl) } catch { /* keep original */ }
  const a = document.createElement('a'); a.href = jpg; a.download = filename
  document.body.appendChild(a); a.click(); a.remove()
}

export function CopyButton({ text, lang, label }) {
  const [done, setDone] = useState(false)
  const copy = async () => {
    try { await navigator.clipboard.writeText(text) } catch {
      const ta = document.createElement('textarea'); ta.value = text; document.body.appendChild(ta); ta.select()
      try { document.execCommand('copy') } catch { /* ignore */ } ta.remove()
    }
    setDone(true); setTimeout(() => setDone(false), 1800)
  }
  return <Button variant="secondary" onClick={copy} disabled={!text}>{done ? t('ap.copied', lang) : (label || t('ap.copy', lang))}</Button>
}

/* ---------- screen ---------- */
const SEVA_SINDHU_DOCS = { income_certificate: /income/i, caste_certificate: /caste/i, death_certificate: /death/i, residence_certificate: /residence/i }

export default function Apply() {
  const { schemeId } = useParams()
  const nav = useNavigate()
  const [state, actions] = useStore()
  const lang = state.lang || 'kn'
  const schemes = useSchemes()
  const profile = state.profiles.find(p => p.id === state.activeProfileId) || state.profiles[0] || null
  const scheme = schemes?.find(s => s.id === schemeId) || null
  const myDocs = (profile && state.docs[profile.id]) || {}

  // Add to tracker once (idempotent per scheme + profile)
  useEffect(() => {
    if (!scheme || !profile) return
    const id = appIdFor(scheme.id, profile.id)
    if (state.applications.some(a => a.id === id)) return
    const d = today()
    actions.addApplication({ id, kind: 'scheme', schemeId: scheme.id, title: scheme.name, profileId: profile.id,
      appliedOn: d, expectedBy: addDays(d, scheme.delivery_days || 30), status: 'ready' })
  }, [scheme?.id, profile?.id]) // eslint-disable-line react-hooks/exhaustive-deps

  if (schemes === null) return <Layout title={t('ap.title', lang)} back><p className="muted">{t('ap.loading', lang)}</p></Layout>
  if (!scheme) return (
    <Layout title={t('ap.title', lang)} back>
      <Card><p>{t('ap.notFound', lang)}</p><Button onClick={() => nav('/results')}>{t('ap.backResults', lang)}</Button></Card>
    </Layout>)
  if (!profile) return (
    <Layout title={t('ap.title', lang)} back>
      <Card><p>{t('ap.noProfile', lang)}</p><Button onClick={() => nav('/who')}>{t('ap.addDetails', lang)}</Button></Card>
    </Layout>)

  const docs = missingDocs(scheme, myDocs) || []
  const haveN = docs.filter(d => d.have).length
  const saved = Object.entries(myDocs).filter(([, d]) => d?.dataUrl)
  const findService = type => schemes.find(s => s.id !== scheme.id && s.id === type.replace(/_/g, '-')) ||
    (SEVA_SINDHU_DOCS[type] && schemes.find(s => s.id !== scheme.id && s.category === 'certificate' && SEVA_SINDHU_DOCS[type].test(s.name + ' ' + s.id)))

  return (
    <Layout title={t('ap.title', lang)} back>
      <div className="stack">
        <Card>
          <h2 style={{ margin: '0 0 6px', fontSize: '1.15rem' }}>{scheme.name}</h2>
          <div className="muted">{t('ap.for', lang)}: <b>{profile.name || '—'}</b></div>
          <div className="stack" style={{ marginTop: 8, gap: 6, fontSize: '0.95rem' }}>
            {[['🏛️', 'ap.dept', scheme.dept || '—'], ['💰', 'ap.fee', scheme.fee_text || t('ap.checkOffice', lang)],
              ['⏳', 'ap.delivery', scheme.delivery_days ? `${scheme.delivery_days} ${t('ap.days', lang)}` : t('ap.checkOffice', lang)]].map(([ic, k, v]) => (
              <div key={k}><div className="muted" style={{ fontSize: '0.8rem' }}>{ic} {t(k, lang)}</div><div style={{ fontWeight: 600 }}>{v}</div></div>
            ))}
          </div>
        </Card>

        {/* A. Documents */}
        <section className="stack">
          <div className="row" style={{ justifyContent: 'space-between', alignItems: 'center' }}>
            <h3 style={{ margin: 0 }}>A. {t('ap.secA', lang)}</h3>
            <SpeakButton text={t('ap.secA.say', 'kn')} lang="kn-IN" />
          </div>
          {docs.length === 0 ? (
            <Card tone="amber"><p style={{ margin: 0 }}>ℹ️ {t('ap.noDocsListed', lang)}</p>
              {scheme.documents_text ? <p className="muted" style={{ marginBottom: 0 }}>{scheme.documents_text}</p> : null}</Card>
          ) : (<>
            <div className="muted">{tr('ap.haveCount', lang, { have: haveN, total: docs.length })}</div>
            {docs.map(({ docType, have }) => (
              <DocRow key={docType} type={docType} have={have} doc={myDocs[docType]} lang={lang}
                service={!have ? findService(docType) : null}
                onSave={dataUrl => actions.saveDoc(profile.id, docType, { dataUrl, ocrText: '' })} />
            ))}
          </>)}
        </section>

        {/* B. Form details */}
        <section className="stack">
          <div className="row" style={{ justifyContent: 'space-between', alignItems: 'center' }}>
            <h3 style={{ margin: 0 }}>B. {t('ap.secB', lang)}</h3>
            <SpeakButton text={t('ap.secB.say', 'kn')} lang="kn-IN" />
          </div>
          <Card>
            {formRows(profile, lang).map(r => (
              <FormRow key={r.key} row={r} lang={lang}
                editable={['name', 'father_or_husband_name', 'address', 'mobile'].includes(r.key)}
                onSave={v => actions.upsertProfile({ id: profile.id, [r.key]: v })} />
            ))}
          </Card>
        </section>

        {/* C. Download */}
        <section className="stack">
          <h3 style={{ margin: 0 }}>C. {t('ap.secC', lang)}</h3>
          <p className="muted" style={{ margin: 0 }}>{t('ap.secC.note', lang)}</p>
          {saved.length === 0 ? <p className="muted">{t('ap.noDocsSaved', lang)}</p> : (
            <Card>
              {saved.map(([type, d]) => (
                <div key={type} className="row" style={{ justifyContent: 'space-between', alignItems: 'center', padding: '6px 0', borderBottom: '1px solid var(--border)', gap: 8 }}>
                  <span style={{ wordBreak: 'break-all' }}>📄 {docFileName(profile, type)}</span>
                  <Button variant="ghost" onClick={() => downloadDataUrl(d.dataUrl, docFileName(profile, type))}>{t('ap.download', lang)}</Button>
                </div>
              ))}
              <div style={{ marginTop: 10 }}>
                <Button variant="secondary" onClick={async () => {
                  for (const [type, d] of saved) { await downloadDataUrl(d.dataUrl, docFileName(profile, type)); await new Promise(r => setTimeout(r, 400)) }
                }}>{tr('ap.downloadAll', lang, { n: saved.length })}</Button>
              </div>
            </Card>
          )}
        </section>

        <p className="muted" style={{ margin: 0 }}>✓ {t('ap.addedTracker', lang)} <Link to="/tracker">{t('ap.openTracker', lang)}</Link></p>
        <Button big onClick={() => nav(`/login-guide/${scheme.id}`)}>{t('ap.next', lang)}</Button>
      </div>
    </Layout>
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
    <Card tone={have ? 'green' : 'amber'}>
      <div className="row" style={{ alignItems: 'center', gap: 10 }}>
        {have && doc?.dataUrl
          ? <img src={doc.dataUrl} alt="" style={{ width: 52, height: 52, objectFit: 'cover', borderRadius: 8, flex: 'none' }} />
          : <span style={{ fontSize: 30, width: 52, textAlign: 'center', flex: 'none' }}>{have ? '✅' : '⚠️'}</span>}
        <div style={{ flex: 1 }}>
          <div style={{ fontWeight: 600 }}>{docLabel(type, lang)}</div>
          <Chip tone={have ? 'green' : 'amber'}>{have ? `✅ ${t('ap.have', lang)}` : `⚠️ ${t('ap.missing', lang)}`}</Chip>
        </div>
      </div>
      {!have && (
        <div className="stack" style={{ marginTop: 8 }}>
          <div style={{ fontSize: '0.95rem' }}>{hint}</div>
          <div className="row" style={{ gap: 8, flexWrap: 'wrap' }}>
            {service && <Link className="btn btn-secondary" to={`/apply/${service.id}`}>{t('ap.prepareToo', lang)}</Link>}
            <label className="btn btn-primary" style={{ cursor: 'pointer' }}>
              {busy ? t('ap.saving', lang) : t('ap.addPhoto', lang)}
              <input type="file" accept="image/*" capture="environment" onChange={onFile} style={{ display: 'none' }} />
            </label>
          </div>
        </div>
      )}
    </Card>
  )
}

function FormRow({ row, lang, editable, onSave }) {
  const [val, setVal] = useState('')
  const empty = row.value == null
  return (
    <div style={{ padding: '8px 0', borderBottom: '1px solid var(--border)' }}>
      <div className="muted" style={{ fontSize: '0.85rem' }}>{t(row.label, lang)}</div>
      {empty && editable ? (
        <div className="row" style={{ gap: 6, alignItems: 'center' }}>
          <input value={val} onChange={e => setVal(e.target.value)} placeholder={t('ap.typeHere', lang)}
            style={{ flex: 1, minWidth: 0, padding: '8px 10px', fontSize: '1rem', borderRadius: 8, border: '1px solid var(--border-strong)' }} />
          <Button variant="secondary" disabled={!val.trim()} onClick={() => onSave(val.trim())}>{t('ap.save', lang)}</Button>
        </div>
      ) : (
        <div className="row" style={{ justifyContent: 'space-between', alignItems: 'center', gap: 8 }}>
          <span style={{ fontWeight: 600, wordBreak: 'break-word' }}>{empty ? <span className="muted">{t('ap.notGiven', lang)}</span> : row.value}</span>
          {!empty && <CopyButton text={row.value} lang={lang} />}
        </div>
      )}
    </div>
  )
}

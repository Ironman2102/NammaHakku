// Owner: A-PCDocs. /confirm on PC – editable profile (left) + document photos for reference (right). Phone: screens/Confirm.jsx.
import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import PCLayout from '../../components/pc/PCLayout.jsx'
import { Button } from '../../components/ui.jsx'
import SpeakButton from '../../components/SpeakButton.jsx'
import { useStore } from '../../lib/store.js'
import { LANG_CODE } from '../../lib/api.js'
import { t } from '../../i18n/index.js'
import { ageFromDob, KA_DISTRICTS } from '../../lib/ocr.js'
import { DOCS, pagesOf, fieldsFromDoc } from './docLogic.js'
import { Lightbox } from './WalletPC.jsx'
import './pcdocs.css'

const FIELDS = ['name', 'dob', 'age', 'gender', 'district', 'address', 'mobile', 'ration_card', 'family_members', 'father_or_husband_name']

function Seg({ value, options, onChange }) {
  return (
    <div className="pcd-seg" role="group">
      {options.map(([v, label]) => (
        <button key={String(v)} type="button" aria-pressed={value === v} onClick={() => onChange(v)}>{value === v ? '✓ ' : ''}{label}</button>
      ))}
    </div>
  )
}

export default function ConfirmPC() {
  const [state, actions] = useStore()
  const nav = useNavigate()
  const lang = state.lang
  const tr = k => t(k, lang)
  const profile = actions.activeProfile() || {}
  const docs = (profile.id && state.docs[profile.id]) || {}
  const [big, setBig] = useState(null)

  const [f, setF] = useState(() => Object.fromEntries(FIELDS.map(k => [k, profile[k] ?? null])))
  const set = (k, v) => setF(prev => {
    const next = { ...prev, [k]: v }
    if (k === 'dob') next.age = ageFromDob(v)
    return next
  })

  // Which fields came from which document (from what is already stored)
  const src = {}
  for (const [type, label] of [['ration_card', 'c_from_ration'], ['aadhaar', 'c_from_aadhaar']])
    if (docs[type]) for (const k of Object.keys(fieldsFromDoc(type, docs[type]))) src[k] = label
  const tag = k => (src[k] && profile[k] != null && String(f[k]) === String(profile[k])) ? '📄 ' + tr(src[k]) : null

  function save() {
    const clean = { ...f }
    clean.name = clean.name?.trim() || null
    clean.father_or_husband_name = clean.father_or_husband_name?.trim() || null
    clean.address = clean.address?.trim() || null
    clean.mobile = clean.mobile ? String(clean.mobile).replace(/\D/g, '').slice(-10) || null : null
    clean.age = clean.age === '' || clean.age == null ? null : Number(clean.age)
    clean.family_members = clean.family_members === '' || clean.family_members == null ? null : Number(clean.family_members)
    const answered = {}
    for (const k of FIELDS) if (clean[k] != null && clean[k] !== '') answered[k] = true
    actions.upsertProfile({ id: profile.id, ...clean, answered })
    nav('/questions')
  }

  const L = (k, label) => <span className="pcd-flabel"><span>{tr(label)}</span>{tag(k) ? <em>{tag(k)}</em> : null}</span>
  const input = (k, label, p = {}) => (
    <label className={p.full ? 'full' : undefined}>
      {L(k, label)}
      <input value={f[k] ?? ''} onChange={e => set(k, e.target.value)} {...p.attrs} />
    </label>
  )

  const withDocs = DOCS.filter(d => docs[d.type])

  const aside = (
    <div className="pcd-aside">
      <div className="pcd-card">
        <h3 className="pcd-h">{tr('pcw_docs_ref')}</h3>
        {withDocs.length ? <>
          <p className="pcd-muted" style={{ margin: '0 0 10px', fontSize: '.85rem' }}>🔍 {tr('pcw_click_enlarge')}</p>
          <div className="pcd-refdocs">
            {withDocs.map(d => {
              const pages = pagesOf(docs[d.type])
              return (
                <div key={d.type} className="pcd-refdoc">
                  <div style={{ fontWeight: 700, marginBottom: 6 }}>{d.icon} {tr(d.key)}</div>
                  <div className={`pcd-refgrid${pages.length === 1 ? ' one' : ''}`}>
                    {pages.map((u, i) => <img key={i} src={u} alt={`${tr(d.key)} ${i + 1}`} onClick={() => setBig(u)} />)}
                  </div>
                </div>
              )
            })}
          </div>
        </> : <>
          <p className="pcd-muted">{tr('pcw_no_docs')}</p>
          <Button variant="secondary" onClick={() => nav('/wallet')}>📷 {tr('c_add_docs')}</Button>
        </>}
      </div>
    </div>
  )

  return (
    <PCLayout title={tr('c_title')} subtitle={tr('c_say')} aside={aside}
      actions={<SpeakButton text={tr('c_title') + ' ' + tr('c_say')} lang={LANG_CODE[lang]} />}>
      <div className="pcd">
        <section className="pcd-card">
          <div className="pcd-row" style={{ marginBottom: 14 }}>
            {docs.photo?.dataUrl ? <img className="pcd-face" src={docs.photo.dataUrl} alt="" style={{ cursor: 'zoom-in' }} onClick={() => setBig(docs.photo.dataUrl)} /> : null}
            <h3 className="pcd-h" style={{ margin: 0 }}>{tr('pcw_personal')}</h3>
          </div>
          <div className="pcd-form">
            {input('name', 'c_name', { full: true, attrs: { autoComplete: 'name', style: { fontSize: '1.2rem', fontWeight: 700 } } })}
            {input('dob', 'c_dob', { attrs: { type: 'date', max: new Date().toISOString().slice(0, 10), onChange: e => set('dob', e.target.value || null) } })}
            {input('age', 'c_age', { attrs: { type: 'number', inputMode: 'numeric', readOnly: !!f.dob } })}
            <div className="pcd-fgroup">
              {L('gender', 'c_gender')}
              <Seg value={f.gender} onChange={v => set('gender', v)} options={[['female', tr('c_female')], ['male', tr('c_male')], ['other', tr('c_other')]]} />
            </div>
            {profile.aadhaarLast4 ? (
              <div>
                <span className="pcd-flabel"><span>{tr('c_aadhaar')}</span><em>🔒 {tag('aadhaarLast4') || ''}</em></span>
                <div className="pcd-mono" style={{ fontSize: '1.2rem', padding: '9px 0' }}>XXXX XXXX {profile.aadhaarLast4}</div>
              </div>
            ) : <div />}
            {input('father_or_husband_name', 'pcw_father', { full: true })}
          </div>
        </section>

        <section className="pcd-card">
          <h3 className="pcd-h">{tr('pcw_home')}</h3>
          <div className="pcd-form">
            <label>
              {L('district', 'c_district')}
              <select value={f.district || ''} onChange={e => set('district', e.target.value || null)}>
                <option value="">—</option>
                {KA_DISTRICTS.map(d => <option key={d} value={d}>{d}</option>)}
              </select>
            </label>
            {input('mobile', 'c_mobile', { attrs: { type: 'tel', inputMode: 'numeric', placeholder: '98xxxxxxxx' } })}
            {input('address', 'c_address', { full: true })}
          </div>
        </section>

        <section className="pcd-card">
          <h3 className="pcd-h">{tr('pcw_family')}</h3>
          <div className="pcd-form">
            <div className="pcd-fgroup">
              {L('ration_card', 'c_ration')}
              <Seg value={f.ration_card} onChange={v => set('ration_card', v)} options={[['BPL', 'BPL'], ['APL', 'APL'], ['AAY', 'AAY'], [null, tr('c_dontknow')]]} />
            </div>
            {input('family_members', 'c_members', { attrs: { type: 'number', inputMode: 'numeric', min: 1 } })}
          </div>
        </section>

        <div className="pcd-row" style={{ justifyContent: 'flex-end', gap: 12 }}>
          {!docs.aadhaar ? <Button variant="ghost" onClick={() => nav('/wallet')}>📷 {tr('c_add_docs')}</Button> : null}
          <Button big onClick={save} style={{ minWidth: 280 }}>✓ {tr('c_yes')}</Button>
        </div>
      </div>
      <Lightbox src={big} onClose={() => setBig(null)} closeLabel={tr('pcw_close')} />
    </PCLayout>
  )
}

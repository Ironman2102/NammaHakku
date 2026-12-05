// Owner: A4. "Is this right?" – editable profile pre-filled from OCR.
import { useMemo, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import Layout from '../components/Layout.jsx'
import { Button, Card, Field } from '../components/ui.jsx'
import SpeakButton from '../components/SpeakButton.jsx'
import { useStore } from '../lib/store.js'
import { LANG_CODE } from '../lib/api.js'
import { t } from '../i18n/index.js'
import { parseAadhaar, parseRationCard, ageFromDob, KA_DISTRICTS } from '../lib/ocr.js'

const FIELDS = ['name', 'dob', 'age', 'gender', 'district', 'address', 'mobile', 'ration_card', 'family_members']

function ChipPick({ value, options, onChange }) {
  return (
    <div className="row" style={{ gap: 8, flexWrap: 'wrap' }}>
      {options.map(([v, label]) => {
        const on = value === v
        return (
          <button key={String(v)} type="button" onClick={() => onChange(v)}
            className="chip chip-grey" aria-pressed={on}
            style={{ fontSize: '1.05rem', padding: '10px 16px', fontWeight: on ? 700 : 500 }}>
            {on ? '✓ ' : ''}{label}
          </button>
        )
      })}
    </div>
  )
}

export default function Confirm() {
  const [state, actions] = useStore()
  const nav = useNavigate()
  const tr = k => t(k, state.lang)
  const profile = actions.activeProfile() || {}
  const docs = (profile.id && state.docs[profile.id]) || {}

  const [f, setF] = useState(() => Object.fromEntries(FIELDS.map(k => [k, profile[k] ?? null])))
  const set = (k, v) => setF(prev => {
    const next = { ...prev, [k]: v }
    if (k === 'dob') next.age = ageFromDob(v)
    return next
  })

  // Which fields came from which document (re-parse stored OCR text; nothing extra stored)
  const aText = docs.aadhaar?.ocrText || '', rText = docs.ration_card?.ocrText || ''
  const src = useMemo(() => {
    const out = {}
    if (rText) for (const [k, v] of Object.entries(parseRationCard(rText))) if (v != null) out[k] = 'ration'
    if (aText) for (const [k, v] of Object.entries(parseAadhaar(aText))) if (v != null) out[k] = 'aadhaar'
    return out
  }, [aText, rText])
  const tag = k => (src[k] && profile[k] != null && String(f[k]) === String(profile[k]))
    ? (src[k] === 'aadhaar' ? '📄 ' + tr('c_from_aadhaar') : '📄 ' + tr('c_from_ration')) : undefined

  function save() {
    const clean = { ...f }
    clean.name = clean.name?.trim() || null
    clean.mobile = clean.mobile ? String(clean.mobile).replace(/\D/g, '').slice(-10) || null : null
    clean.age = clean.age === '' || clean.age == null ? null : Number(clean.age)
    clean.family_members = clean.family_members === '' || clean.family_members == null ? null : Number(clean.family_members)
    const answered = {}
    for (const k of FIELDS) if (clean[k] != null && clean[k] !== '') answered[k] = true
    actions.upsertProfile({ id: profile.id, ...clean, answered })
    nav('/questions')
  }

  const label = (k, extra) => <div className="field-label" style={{ marginBottom: 6 }}><span>{tr(k)}</span>{extra ? <em className="field-tag">{extra}</em> : null}</div>

  return (
    <Layout title={tr('c_title')} back>
      <div className="stack">
        <div className="row" style={{ gap: 8, alignItems: 'flex-start' }}>
          <p style={{ margin: 0, flex: 1, fontSize: '1.05rem' }}>{tr('c_say')}</p>
          <SpeakButton text={tr('c_title') + ' ' + tr('c_say')} lang={LANG_CODE[state.lang]} />
        </div>

        <Card>
          <div className="stack">
            <Field label={tr('c_name')} value={f.name} onChange={v => set('name', v)} tag={tag('name')} autoComplete="name" style={{ fontSize: '1.2rem' }} />
            <Field label={tr('c_dob')} type="date" value={f.dob} onChange={v => set('dob', v || null)} tag={tag('dob')} max={new Date().toISOString().slice(0, 10)} />
            <Field label={tr('c_age')} type="number" inputMode="numeric" value={f.age} onChange={v => set('age', v)} tag={tag('age')} readOnly={!!f.dob} />
            <div>
              {label('c_gender', tag('gender'))}
              <ChipPick value={f.gender} onChange={v => set('gender', v)}
                options={[['female', tr('c_female')], ['male', tr('c_male')], ['other', tr('c_other')]]} />
            </div>
            {profile.aadhaarLast4 ? (
              <div>
                {label('c_aadhaar', tag('aadhaarLast4') || '🔒')}
                <div style={{ fontSize: '1.2rem', letterSpacing: 2, fontFamily: 'monospace' }}>XXXX XXXX {profile.aadhaarLast4}</div>
              </div>
            ) : null}
          </div>
        </Card>

        <Card>
          <div className="stack">
            <label className="field">
              <span className="field-label"><span>{tr('c_district')}</span>{tag('district') ? <em className="field-tag">{tag('district')}</em> : null}</span>
              <select value={f.district || ''} onChange={e => set('district', e.target.value || null)} style={{ fontSize: '1.05rem', padding: 10 }}>
                <option value="">—</option>
                {KA_DISTRICTS.map(d => <option key={d} value={d}>{d}</option>)}
              </select>
            </label>
            <Field label={tr('c_address')} value={f.address} onChange={v => set('address', v)} tag={tag('address')} />
            <Field label={tr('c_mobile')} type="tel" inputMode="numeric" value={f.mobile} onChange={v => set('mobile', v)} placeholder="98xxxxxxxx" />
          </div>
        </Card>

        <Card>
          <div className="stack">
            <div>
              {label('c_ration', tag('ration_card'))}
              <ChipPick value={f.ration_card} onChange={v => set('ration_card', v)}
                options={[['BPL', 'BPL'], ['APL', 'APL'], ['AAY', 'AAY'], [null, tr('c_dontknow')]]} />
            </div>
            <Field label={tr('c_members')} type="number" inputMode="numeric" min="1" value={f.family_members} onChange={v => set('family_members', v)} tag={tag('family_members')} />
          </div>
        </Card>

        <Button big onClick={save}>✓ {tr('c_yes')}</Button>
        {!docs.aadhaar ? <Button variant="ghost" onClick={() => nav('/wallet')}>📷 {tr('c_add_docs')}</Button> : null}
      </div>
    </Layout>
  )
}

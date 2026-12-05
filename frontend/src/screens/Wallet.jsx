// Owner: A4. Document wallet: camera/gallery → compress → on-phone OCR → parse → profile.
import { useEffect, useRef, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import Layout from '../components/Layout.jsx'
import { Button, Card, Chip } from '../components/ui.jsx'
import SpeakButton from '../components/SpeakButton.jsx'
import { useStore, getState } from '../lib/store.js'
import { LANG_CODE } from '../lib/api.js'
import { t } from '../i18n/index.js'
import { compressImage, readImage, parseAadhaar, parseRationCard } from '../lib/ocr.js'

// --- simple illustrative drawings (not real documents) ---
const Frame = ({ children, bg = '#fff' }) => (
  <svg viewBox="0 0 80 52" width="80" height="52" aria-hidden="true" style={{ flex: 'none', borderRadius: 6, boxShadow: '0 1px 3px rgba(0,0,0,.25)' }}>
    <rect width="80" height="52" rx="5" fill={bg} />{children}
  </svg>
)
const Lines = ({ x, y, n, w = 34, gap = 7 }) => Array.from({ length: n }, (_, i) =>
  <rect key={i} x={x} y={y + i * gap} width={i === 0 ? w : w - 8 - (i % 2) * 6} height="3" rx="1.5" fill="#9aa5ae" />)
const SAMPLES = {
  aadhaar: <Frame><rect width="80" height="9" rx="2" fill="#F4A340" /><rect y="45" width="80" height="7" fill="#2E9E63" />
    <rect x="6" y="14" width="18" height="24" rx="2" fill="#dde3e8" /><circle cx="15" cy="22" r="4.5" fill="#b4bec6" /><rect x="9" y="28" width="12" height="9" rx="2" fill="#b4bec6" />
    <Lines x={29} y={15} n={3} /><rect x="29" y="36" width="40" height="5" rx="1.5" fill="#1B2A35" /></Frame>,
  ration_card: <Frame bg="#FFF8E6"><rect width="80" height="11" rx="2" fill="#2B4C8C" /><rect x="6" y="15" width="16" height="6" rx="1.5" fill="#D64534" />
    <Lines x={6} y={25} n={4} w={60} gap={6} /></Frame>,
  voter_id: <Frame bg="#F2F4FA"><rect width="80" height="9" rx="2" fill="#6B5BA8" /><rect x="52" y="14" width="20" height="25" rx="2" fill="#dde3e8" />
    <circle cx="62" cy="22" r="5" fill="#b4bec6" /><Lines x={7} y={15} n={4} w={38} /></Frame>,
  bank_passbook: <Frame bg="#EAF5EE"><rect x="0" y="0" width="12" height="52" fill="#2E9E63" /><rect x="18" y="7" width="40" height="5" rx="1.5" fill="#1B2A35" />
    <Lines x={18} y={17} n={4} w={52} gap={7} /></Frame>,
  photo: <Frame bg="#EEF1F4"><circle cx="40" cy="20" r="10" fill="#9aa5ae" /><rect x="24" y="32" width="32" height="20" rx="10" fill="#9aa5ae" /></Frame>,
}

const DOCS = [
  { type: 'aadhaar', key: 'w_aadhaar', needed: true },
  { type: 'ration_card', key: 'w_ration', needed: true },
  { type: 'voter_id', key: 'w_voter' },
  { type: 'bank_passbook', key: 'w_bank' },
  { type: 'photo', key: 'w_photo', hint: 'w_photo_hint' },
]

/** Parse OCR text for a slot and return { fields, answered } with only found values. */
function parseFor(type, text) {
  let parsed = {}
  if (type === 'aadhaar') parsed = parseAadhaar(text)
  else if (type === 'ration_card') parsed = parseRationCard(text)
  const fields = {}; const answered = {}
  for (const [k, v] of Object.entries(parsed)) if (v != null && v !== '') { fields[k] = v; answered[k] = true }
  return { fields, answered }
}

/** Never keep the full Aadhaar number in stored OCR text. */
const scrubAadhaar = s => String(s || '').replace(/\b\d{4}\s?\d{4}\s?(\d{4})\b/g, 'XXXX XXXX $1')

export default function Wallet() {
  const [state, actions] = useStore()
  const nav = useNavigate()
  const tr = k => t(k, state.lang)
  const [busy, setBusy] = useState(null)        // { type, progress }
  const [msg, setMsg] = useState({})            // { [type]: {ok, text} }
  const camRefs = useRef({}), galRefs = useRef({})

  useEffect(() => {
    if (!actions.activeProfile()) {
      const id = getState().profiles[0]?.id
      if (id) actions.setActive(id); else actions.upsertProfile({ relation: 'self' })
    }
  }, [actions])

  const profile = actions.activeProfile()
  const pid = profile?.id
  const docs = (pid && state.docs[pid]) || {}

  async function addDoc(type, src) {
    const id = pid || actions.upsertProfile({ relation: 'self' })
    setBusy({ type, progress: 0 })
    try {
      const dataUrl = await compressImage(src)
      let ocrText = ''
      if (type !== 'photo') {
        try { ocrText = await readImage(src, p => setBusy({ type, progress: p })) } catch (e) { console.warn('OCR failed', e) }
      }
      actions.saveDoc(id, type, { dataUrl, ocrText: scrubAadhaar(ocrText) })
      const { fields, answered } = parseFor(type, ocrText)
      if (Object.keys(fields).length) actions.upsertProfile({ id, ...fields, answered })
      const shown = [fields.name, fields.dob?.split('-').reverse().join('/'), fields.gender && tr('c_' + fields.gender),
        fields.aadhaarLast4 && 'XXXX XXXX ' + fields.aadhaarLast4, fields.ration_card,
        fields.family_members && `${tr('c_members')}: ${fields.family_members}`].filter(Boolean)
      setMsg(m => ({ ...m, [type]: type === 'photo' ? null : shown.length ? { ok: true, text: shown.join(' · ') } : (type === 'aadhaar' || type === 'ration_card') ? { ok: false, text: tr('w_read_none') } : null }))
    } catch (e) {
      console.warn(e)
      setMsg(m => ({ ...m, [type]: { ok: false, text: tr('w_err') } }))
    } finally { setBusy(null) }
  }

  async function loadSamples() {
    await addDoc('aadhaar', '/samples/aadhaar_sample.png')
    await addDoc('ration_card', '/samples/ration_sample.png')
  }

  const onPick = type => e => { const f = e.target.files?.[0]; e.target.value = ''; if (f) addDoc(type, f) }

  const renderCard = d => {
    const have = !!docs[d.type]
    const isBusy = busy?.type === d.type
    return (
      <Card key={d.type}>
        <div className="row" style={{ gap: 12, alignItems: 'center' }}>
          {have && docs[d.type].dataUrl
            ? <img src={docs[d.type].dataUrl} alt="" width="80" height="52" style={{ objectFit: 'cover', borderRadius: 6, flex: 'none' }} />
            : SAMPLES[d.type]}
          <div style={{ flex: 1, minWidth: 0 }}>
            <div style={{ fontWeight: 700, fontSize: '1.05rem' }}>{tr(d.key)}</div>
            {d.hint ? <div className="muted" style={{ fontSize: '.85rem' }}>{tr(d.hint)}</div> : null}
            <div style={{ marginTop: 4 }}>{have ? <Chip tone="green">✓ {tr('w_added')}</Chip> : <Chip tone={d.needed ? 'amber' : 'grey'}>{tr('w_add')}</Chip>}</div>
          </div>
        </div>
        {isBusy ? (
          <div style={{ marginTop: 10 }}>
            <div className="muted">{tr('w_reading')} {busy.progress ? busy.progress + '%' : ''}</div>
            <div style={{ height: 8, background: '#e6e2d8', borderRadius: 4, overflow: 'hidden', marginTop: 4 }}>
              <div style={{ width: (busy.progress || 3) + '%', height: '100%', background: '#2E9E63', transition: 'width .3s' }} />
            </div>
          </div>
        ) : null}
        {msg[d.type] ? <p style={{ margin: '8px 0 0', color: msg[d.type].ok ? '#2E9E63' : '#9a6a10', fontSize: '.9rem' }}>
          {msg[d.type].ok ? tr('w_read_ok') + ' ' : ''}{msg[d.type].text}</p> : null}
        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 8, marginTop: 10 }}>
          <Button variant={have ? 'secondary' : 'primary'} disabled={!!busy} onClick={() => camRefs.current[d.type]?.click()}>📷 {tr('w_take')}</Button>
          <Button variant="secondary" disabled={!!busy} onClick={() => galRefs.current[d.type]?.click()}>🖼 {tr('w_gallery')}</Button>
          {have ? <Button variant="ghost" style={{ gridColumn: '1 / -1' }} disabled={!!busy} onClick={() => { actions.removeDoc(pid, d.type); setMsg(m => ({ ...m, [d.type]: null })) }}>✕ {tr('w_remove')}</Button> : null}
        </div>
        <input ref={el => (camRefs.current[d.type] = el)} type="file" accept="image/*" capture={d.type === 'photo' ? 'user' : 'environment'} hidden onChange={onPick(d.type)} />
        <input ref={el => (galRefs.current[d.type] = el)} type="file" accept="image/*" hidden onChange={onPick(d.type)} />
      </Card>
    )
  }

  return (
    <Layout title={tr('w_title')} back>
      <div className="stack">
        <div className="row" style={{ gap: 8, alignItems: 'flex-start' }}>
          <p style={{ margin: 0, flex: 1, fontSize: '1.05rem' }}>{tr('w_intro')}</p>
          <SpeakButton text={tr('w_intro')} lang={LANG_CODE[state.lang]} />
        </div>

        <h3 style={{ margin: '4px 0 0' }}>{tr('w_needed')}</h3>
        {DOCS.filter(d => d.needed).map(renderCard)}

        <Card style={{ background: "#FFF6E0" }}>
          <div style={{ fontWeight: 700 }}>💡 {tr('w_tips_title')}</div>
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 6, marginTop: 6, fontSize: '.92rem' }}>
            <span>📄 {tr('w_tip1')}</span><span>☀️ {tr('w_tip2')}</span><span>🔲 {tr('w_tip3')}</span><span>✨ {tr('w_tip4')}</span>
          </div>
        </Card>

        <h3 style={{ margin: '4px 0 0' }}>{tr('w_optional')}</h3>
        {DOCS.filter(d => !d.needed).map(renderCard)}

        <p className="muted" style={{ fontSize: '.9rem' }}>{tr('w_private')}</p>
        <Button variant="secondary" disabled={!!busy} onClick={loadSamples}>🧪 {tr('w_sample')}</Button>
        <Button big disabled={!docs.aadhaar || !!busy} onClick={() => nav('/confirm')}>{tr('w_continue')} →</Button>
        <Button variant="ghost" disabled={!!busy} onClick={() => nav('/confirm')}>✏️ {tr('w_manual')}</Button>
      </div>
    </Layout>
  )
}

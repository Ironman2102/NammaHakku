// Owner: A4. Document wallet: camera/gallery → compress → on-phone OCR → parse → profile.
import { useEffect, useRef, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import Layout from '../components/Layout.jsx'
import { Button, Card, Chip } from '../components/ui.jsx'
import SpeakButton from '../components/SpeakButton.jsx'
import { useStore, getState } from '../lib/store.js'
import { LANG_CODE } from '../lib/api.js'
import { t } from '../i18n/index.js'
import { compressImage, readImage, parseAadhaar, parseRationCard, parseDeathCertificate, parsePensionLetter } from '../lib/ocr.js'
import { api } from '../lib/api.js'

// --- simple illustrative drawings (not real documents) ---
const Frame = ({ children, bg = 'var(--card)' }) => (
  <svg viewBox="0 0 80 52" width="80" height="52" aria-hidden="true" style={{ flex: 'none', borderRadius: 6, boxShadow: '0 1px 3px color-mix(in srgb, var(--ink) 25%, transparent)' }}>
    <rect width="80" height="52" rx="5" style={{ fill: bg }} />{children}
  </svg>
)
const Lines = ({ x, y, n, w = 34, gap = 7 }) => Array.from({ length: n }, (_, i) =>
  <rect key={i} x={x} y={y + i * gap} width={i === 0 ? w : w - 8 - (i % 2) * 6} height="3" rx="1.5" style={{ fill: 'var(--wada-gray)' }} />)
const SAMPLES = {
  aadhaar: <Frame><rect width="80" height="9" rx="2" style={{ fill: 'var(--accent)' }} /><rect y="45" width="80" height="7" style={{ fill: 'var(--success)' }} />
    <rect x="6" y="14" width="18" height="24" rx="2" style={{ fill: 'var(--info-soft)' }} /><circle cx="15" cy="22" r="4.5" style={{ fill: 'var(--wada-gray)' }} /><rect x="9" y="28" width="12" height="9" rx="2" style={{ fill: 'var(--wada-gray)' }} />
    <Lines x={29} y={15} n={3} /><rect x="29" y="36" width="40" height="5" rx="1.5" style={{ fill: 'var(--ink)' }} /></Frame>,
  ration_card: <Frame bg="var(--accent-soft)"><rect width="80" height="11" rx="2" style={{ fill: 'var(--ink)' }} /><rect x="6" y="15" width="16" height="6" rx="1.5" style={{ fill: 'var(--danger)' }} />
    <Lines x={6} y={25} n={4} w={60} gap={6} /></Frame>,
  voter_id: <Frame bg="var(--info-soft)"><rect width="80" height="9" rx="2" style={{ fill: 'var(--primary-strong)' }} /><rect x="52" y="14" width="20" height="25" rx="2" style={{ fill: 'var(--info-soft)' }} />
    <circle cx="62" cy="22" r="5" style={{ fill: 'var(--wada-gray)' }} /><Lines x={7} y={15} n={4} w={38} /></Frame>,
  bank_passbook: <Frame bg="var(--success-soft)"><rect x="0" y="0" width="12" height="52" style={{ fill: 'var(--success)' }} /><rect x="18" y="7" width="40" height="5" rx="1.5" style={{ fill: 'var(--ink)' }} />
    <Lines x={18} y={17} n={4} w={52} gap={7} /></Frame>,
  photo: <Frame bg="var(--info-soft)"><circle cx="40" cy="20" r="10" style={{ fill: 'var(--wada-gray)' }} /><rect x="24" y="32" width="32" height="20" rx="10" style={{ fill: 'var(--wada-gray)' }} /></Frame>,
  death_certificate: <Frame><rect x="3" y="3" width="74" height="46" rx="3" fill="none" style={{ stroke: 'var(--muted)' }} strokeWidth="1.5" />
    <rect x="22" y="8" width="36" height="5" rx="1.5" style={{ fill: 'var(--ink)' }} /><Lines x={10} y={18} n={4} w={60} gap={7} /></Frame>,
  ppo: <Frame><rect x="10" y="6" width="60" height="5" rx="1.5" style={{ fill: 'var(--ink)' }} /><rect x="10" y="15" width="60" height="1" style={{ fill: 'var(--ink)' }} />
    <Lines x={10} y={21} n={3} w={56} gap={7} /><rect x="10" y="42" width="30" height="4" rx="1.5" style={{ fill: 'var(--accent)' }} /></Frame>,
}

SAMPLES.aadhaar_back = SAMPLES.aadhaar

const DOCS = [
  { type: 'aadhaar', key: 'w_aadhaar', needed: true, hint: 'w_aadhaar_both' },
  // ration card: family page + any other pages
  { type: 'ration_card', key: 'w_ration', needed: true },
  { type: 'voter_id', key: 'w_voter' },
  { type: 'bank_passbook', key: 'w_bank' },
  { type: 'photo', key: 'w_photo', hint: 'w_photo_hint' },
  { type: 'death_certificate', key: 'w_death', hint: 'w_death_hint' },
  { type: 'ppo', key: 'w_ppo' },
]

// Read on the phone (keyword parsers), never by the vision route: /api/doc/extract treats unknown types as Aadhaar,
// which would put the husband's name/gender into her profile.
const PHONE_OCR_ONLY = new Set(['death_certificate', 'ppo'])

/** Parse OCR text for a slot and return { fields, answered } with only found values. */
function parseFor(type, text) {
  let parsed = {}
  if (type === 'aadhaar') parsed = parseAadhaar(text)
  else if (type === 'ration_card') parsed = parseRationCard(text)
  else if (type === 'death_certificate') parsed = parseDeathCertificate(text)
  else if (type === 'ppo') parsed = parsePensionLetter(text)
  const fields = {}; const answered = {}
  for (const [k, v] of Object.entries(parsed)) if (v != null && v !== '') { fields[k] = v; answered[k] = true }
  return { fields, answered }
}

/** Never keep the full Aadhaar number in stored OCR text. */
const scrubAadhaar = s => String(s || '').replace(/\b\d{4}\s?\d{4}\s?(\d{4})\b/g, 'XXXX XXXX $1')


/** Crop a region (fractions 0..1, padded) out of an image dataURL → small JPEG dataURL. */
function cropToDataUrl(src, [x1, y1, x2, y2], pad = 0.04, maxSide = 600) {
  return new Promise((resolve, reject) => {
    const img = new Image()
    img.onload = () => {
      const W = img.naturalWidth, H = img.naturalHeight
      const ax = Math.max(0, (x1 - pad) * W), ay = Math.max(0, (y1 - pad) * H)
      const bx = Math.min(W, (x2 + pad) * W), by = Math.min(H, (y2 + pad) * H)
      const w = bx - ax, h = by - ay, k = Math.min(1, maxSide / Math.max(w, h))
      const c = document.createElement('canvas'); c.width = Math.round(w * k); c.height = Math.round(h * k)
      c.getContext('2d').drawImage(img, ax, ay, w, h, 0, 0, c.width, c.height)
      resolve(c.toDataURL('image/jpeg', 0.9))
    }
    img.onerror = reject; img.src = src
  })
}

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

  /** Add one or more photos to a document (front, back, extra pages) and read ALL of them together. */
  async function addDoc(type, srcs, { replace = false } = {}) {
    const list = [].concat(srcs).filter(Boolean)
    if (!list.length) return
    const id = pid || actions.upsertProfile({ relation: 'self' })
    setBusy({ type, progress: 0 })
    try {
      const prev = replace ? [] : (getState().docs[id]?.[type]?.pages || (getState().docs[id]?.[type]?.dataUrl ? [getState().docs[id][type].dataUrl] : []))
      const added = [], addedSharp = []
      for (const src of list) {
        added.push(await compressImage(src))                    // small copy kept on the phone (storage limit)
        addedSharp.push(await compressImage(src, 2048, 0.9))    // sharp copy only sent to our laptop's AI (small address text)
      }
      const pages = [...prev, ...added].slice(-4)            // keep up to 4 photos per document
      const sharpPages = [...prev, ...addedSharp].slice(-4)
      let ocrText = ''
      let fields = {}, answered = {}
      if (type !== 'photo') {
        // 1st choice: local vision AI on our laptop reads ALL photos of this document together
        try {
          if (PHONE_OCR_ONLY.has(type)) throw new Error('phone OCR for ' + type)
          setBusy({ type, progress: 15 })
          const r = await api.docExtract(sharpPages, type)
          fields = r.fields || {}
          for (const k of Object.keys(fields)) answered[k] = true
          ocrText = '[read by local vision AI from ' + pages.length + ' photo(s)] ' + JSON.stringify({ ...fields, aadhaarLast4: fields.aadhaarLast4 ? 'XXXX ' + fields.aadhaarLast4 : undefined })
        } catch (e) {
          console.warn('Vision read failed, using on-device OCR', e)
          const texts = []
          for (let i = 0; i < pages.length; i++) {
            try { texts.push(await readImage(pages[i], p => setBusy({ type, progress: Math.round((i * 100 + p) / pages.length) }))) } catch (e2) { console.warn('OCR failed', e2) }
          }
          ocrText = texts.join('\n')
          const parsed = parseFor(type, ocrText)
          fields = parsed.fields; answered = parsed.answered
        }
      }
      actions.saveDoc(id, type, { dataUrl: pages[0], pages, ocrText: scrubAadhaar(ocrText) })
      // Re-use the face printed on the Aadhaar as "Your photo" (only if she hasn't added her own photo)
      if (type === 'aadhaar' && !getState().docs[id]?.photo && fields.name) {
        for (const pg of sharpPages.slice(0, 2)) {
          try {
            setBusy({ type, progress: 85 })
            const f = await api.findFace(pg)
            if (f.found && f.box) {
              const face = await cropToDataUrl(pg, f.box)
              actions.saveDoc(id, 'photo', { dataUrl: face, pages: [face], fromAadhaar: true, ocrText: '' })
              break
            }
          } catch (e) { console.warn('face crop skipped', e) }
        }
      }
      if (Object.keys(fields).length) actions.upsertProfile({ id, ...fields, answered })
      const shown = [fields.name, fields.dob?.split('-').reverse().join('/'), fields.gender && tr('c_' + fields.gender),
        fields.aadhaarLast4 && 'XXXX XXXX ' + fields.aadhaarLast4, fields.ration_card,
        fields.family_members && `${tr('c_members')}: ${fields.family_members}`, fields.address && '📍 ' + fields.address,
        fields.ex_serviceman_family && tr('w_f_army'), fields.spouse_died_in_service && tr('w_f_in_service'),
        fields.death_due_to_service && tr('w_f_due_service'),
        fields.family_pension_type && tr(fields.family_pension_type === 'special' ? 'w_f_special' : 'w_f_ordinary')].filter(Boolean)
      setMsg(m => ({ ...m, [type]: type === 'photo' ? null : shown.length ? { ok: true, text: shown.join(' · ') } : (type === 'aadhaar' || type === 'ration_card') ? { ok: false, text: tr('w_read_none') } : null }))
    } catch (e) {
      console.warn(e)
      setMsg(m => ({ ...m, [type]: { ok: false, text: tr('w_err') } }))
    } finally { setBusy(null) }
  }

  async function loadSamples() {
    await addDoc('aadhaar', ['/samples/aadhaar_sample.png', '/samples/aadhaar_back_sample.png'], { replace: true })
    await addDoc('ration_card', ['/samples/ration_sample.png'], { replace: true })
    // Army-widow case (mirrors Naik Dharambir): death certificate + ordinary family pension letter
    await addDoc('death_certificate', ['/samples/death_certificate_sample.jpg'], { replace: true })
    await addDoc('ppo', ['/samples/family_pension_letter_sample.jpg'], { replace: true })
  }

  const onPick = type => e => { const fs = Array.from(e.target.files || []); e.target.value = ''; if (fs.length) addDoc(type, fs) }

  const renderCard = d => {
    const have = !!docs[d.type]
    const isBusy = busy?.type === d.type
    return (
      <Card key={d.type}>
        <div className="row" style={{ gap: 12, alignItems: 'center' }}>
          {have && docs[d.type].dataUrl
            ? <div style={{ display: 'flex', gap: 4, flex: 'none' }}>{(docs[d.type].pages || [docs[d.type].dataUrl]).map((u, i) =>
                <img key={i} src={u} alt="" width={(docs[d.type].pages || []).length > 1 ? 44 : 80} height="52" style={{ objectFit: 'cover', borderRadius: 6 }} />)}</div>
            : SAMPLES[d.type]}
          <div style={{ flex: 1, minWidth: 0 }}>
            <div style={{ fontWeight: 700, fontSize: '1.05rem' }}>{tr(d.key)}</div>
            {d.hint ? <div className="muted" style={{ fontSize: '.85rem' }}>{tr(d.hint)}</div> : null}
            {d.type === 'photo' && docs.photo?.fromAadhaar ? <div style={{ fontSize: '.85rem', color: 'var(--warning-ink)', marginTop: 2 }}>🪪 {tr('w_photo_from_aadhaar')}</div> : null}
            <div style={{ marginTop: 4 }}>{have ? <Chip tone="green">✓ {tr('w_added')}{(docs[d.type].pages || []).length > 1 ? ` · ${docs[d.type].pages.length} 📷` : ''}</Chip> : <Chip tone={d.needed ? 'amber' : 'grey'}>{tr('w_add')}</Chip>}</div>
          </div>
        </div>
        {isBusy ? (
          <div style={{ marginTop: 10 }}>
            <div className="muted">{tr('w_reading')} {busy.progress ? busy.progress + '%' : ''}</div>
            <div style={{ height: 8, background: 'var(--border)', borderRadius: 4, overflow: 'hidden', marginTop: 4 }}>
              <div style={{ width: (busy.progress || 3) + '%', height: '100%', background: 'var(--success)', transition: 'width .3s' }} />
            </div>
          </div>
        ) : null}
        {msg[d.type] ? <p style={{ margin: '8px 0 0', color: msg[d.type].ok ? 'var(--success)' : 'var(--warning-ink)', fontSize: '.9rem' }}>
          {msg[d.type].ok ? tr('w_read_ok') + ' ' : ''}{msg[d.type].text}</p> : null}
        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 8, marginTop: 10 }}>
          <Button variant={have ? 'secondary' : 'primary'} disabled={!!busy} onClick={() => camRefs.current[d.type]?.click()}>📷 {have && d.type !== 'photo' ? tr('w_take_more') : tr('w_take')}</Button>
          <Button variant="secondary" disabled={!!busy} onClick={() => galRefs.current[d.type]?.click()}>🖼 {tr('w_gallery')}</Button>
          {have ? <Button variant="ghost" style={{ gridColumn: '1 / -1' }} disabled={!!busy} onClick={() => { actions.removeDoc(pid, d.type); setMsg(m => ({ ...m, [d.type]: null })) }}>✕ {tr('w_remove')}</Button> : null}
        </div>
        <input ref={el => (camRefs.current[d.type] = el)} type="file" accept="image/*" capture={d.type === 'photo' ? 'user' : 'environment'} hidden onChange={onPick(d.type)} />
        <input ref={el => (galRefs.current[d.type] = el)} type="file" accept="image/*" multiple={d.type !== 'photo'} hidden onChange={onPick(d.type)} />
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

        <Card style={{ background: "var(--accent-soft)" }}>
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

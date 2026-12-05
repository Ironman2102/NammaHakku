// Owner: A-PCDocs. Shared document logic for the PC screens (copied from screens/Wallet.jsx – phone screens are untouched).
// Multi-photo per document → local vision AI (/api/doc/extract) → fallback on-device OCR; Aadhaar face → 'photo'.
import { useEffect, useState } from 'react'
import { useStore, getState } from '../../lib/store.js'
import { api } from '../../lib/api.js'
import { compressImage, readImage, parseAadhaar, parseRationCard, parseDeathCertificate, parsePensionLetter } from '../../lib/ocr.js'

export const DOCS = [
  { type: 'aadhaar', key: 'w_aadhaar', needed: true, hint: 'w_aadhaar_both', icon: '🪪' },
  { type: 'ration_card', key: 'w_ration', needed: true, icon: '🍚' },
  { type: 'voter_id', key: 'w_voter', icon: '🗳️' },
  { type: 'bank_passbook', key: 'w_bank', icon: '🏦' },
  { type: 'photo', key: 'w_photo', hint: 'w_photo_hint', icon: '🙂' },
  { type: 'death_certificate', key: 'w_death', hint: 'w_death_hint', icon: '📜' },
  { type: 'ppo', key: 'w_ppo', icon: '📄' },
]

// Read with keyword parsers, never by the vision route (it treats unknown types as Aadhaar).
export const PHONE_OCR_ONLY = new Set(['death_certificate', 'ppo'])

export function parseFor(type, text) {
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
export const scrubAadhaar = s => String(s || '').replace(/\b\d{4}\s?\d{4}\s?(\d{4})\b/g, 'XXXX XXXX $1')

const VISION_TAG = /^\[read by local vision AI from \d+ photo\(s\)\] /

/** Fields read from a stored document (vision JSON or re-parsed OCR text). Nothing extra is stored. */
export function fieldsFromDoc(type, doc) {
  const text = doc?.ocrText || ''
  if (!text || type === 'photo') return {}
  if (VISION_TAG.test(text)) {
    try {
      const f = JSON.parse(text.replace(VISION_TAG, ''))
      if (f.aadhaarLast4) f.aadhaarLast4 = String(f.aadhaarLast4).replace(/\D/g, '').slice(-4)
      return Object.fromEntries(Object.entries(f).filter(([, v]) => v != null && v !== ''))
    } catch { return {} }
  }
  return parseFor(type, text).fields
}

/** Crop a region (fractions 0..1, padded) out of an image dataURL → small JPEG dataURL. */
export function cropToDataUrl(src, [x1, y1, x2, y2], pad = 0.04, maxSide = 600) {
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

export const pagesOf = doc => (doc ? (doc.pages || (doc.dataUrl ? [doc.dataUrl] : [])) : [])

/** Wallet hook for PC screens. msg[type] = { ok, fields } | { ok:false, err:'w_err'|'w_read_none' } */
export function useDocWallet() {
  const [state, actions] = useStore()
  const [busy, setBusy] = useState(null)        // { type, progress, stage: 'ai'|'ocr'|'face' }
  const [msg, setMsg] = useState({})

  useEffect(() => {
    if (!actions.activeProfile()) {
      const id = getState().profiles[0]?.id
      if (id) actions.setActive(id); else actions.upsertProfile({ relation: 'self' })
    }
  }, [actions])

  const profile = actions.activeProfile()
  const pid = profile?.id
  const docs = (pid && state.docs[pid]) || {}

  async function addDoc(type, srcs, { replace = false } = {}) {
    const list = [].concat(srcs).filter(Boolean)
    if (!list.length) return
    const id = pid || getState().activeProfileId || actions.upsertProfile({ relation: 'self' })
    setBusy({ type, progress: 0, stage: 'ai' })
    try {
      const cur = getState().docs[id]?.[type]
      const prev = replace ? [] : pagesOf(cur)
      const added = [], addedSharp = []
      for (const src of list) {
        added.push(await compressImage(src))                    // small copy kept in the browser (storage limit)
        addedSharp.push(await compressImage(src, 2048, 0.9))    // sharp copy only sent to our laptop's AI
      }
      const pages = [...prev, ...added].slice(-4)
      const sharpPages = [...prev, ...addedSharp].slice(-4)
      let ocrText = '', fields = {}, answered = {}
      if (type !== 'photo') {
        try {
          if (PHONE_OCR_ONLY.has(type)) throw new Error('on-device OCR for ' + type)
          setBusy({ type, progress: 15, stage: 'ai' })
          const r = await api.docExtract(sharpPages, type)
          fields = r.fields || {}
          for (const k of Object.keys(fields)) answered[k] = true
          ocrText = '[read by local vision AI from ' + pages.length + ' photo(s)] ' + JSON.stringify({ ...fields, aadhaarLast4: fields.aadhaarLast4 ? 'XXXX ' + fields.aadhaarLast4 : undefined })
        } catch (e) {
          console.warn('Vision read failed, using on-device OCR', e)
          const texts = []
          for (let i = 0; i < pages.length; i++) {
            try { texts.push(await readImage(pages[i], p => setBusy({ type, stage: 'ocr', progress: Math.round((i * 100 + p) / pages.length) }))) } catch (e2) { console.warn('OCR failed', e2) }
          }
          ocrText = texts.join('\n')
          const parsed = parseFor(type, ocrText)
          fields = parsed.fields; answered = parsed.answered
        }
      }
      actions.saveDoc(id, type, { dataUrl: pages[0], pages, ocrText: scrubAadhaar(ocrText) })
      if (type === 'aadhaar' && !getState().docs[id]?.photo && fields.name) {
        for (const pg of sharpPages.slice(0, 2)) {
          try {
            setBusy({ type, progress: 85, stage: 'face' })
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
      setMsg(m => ({ ...m, [type]: type === 'photo' ? null : Object.keys(fields).length ? { ok: true, fields }
        : (type === 'aadhaar' || type === 'ration_card') ? { ok: false, err: 'w_read_none' } : null }))
    } catch (e) {
      console.warn(e)
      setMsg(m => ({ ...m, [type]: { ok: false, err: 'w_err' } }))
    } finally { setBusy(null) }
  }

  async function loadSamples() {
    await addDoc('aadhaar', ['/samples/aadhaar_sample.png', '/samples/aadhaar_back_sample.png'], { replace: true })
    await addDoc('ration_card', ['/samples/ration_sample.png'], { replace: true })
    await addDoc('death_certificate', ['/samples/death_certificate_sample.jpg'], { replace: true })
    await addDoc('ppo', ['/samples/family_pension_letter_sample.jpg'], { replace: true })
  }

  function removeDoc(type) { if (pid) actions.removeDoc(pid, type); setMsg(m => ({ ...m, [type]: null })) }

  return { state, actions, profile, pid, docs, busy, msg, addDoc, loadSamples, removeDoc }
}

/** Field → i18n label key, in display order. */
export const FIELD_LABELS = [
  ['name', 'c_name'], ['dob', 'c_dob'], ['age', 'c_age'], ['gender', 'c_gender'], ['aadhaarLast4', 'c_aadhaar'],
  ['father_or_husband_name', 'pcw_father'], ['district', 'c_district'], ['address', 'c_address'], ['mobile', 'c_mobile'],
  ['ration_card', 'c_ration'], ['family_members', 'c_members'], ['bank_account_last4', 'pcw_bank_acct'],
  ['ex_serviceman_family', 'w_f_army'], ['spouse_died_in_service', 'w_f_in_service'], ['death_due_to_service', 'w_f_due_service'],
  ['family_pension_type', 'pcw_pension_type'],
]

/** Format a read value for display (masked Aadhaar, dd/mm/yyyy dates, translated flags). */
export function fmtField(k, v, tr) {
  if (v == null || v === '') return null
  if (k === 'aadhaarLast4' || k === 'bank_account_last4') return 'XXXX XXXX ' + String(v).replace(/\D/g, '').slice(-4)
  if (k === 'dob') return String(v).split('-').reverse().join('/')
  if (k === 'gender') return tr('c_' + v)
  if (k === 'family_pension_type') return tr(v === 'special' ? 'w_f_special' : 'w_f_ordinary')
  if (v === true) return '✓'
  if (v === false) return '✕'
  return String(v)
}

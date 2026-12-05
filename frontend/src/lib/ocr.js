// Owner: A4. On-phone OCR (tesseract.js) + document parsers. Parsers are pure (testable in Node).
import { maskAadhaar } from './privacy.js'

// ---------- image helpers ----------
function loadImg(src) {
  return new Promise((res, rej) => { const i = new Image(); i.onload = () => res(i); i.onerror = rej; i.src = src })
}
function fileToDataUrl(file) {
  return new Promise((res, rej) => { const r = new FileReader(); r.onload = () => res(r.result); r.onerror = rej; r.readAsDataURL(file) })
}
async function toDataUrl(x) {
  if (typeof x === 'string') {
    if (x.startsWith('data:')) return x
    const blob = await (await fetch(x)).blob()   // URL like /samples/aadhaar_sample.png
    return fileToDataUrl(blob)
  }
  return fileToDataUrl(x)
}
async function resize(src, maxSide, type = 'image/jpeg', quality = 0.85) {
  const img = await loadImg(src)
  const s = Math.min(1, maxSide / Math.max(img.width, img.height))
  const c = document.createElement('canvas')
  c.width = Math.round(img.width * s); c.height = Math.round(img.height * s)
  const ctx = c.getContext('2d')
  ctx.fillStyle = '#fff'; ctx.fillRect(0, 0, c.width, c.height)
  ctx.drawImage(img, 0, 0, c.width, c.height)
  return c.toDataURL(type, quality)
}

/** Small JPEG for storage (localStorage quota!). */
export async function compressImage(file, maxSide = 1280, quality = 0.75) {
  return resize(await toDataUrl(file), maxSide, 'image/jpeg', quality)
}

// ---------- tesseract worker (eng now, eng+kan when it loads) ----------
let engWorker = null, kanWorker = null, kanTried = false
let progressCb = null
const logger = m => { if (m.status === 'recognizing text' && progressCb) progressCb(Math.round((m.progress || 0) * 100)) }

async function getWorker() {
  const { createWorker } = await import('tesseract.js')
  if (!kanTried) {
    kanTried = true
    createWorker(['eng', 'kan'], 1, { logger }).then(w => { kanWorker = w }).catch(() => {}) // background, never blocks
  }
  if (kanWorker) return kanWorker
  if (!engWorker) engWorker = createWorker('eng', 1, { logger })
  return engWorker
}

/** OCR an image (File/Blob, data URL or URL). onProgress(0..100). Returns plain text. */
export async function readImage(fileOrDataUrl, onProgress) {
  progressCb = onProgress || null
  onProgress?.(0)
  const src = await resize(await toDataUrl(fileOrDataUrl), 1600, 'image/png')
  const w = await getWorker()
  const { data } = await w.recognize(src)
  onProgress?.(100)
  return data.text || ''
}

// ---------- parsers ----------
export const KA_DISTRICTS = ['Bagalkot', 'Ballari', 'Belagavi', 'Bengaluru Rural', 'Bengaluru Urban', 'Bidar', 'Chamarajanagar',
  'Chikkaballapur', 'Chikkamagaluru', 'Chitradurga', 'Dakshina Kannada', 'Davanagere', 'Dharwad', 'Gadag', 'Hassan', 'Haveri',
  'Kalaburagi', 'Kodagu', 'Kolar', 'Koppal', 'Mandya', 'Mysuru', 'Raichur', 'Ramanagara', 'Shivamogga', 'Tumakuru', 'Udupi',
  'Uttara Kannada', 'Vijayapura', 'Vijayanagara', 'Yadgir']
const DISTRICT_ALIASES = [
  [/bengaluru\s*rural|bangalore\s*rural/i, 'Bengaluru Rural'], [/bengaluru|bangalore|ಬೆಂಗಳೂರು/i, 'Bengaluru Urban'],
  [/mysore|mysuru|ಮೈಸೂರು/i, 'Mysuru'], [/belgaum|belagavi/i, 'Belagavi'], [/bellary|ballari/i, 'Ballari'],
  [/gulbarga|kalaburagi/i, 'Kalaburagi'], [/shimoga|shivamogga/i, 'Shivamogga'], [/tumkur|tumakuru/i, 'Tumakuru'],
  [/mangalore|mangaluru|dakshina\s*kannada/i, 'Dakshina Kannada'], [/hubli|dharwad/i, 'Dharwad'], [/bijapur|vijayapura/i, 'Vijayapura'],
  [/chikmagalur|chikkamagaluru/i, 'Chikkamagaluru'], [/karwar|uttara\s*kannada/i, 'Uttara Kannada'],
]
export function detectDistrict(text) {
  const s = String(text || '')
  for (const [re, d] of DISTRICT_ALIASES) if (re.test(s)) return d
  for (const d of KA_DISTRICTS) if (new RegExp('\\b' + d + '\\b', 'i').test(s)) return d
  return null
}

const lines = text => String(text || '').split(/\r?\n/).map(l => l.trim()).filter(Boolean)
const pad = n => String(n).padStart(2, '0')
export function ageFromDob(dob, now = new Date()) {
  if (!dob) return null
  const d = new Date(dob); if (isNaN(d)) return null
  let a = now.getFullYear() - d.getFullYear()
  if (now.getMonth() < d.getMonth() || (now.getMonth() === d.getMonth() && now.getDate() < d.getDate())) a--
  return a >= 0 && a < 120 ? a : null
}

const NOT_NAME = /government|india|aadhaar|aadhar|unique|identification|authority|dob|birth|male|female|address|sample|card|demo|ಭಾರತ|ಸರ್ಕಾರ|ಜನ್ಮ/i

/** Aadhaar front → {name, dob, age, gender, aadhaarLast4, address, district} (fields null when not found). */
export function parseAadhaar(text) {
  const L = lines(text)
  const out = { name: null, dob: null, age: null, gender: null, aadhaarLast4: null, address: null, district: null }
  // DOB / Year of birth
  let dobIdx = -1
  for (let i = 0; i < L.length; i++) {
    const m = L[i].match(/(\d{1,2})\s*[/\-.]\s*(\d{1,2})\s*[/\-.]\s*((?:19|20)\d{2})/)
    if (m && (/dob|birth|ಜನ್ಮ|जन्म/i.test(L[i]) || dobIdx < 0)) {
      const [dd, mm, yy] = [+m[1], +m[2], +m[3]]
      if (dd >= 1 && dd <= 31 && mm >= 1 && mm <= 12) { out.dob = `${yy}-${pad(mm)}-${pad(dd)}`; dobIdx = i; if (/dob|birth|ಜನ್ಮ|जन्म/i.test(L[i])) break }
    }
  }
  if (!out.dob) {
    for (let i = 0; i < L.length; i++) {
      const m = L[i].match(/(?:year\s*of\s*birth|yob|ಜನ್ಮ\s*ವರ್ಷ)\D{0,6}((?:19|20)\d{2})/i)
      if (m) { dobIdx = i; out.age = new Date().getFullYear() - +m[1]; break }
    }
  }
  if (out.dob) out.age = ageFromDob(out.dob)
  // Gender
  const all = L.join('\n')
  if (/\bfemale\b|ಮಹಿಳೆ|ಸ್ತ್ರೀ|महिला/i.test(all)) out.gender = 'female'
  else if (/\bmale\b|ಪುರುಷ|पुरुष/i.test(all)) out.gender = 'male'
  else if (/transgender/i.test(all)) out.gender = 'other'
  // Aadhaar number → last 4 only (never keep the full number)
  const num = all.match(/\b\d{4}\s?\d{4}\s?\d{4}\b/)
  if (num) out.aadhaarLast4 = maskAadhaar(num[0])
  // Name: the English line just above the DOB line
  for (let i = dobIdx - 1; i >= 0 && i >= dobIdx - 3; i--) {
    const c = L[i].replace(/[^A-Za-z .]/g, '').replace(/\s+/g, ' ').trim()
    if (c.length >= 3 && /[A-Za-z]{2,}/.test(c) && !NOT_NAME.test(L[i])) { out.name = c.replace(/\b\w/g, ch => ch.toUpperCase()); break }
  }
  // Address: from "Address" line up to the PIN-code line
  const ai = L.findIndex(l => /^(address|ವಿಳಾಸ|पता)\b/i.test(l))
  if (ai >= 0) {
    const parts = []
    for (let i = ai; i < Math.min(L.length, ai + 5); i++) {
      if (i > ai && /\b\d{4}\s?\d{4}\s?\d{4}\b/.test(L[i])) break
      parts.push(L[i].replace(/^(address|ವಿಳಾಸ|पता)\s*[:\-]?\s*/i, ''))
      if (/\b\d{6}\b/.test(L[i])) break
    }
    out.address = parts.join(' ').replace(/\s+/g, ' ').replace(/,\s*$/, '').trim() || null
  }
  out.district = detectDistrict(out.address || all)
  return out
}

/** Ration card → {ration_card:'BPL'|'APL'|'AAY'|null, family_members, district} */
export function parseRationCard(text) {
  const s = String(text || '')
  let ration_card = null
  if (/antyodaya|\bAAY\b|ಅಂತ್ಯೋದಯ/i.test(s)) ration_card = 'AAY'
  else if (/\bBPL\b|below\s*poverty|priority\s*household|\bPHH\b|ಬಿಪಿಎಲ್|ಆದ್ಯತಾ/i.test(s)) ration_card = 'BPL'
  else if (/\bAPL\b|above\s*poverty|ಎಪಿಎಲ್|\bNPHH\b/i.test(s)) ration_card = 'APL'
  let family_members = null
  const m = s.match(/(?:members|family\s*members|no\.?\s*of\s*members|ಸದಸ್ಯರ?\s*ಸಂಖ್ಯೆ|ಸದಸ್ಯರು)\s*[:\-]?\s*(\d{1,2})\b/i)
  if (m) family_members = +m[1]
  else {
    const numbered = lines(s).filter(l => /^\d{1,2}[.)]\s+[A-Za-zಀ-೿]/.test(l)).length
    if (numbered) family_members = numbered
  }
  return { ration_card, family_members, district: detectDistrict(s) }
}

const ARMY = /\b(naik|lance\s*naik|sepoy|havildar|subedar|jawan|army|regiment|battalion|infantry|rifles|military|armed\s*forces|defence)\b/i

/** Husband's death certificate → widow-side fields for the special family pension check. */
export function parseDeathCertificate(text) {
  const s = String(text || '')
  const out = {}
  if (/died\s+in\s+service|death\s+in\s+service|serving\s+soldier|while\s+(on\s+duty|in\s+service)/i.test(s)) out.spouse_died_in_service = true
  if (/(aggravated|attributable)\s+(to|by)\s+(military\s+|army\s+)?service/i.test(s)) out.death_due_to_service = true
  else if (/not\s+(aggravated|attributable)/i.test(s)) out.death_due_to_service = false
  if (ARMY.test(s)) out.ex_serviceman_family = true
  if (/death\s+certificate/i.test(s)) out.marital_status = 'widow'
  return out
}

/** Pension sanction letter / PPO → which family pension she gets now. */
export function parsePensionLetter(text) {
  const s = String(text || '')
  const out = {}
  if (/ordinary\s+family\s+pension/i.test(s)) out.family_pension_type = 'ordinary'
  else if (/special\s+family\s+pension/i.test(s) && !/not\s+(been\s+)?(considered|granted|sanctioned)/i.test(s)) out.family_pension_type = 'special'
  if (out.family_pension_type) out.receiving_pension = true
  if (ARMY.test(s)) out.ex_serviceman_family = true
  if (/\bwidow\b|W\/O\s+Late/i.test(s)) out.marital_status = 'widow'
  return out
}

/** Letter says she got only the ordinary family pension while special was refused/not considered. */
export const mentionsOrdinaryFamilyPension = text => /ordinary\s+family\s+pension/i.test(String(text || ''))

/** 'aadhaar' | 'ration_card' | 'voter_id' | 'bank_passbook' | null */
export function detectDocType(text) {
  const s = String(text || '')
  if (/election\s*commission|elector|voter|EPIC/i.test(s)) return 'voter_id'
  if (/\bIFSC\b|savings\s*(bank\s*)?account|a\/?c\s*no|account\s*(no|number)/i.test(s)) return 'bank_passbook'
  if (/ration|food\s*(and|&)\s*civil|\bBPL\b|\bAPL\b|antyodaya|priority\s*household|ಪಡಿತರ/i.test(s)) return 'ration_card'
  if (/aadhaar|aadhar|unique\s*identification|ಆಧಾರ್|आधार/i.test(s) || (/\b\d{4}\s?\d{4}\s?\d{4}\b/.test(s) && /dob|birth|male|female/i.test(s))) return 'aadhaar'
  return null
}

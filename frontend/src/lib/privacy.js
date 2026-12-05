// Manager-owned. Replace personal details with placeholders before anything goes to AI; fill them back on the phone.
const esc = s => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')

export function redact(text, p = {}) {
  let out = String(text || '')
  out = out.replace(/\b\d{4}\s?\d{4}\s?\d{4}\b/g, '[AADHAAR]')      // Aadhaar-like numbers
  out = out.replace(/(\+91[\s-]?)?\b[6-9]\d{9}\b/g, '[PHONE]')       // Indian mobiles
  if (p.address) out = out.replace(new RegExp(esc(p.address), 'gi'), '[ADDRESS]')
  if (p.name) {
    out = out.replace(new RegExp(esc(p.name), 'gi'), '[NAME]')
    p.name.split(/\s+/).filter(w => w.length > 2).forEach(w => { out = out.replace(new RegExp('\\b' + esc(w) + '\\b', 'gi'), '[NAME]') })
  }
  return out
}

export function fill(text, p = {}) {
  return String(text || '')
    .replaceAll('[NAME]', p.name || '________')
    .replaceAll('[ADDRESS]', p.address || '________')
    .replaceAll('[PHONE]', p.mobile || '________')
    .replaceAll('[AADHAAR]', p.aadhaarLast4 ? `XXXX XXXX ${p.aadhaarLast4}` : 'XXXX XXXX XXXX')
}

export const maskAadhaar = num => {
  const d = String(num || '').replace(/\D/g, '')
  return d.length >= 4 ? d.slice(-4) : null   // store only last 4
}

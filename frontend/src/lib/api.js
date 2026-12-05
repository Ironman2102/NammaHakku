// Manager-owned backend client. All calls go to /api (Vite proxies to FastAPI :8000).
async function req(path, { method = 'POST', body, form, timeout = 120000 } = {}) {
  const ctrl = new AbortController(); const t = setTimeout(() => ctrl.abort(), timeout)
  try {
    const res = await fetch('/api' + path, {
      method, signal: ctrl.signal,
      headers: form ? undefined : { 'Content-Type': 'application/json' },
      body: form || (body !== undefined ? JSON.stringify(body) : undefined),
    })
    const data = await res.json().catch(() => ({}))
    if (!res.ok) throw new Error(data.detail || `Request failed (${res.status})`)
    return data
  } finally { clearTimeout(t) }
}

export const LANG_CODE = { kn: 'kn-IN', en: 'en-IN', hi: 'hi-IN' }

export const api = {
  health: () => req('/health', { method: 'GET', timeout: 8000 }),
  /** blob: recorded audio. Returns {text, language_code} */
  stt(blob, language_code) {
    const f = new FormData(); f.append('audio', blob, blob.type.includes('wav') ? 'audio.wav' : 'audio.webm')
    if (language_code) f.append('language_code', language_code)
    return req('/stt', { form: f })
  },
  tts: (text, language_code = 'kn-IN') => req('/tts', { body: { text, language_code } }),            // {audio_base64, mime}
  translate: (text, source = 'en-IN', target = 'kn-IN') => req('/translate', { body: { text, source, target } }), // {text}
  extractProfile: (text, field, language_code) => req('/profile/extract', { body: { text, field, language_code } }), // {fields}
  explain: (body) => req('/explain', { body }),          // {scheme_name, met, language_code} -> {text_en, text}
  letter: (text, language_code) => req('/letter', { body: { text, language_code } }),
  /** Local vision model reads a document photo. image = dataURL. → {fields} */
  docExtract: (images, doc_type) => req('/doc/extract', { body: { images: [].concat(images), doc_type }, timeout: 240000 }),
  /** Locate the printed face photo on an ID card → {found, box:[x1,y1,x2,y2] fractions} */
  findFace: (image) => req('/doc/face', { body: { image }, timeout: 120000 }),
  rtiDraft: (body) => req('/rti/draft', { body, timeout: 180000 }), // {complaint, language_code, bpl, facts}
}

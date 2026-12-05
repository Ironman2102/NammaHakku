// Owner: A3. <MicButton lang onResult={({text, language_code}) => ...} label? />
// Tap to record, tap again to stop (auto-stop 15 s) → api.stt → onResult.
import { useEffect, useRef, useState } from 'react'
import { api } from '../lib/api.js'
import { useT } from '../i18n/index.js'

const MAX_MS = 15000
const MicIcon = () => (
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <rect x="9" y="2.5" width="6" height="12" rx="3" fill="currentColor" />
    <path d="M5 11a7 7 0 0 0 14 0M12 18v3.5M8.5 21.5h7" />
  </svg>
)
const StopIcon = () => <svg viewBox="0 0 24 24" aria-hidden="true"><rect x="6" y="6" width="12" height="12" rx="2.5" fill="currentColor" /></svg>

function pickMime() {
  if (typeof MediaRecorder === 'undefined') return null
  for (const m of ['audio/webm;codecs=opus', 'audio/webm', 'audio/ogg;codecs=opus', 'audio/mp4'])
    if (MediaRecorder.isTypeSupported?.(m)) return m
  return ''
}

export default function MicButton({ lang, onResult, label }) {
  const tr = useT()
  const [st, setSt] = useState('idle')  // idle | recording | processing
  const [err, setErr] = useState('')
  const [secs, setSecs] = useState(0)
  const rec = useRef(null); const stream = useRef(null); const timers = useRef([]); const alive = useRef(true)

  const cleanup = () => {
    timers.current.forEach(clearTimeout); timers.current.forEach(clearInterval); timers.current = []
    stream.current?.getTracks().forEach(t => t.stop()); stream.current = null
  }
  useEffect(() => { alive.current = true; return () => { alive.current = false; try { rec.current?.state === 'recording' && rec.current.stop() } catch { /* ignore */ } cleanup() } }, [])

  async function start() {
    setErr('')
    const mime = pickMime()
    if (mime === null || !navigator.mediaDevices?.getUserMedia) { setErr(tr('mic_unsupported')); return }
    try {
      stream.current = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true } })
    } catch (e) {
      console.warn('mic', e); setErr(tr('mic_denied')); return
    }
    const chunks = []
    const r = mime ? new MediaRecorder(stream.current, { mimeType: mime }) : new MediaRecorder(stream.current)
    rec.current = r
    r.ondataavailable = e => { if (e.data?.size) chunks.push(e.data) }
    r.onstop = async () => {
      cleanup()
      if (!alive.current) return
      const blob = new Blob(chunks, { type: (r.mimeType || mime || 'audio/webm').split(';')[0] })
      if (blob.size < 1200) { setSt('idle'); setErr(tr('mic_nothing')); return }
      setSt('processing')
      try {
        const res = await api.stt(blob, lang)
        if (!alive.current) return
        setSt('idle')
        if (!res?.text?.trim()) { setErr(tr('mic_nothing')); return }
        onResult?.({ text: res.text, language_code: res.language_code || lang })
      } catch (e) {
        console.warn('stt', e)
        if (alive.current) { setSt('idle'); setErr(navigator.onLine === false ? tr('offline') : tr('error')) }
      }
    }
    r.start(250)
    setSt('recording'); setSecs(0)
    const started = Date.now()
    timers.current.push(setInterval(() => setSecs(Math.floor((Date.now() - started) / 1000)), 500))
    timers.current.push(setTimeout(() => stop(), MAX_MS))
  }
  function stop() { try { if (rec.current?.state === 'recording') rec.current.stop() } catch { cleanup(); setSt('idle') } }

  const onClick = () => (st === 'recording' ? stop() : st === 'idle' ? start() : null)
  const status = st === 'recording' ? `${tr('listening')} ${secs}s` : st === 'processing' ? tr('processing') : (label ?? tr('tap_to_speak'))

  return (
    <div className="mic-wrap no-print">
      <button type="button" className={`mic-btn ${st}`} onClick={onClick} disabled={st === 'processing'}
        aria-label={status} aria-pressed={st === 'recording'}>
        {st === 'processing' ? <span className="spinner" />
          : st === 'recording' ? <StopIcon /> : <MicIcon />}
      </button>
      <div className="mic-status" aria-live="polite">{status}</div>
      {err ? <div className="mic-error" role="alert">{err}</div> : null}
    </div>
  )
}

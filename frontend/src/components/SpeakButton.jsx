// Owner: A3. <SpeakButton text lang="kn-IN" src? label? />
// Plays `src` if given, else api.tts(text, lang) (cached in memory by lang+text). Tap again to stop.
import { useEffect, useRef, useState } from 'react'
import { api } from '../lib/api.js'
import { useT } from '../i18n/index.js'

const cache = new Map()          // `${lang}|${text}` -> object URL / data URL
let current = null               // { audio, stop } – only one voice plays at a time

function b64ToUrl(b64, mime = 'audio/wav') {
  const bin = atob(b64); const bytes = new Uint8Array(bin.length)
  for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i)
  return URL.createObjectURL(new Blob([bytes], { type: mime }))
}

export default function SpeakButton({ text, lang = 'kn-IN', src, label }) {
  const tr = useT()
  const [st, setSt] = useState('idle')   // idle | loading | playing
  const [err, setErr] = useState('')
  const audioRef = useRef(null)
  const alive = useRef(true)

  useEffect(() => {
    alive.current = true
    return () => { alive.current = false; audioRef.current?.pause() }
  }, [])
  useEffect(() => { if (!err) return; const id = setTimeout(() => setErr(''), 3500); return () => clearTimeout(id) }, [err])

  const stop = () => {
    audioRef.current?.pause()
    if (audioRef.current) audioRef.current.currentTime = 0
    if (alive.current) setSt('idle')
  }

  async function onClick(e) {
    e?.preventDefault?.(); e?.stopPropagation?.()
    if (st === 'playing' || st === 'loading') { stop(); return }
    if (!src && !text) return
    if (current && current.stop !== stop) current.stop()
    current = { stop }
    try {
      let url = src
      if (!url) {
        const k = `${lang}|${text}`
        url = cache.get(k)
        if (!url) {
          setSt('loading')
          const r = await api.tts(text, lang)
          if (!r?.audio_base64) throw new Error('no audio')
          url = b64ToUrl(r.audio_base64, r.mime || 'audio/wav')
          cache.set(k, url)
        }
      }
      if (!alive.current || current?.stop !== stop) return
      const a = new Audio(url)
      audioRef.current = a
      a.onended = () => alive.current && setSt('idle')
      a.onerror = () => { if (alive.current) { setSt('idle'); setErr(tr('audio_error')) } }
      setSt('playing')
      await a.play()
    } catch (ex) {
      console.warn('SpeakButton', ex)
      if (alive.current) { setSt('idle'); setErr(navigator.onLine === false ? tr('offline') : tr('audio_error')) }
    }
  }

  const txt = label ?? (st === 'playing' ? tr('stop') : tr('listen'))
  return (
    <>
      <button type="button" className={`speak-btn no-print${st === 'playing' ? ' playing' : ''}`} onClick={onClick}
        aria-label={txt} aria-pressed={st === 'playing'}>
        {st === 'loading' ? <span className="spinner sm" />
          : st === 'playing' ? <span className="bars" aria-hidden="true"><i /><i /><i /></span>
          : <span className="ico" aria-hidden="true">🔊</span>}
        {txt ? <span>{txt}</span> : null}
      </button>
      {err ? <div className="toast error" role="alert">{err}</div> : null}
    </>
  )
}

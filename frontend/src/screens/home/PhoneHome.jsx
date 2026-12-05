// Owner: A-PhoneLite. Phone landing "/" (< 768px): everything on ONE screen, no page scroll.
// The scroll story becomes an optional tap-through carousel ("Why this matters").
import { useCallback, useEffect, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import { useStore } from '../../lib/store.js'
import { useT, LANGS } from '../../i18n/index.js'
import { Em } from './StoryScene.jsx'
import './phonehome.css'

const reduced = () => typeof window !== 'undefined' && window.matchMedia?.('(prefers-reduced-motion: reduce)').matches

const CARDS = [
  { big: '1987', cap: 'hp_card1_cap', t: 'hs_ch1_t', b: 'hs_ch1_b' },
  { big: '37', cap: 'hs_vis_years', t: 'hs_ch2_t', b: 'hs_ch2_b', src: 'hs_ch2_src' },
  { big: '1,624', cap: 'hs_vis_services', t: 'hs_ch3_t', b: 'hs_ch3_b' },
  { big: '₹', cap: 'hs_vis_owed', t: 'hs_ch4_t', b: 'hs_ch4_b', cta: true },
]
const AUTO_MS = 9000

function Story({ tr, onClose, primary }) {
  const [i, setI] = useState(0)
  const [paused, setPaused] = useState(reduced())
  const touch = useRef(null)
  const last = CARDS.length - 1
  const go = useCallback(d => setI(x => Math.max(0, Math.min(last, x + d))), [last])
  useEffect(() => {
    if (paused || i >= last) return
    const id = setTimeout(() => go(1), AUTO_MS)
    return () => clearTimeout(id)
  }, [i, paused, go, last])
  useEffect(() => {
    const k = e => { if (e.key === 'Escape') onClose(); if (e.key === 'ArrowRight') go(1); if (e.key === 'ArrowLeft') go(-1) }
    window.addEventListener('keydown', k); return () => window.removeEventListener('keydown', k)
  }, [go, onClose])
  const c = CARDS[i]
  const onTap = e => {
    if (e.target.closest('a,button')) return
    const r = e.currentTarget.getBoundingClientRect()
    setPaused(true)
    go(e.clientX - r.left < r.width * 0.33 ? -1 : 1)
  }
  return (
    <div className="phs" role="dialog" aria-modal="true" aria-label={tr('hp_story')}
      onTouchStart={e => { touch.current = e.touches[0].clientX }}
      onTouchEnd={e => {
        const s = touch.current; touch.current = null
        if (s == null) return
        const dx = e.changedTouches[0].clientX - s
        if (Math.abs(dx) > 40) { e.preventDefault(); setPaused(true); go(dx < 0 ? 1 : -1) }
      }}>
      <div className="phs-bar">
        <div className="phs-dots">
          {CARDS.map((_, k) => (
            <button key={k} type="button" aria-label={`${k + 1} / ${CARDS.length}`} aria-current={k === i}
              className={k < i ? 'done' : k === i ? `cur${paused ? ' paused' : ''}` : ''}
              style={{ '--ms': `${AUTO_MS}ms` }} onClick={() => { setPaused(true); setI(k) }}><i /></button>
          ))}
        </div>
        <button type="button" className="phs-x" onClick={onClose} aria-label={tr('hp_close')}>✕</button>
      </div>
      <div className="phs-card" key={i} onClick={onTap}>
        <div className="phs-n">{String(i + 1).padStart(2, '0')} / {String(CARDS.length).padStart(2, '0')}</div>
        <div className="phs-big">{c.big}</div>
        <div className="phs-cap">{tr(c.cap)}</div>
        <h2 className="phs-t"><Em text={tr(c.t)} /></h2>
        <p className="phs-b">{tr(c.b)}</p>
        {c.src ? <p className="phs-src">{tr(c.src)}</p> : null}
        {c.cta ? (
          <Link to={primary ? '/results' : '/check'} className="ph-home-cta phs-cta">
            {tr(primary ? 'hs_cta_results' : 'hs_cta_check')} <span aria-hidden="true">→</span>
          </Link>
        ) : null}
      </div>
      <div className="phs-nav">
        <button type="button" onClick={() => { setPaused(true); go(-1) }} disabled={i === 0} aria-label={tr('hp_prev')}>←</button>
        <span className="phs-hint">{tr('hp_tap_hint')}</span>
        {i < last
          ? <button type="button" onClick={() => { setPaused(true); go(1) }} aria-label={tr('hp_next')}>→</button>
          : <button type="button" onClick={onClose} aria-label={tr('hp_close')}>✕</button>}
      </div>
    </div>
  )
}

export default function PhoneHome() {
  const [state, actions] = useStore()
  const tr = useT()
  const [story, setStory] = useState(false)
  const active = actions.activeProfile()
  const done = !!(active?.qc_done || active?.answered?.qc_done)

  useEffect(() => {
    const html = document.documentElement
    html.classList.add('ph-home-lock')
    return () => html.classList.remove('ph-home-lock')
  }, [])

  return (
    <div className="ph-home full-bleed" lang={state.lang}>
      <header className="ph-home-top">
        <div className="ph-home-brand"><img src="/logo.svg" alt="" /><span lang="en">NammaHakku</span></div>
        <div className="ph-home-lang" role="group" aria-label="Language">
          {LANGS.map(l => (
            <button key={l.code} type="button" lang={l.code} aria-pressed={state.lang === l.code} onClick={() => actions.setLang(l.code)}>{l.label}</button>
          ))}
        </div>
      </header>

      <main className="ph-home-main">
        <h1 className="ph-home-hook"><Em text={tr('hs_hero_t')} /></h1>
        <p className="ph-home-sub">{tr('hs_hero_sub')}</p>

        <ol className="ph-home-steps">
          <li><span aria-hidden="true">🎤</span><b>{tr('hp_s1')}</b></li>
          <li><span aria-hidden="true">₹</span><b>{tr('hp_s2')}</b></li>
          <li><span aria-hidden="true">📄</span><b>{tr('hp_s3')}</b></li>
        </ol>
      </main>

      <div className="ph-home-actions">
        <Link to={done ? '/results' : '/check'} className="ph-home-cta">
          {tr(done ? 'hs_cta_results' : 'hs_cta_check')} <span aria-hidden="true">→</span>
        </Link>
        <nav className="ph-home-more" aria-label={tr('hs_tiles_k')}>
          <Link to="/letter"><span aria-hidden="true">✉️</span><b>{tr('hp_letter')}</b></Link>
          <Link to="/rti"><span aria-hidden="true">🧾</span><b>{tr('hp_pension')}</b></Link>
          <Link to="/tracker"><span aria-hidden="true">📋</span><b>{tr('hp_apps')}</b></Link>
        </nav>
        <button type="button" className="ph-home-story" onClick={() => setStory(true)}>
          <span aria-hidden="true">▶</span> {tr('hp_story')}
        </button>
      </div>

      {story ? <Story tr={tr} primary={done} onClose={() => setStory(false)} /> : null}
    </div>
  )
}

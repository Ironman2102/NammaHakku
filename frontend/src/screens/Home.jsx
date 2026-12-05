// Owner: A-Story. Landing page "/": MRE-style scroll story + numbered sections.
import { useEffect, useRef, useState } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import { useStore } from '../lib/store.js'
import { useT, LANGS } from '../i18n/index.js'
import StoryScene from './home/StoryScene.jsx'
import Sections from './home/Sections.jsx'
import { useHomeMotion } from './home/useHomeMotion.js'
import './home/home.css'
import PhoneHome from './home/PhoneHome.jsx'

/** Used by Settings.jsx too – keep the export. */
export function LangToggle() {
  const [state, actions] = useStore()
  return (
    <div className="lang-toggle" role="group" aria-label="Language">
      {LANGS.map(l => (
        <button key={l.code} type="button" lang={l.code} aria-pressed={state.lang === l.code} onClick={() => actions.setLang(l.code)}>{l.label}</button>
      ))}
    </div>
  )
}

function useReducedMotion() {
  const q = '(prefers-reduced-motion: reduce)'
  const [r, setR] = useState(() => typeof window !== 'undefined' && window.matchMedia(q).matches)
  useEffect(() => {
    const m = window.matchMedia(q), on = () => setR(m.matches)
    m.addEventListener('change', on); return () => m.removeEventListener('change', on)
  }, [])
  return r
}

function TopNav({ lang, setLang, tr }) {
  const [solid, setSolid] = useState(false)
  useEffect(() => {
    const on = () => setSolid(window.scrollY > window.innerHeight * 0.5)
    on(); window.addEventListener('scroll', on, { passive: true }); return () => window.removeEventListener('scroll', on)
  }, [])
  return (
    <header className={`hs-nav${solid ? ' is-solid' : ''}`}>
      <a href="#top" className="hs-brand" onClick={e => { e.preventDefault(); window.scrollTo({ top: 0, behavior: 'smooth' }) }}>
        <img src="/logo.svg" alt="" /><span>NammaHakku</span>
      </a>
      <div className="hs-nav-r">
        <div className="hs-lang" role="group" aria-label="Language">
          {LANGS.map(l => (
            <button key={l.code} type="button" lang={l.code} aria-pressed={lang === l.code} onClick={() => setLang(l.code)}>{l.label}</button>
          ))}
        </div>
        <Link to="/settings" className="hs-nav-icon" aria-label={tr('settings')}>
          <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round"><path d="M12 9a3 3 0 1 0 0 6 3 3 0 0 0 0-6zM12 2v3M12 19v3M2 12h3M19 12h3M4.9 4.9l2.1 2.1M17 17l2.1 2.1M4.9 19.1L7 17M17 7l2.1-2.1" /></svg>
        </Link>
      </div>
    </header>
  )
}

// Phone (< 768px) gets a one-screen landing; ?view=phone|laptop forces one. Laptop story below is unchanged.
const PHONE_MAX = 768
const narrow = () => (typeof window !== 'undefined' ? window.innerWidth < PHONE_MAX : false)

export default function Home() {
  const [params] = useSearchParams()
  const [isNarrow, setNarrow] = useState(narrow)
  useEffect(() => {
    const on = () => setNarrow(narrow())
    window.addEventListener('resize', on)
    return () => window.removeEventListener('resize', on)
  }, [])
  const forced = params.get('view')
  const phone = forced === 'phone' ? true : forced === 'laptop' ? false : isNarrow
  return phone ? <PhoneHome /> : <HomeStory />
}

function HomeStory() {
  const [state, actions] = useStore()
  const tr = useT()
  const reduced = useReducedMotion()
  const root = useRef(null)
  const active = actions.activeProfile()
  const done = !!(active?.qc_done || active?.answered?.qc_done)
  useHomeMotion(root, [reduced])

  return (
    <div ref={root} className="nh-home full-bleed" lang={state.lang}>
      <TopNav lang={state.lang} setLang={actions.setLang} tr={tr} />
      <StoryScene tr={tr} lang={state.lang} reduced={reduced} primary={done} />
      <Sections tr={tr} primary={done} />
    </div>
  )
}

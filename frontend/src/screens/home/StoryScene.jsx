// Owner: A-Story. Sticky scroll scene (MRE SceneHero pattern): tall track + sticky stage, p drives chapters + canvas.
import { useEffect, useRef } from 'react'
import { Link } from 'react-router-dom'
import { createStory } from './storyCanvas.js'

const smoother = x => { const t = Math.min(1, Math.max(0, x)); return t * t * t * (t * (t * 6 - 15) + 10) }
const band = (p, a, b, f = 0.035) => Math.min(smoother((p - a + f) / f), 1 - smoother((p - b) / f))

/** "One *letter* she…" → One <em>letter</em> she… */
export function Em({ text }) {
  return String(text).split('*').map((part, i) => (i % 2 ? <em key={i}>{part}</em> : <span key={i}>{part}</span>))
}

const STORY = [
  { n: '01', t: 'hs_ch1_t', b: 'hs_ch1_b', at: [0, 0.17] },
  { n: '02', t: 'hs_ch2_t', b: 'hs_ch2_b', src: 'hs_ch2_src', at: [0.22, 0.4] },
  { n: '03', t: 'hs_ch3_t', b: 'hs_ch3_b', at: [0.45, 0.62] },
  { n: '04', t: 'hs_ch4_t', b: 'hs_ch4_b', at: [0.67, 0.82] },
]

export default function StoryScene({ tr, lang, reduced, primary }) {
  const track = useRef(null), canvas = useRef(null), stage = useRef(null)
  const chapters = useRef([]), ticks = useRef([])
  const hero = useRef(null), intro = useRef(null), nudge = useRef(null)
  const story = useRef(null), prog = useRef(null)

  // canvas labels follow the language
  useEffect(() => {
    story.current?.setLabels({
      years: tr('hs_vis_years'), services: tr('hs_vis_services'), noelig: tr('hs_vis_noelig'), owed: tr('hs_vis_owed'),
      c1: tr('hs_vis_c1'), c2: tr('hs_vis_c2'), c3: tr('hs_vis_c3'), c4: tr('hs_vis_c4'),
    })
  }, [lang, tr])

  useEffect(() => {
    if (reduced) return
    let raf = 0
    const s = createStory(canvas.current, stage.current)
    story.current = s
    s.setLabels({
      years: tr('hs_vis_years'), services: tr('hs_vis_services'), noelig: tr('hs_vis_noelig'), owed: tr('hs_vis_owed'),
      c1: tr('hs_vis_c1'), c2: tr('hs_vis_c2'), c3: tr('hs_vis_c3'), c4: tr('hs_vis_c4'),
    })
    const update = () => {
      raf = 0
      const t = track.current; if (!t) return
      const span = t.offsetHeight - window.innerHeight
      const p = Math.min(1, Math.max(0, -t.getBoundingClientRect().top / Math.max(1, span)))
      s.setProgress(p)
      STORY.forEach((c, i) => {
        const el = chapters.current[i]; if (!el) return
        const o = i === 0 ? Math.min(1, 1 - smoother((p - c.at[1]) / 0.035)) : band(p, c.at[0], c.at[1])
        el.style.opacity = String(o); el.style.transform = `translateY(${(1 - o) * 28}px)`
        el.style.visibility = o < 0.01 ? 'hidden' : 'visible'
        const tk = ticks.current[i]; if (tk) tk.style.transform = `scaleY(${Math.min(1, Math.max(0, (p - c.at[0]) / (c.at[1] - c.at[0])))})`
      })
      const h = smoother((p - 0.86) / 0.07)
      if (hero.current) {
        hero.current.style.opacity = String(h); hero.current.style.transform = `translateY(${(1 - h) * 30}px)`
        hero.current.style.pointerEvents = h > 0.5 ? 'auto' : 'none'; hero.current.style.visibility = h < 0.01 ? 'hidden' : 'visible'
      }
      if (intro.current) intro.current.style.opacity = String(1 - smoother(p / 0.06))
      if (nudge.current) nudge.current.style.opacity = String(1 - smoother((p - 0.8) / 0.05))
      if (prog.current) prog.current.style.opacity = String(1 - smoother((p - 0.84) / 0.05))
    }
    const onScroll = () => { if (!raf) raf = requestAnimationFrame(update) }
    const onResize = () => { s.resize(); update() }
    const onMove = e => s.setPointer((e.clientX / window.innerWidth) * 2 - 1, (e.clientY / window.innerHeight) * 2 - 1)
    window.addEventListener('scroll', onScroll, { passive: true })
    window.addEventListener('resize', onResize)
    const fine = window.matchMedia('(hover: hover) and (pointer: fine)').matches
    if (fine) window.addEventListener('pointermove', onMove, { passive: true })
    update()
    document.fonts?.ready?.then(() => s.resize())
    return () => {
      cancelAnimationFrame(raf); s.dispose(); story.current = null
      window.removeEventListener('scroll', onScroll); window.removeEventListener('resize', onResize); window.removeEventListener('pointermove', onMove)
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [reduced])

  const heroCta = primary
    ? <Link to="/results" className="hs-pill hs-pill-solid">{tr('hs_cta_results')} <span aria-hidden="true">→</span></Link>
    : <Link to="/check" className="hs-pill hs-pill-solid">{tr('hs_cta_check')} <span aria-hidden="true">→</span></Link>

  return (
    <div ref={track} className={`hs-track${reduced ? ' is-static' : ''}`} id="top">
      <div ref={stage} className="hs-stage">
        {!reduced && <canvas ref={canvas} className="hs-canvas" role="img"
          aria-label="A government letter nobody could read, 37 years of waiting, 1,624 services, and one profile that finds what you are owed" />}
        <div className="hs-vignette" aria-hidden="true" />
        <div className="hs-grain" aria-hidden="true" />

        <div ref={intro} className="hs-intro">
          <div className="hs-label hs-label-accent">NammaHakku · <span lang="kn">ನಮ್ಮ ಹಕ್ಕು</span></div>
          <div className="hs-label hs-label-dim">{tr('hs_intro')}</div>
        </div>

        <div className="hs-chapters">
          {STORY.map((c, i) => (
            <div key={c.n} ref={el => { chapters.current[i] = el }} className="hs-chapter"
              style={i === 0 || reduced ? { opacity: 1, transform: 'none' } : { opacity: 0, visibility: 'hidden' }}>
              <div className="hs-num">{c.n} <span>/ 04</span></div>
              <h2><Em text={tr(c.t)} /></h2>
              <p>{tr(c.b)}</p>
              {c.src && <div className="hs-src">{tr(c.src)}</div>}
            </div>
          ))}
        </div>

        <div ref={prog} className="hs-progress" aria-hidden="true">
          {STORY.map((c, i) => <i key={c.n}><b ref={el => { ticks.current[i] = el }} /></i>)}
        </div>

        <div ref={hero} className="hs-hero" style={reduced ? undefined : { opacity: 0, visibility: 'hidden' }}>
          <div className="hs-hero-shade" aria-hidden="true" />
          <img src="/logo.svg" alt="" className="hs-hero-logo" />
          <h1 className="hs-hero-title"><Em text={tr('hs_hero_t')} /></h1>
          <p className="hs-hero-sub">{tr('hs_hero_sub')}</p>
          <div className="hs-hero-ctas">
            {heroCta}
            <Link to="/letter" className="hs-pill hs-pill-ghost">{tr('hs_cta_letter')}</Link>
          </div>
          <div className="hs-hero-foot hs-hero-foot-l"><div>{tr('hs_hero_l1')}</div><div>{tr('hs_hero_l2')}</div></div>
          <div className="hs-hero-foot hs-hero-foot-r"><div>{tr('hs_hero_r1')}</div><div>{tr('hs_hero_r2')}</div></div>
        </div>

        <div ref={nudge} className="hs-nudge" aria-hidden="true">
          <span>{tr('hs_scroll')}</span>
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round"><path d="M12 5v14M5 12l7 7 7-7" /></svg>
        </div>
      </div>
    </div>
  )
}

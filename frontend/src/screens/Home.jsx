// Owner: A3. Home screen.
import { useNavigate } from 'react-router-dom'
import { useStore } from '../lib/store.js'
import { useT, LANGS } from '../i18n/index.js'
import { Button } from '../components/ui.jsx'

const TILES = [
  { to: '/tracker', ico: '📋', key: 'tile_tracker' },
  { to: '/letter', ico: '✉️', key: 'tile_letter' },
  { to: '/family', ico: '👨‍👩‍👧', key: 'tile_family' },
  { to: '/life', ico: '🌱', key: 'tile_life' },
]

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

export default function Home() {
  const nav = useNavigate()
  const tr = useT()
  const [state, actions] = useStore()
  const active = actions.activeProfile()
  const hasAnswers = !!active && Object.keys(active.answered || {}).length > 0
  const hasProfile = hasAnswers || !!active?.name

  const startOver = () => { actions.patch({ activeProfileId: null }); nav(state.privacyAccepted ? '/who' : '/privacy') }

  return (
    <main className="screen" lang={state.lang} style={{ paddingTop: 20 }}>
      <div className="row spread">
        <div className="brand">
          <img src="/logo.svg" alt="" />
          <div>
            <div className="brand-name">NammaHakku</div>
            <div className="brand-kn">ನಮ್ಮ ಹಕ್ಕು</div>
          </div>
        </div>
        <button type="button" className="icon-btn" style={{ background: '#fff', color: 'var(--navy)', boxShadow: 'var(--shadow)', fontSize: '1.3rem' }}
          onClick={() => nav('/settings')} aria-label={tr('settings')}>⚙️</button>
      </div>

      <section className="hero">
        <div className="hero-title kn" lang="kn">ನಿಮಗೆ ಸಿಗಬೇಕಾದ ಸರ್ಕಾರಿ ಸೌಲಭ್ಯಗಳನ್ನು 3 ನಿಮಿಷದಲ್ಲಿ ತಿಳಿಯಿರಿ</div>
        {state.lang !== 'kn' ? <div style={{ fontWeight: 600, fontSize: '1.05rem' }}>{tr('home_headline')}</div> : null}
        <p className="hero-sub">{tr('home_sub')}</p>
        {hasProfile ? (
          <div className="stack">
            <p className="muted">{tr('home_welcome_back')}{active?.name ? `, ${active.name}` : ''} · {tr('home_continue_hint')}</p>
            <Button big onClick={() => nav(hasAnswers ? '/results' : '/confirm')}>{tr('continue')} →</Button>
            <Button variant="secondary" onClick={startOver}>{tr('start_over')}</Button>
          </div>
        ) : (
          <Button big onClick={() => nav(state.privacyAccepted ? '/who' : '/privacy')}>{tr('start')} →</Button>
        )}
      </section>

      <LangToggle />

      <div className="section-title">{tr('more_help')}</div>
      <div className="tiles">
        <button type="button" className="tile wide alert" onClick={() => nav('/rti')}>
          <span className="tile-ico">📢</span>
          <span className="stack" style={{ gap: 2 }}>
            <span>{tr('tile_rti')}</span>
            <span className="muted" style={{ fontWeight: 400, fontSize: '.85rem' }}>{tr('tile_rti_sub')}</span>
          </span>
        </button>
        {TILES.map(x => (
          <button key={x.to} type="button" className="tile" onClick={() => nav(x.to)}>
            <span className="tile-ico">{x.ico}</span><span>{tr(x.key)}</span>
          </button>
        ))}
        <button type="button" className="tile wide" onClick={() => nav('/settings')}>
          <span className="tile-ico">🔒</span><span>{tr('tile_settings')}</span>
        </button>
      </div>
      <p className="muted center" style={{ marginTop: 4 }}>{tr('tagline')}</p>
    </main>
  )
}

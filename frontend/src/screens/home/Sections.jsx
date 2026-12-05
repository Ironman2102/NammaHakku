// Owner: A-Story. Numbered MRE-style sections below the scroll scene.
import { Link } from 'react-router-dom'
import { Em } from './StoryScene.jsx'

const I = {
  match: 'M4 7h10M4 12h7M4 17h5M15 14l3 3 4-6',
  why: 'M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18zM9.5 9.5a2.5 2.5 0 1 1 3.5 2.3c-.6.3-1 .9-1 1.6V14M12 17.5v.01',
  rupee: 'M7 4h10M7 9h10M9 4c4 0 6 1.5 6 5s-3 5-6 5H7l8 7',
  doc: 'M6 3h8l4 4v14H6zM14 3v4h4M9 12h6M9 16h4',
  mic: 'M12 3a3 3 0 0 0-3 3v6a3 3 0 0 0 6 0V6a3 3 0 0 0-3-3zM5 11a7 7 0 0 0 14 0M12 18v3',
  letter: 'M3 6h18v12H3zM3 7l9 6 9-6',
  list: 'M8 6h12M8 12h12M8 18h12M4 6h.01M4 12h.01M4 18h.01',
  life: 'M12 21V11M12 11c0-4 3-7 7-7 0 4-3 7-7 7zM12 14c0-3-2.5-5.5-6-5.5 0 3 2.5 5.5 6 5.5z',
  family: 'M8 11a3 3 0 1 0 0-6 3 3 0 0 0 0 6zM17 12a2.5 2.5 0 1 0 0-5 2.5 2.5 0 0 0 0 5zM2 20c0-3.3 2.7-6 6-6s6 2.7 6 6M14 20c0-2.6 1.4-5 3-5s4 1.6 4 5',
  laptop: 'M4 5h16v11H4zM2 19h20',
  mask: 'M4 6h16v12H4zM7 10h4M7 14h10M14 10h3',
  lock: 'M6 11h12v10H6zM8 11V7a4 4 0 0 1 8 0v4M12 15v2',
  rti: 'M4 12l14-7v14L4 12zM8 13l1 6h3l-1-5',
  gear: 'M12 9a3 3 0 1 0 0 6 3 3 0 0 0 0-6zM12 2v3M12 19v3M2 12h3M19 12h3M4.9 4.9l2.1 2.1M17 17l2.1 2.1M4.9 19.1L7 17M17 7l2.1-2.1',
}
export const Icon = ({ d, size = 22 }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d={d} /></svg>
)

function Shell({ id, n, kicker, title, lead, children, className = '' }) {
  return (
    <section id={id} className={`hs-sec ${className}`}>
      <div className="hs-wrap">
        <div className="hs-sec-head">
          <div className="hs-sec-k">
            <div className="hs-label"><span className="hs-acc">{n}/</span> {kicker}</div>
            <div className="hs-rule" data-rule />
          </div>
          <div className="hs-sec-t">
            <h2 data-reveal><Em text={title} /></h2>
            {lead && <p className="hs-lead" data-reveal>{lead}</p>}
          </div>
        </div>
        <div className="hs-sec-body">{children}</div>
      </div>
    </section>
  )
}

const FEATS = [['match', 1], ['why', 2], ['rupee', 3], ['doc', 4], ['mic', 5], ['letter', 6], ['list', 7], ['life', 8], ['family', 9]]
const TILES = [
  { to: '/rti', ico: 'rti', k: 'hs_t_rti', hot: true },
  { to: '/letter', ico: 'letter', k: 'hs_t_letter' },
  { to: '/tracker', ico: 'list', k: 'hs_t_tracker' },
  { to: '/family', ico: 'family', k: 'hs_t_family' },
  { to: '/life', ico: 'life', k: 'hs_t_life' },
  { to: '/settings', ico: 'gear', k: 'hs_t_settings' },
]

export default function Sections({ tr, primary }) {
  const cta = primary
    ? <Link to="/results" className="hs-pill hs-pill-dark">{tr('hs_cta_results')} <span aria-hidden="true">→</span></Link>
    : <Link to="/check" className="hs-pill hs-pill-dark">{tr('hs_cta_check')} <span aria-hidden="true">→</span></Link>
  return (
    <>
      <Shell id="how" n="01" kicker={tr('hs_how_k')} title={tr('hs_how_t')} lead={tr('hs_how_l')}>
        <ol className="hs-steps" data-stagger>
          {[1, 2, 3, 4].map(i => (
            <li key={i} className={`hs-step${i === 2 ? ' is-money' : ''}`}>
              <div className="hs-step-n">0{i}</div>
              <h3>{tr(`hs_how_${i}t`)}</h3>
              <p>{tr(`hs_how_${i}b`)}</p>
            </li>
          ))}
        </ol>
      </Shell>

      <Shell id="what" n="02" kicker={tr('hs_feat_k')} title={tr('hs_feat_t')}>
        <div className="hs-feats" data-stagger>
          {FEATS.map(([ico, i]) => (
            <div key={i} className="hs-card hs-feat">
              <div className="hs-feat-top"><span className="hs-feat-ico"><Icon d={I[ico]} /></span><span className="hs-feat-n">F/{String(i).padStart(2, '0')}</span></div>
              <h3>{tr(`hs_f${i}t`)}</h3>
              <p>{tr(`hs_f${i}b`)}</p>
            </div>
          ))}
        </div>
      </Shell>

      <Shell id="privacy" n="03" kicker={tr('hs_priv_k')} title={tr('hs_priv_t')} lead={tr('hs_priv_l')} className="hs-light">
        <div className="hs-priv" data-stagger>
          {[['laptop', 1], ['mask', 2], ['lock', 3]].map(([ico, i]) => (
            <div key={i} className="hs-priv-item">
              <span className="hs-priv-ico"><Icon d={I[ico]} size={26} /></span>
              <h3>{tr(`hs_p${i}t`)}</h3>
              <p>{tr(`hs_p${i}b`)}</p>
            </div>
          ))}
        </div>
        <div className="hs-aadhaar" data-reveal aria-hidden="true">
          <span>XXXX</span><span>XXXX</span><span className="hs-acc">4821</span>
        </div>
      </Shell>

      <Shell id="more" n="04" kicker={tr('hs_tiles_k')} title={tr('hs_tiles_t')}>
        <div className="hs-tiles" data-stagger>
          {TILES.map(x => (
            <Link key={x.to} to={x.to} className={`hs-card hs-tile${x.hot ? ' is-hot' : ''}`}>
              <span className="hs-tile-ico"><Icon d={I[x.ico]} /></span>
              <span className="hs-tile-txt"><b>{tr(x.k)}</b><small>{tr(x.k + '_b')}</small></span>
              <span className="hs-tile-go" aria-hidden="true">↗</span>
            </Link>
          ))}
        </div>
      </Shell>

      <section className="hs-close">
        <div className="hs-wrap hs-close-in" data-reveal>
          <h2><Em text={tr('hs_close_t')} /></h2>
          <p>{tr('hs_close_b')}</p>
          {cta}
        </div>
      </section>

      <footer className="hs-foot">
        <div className="hs-wrap hs-foot-in">
          <div className="hs-foot-brand"><img src="/logo.svg" alt="" /><div><b>NammaHakku</b><span lang="kn">ನಮ್ಮ ಹಕ್ಕು · {tr('tagline')}</span></div></div>
          <div className="hs-foot-meta">
            <div>{tr('hs_team')}</div>
            <div className="hs-swatches"><i className="sw-a" /><i className="sw-g" /><i className="sw-n" /><i className="sw-k" /> <span>{tr('hs_palette')}</span></div>
          </div>
        </div>
      </footer>
    </>
  )
}

// Owner: A-PCShell. Desktop app shell for every PC screen (CONTRACT_V4_PC.md).
// <PCLayout title subtitle? actions? aside? wide? back?>{children}</PCLayout>
//   title    – big display title (string or node)
//   subtitle – one line under the title
//   actions  – node(s) on the right of the title row (buttons)
//   aside    – right column (≈360px, sticky) for summaries / panels
//   wide     – drop the 1280px content cap (maps, tables)
//   back     – true → history back; string → that path; shows a ← button before the breadcrumb
import { useEffect, useState } from 'react'
import { NavLink, Link, useLocation, useNavigate } from 'react-router-dom'
import { useStore } from '../../lib/store.js'
import { LANGS } from '../../i18n/index.js'
import './pc.css'

const P = { fill: 'none', stroke: 'currentColor', strokeWidth: 1.8, strokeLinecap: 'round', strokeLinejoin: 'round' }
const ICONS = {
  home: <path d="M3 11l9-7 9 7M5 10v10h5v-6h4v6h5V10" />,
  check: <><circle cx="12" cy="12" r="9" /><path d="M8 12.5l2.8 2.8L16.5 9" /></>,
  money: <><rect x="3" y="6" width="18" height="12" rx="2" /><circle cx="12" cy="12" r="2.6" /><path d="M6.5 9.5v.01M17.5 14.5v.01" /></>,
  docs: <><path d="M7 3h7l5 5v13H7z" /><path d="M14 3v5h5M10 13h6M10 17h6" /></>,
  map: <><circle cx="6" cy="6" r="2.4" /><circle cx="18" cy="8" r="2.4" /><circle cx="9" cy="18" r="2.4" /><path d="M8.2 7.2l1 8.4M8.3 5.6l7.4 1.8M16.5 10l-5.7 6.4" /></>,
  apps: <><rect x="4" y="4" width="16" height="16" rx="3" /><path d="M8 9h8M8 13h8M8 17h5" /></>,
  rti: <><path d="M4 20l4-1L19 8l-3-3L5 16z" /><path d="M14 7l3 3" /></>,
  letter: <><rect x="3" y="5" width="18" height="14" rx="2" /><path d="M3 7l9 6 9-6" /></>,
  family: <><circle cx="9" cy="8" r="3" /><circle cx="17" cy="9" r="2.3" /><path d="M3 20c0-3.3 2.7-6 6-6s6 2.7 6 6M15 14.2c3 0 5.5 2.4 5.5 5.6" /></>,
  life: <><path d="M20 12a8 8 0 1 1-2.4-5.7" /><path d="M20 4v5h-5" /></>,
  settings: <><circle cx="12" cy="12" r="3" /><path d="M19.4 15a1.7 1.7 0 0 0 .3 1.8l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.7 1.7 0 0 0-1.8-.3 1.7 1.7 0 0 0-1 1.5V21a2 2 0 1 1-4 0v-.1a1.7 1.7 0 0 0-1.1-1.5 1.7 1.7 0 0 0-1.8.3l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1a1.7 1.7 0 0 0 .3-1.8 1.7 1.7 0 0 0-1.5-1H3a2 2 0 1 1 0-4h.1a1.7 1.7 0 0 0 1.5-1.1 1.7 1.7 0 0 0-.3-1.8l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1a1.7 1.7 0 0 0 1.8.3H9a1.7 1.7 0 0 0 1-1.5V3a2 2 0 1 1 4 0v.1a1.7 1.7 0 0 0 1 1.5 1.7 1.7 0 0 0 1.8-.3l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.7 1.7 0 0 0-.3 1.8V9a1.7 1.7 0 0 0 1.5 1H21a2 2 0 1 1 0 4h-.1a1.7 1.7 0 0 0-1.5 1z" /></>,
  back: <path d="M15 18l-6-6 6-6" />,
  collapse: <path d="M15 6l-6 6 6 6M20 4v16" />,
  user: <><circle cx="12" cy="8" r="4" /><path d="M4 21c0-4.4 3.6-8 8-8s8 3.6 8 8" /></>,
}
export const PCIcon = ({ name, size = 20 }) => <svg viewBox="0 0 24 24" width={size} height={size} aria-hidden="true" {...P}>{ICONS[name]}</svg>

const L = {
  en: { home: 'Home', check: "Check what I'm owed", results: 'My benefits', wallet: 'Documents', map: 'Document map', tracker: 'Applications', rti: 'Pension stopped? (RTI)', letter: 'Explain a letter', family: 'Family', life: 'Life changes', settings: 'Settings', g1: 'Get', g2: 'Act', g3: 'You', back: 'Back', profile: 'Profile', noProfile: 'No profile yet', collapse: 'Collapse menu' },
  kn: { home: 'ಮುಖಪುಟ', check: 'ನನಗೆ ಏನು ಸಿಗಬೇಕು', results: 'ನನ್ನ ಸೌಲಭ್ಯಗಳು', wallet: 'ದಾಖಲೆಗಳು', map: 'ದಾಖಲೆ ನಕ್ಷೆ', tracker: 'ಅರ್ಜಿಗಳು', rti: 'ಪಿಂಚಣಿ ನಿಂತಿದೆಯೇ? (RTI)', letter: 'ಪತ್ರ ವಿವರಿಸಿ', family: 'ಕುಟುಂಬ', life: 'ಜೀವನದ ಬದಲಾವಣೆ', settings: 'ಸೆಟ್ಟಿಂಗ್ಸ್', g1: 'ಪಡೆಯಿರಿ', g2: 'ಕ್ರಮ', g3: 'ನೀವು', back: 'ಹಿಂದೆ', profile: 'ಪ್ರೊಫೈಲ್', noProfile: 'ಪ್ರೊಫೈಲ್ ಇಲ್ಲ', collapse: 'ಮೆನು ಮುಚ್ಚಿ' },
  hi: { home: 'होम', check: 'मेरा हक़ जाँचें', results: 'मेरे लाभ', wallet: 'दस्तावेज़', map: 'दस्तावेज़ नक्शा', tracker: 'आवेदन', rti: 'पेंशन रुकी? (RTI)', letter: 'पत्र समझें', family: 'परिवार', life: 'जीवन में बदलाव', settings: 'सेटिंग्स', g1: 'पाएँ', g2: 'कदम', g3: 'आप', back: 'वापस', profile: 'प्रोफ़ाइल', noProfile: 'कोई प्रोफ़ाइल नहीं', collapse: 'मेनू छोटा करें' },
}
const NAV = [
  { g: 'g1', items: [['/', 'home', 'home'], ['/check', 'check', 'check'], ['/results', 'results', 'money'], ['/wallet', 'wallet', 'docs'], ['/map', 'map', 'map']] },
  { g: 'g2', items: [['/tracker', 'tracker', 'apps'], ['/rti', 'rti', 'rti'], ['/letter', 'letter', 'letter']] },
  { g: 'g3', items: [['/family', 'family', 'family'], ['/life', 'life', 'life'], ['/settings', 'settings', 'settings']] },
]
// extra routes → which nav item to highlight / name in the breadcrumb
const ALIAS = [['/apply', 'results'], ['/login-guide', 'results'], ['/confirm', 'wallet'], ['/who', 'wallet'], ['/privacy', 'home'], ['/questions', 'check'], ['/rti', 'rti']]
const SHORT = { kn: 'ಕ', en: 'EN', hi: 'हि' }
const CKEY = 'nammahakku.pcnav'

function activeKey(path) {
  for (const { items } of NAV) for (const [to, k] of items) if (to === path || (to !== '/' && path.startsWith(to + '/'))) return k
  for (const [pre, k] of ALIAS) if (path.startsWith(pre)) return k
  return null
}

export default function PCLayout({ title, subtitle, actions, aside, wide, back, children }) {
  const [state, act] = useStore()
  const lang = state.lang || 'kn'
  const l = L[lang] || L.en
  const { pathname } = useLocation()
  const nav = useNavigate()
  const [collapsed, setCollapsed] = useState(() => { try { return localStorage.getItem(CKEY) === '1' } catch { return false } })
  useEffect(() => { try { localStorage.setItem(CKEY, collapsed ? '1' : '0') } catch { /* */ } }, [collapsed])
  useEffect(() => { window.scrollTo(0, 0) }, [pathname])
  const key = activeKey(pathname)
  const me = state.profiles.find(p => p.id === state.activeProfileId) || state.profiles[0]
  const goBack = () => (typeof back === 'string' ? nav(back) : window.history.length > 1 ? nav(-1) : nav('/'))

  return (
    <div className={`full-bleed pcl${collapsed ? ' is-collapsed' : ''}`} lang={lang}>
      <aside className="pcl-side no-print" aria-label="Main menu">
        <div className="pcl-brand">
          <Link to="/" className="pcl-logo" aria-label="NammaHakku home"><img src="/logo.svg" alt="" width="34" height="34" /></Link>
          <div className="pcl-word"><span>Namma<b>Hakku</b></span><small className="kn">ನಮ್ಮ ಹಕ್ಕು</small></div>
          <button type="button" className="pcl-collapse" onClick={() => setCollapsed(c => !c)} aria-label={l.collapse} title={l.collapse}><PCIcon name="collapse" size={18} /></button>
        </div>
        <nav className="pcl-nav">
          {NAV.map(({ g, items }) => (
            <div key={g} className="pcl-group">
              <div className="pcl-glabel">{l[g]}</div>
              {items.map(([to, k, ico]) => (
                <NavLink key={to} to={to} end={to === '/'} title={l[k]} className={() => `pcl-link${key === k ? ' on' : ''}`} aria-current={key === k ? 'page' : undefined}>
                  <PCIcon name={ico} /><span>{l[k]}</span>
                </NavLink>
              ))}
            </div>
          ))}
        </nav>
        <div className="pcl-foot">
          <div className="pcl-langs" role="group" aria-label="Language">
            {LANGS.map(x => (
              <button key={x.code} type="button" lang={x.code} className={lang === x.code ? 'on' : ''} aria-pressed={lang === x.code} onClick={() => act.setLang(x.code)} title={x.label}>
                <span className="full">{x.label}</span><span className="short">{SHORT[x.code]}</span>
              </button>
            ))}
          </div>
          <Link to="/settings" className="pcl-me" title={l.profile}>
            <span className="pcl-avatar">{me?.name ? me.name.trim()[0].toUpperCase() : <PCIcon name="user" size={18} />}</span>
            <span className="pcl-me-txt"><small>{l.profile}</small><b>{me?.name || l.noProfile}</b></span>
          </Link>
          <div className="pcl-credit" lang="en" title="Colours: Sanzo Wada, A Dictionary of Color Combinations, No. 271">
            <span className="sw" aria-hidden="true"><i /><i /><i /><i /></span><span className="txt">Sanzo Wada <em>No. 271</em></span>
          </div>
        </div>
      </aside>

      <div className="pcl-main">
        <header className="pcl-top no-print">
          <div className="pcl-crumbs">
            {back ? <button type="button" className="pcl-back" onClick={goBack} aria-label={l.back}><PCIcon name="back" size={18} /><span>{l.back}</span></button> : null}
            <Link to="/">NammaHakku</Link>
            {key && key !== 'home' ? <><span className="sep">/</span><span className="cur">{l[key]}</span></> : null}
          </div>
          <div className="pcl-top-right">
            <span className="pcl-private" lang="en"><i />On-device · private</span>
          </div>
        </header>

        <div className={`pcl-body${wide ? ' is-wide' : ''}`}>
          <div className="pcl-head">
            <div className="pcl-titles">
              <h1 className="pcl-title">{title}</h1>
              {subtitle ? <p className="pcl-sub">{subtitle}</p> : null}
            </div>
            {actions ? <div className="pcl-actions">{actions}</div> : null}
          </div>
          <div className={`pcl-content${aside ? ' has-aside' : ''}`}>
            <main className="pcl-primary">{children}</main>
            {aside ? <aside className="pcl-aside"><div className="pc-sticky">{aside}</div></aside> : null}
          </div>
        </div>
      </div>
    </div>
  )
}

// Owner: A3 / A-Theme (v2 restyle). <Layout title back={true} right={node}>{children}</Layout>
import { useNavigate } from 'react-router-dom'
import { useStore } from '../lib/store.js'
import { LANGS } from '../i18n/index.js'

const SHORT = { kn: 'ಕ', en: 'EN', hi: 'हि' }

export default function Layout({ title, back = true, right, children }) {
  const nav = useNavigate()
  const [state, actions] = useStore()
  const cycleLang = () => {
    const i = LANGS.findIndex(l => l.code === state.lang)
    actions.setLang(LANGS[(i + 1) % LANGS.length].code)
  }
  const goBack = () => (window.history.length > 1 ? nav(-1) : nav('/'))
  return (
    <>
      <header className="app-header no-print">
        {back ? (
          <button type="button" className="icon-btn back-btn" onClick={goBack} aria-label="Back">
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round"><path d="M15 18l-6-6 6-6" /></svg>
          </button>
        ) : (
          <button type="button" className="icon-btn" onClick={() => nav('/')} aria-label="Home" style={{ padding: 4 }}>
            <img src="/logo.svg" alt="" width="34" height="34" />
          </button>
        )}
        <h1 lang={state.lang}>{title}</h1>
        <div className="header-right">
          {right}
          <button type="button" className="icon-btn lang-btn" onClick={cycleLang} aria-label="Change language" title="ಕನ್ನಡ / English / हिंदी">
            🌐 {SHORT[state.lang] || 'EN'}
          </button>
        </div>
      </header>
      <main className="screen" lang={state.lang}>
        {children}
        <footer className="palette-credit no-print" lang="en">
          <span className="swatches" aria-hidden="true"><i /><i /><i /><i /></span>
          <span>Colours: Sanzo Wada, <em>A Dictionary of Color Combinations</em>, No. 271</span>
        </footer>
      </main>
    </>
  )
}

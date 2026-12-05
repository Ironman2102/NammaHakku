// Owner: A3. Renders the manager's route table.
import { Suspense, useEffect } from 'react'
import { BrowserRouter, Routes, Route, useLocation } from 'react-router-dom'
import { routes } from './routes.js'
import { Spinner } from './components/ui.jsx'
import { useStore } from './lib/store.js'

function ScrollToTop() {
  const { pathname } = useLocation()
  useEffect(() => { window.scrollTo(0, 0) }, [pathname])
  return null
}

function LangSync() {
  const [state] = useStore()
  useEffect(() => { document.documentElement.lang = state.lang || 'kn' }, [state.lang])
  return null
}

const Fallback = () => <div className="spinner-wrap"><Spinner /></div>

export default function App() {
  return (
    <BrowserRouter>
      <ScrollToTop />
      <LangSync />
      <Suspense fallback={<Fallback />}>
        <Routes>
          {routes.map(({ path, Component }) => <Route key={path} path={path} element={<Component />} />)}
          <Route path="*" element={<NotFound />} />
        </Routes>
      </Suspense>
    </BrowserRouter>
  )
}

function NotFound() {
  return <div className="screen center" style={{ paddingTop: 80 }}><h2>404</h2><a href="/">NammaHakku – ನಮ್ಮ ಹಕ್ಕು</a></div>
}

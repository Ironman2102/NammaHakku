// Owner: A3 (may restyle). Stub renders all routes.
import { Suspense } from 'react'
import { BrowserRouter, Routes, Route } from 'react-router-dom'
import { routes } from './routes.js'
export default function App() {
  return (
    <BrowserRouter>
      <Suspense fallback={<div className="screen">…</div>}>
        <Routes>{routes.map(({ path, Component }) => <Route key={path} path={path} element={<Component />} />)}</Routes>
      </Suspense>
    </BrowserRouter>
  )
}

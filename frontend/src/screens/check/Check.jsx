// Owner: A-Flow. /check – laptop UI on wide screens (≥ 960px), phone UI otherwise. ?view=phone|laptop forces one.
import { lazy, Suspense, useEffect, useState } from 'react'
import { useSearchParams } from 'react-router-dom'

const CheckPhone = lazy(() => import('./CheckPhone.jsx'))
const CheckLaptop = lazy(() => import('./CheckLaptop.jsx'))
const BREAK = 960
const wide = () => (typeof window !== 'undefined' ? window.innerWidth >= BREAK : false)

export default function Check() {
  const [params] = useSearchParams()
  const [isWide, setWide] = useState(wide)
  useEffect(() => {
    const on = () => setWide(wide())
    window.addEventListener('resize', on)
    return () => window.removeEventListener('resize', on)
  }, [])
  const forced = params.get('view')
  const laptop = forced === 'laptop' ? true : forced === 'phone' ? false : isWide
  return (
    <Suspense fallback={<div className="center muted" style={{ padding: 40 }}>…</div>}>
      {laptop ? <CheckLaptop /> : <CheckPhone />}
    </Suspense>
  )
}

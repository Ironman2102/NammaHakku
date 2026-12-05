// Manager-owned. Two separate devices: 'pc' (≥ 960px wide) and 'phone'. `?view=pc|phone` (or laptop) forces one for the session.
import { useEffect, useState } from 'react'
const KEY = 'nammahakku.view'
export function forcedView() {
  try {
    const v = new URLSearchParams(location.search).get('view')
    if (v) { const d = v === 'phone' ? 'phone' : 'pc'; sessionStorage.setItem(KEY, d); return d }
    return sessionStorage.getItem(KEY)
  } catch { return null }
}
export const detectDevice = () => forcedView() || (window.innerWidth >= 960 ? 'pc' : 'phone')
export function useDevice() {
  const [d, setD] = useState(detectDevice)
  useEffect(() => { const on = () => setD(detectDevice()); window.addEventListener('resize', on); return () => window.removeEventListener('resize', on) }, [])
  return d
}

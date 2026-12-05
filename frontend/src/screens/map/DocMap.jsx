// Owner: A-MapUI. /map – every Seva Sindhu service, mapped by the documents you have.
// Laptop: pan/zoom flowchart (MapCanvas). Phone: drill-down narrowing UI (PhoneDrill).
import { useEffect, useMemo, useState, useSyncExternalStore } from 'react'
import { useStore } from '../../lib/store.js'
import { t } from '../../i18n/index.js'
import MapCanvas from './MapCanvas.jsx'
import PhoneDrill from './PhoneDrill.jsx'
import './docmap.css'

// Prefer A-Tree's lib; fall back to the local contract implementation while it does not exist.
const treeMods = import.meta.glob('../../lib/docTree.js')
async function loadTreeLib() {
  const fb = await import('./treeFallback.js')
  const f = treeMods['../../lib/docTree.js']
  if (!f) return fb
  try {
    const m = await f()
    return { buildTree: m.buildTree || fb.buildTree, walletMatch: m.walletMatch || fb.walletMatch, pathTo: m.pathTo || fb.pathTo,
      searchServices: m.searchServices || fb.searchServices, docKeyForWallet: m.docKeyForWallet || fb.docKeyForWallet }
  } catch (e) { console.warn('docTree.js failed, using fallback', e); return fb }
}

async function getJson(url) {
  const r = await fetch(url, { cache: 'no-cache' })
  if (!r.ok) throw new Error(url + ' ' + r.status)
  return r.json() // SPA fallback (index.html) throws here → "preparing"
}

const TOTAL_CATALOGUE = 1624
const SS_URL = 'https://sevaone.karnataka.gov.in/services/'
const isNone = d => d === '__none' || d === '__other'
const norm = s => (s || '').toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim()

const mqPhone = typeof window !== 'undefined' ? window.matchMedia('(max-width: 767px)') : null
function useIsPhone() {
  return useSyncExternalStore(cb => { mqPhone?.addEventListener('change', cb); return () => mqPhone?.removeEventListener('change', cb) },
    () => !!mqPhone?.matches, () => false)
}

export default function DocMap() {
  const [state, actions] = useStore()
  const lang = state.lang || 'kn'
  const isPhone = useIsPhone()
  const [data, setData] = useState(null) // {services, catalog, schemes, lib}
  const [status, setStatus] = useState('loading')

  useEffect(() => {
    let alive = true, timer
    const load = async () => {
      try {
        const [services, catalog, lib] = await Promise.all([getJson('/data/services_docs.json'), getJson('/data/doc_catalog.json'), loadTreeLib()])
        const schemes = await getJson('/data/schemes.json').catch(() => [])
        if (!alive) return
        if (!Array.isArray(services) || !services.length) throw new Error('empty')
        setData({ services, catalog: Array.isArray(catalog) ? catalog : [], schemes: Array.isArray(schemes) ? schemes : [], lib })
        setStatus('ok')
      } catch (e) {
        console.info('[docmap] data not ready', e.message)
        if (alive) { setStatus('preparing'); timer = setTimeout(load, 6000) }
      }
    }
    load()
    return () => { alive = false; clearTimeout(timer) }
  }, [])

  const tr = (key, vars) => {
    let s = t(key, lang)
    if (vars) for (const k in vars) s = s.replaceAll('{' + k + '}', vars[k])
    return s
  }

  const walletTypes = Object.keys(state.docs?.[state.activeProfileId] || {})

  const ctx = useMemo(() => {
    if (!data) return null
    const { services, catalog, schemes, lib } = data
    const byId = new Map(services.map(s => [s.id, s]))
    const cat = new Map(catalog.map(c => [c.key, c]))
    let tree
    try { tree = lib.buildTree(services, catalog, { leafMax: 12, maxDepth: 8 }) } catch (e) { console.error('[docmap] buildTree failed', e); return null }
    const nodeById = new Map(), parentOf = new Map(), desc = new Map()
    const walk = (n, p) => {
      nodeById.set(n.id, n); if (p) parentOf.set(n.id, p.id)
      let ids = n.services ? [...n.services] : []
      for (const c of n.children || []) ids = ids.concat(walk(c, n))
      desc.set(n.id, ids)
      return ids
    }
    walk(tree, null)
    const held = new Set(['aadhaar', ...walletTypes.map(w => lib.docKeyForWallet(w, catalog)).filter(Boolean)])
    const match = lib.walletMatch(services, [...held], { ignore: ['other'] })
    const readySet = new Set(match.ready)
    const readyCount = new Map()
    for (const [id, ids] of desc) readyCount.set(id, ids.reduce((a, s) => a + (readySet.has(s) ? 1 : 0), 0))
    const schemeByName = new Map(schemes.map(s => [norm(s.name), s.id]))
    const docLabel = key => {
      if (isNone(key)) return t('dm_other', lang)
      const c = cat.get(key); return c?.label?.[lang] || c?.label?.en || key.replace(/_/g, ' ')
    }
    const nodeLabel = n => isNone(n.doc) ? t('dm_other', lang) : (n.label?.[lang] || docLabel(n.doc))
    const docIcon = key => isNone(key) ? '◌' : (cat.get(key)?.icon || '📄')
    const howTo = key => { const h = cat.get(key)?.how_to_get; return h?.[lang] || h?.en || '' }
    const pathOf = id => { const out = []; let cur = id; while (cur) { out.unshift(cur); cur = parentOf.get(cur) } return out }
    const onWalletPath = n => (n.path || []).every(d => held.has(d))
    return { services, byId, cat, tree, nodeById, parentOf, desc, held, match, readySet, readyCount, schemeByName, lib,
      isNone, docLabel, nodeLabel, docIcon, howTo, pathOf, onWalletPath, norm, SS_URL }
  }, [data, lang, walletTypes.join('|')]) // eslint-disable-line react-hooks/exhaustive-deps

  const common = { lang, tr, setLang: l => actions.setLang(l) }
  const otherCount = data ? Math.max(0, TOTAL_CATALOGUE - data.services.length) : 895

  if (status !== 'ok' || !ctx) {
    return (
      <div className="full-bleed dm-root dark flat grain">
        <div className="dm-loading">
          <div className="dm-loading-tree" aria-hidden="true"><i /><i /><i /><i /></div>
          <p className="mono-label">{tr('dm_kicker')}</p>
          <p>{status === 'loading' ? tr('dm_loading') : tr('dm_preparing')}</p>
          <a href="/">← {tr('dm_back_home')}</a>
        </div>
      </div>
    )
  }
  return isPhone
    ? <PhoneDrill ctx={ctx} {...common} otherCount={otherCount} />
    : <MapCanvas ctx={ctx} {...common} otherCount={otherCount} />
}

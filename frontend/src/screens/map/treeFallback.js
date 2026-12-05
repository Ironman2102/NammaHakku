// Fallback implementation of the docTree contract API (CONTRACT_V3_DOCMAP.md), used only
// when src/lib/docTree.js (A-Tree) is not present. Same signatures, pure functions.

const lbl = (catalog, key) => {
  if (key === '__none') return { en: 'No further documents', kn: 'ಇನ್ನು ದಾಖಲೆ ಬೇಕಿಲ್ಲ', hi: 'और दस्तावेज़ नहीं' }
  const c = catalog.find(d => d.key === key)
  return c?.label || { en: key, kn: key, hi: key }
}

export function buildTree(services, catalog, { leafMax = 12, maxDepth = 8 } = {}) {
  let n = 0
  const docsOf = s => new Set(['aadhaar', ...(s.docs || [])])
  const make = (list, path, doc, depth) => {
    const node = { id: 'n' + (n++), doc, path, label: lbl(catalog, doc), count: list.length, children: [] }
    if (list.length <= leafMax || depth >= maxDepth) { node.services = list.map(s => s.id); return node }
    let rest = list
    while (rest.length) {
      const freq = new Map()
      for (const s of rest) for (const d of docsOf(s)) if (!path.includes(d)) freq.set(d, (freq.get(d) || 0) + 1)
      let best = null, bc = 0
      for (const [d, c] of freq) if (c > bc) { best = d; bc = c }
      if (!best) { node.children.push({ id: 'n' + (n++), doc: '__none', path, label: lbl(catalog, '__none'), count: rest.length, children: [], services: rest.map(s => s.id) }); break }
      const inD = rest.filter(s => docsOf(s).has(best))
      node.children.push(make(inD, [...path, best], best, depth + 1))
      rest = rest.filter(s => !docsOf(s).has(best))
    }
    if (node.children.length === 1 && node.children[0].doc === '__none') { node.children = []; node.services = list.map(s => s.id) }
    return node
  }
  return make(services, ['aadhaar'], 'aadhaar', 0)
}

export function walletMatch(services, walletDocKeys, opts = {}) {
  const held = new Set(['aadhaar', ...(walletDocKeys || []), ...(opts.ignore || [])])
  const ready = [], oneAway = []; let twoPlus = 0
  for (const s of services) {
    const missing = [...new Set(s.docs || [])].filter(d => !held.has(d))
    if (!missing.length) ready.push(s.id)
    else if (missing.length === 1) oneAway.push({ id: s.id, missing: missing[0] })
    else twoPlus++
  }
  return { ready, oneAway, twoPlus }
}

export function pathTo(tree, serviceId) {
  const walk = (node, acc) => {
    const here = [...acc, node]
    if (node.services?.includes(serviceId)) return here
    for (const c of node.children || []) { const r = walk(c, here); if (r) return r }
    return null
  }
  return walk(tree, []) || []
}

export function searchServices(services, query) {
  const q = (query || '').trim().toLowerCase()
  if (!q) return services
  const words = q.split(/\s+/)
  return services.filter(s => {
    const hay = (s.name + ' ' + s.dept + ' ' + (s.docs || []).join(' ')).toLowerCase()
    return words.every(w => hay.includes(w))
  })
}

const WALLET_MAP = { age_certificate: 'age_proof', ppo: 'ppo' }
export function docKeyForWallet(walletType) { return WALLET_MAP[walletType] || walletType }

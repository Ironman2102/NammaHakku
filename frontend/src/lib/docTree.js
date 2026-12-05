// NammaHakku v3 – document flowchart tree (pure ES module, no deps).
// See CONTRACT_V3_DOCMAP.md (A-Tree section).

export const ROOT_DOC = 'aadhaar'
export const NONE_DOC = '__none'
const NEVER_SPLIT = new Set(['aadhaar', 'other'])

export const NONE_LABEL = {
  en: 'No other document listed',
  kn: 'ಬೇರೆ ದಾಖಲೆ ಪಟ್ಟಿ ಇಲ್ಲ',
  hi: 'कोई अन्य दस्तावेज़ नहीं',
}

const FALLBACK_AADHAAR = { en: 'Aadhaar', kn: 'ಆಧಾರ್', hi: 'आधार' }

function prettyKey(key) {
  const s = String(key).replace(/_/g, ' ')
  return s.charAt(0).toUpperCase() + s.slice(1)
}

/** Build a key -> {label, order} index from the catalog array (or object map). */
function indexCatalog(catalog) {
  const idx = new Map()
  const arr = Array.isArray(catalog) ? catalog : catalog ? Object.values(catalog) : []
  arr.forEach((c, i) => { if (c && c.key) idx.set(c.key, { ...c, _order: i }) })
  return idx
}

function labelFor(key, cat) {
  if (key === NONE_DOC) return { ...NONE_LABEL }
  const c = cat.get(key)
  const fb = key === ROOT_DOC ? FALLBACK_AADHAAR : { en: prettyKey(key), kn: prettyKey(key), hi: prettyKey(key) }
  const l = (c && c.label) || {}
  if (typeof l === 'string') return { en: l, kn: l, hi: l }
  return { en: l.en || fb.en, kn: l.kn || l.en || fb.kn, hi: l.hi || l.en || fb.hi }
}

/**
 * buildTree(services, catalog, {leafMax=12, maxDepth=8})
 * node = { id, doc, path, label:{en,kn,hi}, count, depth, children:[node], services?:[id] (leaves only) }
 * Siblings are disjoint; children counts sum to parent count; each service in exactly one leaf.
 */
export function buildTree(services, catalog, opts = {}) {
  const leafMax = opts.leafMax ?? 12
  const maxDepth = opts.maxDepth ?? 8
  const cat = indexCatalog(catalog)
  const list = Array.isArray(services) ? services : []

  // Pre-compute doc sets once (dedup, drop never-split keys).
  const docSets = list.map((s) => {
    const set = new Set()
    for (const d of s.docs || []) if (d && !NEVER_SPLIT.has(d)) set.add(d)
    return set
  })
  const ids = list.map((s) => s.id)

  const rank = (key) => {
    const c = cat.get(key)
    return c ? c._order : Number.MAX_SAFE_INTEGER
  }
  // a beats b?  higher count, then catalog order, then key.
  // Manager: citizens think in everyday documents (Aadhaar → PAN → ration card …), so business/industrial
  // paperwork is down-weighted when choosing the next branch. Counts and coverage are unchanged.
  const BUSINESS = { previous_certificate: 0.3, project_report: 0.3, business_registration: 0.3, fee_receipt: 0.3,
    police_noc: 0.35, application_form: 0.35, affidavit: 0.45, salary_certificate: 0.6, property_documents: 0.6, id_proof: 0.5 }
  const weight = k => BUSINESS[k] ?? 1
  const better = (ka, na, kb, nb) => {
    const sa = na * weight(ka), sb = nb * weight(kb)
    if (sa !== sb) return sa > sb
    const ra = rank(ka), rb = rank(kb)
    if (ra !== rb) return ra < rb
    return ka < kb
  }

  const makeLeaf = (node, idxs) => {
    node.children = []
    node.services = idxs.map((i) => ids[i])
    return node
  }

  function build(idxs, path, doc, depth) {
    const node = {
      id: path.join('>') + (doc === NONE_DOC ? '>' + NONE_DOC : ''),
      doc,
      path: path.slice(),
      label: labelFor(doc, cat),
      count: idxs.length,
      depth,
      children: [],
    }
    if (doc === NONE_DOC || idxs.length <= leafMax || depth >= maxDepth) return makeLeaf(node, idxs)

    const inPath = new Set(path)
    let remaining = idxs
    const children = []
    while (remaining.length) {
      const counts = new Map()
      for (const i of remaining) for (const d of docSets[i]) if (!inPath.has(d)) counts.set(d, (counts.get(d) || 0) + 1)
      let best = null, bestN = 0
      for (const [k, n] of counts) if (best === null || better(k, n, best, bestN)) { best = k; bestN = n }
      if (best === null) {
        if (!children.length) return makeLeaf(node, idxs) // unsplittable
        children.push(build(remaining, path, NONE_DOC, depth + 1))
        break
      }
      const yes = [], no = []
      for (const i of remaining) (docSets[i].has(best) ? yes : no).push(i)
      children.push(build(yes, [...path, best], best, depth + 1))
      remaining = no
    }
    node.children = children
    return node
  }

  const all = list.map((_, i) => i)
  return build(all, [ROOT_DOC], ROOT_DOC, 0)
}

/** Depth-first list of all nodes. */
export function flatten(tree) {
  const out = []
  const walk = (n) => { out.push(n); for (const c of n.children || []) walk(c) }
  if (tree) walk(tree)
  return out
}

/** { nodes, leaves, depth (max leaf depth), maxLeaf, maxLeafId, avgLeaf, noneLeaves } */
export function stats(tree) {
  const nodes = flatten(tree)
  const leaves = nodes.filter((n) => !n.children || !n.children.length)
  let depth = 0, maxLeaf = 0, maxLeafId = null, sum = 0
  for (const l of leaves) {
    depth = Math.max(depth, l.depth || 0)
    sum += l.count
    if (l.count > maxLeaf) { maxLeaf = l.count; maxLeafId = l.id }
  }
  return {
    nodes: nodes.length,
    leaves: leaves.length,
    depth,
    maxLeaf,
    maxLeafId,
    avgLeaf: leaves.length ? +(sum / leaves.length).toFixed(1) : 0,
    noneLeaves: leaves.filter((l) => l.doc === NONE_DOC).length,
  }
}

/** Find a node by id. */
export function findNode(tree, id) {
  return flatten(tree).find((n) => n.id === id) || null
}

/** Array of nodes from root to the leaf containing serviceId, or [] if absent. */
export function pathTo(tree, serviceId) {
  const stack = []
  const walk = (n) => {
    stack.push(n)
    if (n.services && n.services.includes(serviceId)) return true
    for (const c of n.children || []) if (walk(c)) return true
    stack.pop()
    return false
  }
  return tree && walk(tree) ? stack : []
}

/**
 * walletMatch(services, walletDocKeys, {ignore=[]})
 * aadhaar always counts as held. Docs listed in opts.ignore (e.g. ['other']) are not required.
 * → { ready:[ids], oneAway:[{id, missing}], twoPlus:number }
 */
export function walletMatch(services, walletDocKeys, opts = {}) {
  const held = new Set([ROOT_DOC, ...(walletDocKeys || [])])
  const ignore = new Set(opts.ignore || [])
  const ready = [], oneAway = []
  let twoPlus = 0
  for (const s of services || []) {
    const missing = []
    for (const d of new Set(s.docs || [])) if (!held.has(d) && !ignore.has(d)) missing.push(d)
    if (missing.length === 0) ready.push(s.id)
    else if (missing.length === 1) oneAway.push({ id: s.id, missing: missing[0] })
    else twoPlus++
  }
  return { ready, oneAway, twoPlus }
}

/**
 * searchServices(services, query) – case-insensitive; every token must match name, dept,
 * docs keys or docs_raw. Ranked: name-prefix > name contains > other fields; then name.
 */
export function searchServices(services, query) {
  const list = services || []
  const q = String(query || '').toLowerCase().trim()
  if (!q) return list.slice()
  const tokens = q.split(/\s+/).filter(Boolean)
  const scored = []
  for (const s of list) {
    const name = String(s.name || '').toLowerCase()
    const hay = [name, s.dept, (s.docs || []).join(' ').replace(/_/g, ' '), s.docs_raw, s.id]
      .map((x) => String(x || '').toLowerCase()).join(' \n ')
    if (!tokens.every((t) => hay.includes(t))) continue
    let score = 0
    if (name.startsWith(q)) score += 100
    if (name.includes(q)) score += 50
    for (const t of tokens) if (name.includes(t)) score += 10
    scored.push({ s, score, name })
  }
  scored.sort((a, b) => b.score - a.score || a.name.localeCompare(b.name))
  return scored.map((x) => x.s)
}

const WALLET_MAP = {
  aadhaar: ['aadhaar'],
  ration_card: ['ration_card'],
  voter_id: ['voter_id'],
  bank_passbook: ['bank_passbook'],
  photo: ['photo'],
  income_certificate: ['income_certificate'],
  death_certificate: ['death_certificate'],
  ppo: ['ppo', 'pension_papers', 'ppo_pension_papers'],
  caste_certificate: ['caste_certificate'],
  age_certificate: ['age_proof', 'age_certificate', 'birth_certificate'],
  residence_certificate: ['residence_certificate'],
  address_proof: ['address_proof'],
  disability_certificate: ['disability_certificate'],
  study_certificate: ['study_certificate'],
}

/**
 * docKeyForWallet(walletType, catalog?) → catalog key or null.
 * With a catalog, returns the first candidate key that exists in it.
 */
export function docKeyForWallet(walletType, catalog) {
  if (!walletType) return null
  const cands = WALLET_MAP[walletType] || [walletType]
  if (catalog) {
    const cat = indexCatalog(catalog)
    if (cat.size) return cands.find((k) => cat.has(k)) || null
  }
  return WALLET_MAP[walletType] ? cands[0] : null
}

/** Map an array of wallet doc types (or {type} objects) to unique catalog keys. */
export function walletKeys(walletDocs, catalog) {
  const out = new Set()
  for (const d of walletDocs || []) {
    const k = docKeyForWallet(typeof d === 'string' ? d : d && (d.type || d.docType || d.kind), catalog)
    if (k) out.add(k)
  }
  return [...out]
}

/** ASCII preview of the tree (for tests/debug). */
export function asciiTree(tree, { levels = 3, lang = 'en' } = {}) {
  const lines = [`${tree.label[lang]} (${tree.count})`]
  const walk = (n, prefix, lvl) => {
    if (lvl >= levels) return
    const kids = n.children || []
    kids.forEach((c, i) => {
      const last = i === kids.length - 1
      const tag = c.doc === NONE_DOC ? '' : '+ '
      const leaf = !c.children || !c.children.length ? ' [leaf]' : ''
      lines.push(`${prefix}${last ? '└─ ' : '├─ '}${tag}${c.label[lang]} (${c.count})${leaf}`)
      walk(c, prefix + (last ? '   ' : '│  '), lvl + 1)
    })
  }
  walk(tree, '', 0)
  return lines.join('\n')
}

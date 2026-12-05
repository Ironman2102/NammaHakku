// node frontend/src/lib/docTree.test.mjs [--wait]   (--wait polls up to 5 min for the real data files)
import { readFileSync, existsSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { dirname, join } from 'node:path'
import {
  buildTree, walletMatch, pathTo, searchServices, docKeyForWallet, walletKeys,
  flatten, stats, asciiTree, NONE_DOC,
} from './docTree.js'

const here = dirname(fileURLToPath(import.meta.url))
const dataDir = join(here, '..', '..', 'public', 'data')
const SVC = join(dataDir, 'services_docs.json')
const CAT = join(dataDir, 'doc_catalog.json')

let fails = 0, passes = 0
const ok = (cond, msg) => { if (cond) passes++; else { fails++; console.error('  FAIL:', msg) } }

function checkTree(tree, services, leafMax, maxDepth, name) {
  const seen = new Map()
  const ids = new Set()
  let bad = 0
  for (const n of flatten(tree)) {
    ok(!ids.has(n.id), `${name}: unique id ${n.id}`); ids.add(n.id)
    ok(n.label && n.label.en && n.label.kn && n.label.hi, `${name}: label en/kn/hi on ${n.id}`)
    const kids = n.children || []
    if (kids.length) {
      const sum = kids.reduce((a, c) => a + c.count, 0)
      if (sum !== n.count) { bad++; ok(false, `${name}: children sum ${sum} != ${n.count} at ${n.id}`) }
      ok(!n.services, `${name}: inner node has no services ${n.id}`)
      // siblings disjoint is implied by exactly-once leaf check below
      for (const c of kids) if (c.doc !== NONE_DOC) {
        // every service under "+D" requires D
        const under = flatten(c).flatMap((x) => x.services || [])
        const byId = new Map(services.map((s) => [s.id, s]))
        if (!under.every((id) => (byId.get(id).docs || []).includes(c.doc))) ok(false, `${name}: services under ${c.id} require ${c.doc}`)
      }
    } else {
      ok(Array.isArray(n.services) && n.services.length === n.count, `${name}: leaf services length ${n.id}`)
      for (const id of n.services) seen.set(id, (seen.get(id) || 0) + 1)
      if (n.count > leafMax) {
        // allowed only if unsplittable
        const unsplittable = n.doc === NONE_DOC || n.depth >= maxDepth ||
          n.services.every((id) => {
            const s = services.find((x) => x.id === id)
            return (s.docs || []).every((d) => d === 'aadhaar' || d === 'other' || n.path.includes(d))
          })
        ok(unsplittable, `${name}: oversize leaf ${n.id} (${n.count}) must be unsplittable`)
      }
    }
  }
  ok(tree.count === services.length, `${name}: root count ${tree.count} == ${services.length}`)
  ok(services.every((s) => seen.get(s.id) === 1), `${name}: every service in exactly one leaf`)
  ok(seen.size === services.length, `${name}: no stray ids in leaves`)
  if (!bad) passes++
}

// ---------- synthetic fixture ----------
function synthetic() {
  const keys = ['aadhaar', 'ration_card', 'photo', 'income_certificate', 'caste_certificate', 'bank_passbook', 'voter_id', 'land_records', 'other']
  const catalog = keys.map((k) => ({ key: k, label: { en: k === 'aadhaar' ? 'Aadhaar' : k.replace(/_/g, ' '), kn: 'kn-' + k, hi: 'hi-' + k } }))
  let seed = 42
  const rnd = () => (seed = (seed * 1103515245 + 12345) % 2147483648) / 2147483648
  const services = []
  for (let i = 0; i < 300; i++) {
    const docs = keys.filter((k, j) => k !== 'aadhaar' && rnd() < 0.5 - j * 0.04)
    if (rnd() < 0.6) docs.unshift('aadhaar')
    services.push({ id: 'ss-' + String(i).padStart(4, '0'), name: `Service ${i} ${i % 7 === 0 ? 'Pension' : 'Certificate'}`, dept: i % 2 ? 'Revenue' : 'Food', docs })
  }
  services.push({ id: 'ss-9998', name: 'No docs service', dept: 'X', docs: [] })
  services.push({ id: 'ss-9999', name: 'Only other', dept: 'X', docs: ['other'] })
  return { services, catalog }
}

function runSuite(name, services, catalog) {
  console.log(`\n=== ${name}: ${services.length} services, ${catalog.length} catalog docs ===`)
  for (const [leafMax, maxDepth] of [[12, 8], [5, 8], [12, 3], [1000, 8]]) {
    const t = buildTree(services, catalog, { leafMax, maxDepth })
    checkTree(t, services, leafMax, maxDepth, `${name} leafMax=${leafMax} maxDepth=${maxDepth}`)
  }
  const t0 = performance.now()
  const tree = buildTree(services, catalog)
  const ms = performance.now() - t0
  ok(tree.id === 'aadhaar' && tree.doc === 'aadhaar' && tree.path.join() === 'aadhaar', `${name}: root shape`)
  // determinism
  ok(JSON.stringify(buildTree(services, catalog)) === JSON.stringify(tree), `${name}: deterministic`)
  ok(JSON.stringify(buildTree([...services].reverse(), catalog).children.map((c) => [c.id, c.count])) ===
     JSON.stringify(tree.children.map((c) => [c.id, c.count])), `${name}: child order independent of input order`)
  // children of a node ordered by non-increasing "doc popularity at selection time" -> first child is largest + child
  if (tree.children.length > 1) ok(tree.children[0].count >= tree.children[1].count, `${name}: first branch is the most common doc`)

  // pathTo
  const s = services[Math.floor(services.length / 2)]
  const p = pathTo(tree, s.id)
  ok(p.length >= 1 && p[0] === tree && p[p.length - 1].services.includes(s.id), `${name}: pathTo ends at leaf containing ${s.id}`)
  ok(pathTo(tree, 'nope').length === 0, `${name}: pathTo unknown -> []`)

  // wallet
  const held = ['ration_card', 'photo']
  const w = walletMatch(services, held)
  ok(w.ready.length + w.oneAway.length + w.twoPlus === services.length, `${name}: wallet partitions all services`)
  const H = new Set(['aadhaar', ...held])
  const byId = new Map(services.map((x) => [x.id, x]))
  ok(w.ready.every((id) => byId.get(id).docs.every((d) => H.has(d))), `${name}: ready ⊆ held`)
  ok(w.oneAway.every(({ id, missing }) => { const m = [...new Set(byId.get(id).docs)].filter((d) => !H.has(d)); return m.length === 1 && m[0] === missing }), `${name}: oneAway exactly one missing`)
  const wOnlyAadhaar = walletMatch([{ id: 'a', docs: ['aadhaar'] }, { id: 'b', docs: [] }, { id: 'c', docs: ['aadhaar', 'pan'] }], [])
  ok(wOnlyAadhaar.ready.join() === 'a,b' && wOnlyAadhaar.oneAway[0].missing === 'pan', `${name}: aadhaar always held`)

  // search
  const r = searchServices(services, 'pension')
  ok(r.every((x) => JSON.stringify(x).toLowerCase().includes('pension')), `${name}: search results contain query`)
  ok(searchServices(services, '').length === services.length, `${name}: empty query returns all`)

  console.log(`build: ${ms.toFixed(1)} ms`)
  console.log('stats:', JSON.stringify(stats(tree)))
  console.log(`wallet {aadhaar, ${held.join(', ')}}: ready=${w.ready.length} oneAway=${w.oneAway.length} twoPlus=${w.twoPlus}`)
  console.log('search "pension":', r.length, 'hits; first:', r.slice(0, 3).map((x) => x.name).join(' | '))
  console.log(`pathTo(${s.id}):`, p.map((n) => n.doc).join(' → '))
  console.log(asciiTree(tree, { levels: 3 }))
  return { tree, ms }
}

// docKeyForWallet
ok(docKeyForWallet('age_certificate') === 'age_proof', 'wallet age_certificate -> age_proof')
ok(docKeyForWallet('ppo', [{ key: 'pension_papers' }]) === 'pension_papers', 'wallet ppo resolves via catalog')
ok(docKeyForWallet('ration_card') === 'ration_card', 'wallet ration_card')
ok(docKeyForWallet('unknown_thing') === null, 'wallet unknown -> null')
ok(walletKeys([{ type: 'aadhaar' }, 'photo', { type: 'age_certificate' }]).join() === 'aadhaar,photo,age_proof', 'walletKeys')

const syn = synthetic()
runSuite('synthetic', syn.services, syn.catalog)

// ---------- real data ----------
const wait = process.argv.includes('--wait')
const deadline = Date.now() + 5 * 60 * 1000
while (wait && !(existsSync(SVC) && existsSync(CAT)) && Date.now() < deadline) {
  await new Promise((r) => setTimeout(r, 10000))
}
if (existsSync(SVC) && existsSync(CAT)) {
  const services = JSON.parse(readFileSync(SVC, 'utf8'))
  const catalog = JSON.parse(readFileSync(CAT, 'utf8'))
  const { ms } = runSuite('REAL', services, catalog)
  ok(ms < 50, `REAL: build < 50 ms (got ${ms.toFixed(1)})`)
  const realWallet = walletMatch(services, ['ration_card', 'photo'])
  console.log(`REAL wallet aadhaar+ration_card+photo: ready=${realWallet.ready.length}, oneAway=${realWallet.oneAway.length}, twoPlus=${realWallet.twoPlus}`)
  const missTop = {}
  for (const o of realWallet.oneAway) missTop[o.missing] = (missTop[o.missing] || 0) + 1
  console.log('  most common missing doc:', Object.entries(missTop).sort((a, b) => b[1] - a[1]).slice(0, 5).map(([k, n]) => `${k}:${n}`).join(', '))
} else {
  console.log('\n(real data files not present – skipped; run with --wait to poll)')
}

console.log(`\n${fails ? 'FAILED' : 'OK'}: ${passes} passed, ${fails} failed`)
process.exit(fails ? 1 : 0)

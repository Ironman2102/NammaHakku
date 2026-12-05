// Top-10 + "unlock more with documents" (user request, 5 Dec).
// Results show at most 10 of the most valuable benefits. More appear only after the person says which
// extra documents they have (one page: /more-docs) – then every benefit whose listed documents are all held.

// Documents everyone has or can produce on the spot (Aadhaar doubles as ID / address / age proof).
export const ALWAYS_HELD = ['aadhaar', 'photo', 'id_proof', 'address_proof', 'age_proof', 'application_form',
  'self_declaration', 'affidavit', 'signature', 'fee_receipt']
export const TOP_N = 10

const CAT_W = { pension: 60, welfare: 50, health: 50, housing: 45, food: 45, women_child: 40, insurance: 35, scholarship: 35,
  disability: 35, education: 25, employment: 25, agriculture: 25, loan_subsidy: 15, transport: 15 }
const isBenefit = m => (m.scheme.kind ? m.scheme.kind === 'benefit' : m.scheme.category !== 'certificate')
const key = s => String(s.name || '').toLowerCase().replace(/[^a-z0-9 ]/g, '').split(' ').filter(Boolean).slice(0, 3).join(' ')

/** How valuable / trustworthy a match is for this person (higher = show first). */
export function score(m) {
  const s = m.scheme, b = s.benefit || {}
  return (m.status === 'likely' ? 1000 : 0) + (s.curated ? 300 : 0) + (s.rules_source === 'official' ? 60 : 0)
    + Math.min(400, (b.amount_per_year || 0) / 100) + Math.min(150, (b.amount_one_time || 0) / 1000)
    + (m.met?.length || 0) * 25 + (CAT_W[s.category] || 0) - (s.research ? 10 : 0)
}

/** Benefits ranked best-first, near-duplicate names removed. */
export function rankBenefits(matches) {
  const seen = new Set(), out = []
  for (const m of [...(matches || [])].filter(m => m.status !== 'check' && isBenefit(m)).sort((a, b) => score(b) - score(a))) {
    const k = key(m.scheme); if (seen.has(k)) continue
    seen.add(k); out.push(m)
  }
  return out
}

/** Documents this person holds: wallet photos + "I have it" ticks + the always-held set. */
export function heldDocs(walletDocs, profile) {
  const fromAnswers = []
  if (profile?.ration_card && profile.ration_card !== 'none') fromAnswers.push('ration_card')   // said they have a ration card
  return new Set([...ALWAYS_HELD, ...fromAnswers, ...Object.keys(walletDocs || {}), ...((profile && profile.extra_docs) || [])])
}
// business / renewal paperwork – not suggested to people who don't run a business
const BUSINESS_DOCS = ['project_report', 'business_registration', 'police_noc', 'previous_certificate']

/**
 * { top, unlocked, lockedCount }:
 *  top       – the 10 best benefits (always shown)
 *  unlocked  – further benefits whose documents are all held (only after the documents page was done)
 *  lockedCount – how many more could open with more documents
 */
export function splitResults(matches, held, docsDone) {
  const ranked = rankBenefits(matches)
  const top = ranked.slice(0, TOP_N)
  const rest = ranked.slice(TOP_N).filter(m => (m.scheme.documents || []).length)   // only schemes that say what they need
  const canOpen = m => (m.scheme.documents || []).every(d => held.has(d))
  const unlocked = docsDone ? rest.filter(canOpen) : []
  return { top, unlocked, lockedCount: rest.length - unlocked.length, ranked }
}

/** Which extra documents would open the most schemes → [{ doc, n }] best first. */
export function docSuggestions(matches, held, limit = 14, profile = null) {
  const rest = rankBenefits(matches).slice(TOP_N)
  const count = {}
  for (const m of rest) {
    const missing = (m.scheme.documents || []).filter(d => !held.has(d))
    if (!missing.length || missing.length > 3) continue   // only count schemes 1–3 documents away
    for (const d of missing) count[d] = (count[d] || 0) + 1
  }
  return Object.entries(count).filter(([doc]) => profile?.owns_business === true || !BUSINESS_DOCS.includes(doc))
    .map(([doc, n]) => ({ doc, n })).sort((a, b) => b.n - a.n).slice(0, limit)
}

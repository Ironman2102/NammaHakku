// A2 – Scheme matching engine (pure ES module, no React). See CONTRACT.md "Matching".
import { QUESTIONS, FIELD_ALIASES } from './questions.js'

const MAX_QUESTIONS = 7
const STATUS_ORDER = { likely: 0, possible: 1, check: 2 }

const isUnknown = v => v === null || v === undefined || v === ''

/** Value of a profile field; annual_income is derived from monthly_income * 12 when missing. */
export function fieldValue(profile, field) {
  const p = profile || {}
  if (field === 'annual_income') {
    if (!isUnknown(p.annual_income)) return Number(p.annual_income)
    if (!isUnknown(p.monthly_income)) return Number(p.monthly_income) * 12
    return null
  }
  if (field === 'monthly_income') {
    if (!isUnknown(p.monthly_income)) return Number(p.monthly_income)
    if (!isUnknown(p.annual_income)) return Number(p.annual_income) / 12
    return null
  }
  const v = p[field]
  // Manager fix: a son/daughter who is a student (or ≤25) is assumed unmarried unless stated,
  // so widow/marriage-based schemes don't show as "possible" for children.
  if (field === 'marital_status' && isUnknown(v)) {
    const child = p.relation === 'son' || p.relation === 'daughter'
    const young = !isUnknown(p.age) && Number(p.age) <= 25
    if (child && (p.is_student === true || young)) return 'single'
  }
  return isUnknown(v) ? null : v
}

/** → true (passes) | false (fails) | null (unknown: field not known yet). */
export function evaluateRule(rule, profile) {
  const v = fieldValue(profile, rule.field)
  if (v === null) return null
  const x = rule.value
  switch (rule.op) {
    case 'eq': return v === x
    case 'neq': return v !== x
    case 'in': return Array.isArray(x) ? x.includes(v) : v === x
    case 'gte': return Number(v) >= Number(x)
    case 'lte': return Number(v) <= Number(x)
    case 'gt': return Number(v) > Number(x)
    case 'lt': return Number(v) < Number(x)
    case 'true': return v === true
    case 'false': return v === false
    default: return null
  }
}

/** Evaluate one scheme → { scheme, status:'likely'|'possible'|'check'|'excluded', met, unknown, failed } */
export function evaluateScheme(profile, scheme) {
  const rules = scheme.rules || []
  // v5 catalogue: an entry with rules_source and no rules is open to everyone → likely; old entries without rules → check
  if (!rules.length) {
    // services open to all → likely; a benefit with no checkable rule → possible (confirm at office); old entries → check
    const st = !scheme.rules_source ? 'check' : scheme.kind === 'service' ? 'likely' : 'possible'
    return { scheme, status: st, met: [], unknown: [], failed: [] }
  }
  const met = [], unknown = [], failed = []
  for (const r of rules) {
    const res = evaluateRule(r, profile)
    // the student question is asked about the whole family, so say it that way
    if (res === true) met.push(r.field === 'is_student' && r.op === 'true' ? 'Someone in your family is studying' : r.label_en)
    else if (res === false) failed.push(r.label_en)
    else if (!unknown.includes(r.field)) unknown.push(r.field)
  }
  let status = failed.length ? 'excluded' : unknown.length ? 'possible' : 'likely'
  // v5 honesty: only hand-checked (curated) benefits can be "likely"; catalogue benefits whose rules pass stay "possible"
  if (status === 'likely' && scheme.rules_source && !scheme.curated && scheme.kind === 'benefit') status = 'possible'
  return { scheme, status, met, unknown, failed }
}

const amountOf = m => m?.scheme?.benefit?.amount_per_year || 0

/** Matched schemes (failed ones dropped), sorted likely → possible → check, then amount desc. */
export function matchSchemes(profile, schemes) {
  return (schemes || [])
    .map(s => evaluateScheme(profile, s))
    .filter(m => m.status !== 'excluded')
    .map(({ scheme, status, met, unknown }) => ({ scheme, status, met, unknown }))
    .sort((a, b) => STATUS_ORDER[a.status] - STATUS_ORDER[b.status] || amountOf(b) - amountOf(a))
}

/**
 * ₹ per year from likely + possible matches with a known amount.
 * Pensions: a person can draw only one social-security pension, so only the highest one counts;
 * none count if profile.receiving_pension is true (profile is optional).
 */
export function totalUnclaimed(matches, profile) {
  let pensionMax = 0, other = 0
  for (const m of matches || []) {
    if (m.status !== 'likely') continue   // Manager fix: the ₹ headline counts only "Likely" benefits, never guesses
    // v5: only trusted amounts reach the headline – verified schemes, or official rules that actually check something
    const sc = m.scheme || {}
    if (sc.rules_source && !sc.curated && (sc.rules_source !== 'official' || !(sc.rules || []).length)) continue
    const amt = amountOf(m)
    if (!amt) continue
    if (m.scheme.category === 'pension') {
      if (profile?.receiving_pension === true) continue
      pensionMax = Math.max(pensionMax, amt)
    } else other += amt
  }
  return pensionMax + other
}

/** Document checklist for a scheme against the profile's wallet docs ({ [docType]: {...} }). */
export function missingDocs(scheme, profileDocs) {
  const have = profileDocs || {}
  return (scheme?.documents || []).map(docType => ({ docType, have: !!have[docType] }))
}

const askedField = f => FIELD_ALIASES[f] || f

// Money-first ("doc-free") mode: everything is asked, ties broken by this order.
// Manager: money-first demo order – gender → marital → age unlocks Gruha Lakshmi (₹24,000) by answer 3,
// ration/income/pension unlock the widow pension (~answer 6); army question then opens the special-family-pension path.
export const DOC_FREE_PRIORITY = ['gender', 'marital_status', 'age', 'ration_card', 'monthly_income', 'receiving_pension',
  'ex_serviceman_family', 'is_student', 'disability', 'caste_category', 'occupation', 'is_minority', 'residence']
// Special family pension (armed forces) follow-ups: only relevant for an army-family widow, asked as a chain.
const SFP_CHAIN = ['spouse_died_in_service', 'death_due_to_service', 'family_pension_type']
function relevant(field, profile) {
  if (field === 'pregnant_or_new_mother') {   // only ask women of child-bearing age
    const g = fieldValue(profile, 'gender'), a = fieldValue(profile, 'age')
    if (g === 'male' || (a !== null && (a < 15 || a > 50))) return false
  }
  const i = SFP_CHAIN.indexOf(field)
  if (i < 0) return true
  if (fieldValue(profile, 'marital_status') !== 'widow' || fieldValue(profile, 'ex_serviceman_family') !== true) return false
  if (i >= 1 && profile?.spouse_died_in_service !== true) return false
  if (i >= 2 && profile?.death_due_to_service !== true) return false
  return true
}

/**
 * Next question to ask: the unknown field used by the most still-possible schemes,
 * skipping fields already answered (profile.answered). null when nothing left or the budget is used.
 * opts.docFree – money-first check without documents: age/gender/ration_card are asked too and count
 *   toward the budget (default max 10); ties broken by DOC_FREE_PRIORITY.
 * opts.maxQuestions – override the budget (default 7, or 10 when docFree).
 */
export function nextQuestion(profile, schemes, opts = {}) {
  const answered = profile?.answered || {}
  const docFree = !!opts.docFree
  const max = opts.maxQuestions || (docFree ? 10 : MAX_QUESTIONS)
  // Manager fix: only count fields that are actual questions (OCR-filled fields like name/address don't use up the budget)
  const qFields = new Set(QUESTIONS.map(q => q.field))
  const docFields = docFree ? new Set() : new Set(['age', 'gender', 'ration_card'])   // usually read from documents, not asked
  if (Object.keys(answered).filter(k => answered[k] && qFields.has(k) && !docFields.has(k)).length >= max) return null
  const counts = {}
  for (const s of schemes || []) {
    const m = evaluateScheme(profile, s)
    if (m.status !== 'possible') continue
    for (const f of m.unknown) {
      const q = askedField(f)
      if (answered[q] || answered[f]) continue
      if (!relevant(q, profile)) continue
      counts[q] = (counts[q] || 0) + 1
    }
  }
  const order = docFree
    ? [...DOC_FREE_PRIORITY.map(f => QUESTIONS.find(q => q.field === f)).filter(Boolean),
       ...QUESTIONS.filter(q => !DOC_FREE_PRIORITY.includes(q.field))]
    : QUESTIONS
  if (docFree) {   // money-first: follow the priority order, skipping questions that no longer matter
    for (const q of order) if (counts[q.field] > 0) return q
    return null
  }
  let best = null, bestN = 0
  for (const q of order) { // order breaks ties
    const n = counts[q.field] || 0
    if (n > bestN) { best = q; bestN = n }
  }
  return best
}

const idsOf = list => new Set((list || [])
  .map(x => (typeof x === 'string' ? x : (x.status === 'likely' || x.status === 'possible') ? x.scheme?.id : null))
  .filter(Boolean))

/**
 * Scheme ids that became likely/possible. before/after = matchSchemes() results or arrays of scheme ids
 * (e.g. store.lastMatchIds[profileId]). 'check' (no-rule) schemes never count as unlocked.
 */
export function newlyUnlocked(before, after) {
  const b = idsOf(before)
  return [...idsOf(after)].filter(id => !b.has(id))
}

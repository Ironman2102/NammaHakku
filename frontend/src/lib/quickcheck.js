// Owner: A-Flow. Money-first quick check engine – see CONTRACT_V2.md "The engine".
// const qc = useQuickCheck()  → question flow (tap/voice) + live matching + ₹ totals, persisted in the store.
import { useCallback, useEffect, useMemo, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { useStore, actions, getState } from './store.js'
import { matchSchemes, totalUnclaimed, nextQuestion } from './matching.js'
import { QUESTIONS, questionFor, YES, NO, DONT_KNOW } from './questions.js'
import { api, LANG_CODE } from './api.js'
import { t as tr } from '../i18n/index.js'
import { matchSpoken } from './voiceMatch.js'
import { FUNNEL_QUESTIONS, funnel as funnelOf } from './funnel.js'

export const MAX_STEPS = 10
export const QC_OPTS = { docFree: true, maxQuestions: MAX_STEPS }
export const PHONE_STEPS = 15   // phone funnel: 3 reality-check questions + up to 12 more

/** fmt('Claim ₹{x}', {x: '33,600'}) → 'Claim ₹33,600' */
export function fmt(str, vars) {
  let s = String(str ?? '')
  if (vars) for (const [k, v] of Object.entries(vars)) s = s.split('{' + k + '}').join(String(v))
  return s
}
/** Indian-format rupees: inr(33600) → '₹33,600' */
export const inr = n => '₹' + Math.round(Number(n) || 0).toLocaleString('en-IN')

// ---- schemes: fetched once per page load (module cache)
let schemesCache = null, schemesPromise = null
export function loadSchemes() {
  if (schemesCache) return Promise.resolve(schemesCache)
  if (!schemesPromise) {
    schemesPromise = fetch('/data/schemes.json')
      .then(r => { if (!r.ok) throw new Error('schemes ' + r.status); return r.json() })
      .then(s => (schemesCache = Array.isArray(s) ? s : []))
      .catch(e => { schemesPromise = null; throw e })
  }
  return schemesPromise
}

const Q_FIELDS = QUESTIONS.map(q => q.field)
// funnel question defs (is_student reuses the shared question)
const FUNNEL_QS = FUNNEL_QUESTIONS.map(q => questionFor(q.field)).filter(Boolean)
const qDef = field => FUNNEL_QS.find(q => q.field === field) || questionFor(field)
const benefits = ms => (ms || []).filter(m => m.status === 'likely' || m.status === 'possible')

/** Label for an answer value in a language (null → "Don't know"). */
export function valueLabel(question, value, lang = 'kn') {
  if (value === null || value === undefined || value === '') return DONT_KNOW[lang] || DONT_KNOW.en
  if (value === true) return YES[lang] || YES.en
  if (value === false) return NO[lang] || NO.en
  const opt = question?.options?.find(o => o.value === value)
  if (opt) return opt.label?.[lang] || opt.label?.en || String(value)
  if (typeof value === 'number') return (question?.field === 'monthly_income' ? '₹' : '') + value.toLocaleString('en-IN')
  return String(value)
}

/** ₹ extra a year if every "possible" benefit is confirmed (same one-pension rule as totalUnclaimed). */
export function totalPossibleOf(matches, profile) {
  const all = benefits(matches).map(m => ({ ...m, status: 'likely' }))
  return Math.max(0, totalUnclaimed(all, profile) - totalUnclaimed(matches, profile))
}

/** Ids that became likely/possible (or possible → likely) between two match lists. */
export function addedIds(before, after) {
  const b = Object.fromEntries(benefits(before).map(m => [m.scheme.id, m.status]))
  return benefits(after).filter(m => !b[m.scheme.id] || (b[m.scheme.id] === 'possible' && m.status === 'likely')).map(m => m.scheme.id)
}

// Coerce a value from the extractor into the current question's type.
function coerce(q, raw, fields) {
  let v = raw
  if (q.field === 'monthly_income' && (v === undefined || v === null) && fields?.annual_income != null) v = Number(fields.annual_income) / 12
  if (v === undefined || v === null || v === '') return undefined
  if (q.type === 'number') {
    const n = typeof v === 'number' ? v : Number(String(v).replace(/[^\d.]/g, ''))
    return Number.isFinite(n) && String(v).match(/\d/) ? Math.round(n) : undefined
  }
  if (q.type === 'yesno') {
    if (typeof v === 'boolean') return v
    const s = String(v).toLowerCase().trim()
    if (['yes', 'true', 'y', 'haan', 'ha', '1'].includes(s)) return true
    if (['no', 'false', 'n', 'nahi', '0'].includes(s)) return false
    return undefined
  }
  if (q.type === 'choice') {
    const s = String(v).toLowerCase().trim()
    const o = q.options?.find(o => String(o.value).toLowerCase() === s)
      || q.options?.find(o => Object.values(o.label || {}).some(l => String(l).toLowerCase().includes(s) || s.includes(String(o.value).toLowerCase())))
    return o ? o.value : undefined
  }
  return v
}
// Digits spoken in any script (ASCII, Kannada ೦-೯, Devanagari ०-९) → number, for offline fallback.
function localNumber(text) {
  const norm = String(text || '').replace(/[೦-೯]/g, d => d.charCodeAt(0) - 0x0CE6).replace(/[०-९]/g, d => d.charCodeAt(0) - 0x0966).replace(/,/g, '')
  const m = norm.match(/\d+(\.\d+)?/)
  return m ? Math.round(Number(m[0])) : undefined
}

/** opts.funnel – phone "reality check": 3 funnel questions first + live count of Seva Sindhu services still open. */
export function useQuickCheck(opts = {}) {
  const useFunnel = !!opts.funnel
  const [state] = useStore()
  const nav = useNavigate()
  const lang = state.lang || 'kn'
  const t = useCallback(key => tr(key, lang), [lang])

  const [schemes, setSchemes] = useState(schemesCache)
  const [newlyAdded, setNewlyAdded] = useState([])
  useEffect(() => {
    let on = true
    if (!schemes) loadSchemes().then(s => on && setSchemes(s)).catch(e => console.warn('quickcheck: schemes', e))
    return () => { on = false }
  }, [schemes])

  // ensure an active profile exists
  const profile = state.profiles.find(p => p.id === state.activeProfileId) || null
  useEffect(() => {
    if (profile) return
    // read live state (not render state) so StrictMode / several hook instances never create duplicates
    const live = getState()
    if (live.profiles.some(x => x.id === live.activeProfileId)) return
    const first = live.profiles[0]
    if (first) actions.setActive(first.id)
    else actions.upsertProfile({ relation: 'self' })
  }, [profile, state.profiles])

  const p = profile || { answered: {} }
  const schemesLoaded = !!schemes
  // Manager: the money-first check shows BENEFITS only – certificates (death/income/caste/residence) are documents you need,
  // not money you're owed; they still appear on the Results detail page and in the document gap checker.
  // v5: catalogue entries carry kind 'benefit' | 'service'; old curated entries fall back to category.
  const isBenefit = m => (m.scheme?.kind ? m.scheme.kind === 'benefit' : (m.scheme?.category !== 'certificate' || m.scheme?.id === 'senior-citizen-card'))
  const allMatches = useMemo(() => (schemes ? matchSchemes(p, schemes).filter(m => m.status !== 'check') : []), [p, schemes])
  const matches = useMemo(() => allMatches.filter(isBenefit), [allMatches])
  const servicesOpen = useMemo(() => allMatches.length - matches.length, [allMatches, matches])
  const likely = useMemo(() => matches.filter(m => m.status === 'likely'), [matches])
  const possible = useMemo(() => matches.filter(m => m.status === 'possible'), [matches])
  const totalLikely = useMemo(() => totalUnclaimed(matches, p), [matches, p])
  const totalPossible = useMemo(() => totalPossibleOf(matches, p), [matches, p])

  const nq = useMemo(() => {
    if (!schemes || !profile) return null
    if (useFunnel) {
      const f = FUNNEL_QS.find(q => q && !p.answered?.[q.field])
      if (f) return f
      return nextQuestion(p, schemes, { ...QC_OPTS, maxQuestions: PHONE_STEPS })
    }
    return nextQuestion(p, schemes, QC_OPTS)
  }, [p, schemes, profile, useFunnel])
  // the reality-check meter counts benefit schemes only (certificates/licences are not money)
  const benefitCat = useMemo(() => (schemes || []).filter(s => (s.kind ? s.kind === 'benefit' : s.category !== 'certificate')), [schemes])
  const funnel = useMemo(() => (useFunnel && schemes ? funnelOf(benefitCat, p) : null), [useFunnel, schemes, benefitCat, p])
  const done = !!p.qc_done || (schemesLoaded && !!profile && !nq)
  const question = done ? null : nq
  const questionText = question ? (question.q?.[lang] || question.q?.en || '') : ''

  const order = Array.isArray(p.qc_order) ? p.qc_order : []
  const history = order.map(field => {
    const q = qDef(field) || { field }
    return { field, questionText: q.q?.[lang] || q.q?.en || field, value: p[field] ?? null, valueLabel: valueLabel(q, p[field] ?? null, lang) }
  })
  const maxSteps = useFunnel ? PHONE_STEPS : MAX_STEPS
  const step = Math.min(order.length + 1, maxSteps)

  const answer = useCallback(value => {
    const cur = actions.activeProfile()
    if (!cur || !schemes || !question) return
    const field = question.field
    const v = value === undefined || value === '' ? null : value
    const next = { ...cur, [field]: v, answered: { ...(cur.answered || {}), [field]: true } }
    const before = matchSchemes(cur, schemes), after = matchSchemes(next, schemes)
    setNewlyAdded(addedIds(before, after))
    const patch = { id: cur.id, [field]: v, answered: { [field]: true }, qc_order: [...(cur.qc_order || []).filter(f => f !== field), field] }
    if (field === 'monthly_income') patch.annual_income = null   // re-derive from monthly
    actions.upsertProfile(patch)
  }, [schemes, question])
  const dontKnow = useCallback(() => answer(null), [answer])

  const back = useCallback(() => {
    const cur = actions.activeProfile()
    if (!cur) return
    const ord = [...(cur.qc_order || [])]
    const field = ord.pop()
    if (!field) { if (cur.qc_done) actions.upsertProfile({ id: cur.id, qc_done: false }); return }
    actions.upsertProfile({ id: cur.id, [field]: null, answered: { [field]: false }, qc_order: ord, qc_done: false })
    setNewlyAdded([])
  }, [])

  const finish = useCallback(() => {
    const cur = actions.activeProfile(); if (cur) actions.upsertProfile({ id: cur.id, qc_done: true })
  }, [])
  // persist qc_done when the question flow runs out
  useEffect(() => {
    if (profile && schemesLoaded && !nq && !profile.qc_done) actions.upsertProfile({ id: profile.id, qc_done: true })
  }, [profile, schemesLoaded, nq])

  const reset = useCallback(() => {
    const cur = actions.activeProfile(); if (!cur) return
    const patch = { id: cur.id, qc_order: [], qc_done: false, annual_income: null, answered: {} }
    for (const f of Q_FIELDS) { patch[f] = null; patch.answered[f] = false }
    actions.upsertProfile(patch)
    setNewlyAdded([])
  }, [])

  const voice = useCallback(async (text, l = lang) => {
    const q = question
    if (!q) throw new Error(tr('qc_voice_error', l))
    const spoken = String(text || '').trim()
    if (!spoken) throw new Error(tr('qc_voice_error', l))
    // 1) on-device match first (houdu / illa / yes / no / option words) – instant, offline
    const local = matchSpoken(q, spoken)
    if (local?.dontKnow) return { value: null, dontKnow: true, valueLabel: valueLabel(q, null, l) }
    if (local && local.value !== undefined) return { value: local.value, valueLabel: valueLabel(q, local.value, l) }
    let value
    try {
      const r = await api.extractProfile(spoken, q.field, LANG_CODE[l] || 'kn-IN')
      const fields = r?.fields || {}
      value = coerce(q, fields[q.field], fields)
    } catch (e) {
      if (q.type !== 'number') throw new Error(tr('qc_voice_error', l) + (e?.message ? ` (${e.message})` : ''))
    }
    if (value === undefined && q.type === 'number') value = localNumber(spoken)
    if (value === undefined) throw new Error(tr('qc_voice_error', l))
    return { value, valueLabel: valueLabel(q, value, l) }
  }, [question, lang])

  return {
    lang, t, profile, schemesLoaded, question, questionText, step, maxSteps, history, funnel, servicesOpen,
    answer, dontKnow, back, voice,
    matches, likely, possible, totalLikely, totalPossible, newlyAdded, done,
    finish, reset, goClaim: () => nav('/wallet'), goResults: () => nav('/results'),
    // extras (additive)
    fmt, inr, answeredCount: order.length, totalAll: totalLikely + totalPossible, schemes: schemes || [],
    canBack: order.length > 0, valueLabel: (q, v) => valueLabel(q, v, lang),
  }
}

export default useQuickCheck

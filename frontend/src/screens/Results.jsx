// Owner: A5. Results: ₹ unclaimed counter + matched scheme cards (+ family sections).
// Also exports small shared helpers used by A5's other screens (Questions, Family, LifeEvents).
import { useEffect, useRef, useState } from 'react'
import { heldDocs, splitResults } from '../lib/rank.js'
import { UnlockCard } from '../components/MoreDocs.jsx'
import { useNavigate } from 'react-router-dom'
import { useStore, actions } from '../lib/store'
import { api, LANG_CODE } from '../lib/api'
import { t } from '../i18n/index.js'
import Layout from '../components/Layout.jsx'
import SpeakButton from '../components/SpeakButton.jsx'
import { Button, Card, Chip, BigNumber, Spinner } from '../components/ui.jsx'
import { SFP_COMPLAINT } from './Rti.jsx'
import { useQuickCheck, fmt } from '../lib/quickcheck.js'

// ---- matching: use A2's module when present; tiny guarded fallback otherwise (glob = no build error if missing)
const realMatching = Object.values(import.meta.glob('../lib/matching.js', { eager: true }))[0] || null
const FALLBACK_QUESTIONS = [
  { field: 'marital_status', type: 'choice', options: ['married', 'widow', 'single', 'divorced'], q: { en: 'Are you married, widowed or single?', kn: 'ನೀವು ವಿವಾಹಿತರೇ, ವಿಧವೆಯೇ ಅಥವಾ ಅವಿವಾಹಿತರೇ?', hi: 'क्या आप विवाहित, विधवा या अविवाहित हैं?' } },
  { field: 'ex_serviceman_family', type: 'yesno', q: { en: 'Did your husband or father serve in the army or police?', kn: 'ನಿಮ್ಮ ಗಂಡ ಅಥವಾ ತಂದೆ ಸೇನೆ ಅಥವಾ ಪೊಲೀಸ್‌ನಲ್ಲಿ ಕೆಲಸ ಮಾಡಿದ್ದರೇ?', hi: 'क्या आपके पति या पिता सेना या पुलिस में थे?' } },
  { field: 'monthly_income', type: 'number', q: { en: 'About how much does your family earn in a month?', kn: 'ನಿಮ್ಮ ಕುಟುಂಬಕ್ಕೆ ತಿಂಗಳಿಗೆ ಸುಮಾರು ಎಷ್ಟು ಆದಾಯ ಬರುತ್ತದೆ?', hi: 'आपके परिवार की महीने की कमाई लगभग कितनी है?' } },
  { field: 'receiving_pension', type: 'yesno', q: { en: 'Are you already getting any pension?', kn: 'ನಿಮಗೆ ಈಗಾಗಲೇ ಯಾವುದಾದರೂ ಪಿಂಚಣಿ ಬರುತ್ತಿದೆಯೇ?', hi: 'क्या आपको पहले से कोई पेंशन मिल रही है?' } },
  { field: 'is_student', type: 'yesno', q: { en: 'Is this person studying now?', kn: 'ಇವರು ಈಗ ಓದುತ್ತಿದ್ದಾರೆಯೇ?', hi: 'क्या यह व्यक्ति अभी पढ़ रहा है?' } },
  { field: 'disability', type: 'yesno', q: { en: 'Do you have a disability certificate?', kn: 'ನಿಮ್ಮ ಬಳಿ ಅಂಗವಿಕಲತೆ ಪ್ರಮಾಣಪತ್ರ ಇದೆಯೇ?', hi: 'क्या आपके पास विकलांगता प्रमाणपत्र है?' } },
  { field: 'caste_category', type: 'choice', options: ['SC', 'ST', 'OBC', 'GM'], q: { en: 'Which category do you belong to?', kn: 'ನೀವು ಯಾವ ವರ್ಗಕ್ಕೆ ಸೇರಿದವರು?', hi: 'आप किस वर्ग से हैं?' } },
]
const val = (p, f) => (f === 'annual_income' && p.annual_income == null && p.monthly_income != null ? p.monthly_income * 12 : p[f])
function evalRule(p, r) {
  const v = val(p, r.field)
  if (v == null) return null
  switch (r.op) {
    case 'eq': return v === r.value
    case 'neq': return v !== r.value
    case 'in': return (r.value || []).includes(v)
    case 'gte': return v >= r.value
    case 'lte': return v <= r.value
    case 'gt': return v > r.value
    case 'lt': return v < r.value
    case 'true': return v === true
    case 'false': return v === false
    default: return null
  }
}
const fallback = {
  matchSchemes(profile, schemes) {
    const out = []
    for (const s of schemes || []) {
      const rules = s.rules || []
      if (!rules.length) { out.push({ scheme: s, status: 'check', met: [], unknown: [] }); continue }
      const met = [], unknown = []; let fail = false
      for (const r of rules) { const ok = evalRule(profile, r); if (ok === false) { fail = true; break } if (ok === null) unknown.push(r.field); else met.push(r.label_en) }
      if (!fail) out.push({ scheme: s, status: unknown.length ? 'possible' : 'likely', met, unknown })
    }
    return out
  },
  totalUnclaimed(matches) {
    return (matches || []).filter(m => m.status !== 'check' && !(m.scheme.category === 'pension' && m.receiving_pension)).reduce((a, m) => a + (m.scheme.benefit?.amount_per_year || 0), 0)
  },
  nextQuestion(profile, schemes) {
    const answered = profile.answered || {}
    if (Object.keys(answered).length >= 7) return null
    const counts = {}
    for (const m of fallback.matchSchemes(profile, schemes)) for (let f of m.unknown) { if (f === 'annual_income') f = 'monthly_income'; counts[f] = (counts[f] || 0) + 1 }
    const qs = FALLBACK_QUESTIONS.filter(q => !answered[q.field] && profile[q.field] == null && counts[q.field])
    qs.sort((a, b) => counts[b.field] - counts[a.field])
    return qs[0] || null
  },
}
export const M = {
  matchSchemes: (p, s) => (realMatching?.matchSchemes || fallback.matchSchemes)(p || {}, s || []),
  totalUnclaimed: (m, p) => {
    if (realMatching?.totalUnclaimed) return realMatching.totalUnclaimed(m, p)
    return fallback.totalUnclaimed((m || []).map(x => ({ ...x, receiving_pension: p?.receiving_pension === true })))
  },
  nextQuestion: (p, s) => (realMatching?.nextQuestion || fallback.nextQuestion)(p || {}, s || []),
}
/** ids of matches that are likely/possible (i.e. real benefits, not "check at office") */
export const benefitIds = matches => (matches || []).filter(m => m.status !== 'check').map(m => m.scheme.id)
/** Newly unlocked benefit ids: schemes that appear as likely/possible only after the change (A2's newlyUnlocked),
 *  plus "possible" schemes where the change confirmed another rule. */
export function unlocked(beforeMatches, afterMatches) {
  const bStatus = Object.fromEntries((beforeMatches || []).map(m => [m.scheme.id, m.status]))
  const a = benefitIds(afterMatches)
  let added = a.filter(id => !bStatus[id] || bStatus[id] === 'check')
  try {
    if (realMatching?.newlyUnlocked) {
      const r = realMatching.newlyUnlocked(beforeMatches, afterMatches)
      if (Array.isArray(r)) added = r.map(x => (typeof x === 'string' ? x : x?.scheme?.id || x?.id)).filter(id => a.includes(id))
    }
  } catch { /* keep local result */ }
  // "possible" before and the change confirmed one more of its rules (e.g. disability pension once the certificate exists)
  const bMet = Object.fromEntries((beforeMatches || []).map(m => [m.scheme.id, (m.met || []).length]))
  const upgraded = (afterMatches || []).filter(m => m.status !== 'check' && bStatus[m.scheme.id] === 'possible' && (m.met || []).length > bMet[m.scheme.id]).map(m => m.scheme.id)
  return [...new Set([...added, ...upgraded])]
}

// ---- schemes loader (cached across screens)
let schemesPromise = null
export function loadSchemes() {
  if (!schemesPromise) schemesPromise = fetch('/data/schemes.json').then(r => { if (!r.ok) throw new Error('schemes ' + r.status); return r.json() }).catch(e => { schemesPromise = null; throw e })
  return schemesPromise
}
export function useSchemes() {
  const [st, setSt] = useState({ schemes: null, error: null })
  useEffect(() => { let on = true; loadSchemes().then(s => on && setSt({ schemes: Array.isArray(s) ? s : [], error: null })).catch(e => on && setSt({ schemes: null, error: e.message })); return () => { on = false } }, [])
  return st
}
export const inr = n => '₹' + Math.round(n || 0).toLocaleString('en-IN')
export function useT() { const [s] = useStore(); const lang = s.lang || 'kn'; return [(k, vars) => { let x = t(k, lang); if (vars) for (const [a, b] of Object.entries(vars)) x = x.replaceAll('{' + a + '}', b); return x }, lang] }
export const relLabel = (T, rel) => T('rel_' + (rel || 'other'))
export const forLabel = (T, p) => (p.name ? T('for_name', { name: p.name }) : T('for_' + (p.relation || 'other')))

// ---- "why you qualify" (lazy, cached in sessionStorage)
function useExplain(scheme, met, lang, active) {
  const key = `nh.explain.${scheme.id}.${(met || []).join('|')}.${lang}`
  const [text, setText] = useState(() => { try { return sessionStorage.getItem(key) } catch { return null } })
  const [loading, setLoading] = useState(false)
  const tried = useRef(null)
  useEffect(() => {
    if (!active || text || !met?.length || tried.current === key) return
    tried.current = key; setLoading(true)
    api.explain({ scheme_name: scheme.name, met, language_code: LANG_CODE[lang] || 'kn-IN' })
      .then(r => { const x = (lang === 'en' ? r.text_en : r.text) || r.text_en; if (x) { setText(x); try { sessionStorage.setItem(key, x) } catch { /* ignore */ } } })
      .catch(() => { /* graceful: keep English met labels */ })
      .finally(() => setLoading(false))
  }, [active, key]) // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { try { setText(sessionStorage.getItem(key)) } catch { /* */ } }, [key])
  return [text, loading]
}

const TONE = { likely: 'green', possible: 'amber', check: 'grey' }
export function SchemeCard({ match, highlight }) {
  const [T, lang] = useT()
  const nav = useNavigate()
  const { scheme, status, met } = match
  const ref = useRef(null)
  const [visible, setVisible] = useState(false)
  useEffect(() => {
    if (visible || !ref.current) return
    if (typeof IntersectionObserver === 'undefined') { setVisible(true); return }
    const io = new IntersectionObserver(es => { if (es.some(e => e.isIntersecting)) { setVisible(true); io.disconnect() } }, { rootMargin: '100px' })
    io.observe(ref.current); return () => io.disconnect()
  }, [visible])
  const [why, loading] = useExplain(scheme, met, lang, visible && (scheme.curated || !scheme.rules_source))
  const amt = scheme.benefit?.amount_per_year
  const metText = (met || []).join(' · ')
  return (
    <div ref={ref} onClick={() => setVisible(true)}>
      <Card tone={highlight ? 'green' : undefined}>
        <div className="stack" style={{ gap: 8, ...(highlight ? { borderLeft: '6px solid var(--success)', paddingLeft: 10 } : null) }}>
          <div className="row" style={{ justifyContent: 'space-between', alignItems: 'flex-start', gap: 8 }}>
            <strong style={{ fontSize: 17, lineHeight: 1.3 }} lang="en">{scheme.name}</strong>
            <Chip tone={TONE[status] || 'grey'}>{T('status_' + status)}</Chip>
          </div>
          {highlight ? <div style={{ color: 'var(--success)', fontWeight: 700 }}>✨ {T('new_badge')}</div> : null}
          {scheme.rules_source === 'ai_inferred' ? <div className="ai-est" lang="en">🤖 Eligibility estimated by AI – confirm at the office</div> : null}
          {status !== 'check' && (why || metText) ? (
            <div className="row" style={{ alignItems: 'flex-start', gap: 8 }}>
              <div style={{ flex: 1 }}>
                <div className="muted" style={{ fontSize: 13 }}>{T('why_title')}</div>
                <div className={lang === 'kn' && why ? 'kn' : undefined}>{why || metText}{loading ? <span className="muted"> …</span> : null}</div>
              </div>
              {why ? <SpeakButton text={why} lang={LANG_CODE[lang] || 'kn-IN'} /> : null}
            </div>
          ) : null}
          {status === 'check' ? <div className="muted">{T('check_note')}</div> : null}
          <div>💰 {amt ? <strong>{inr(amt)} {T('per_year')}</strong> : null}{amt ? ' · ' : ''}<span lang="en">{scheme.benefit?.text_en || (amt ? '' : T('amount_check'))}</span></div>
          <div className="muted" style={{ fontSize: 14 }}>
            {scheme.delivery_days ? <>⏱ {T('delivery', { d: scheme.delivery_days })} · </> : null}
            {scheme.fee_text ? <>🧾 <span lang="en">{/fee/i.test(scheme.fee_text) ? scheme.fee_text : T('fee') + ': ' + scheme.fee_text}</span></> : null}
          </div>
          <div className="muted" style={{ fontSize: 13 }}>{T('source')}: {scheme.source || 'Seva Sindhu'} · <span lang="en">{scheme.dept}</span>{scheme.benefit?.source_url ? <> · <a href={scheme.benefit.source_url} target="_blank" rel="noreferrer">{T('official_page')}</a></> : null}</div>
          {scheme.apply_via === 'rti'
            ? <Button variant="primary" big onClick={e => { e.stopPropagation(); nav('/rti', { state: { complaint: SFP_COMPLAINT } }) }}>📝 {T('apply_rti')} →</Button>
            : <Button variant="primary" big onClick={e => { e.stopPropagation(); nav('/apply/' + scheme.id) }}>{T('apply')} →</Button>}
        </div>
      </Card>
    </div>
  )
}

const ORDER = { likely: 0, possible: 1, check: 2 }
const isSvc = m => m.scheme.kind === 'service'
const sortMatches = ms => [...ms].sort((a, b) => (isSvc(a) - isSvc(b)) || (ORDER[a.status] - ORDER[b.status]) || ((b.scheme.benefit?.amount_per_year || 0) - (a.scheme.benefit?.amount_per_year || 0)))

function MatchList({ matches }) {
  const [T] = useT()
  const [showCheck, setShowCheck] = useState(false)
  const [limit, setLimit] = useState(24)
  const main = matches.filter(m => m.status !== 'check'), check = matches.filter(m => m.status === 'check')
  return (
    <div className="stack">
      {main.slice(0, limit).map(m => <SchemeCard key={m.scheme.id} match={m} />)}
      {main.length > limit ? <Button variant="secondary" onClick={() => setLimit(l => l + 24)}>＋ {main.length - limit} more</Button> : null}
      {check.length ? (showCheck ? check.map(m => <SchemeCard key={m.scheme.id} match={m} />)
        : <Button variant="ghost" onClick={() => setShowCheck(true)}>{T('show_check', { n: check.length })}</Button>) : null}
    </div>
  )
}

export default function Results() {
  const [state] = useStore()
  const [T] = useT()
  const nav = useNavigate()
  const { schemes, error } = useSchemes()
  const me = actions.activeProfile() || state.profiles[0] || null
  const others = state.profiles.filter(p => me && p.id !== me.id)

  const allMine = schemes && me ? sortMatches(M.matchSchemes(me, schemes)) : []
  // top 10 always; more only after the "more documents" page
  const split = me ? splitResults(allMine, heldDocs(state.docs?.[me.id], me), !!me.extra_docs_done) : { top: [], unlocked: [], lockedCount: 0 }
  const myMatches = [...split.top, ...split.unlocked]
  const otherMatches = schemes ? others.map(p => ({ p, ms: splitResults(M.matchSchemes(p, schemes), heldDocs(state.docs?.[p.id], p), false).top })) : []
  const total = schemes && me ? M.totalUnclaimed(allMine, me) : 0
  const nBenefits = myMatches.filter(m => m.status !== 'check').length
  const qc = useQuickCheck()
  const noDocs = !!me && !Object.keys(state.docs?.[me.id] || {}).length
  const claimAmt = total || qc.totalPossible

  // remember what was matched (for life-event "newly unlocked")
  const sig = schemes ? [me, ...others].filter(Boolean).map(p => p.id + ':' + benefitIds(M.matchSchemes(p, schemes)).join(',')).join(';') : ''
  useEffect(() => {
    if (!schemes) return
    for (const p of [me, ...others].filter(Boolean)) {
      const ids = benefitIds(M.matchSchemes(p, schemes))
      if ((state.lastMatchIds?.[p.id] || []).join(',') !== ids.join(',')) actions.setLastMatch(p.id, ids)
    }
  }, [sig]) // eslint-disable-line react-hooks/exhaustive-deps

  const footer = (
    <div className="stack" style={{ marginTop: 16 }}>
      <Button variant="secondary" big onClick={() => nav('/life')}>🔄 {T('btn_life')}</Button>
      <Button variant="secondary" big onClick={() => nav('/family')}>👨‍👩‍👧 {T('btn_family')}</Button>
      <Button variant="secondary" big onClick={() => nav('/rti')}>📝 {T('btn_rti')}</Button>
      <Button variant="ghost" onClick={() => { qc.reset(); nav('/check') }}>↺ {T('qc_start_again')}</Button>
    </div>
  )

  if (!me) return (
    <Layout title={T('results_title')} back>
      <Card><p>{T('no_profile')}</p><Button big onClick={() => nav('/who')}>{T('start')}</Button></Card>
    </Layout>
  )
  if (error) return (
    <Layout title={T('results_title')} back>
      <Card tone="red"><p>{T('load_error')}</p><Button onClick={() => location.reload()}>{T('retry')}</Button></Card>
      {footer}
    </Layout>
  )
  if (!schemes) return <Layout title={T('results_title')} back><div className="center" style={{ padding: 40 }}><Spinner /><p className="muted">{T('loading')}</p></div></Layout>

  return (
    <Layout title={T('results_title')} back>
      <div className="stack">
        {noDocs ? (
          <div className="card" style={{ background: 'var(--grad-hero, var(--accent))', color: 'var(--on-accent)', border: 'none', boxShadow: 'var(--shadow-lg)' }}>
            <div className="stack" style={{ gap: 10 }}>
              <strong style={{ fontSize: 22, lineHeight: 1.25 }}>{claimAmt > 0 ? fmt(T('qc_claim_cta'), { x: Math.round(claimAmt).toLocaleString('en-IN') }) : T('qc_claim_cta').replace(/₹\{x\}\s*/, '')}</strong>
              <div style={{ opacity: 0.92 }}>📄 {T('qc_claim_docs')}</div>
              <button className="btn btn-big" style={{ background: 'var(--card)', color: 'var(--text)', border: 'none' }} onClick={() => nav('/wallet')}>📷 {T('qc_claim_cta').split('–').pop().trim()} →</button>
            </div>
          </div>
        ) : null}
        {total > 0
          ? <BigNumber value={inr(total)} label={T('total_label')} />
          : <BigNumber value={String(nBenefits)} label={T('count_label')} />}
        {me.name ? <p className="center muted">{T('for_name', { name: me.name })}</p> : null}
        {myMatches.length ? <MatchList matches={split.top} /> : null}
        {me ? <UnlockCard lang={state.lang || 'kn'} profile={me} lockedCount={split.lockedCount} unlockedCount={split.unlocked.length} /> : null}
        {split.unlocked.length ? <MatchList matches={split.unlocked} /> : null}
        {myMatches.length ? null : <Card><p>{T('none_found')}</p><Button onClick={() => nav('/questions')}>{T('answer_more')}</Button></Card>}

        {otherMatches.map(({ p, ms }) => {
          const tot = M.totalUnclaimed(ms, p)
          return (
            <div key={p.id} className="stack" style={{ marginTop: 20 }}>
              <h3 style={{ margin: 0 }}>{forLabel(T, p)}{tot > 0 ? <span style={{ color: 'var(--success)' }}> · {inr(tot)} {T('per_year')}</span> : null}</h3>
              {ms.length ? <MatchList matches={ms} /> : <Card><p className="muted">{T('none_found_member')}</p></Card>}
            </div>
          )
        })}
        {footer}
      </div>
    </Layout>
  )
}

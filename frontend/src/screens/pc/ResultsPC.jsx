// Owner: A-PCShell. Desktop benefits dashboard (/results). Logic mirrors screens/Results.jsx (phone, untouched).
import { useEffect, useMemo, useRef, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import PCLayout, { PCIcon } from '../../components/pc/PCLayout.jsx'
import SpeakButton from '../../components/SpeakButton.jsx'
import { Chip, Spinner } from '../../components/ui.jsx'
import { useStore, actions } from '../../lib/store.js'
import { api, LANG_CODE } from '../../lib/api.js'
import { useQuickCheck, fmt } from '../../lib/quickcheck.js'
import { M, useSchemes, useT, inr, benefitIds, forLabel } from '../Results.jsx'
import { heldDocs, splitResults } from '../../lib/rank.js'
import { UnlockCard } from '../../components/MoreDocs.jsx'
const MD_T = { en: 'Opened with your documents', kn: 'ನಿಮ್ಮ ದಾಖಲೆಗಳಿಂದ ತೆರೆದವು', hi: 'आपके दस्तावेज़ों से खुलीं' }
import { SFP_COMPLAINT } from '../Rti.jsx'
import './results-pc.css'

const X = {
  en: { sub: 'Money and services the government has set aside for you – sorted by how sure we are.', likely_total: 'a year · likely benefits', more_label: 'More if confirmed', more_note: 'possible benefits – confirm at the office', more_note0: 'possible – confirm at the office (only one pension is counted)', sorted: 'Sorted by how sure + amount', more: '+{x} more if confirmed', schemes: 'Benefits found', schemes_note: '{l} likely · {p} possible', docs: 'Documents ready', docs_note_none: 'none added yet', docs_note: 'saved on this device', all: 'All', claim: 'Claim it', claim_none: 'Add your documents', claim_none_sub: 'Aadhaar (front + back) and ration card – we fill the forms for you.', claim_ready: 'Ready to apply', claim_ready_sub: '{n} documents saved. Pick a benefit and press Apply.', changed: 'Something changed?', changed_sub: 'Marriage, death, job loss, a new child…', pension: 'Pension stopped?', pension_sub: 'Write an RTI in 2 minutes', map: 'See all services by document', map_sub: 'What each document unlocks', again: 'Start again', again_sub: 'Redo the quick check', family: 'Add family member', none: 'Nothing in this filter.', yr: '/yr', amt_check: 'Amount: see official page', for_you: 'For you', empty: 'No benefits matched yet. Answer a few more questions.' },
  kn: { sub: 'ಸರ್ಕಾರ ನಿಮಗಾಗಿ ಮೀಸಲಿಟ್ಟ ಹಣ ಮತ್ತು ಸೇವೆಗಳು – ಖಚಿತತೆಯ ಪ್ರಕಾರ.', likely_total: 'ವರ್ಷಕ್ಕೆ · ಸಾಧ್ಯತೆ ಹೆಚ್ಚು', more_label: 'ಖಚಿತವಾದರೆ ಇನ್ನೂ', more_note: 'ಸಿಗಬಹುದಾದವು – ಕಚೇರಿಯಲ್ಲಿ ಖಚಿತಪಡಿಸಿ', more_note0: 'ಸಿಗಬಹುದು – ಕಚೇರಿಯಲ್ಲಿ ಖಚಿತಪಡಿಸಿ (ಒಂದೇ ಪಿಂಚಣಿ ಎಣಿಕೆ)', sorted: 'ಖಚಿತತೆ + ಮೊತ್ತದ ಕ್ರಮ', more: 'ಖಚಿತವಾದರೆ ಇನ್ನೂ +{x}', schemes: 'ಸಿಕ್ಕ ಸೌಲಭ್ಯಗಳು', schemes_note: '{l} ಹೆಚ್ಚು ಸಾಧ್ಯತೆ · {p} ಸಿಗಬಹುದು', docs: 'ಸಿದ್ಧ ದಾಖಲೆಗಳು', docs_note_none: 'ಇನ್ನೂ ಸೇರಿಸಿಲ್ಲ', docs_note: 'ಈ ಸಾಧನದಲ್ಲಿ ಉಳಿಸಲಾಗಿದೆ', all: 'ಎಲ್ಲಾ', claim: 'ಪಡೆಯಿರಿ', claim_none: 'ನಿಮ್ಮ ದಾಖಲೆಗಳನ್ನು ಸೇರಿಸಿ', claim_none_sub: 'ಆಧಾರ್ (ಮುಂದೆ + ಹಿಂದೆ) ಮತ್ತು ರೇಷನ್ ಕಾರ್ಡ್ – ಅರ್ಜಿ ನಾವು ತುಂಬುತ್ತೇವೆ.', claim_ready: 'ಅರ್ಜಿಗೆ ಸಿದ್ಧ', claim_ready_sub: '{n} ದಾಖಲೆಗಳು ಉಳಿಸಲಾಗಿದೆ. ಸೌಲಭ್ಯ ಆಯ್ಕೆ ಮಾಡಿ.', changed: 'ಏನಾದರೂ ಬದಲಾಗಿದೆಯೇ?', changed_sub: 'ಮದುವೆ, ಮರಣ, ಕೆಲಸ ಹೋದದ್ದು, ಮಗು…', pension: 'ಪಿಂಚಣಿ ನಿಂತಿದೆಯೇ?', pension_sub: '2 ನಿಮಿಷದಲ್ಲಿ RTI ಬರೆಯಿರಿ', map: 'ದಾಖಲೆಯ ಪ್ರಕಾರ ಎಲ್ಲಾ ಸೇವೆಗಳು', map_sub: 'ಪ್ರತಿ ದಾಖಲೆ ಏನು ತೆರೆಯುತ್ತದೆ', again: 'ಮತ್ತೆ ಶುರು ಮಾಡಿ', again_sub: 'ತ್ವರಿತ ಪರಿಶೀಲನೆ ಮತ್ತೆ', family: 'ಕುಟುಂಬದ ಸದಸ್ಯರನ್ನು ಸೇರಿಸಿ', none: 'ಈ ವಿಭಾಗದಲ್ಲಿ ಏನೂ ಇಲ್ಲ.', yr: '/ವರ್ಷ', amt_check: 'ಮೊತ್ತ: ಅಧಿಕೃತ ಪುಟ ನೋಡಿ', for_you: 'ನಿಮಗೆ', empty: 'ಇನ್ನೂ ಸೌಲಭ್ಯ ಸಿಕ್ಕಿಲ್ಲ. ಇನ್ನಷ್ಟು ಪ್ರಶ್ನೆಗಳಿಗೆ ಉತ್ತರಿಸಿ.' },
  hi: { sub: 'सरकार ने आपके लिए जो पैसा और सेवाएँ रखी हैं – भरोसे के क्रम में।', likely_total: 'प्रति वर्ष · संभावना ज़्यादा', more_label: 'पक्का होने पर और', more_note: 'संभव लाभ – दफ़्तर में पक्का करें', more_note0: 'संभव – दफ़्तर में पक्का करें (सिर्फ़ एक पेंशन गिनी गई)', sorted: 'भरोसे + रकम के क्रम में', more: 'पक्का होने पर +{x} और', schemes: 'मिले लाभ', schemes_note: '{l} ज़्यादा संभव · {p} संभव', docs: 'तैयार दस्तावेज़', docs_note_none: 'अभी कोई नहीं', docs_note: 'इसी डिवाइस पर', all: 'सभी', claim: 'पाइए', claim_none: 'अपने दस्तावेज़ जोड़िए', claim_none_sub: 'आधार (आगे + पीछे) और राशन कार्ड – फ़ॉर्म हम भरेंगे।', claim_ready: 'आवेदन के लिए तैयार', claim_ready_sub: '{n} दस्तावेज़ सहेजे गए। लाभ चुनकर आवेदन करें।', changed: 'कुछ बदला है?', changed_sub: 'शादी, मृत्यु, नौकरी गई, बच्चा…', pension: 'पेंशन रुक गई?', pension_sub: '2 मिनट में RTI लिखें', map: 'दस्तावेज़ के हिसाब से सभी सेवाएँ', map_sub: 'हर दस्तावेज़ क्या खोलता है', again: 'फिर से शुरू करें', again_sub: 'जल्दी जाँच दोबारा', family: 'परिवार का सदस्य जोड़ें', none: 'इस फ़िल्टर में कुछ नहीं।', yr: '/वर्ष', amt_check: 'रकम: आधिकारिक पेज देखें', for_you: 'आपके लिए', empty: 'अभी कोई लाभ नहीं मिला। कुछ और सवालों के जवाब दें।' },
}
const TONE = { likely: 'green', possible: 'amber', check: 'grey' }
const ORDER = { likely: 0, possible: 1, check: 2 }
const sortMatches = ms => [...ms].sort((a, b) => ((a.scheme.kind === 'service') - (b.scheme.kind === 'service')) || (ORDER[a.status] - ORDER[b.status]) || ((b.scheme.benefit?.amount_per_year || 0) - (a.scheme.benefit?.amount_per_year || 0)))

// "why you qualify": Kannada / Hindi via api.explain (cached in sessionStorage), English = the met rule labels
function useWhy(scheme, met, lang, active) {
  const key = `nh.explain.${scheme.id}.${(met || []).join('|')}.${lang}`
  const read = () => { try { return sessionStorage.getItem(key) } catch { return null } }
  const [text, setText] = useState(read)
  const [loading, setLoading] = useState(false)
  const tried = useRef(null)
  useEffect(() => { setText(read()) }, [key]) // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => {
    if (lang === 'en' || !active || text || !met?.length || tried.current === key) return
    tried.current = key; setLoading(true)
    api.explain({ scheme_name: scheme.name, met, language_code: LANG_CODE[lang] || 'kn-IN' })
      .then(r => { const x = r?.text || r?.text_en; if (x) { setText(x); try { sessionStorage.setItem(key, x) } catch { /* */ } } })
      .catch(() => { /* keep English labels */ })
      .finally(() => setLoading(false))
  }, [active, key]) // eslint-disable-line react-hooks/exhaustive-deps
  return [lang === 'en' ? null : text, loading]
}

function SchemeTile({ match, x }) {
  const [T, lang] = useT()
  const nav = useNavigate()
  const { scheme, status, met } = match
  const ref = useRef(null)
  const [visible, setVisible] = useState(false)
  useEffect(() => {
    if (visible || !ref.current) return
    if (typeof IntersectionObserver === 'undefined') { setVisible(true); return }
    const io = new IntersectionObserver(es => { if (es.some(e => e.isIntersecting)) { setVisible(true); io.disconnect() } }, { rootMargin: '120px' })
    io.observe(ref.current); return () => io.disconnect()
  }, [visible])
  const [why, loading] = useWhy(scheme, met, lang, visible && (scheme.curated || !scheme.rules_source))
  const metText = (met || []).join(' · ')
  const whyText = why || metText
  const amt = scheme.benefit?.amount_per_year
  const apply = () => (scheme.apply_via === 'rti' ? nav('/rti', { state: { complaint: SFP_COMPLAINT } }) : nav('/apply/' + scheme.id))
  return (
    <article ref={ref} className={`rpc-tile is-${status}`}>
      <div className="rpc-tile-top">
        <Chip tone={TONE[status] || 'grey'}>{T('status_' + status)}</Chip>
        <span className="rpc-cat" lang="en">{(scheme.category || 'service').replace(/_/g, ' ')}</span>
      </div>
      <h3 className="rpc-name" lang="en">{scheme.name}</h3>
      <div className="rpc-amt">
        {amt ? <><span className="money">{inr(amt)}</span><span className="per">{x.yr}</span></> : <span className="rpc-amt-check">{x.amt_check}</span>}
      </div>
      {scheme.benefit?.text_en ? <p className="rpc-benefit" lang="en">{scheme.benefit.text_en}</p> : null}
      {scheme.rules_source === 'ai_inferred' ? <div className="ai-est" lang="en">🤖 Eligibility estimated by AI – confirm at the office</div> : null}
      {status !== 'check' && whyText ? (
        <div className="rpc-why">
          <div className="rpc-why-txt">
            <span className="mono-label">{T('why_title')}</span>
            <p className={why && lang === 'kn' ? 'kn' : undefined} lang={why ? lang : 'en'}>{whyText}{loading ? <span className="muted"> …</span> : null}</p>
          </div>
          <SpeakButton text={whyText} lang={why ? (LANG_CODE[lang] || 'kn-IN') : 'en-IN'} label="" />
        </div>
      ) : null}
      {status === 'check' ? <p className="rpc-note">{T('check_note')}</p> : null}
      <div className="rpc-meta">
        {scheme.delivery_days ? <span>⏱ {T('delivery', { d: scheme.delivery_days })}</span> : null}
        <span lang="en">{scheme.dept}</span>
      </div>
      <div className="rpc-foot">
        <button type="button" className={`btn ${status === 'check' ? 'btn-secondary' : 'btn-primary'} btn-sm`} onClick={apply}>
          {scheme.apply_via === 'rti' ? '📝 ' + T('apply_rti') : T('apply')} →
        </button>
        {scheme.benefit?.source_url ? <a className="rpc-src" href={scheme.benefit.source_url} target="_blank" rel="noreferrer">{T('official_page')} ↗</a> : null}
      </div>
    </article>
  )
}

function Section({ title, total, matches, filter, x, T }) {
  const [limit, setLimit] = useState(24)
  const all = filter === 'all' ? matches : matches.filter(m => m.status === filter)
  const shown = all.slice(0, limit)
  return (
    <section className="pc-section">
      <div className="rpc-sec-head">
        <h2>{title}</h2>
        {total > 0 ? <span className="rpc-sec-total"><span className="money">{inr(total)}</span> {T('per_year')}</span> : null}
      </div>
      {shown.length
        ? <div className="rpc-grid">{shown.map(m => <SchemeTile key={m.scheme.id} match={m} x={x} />)}</div>
        : <div className="pc-card rpc-empty">{matches.length ? x.none : x.empty}</div>}
      {all.length > limit ? <button type="button" className="btn btn-secondary" style={{ marginTop: 16 }} onClick={() => setLimit(l => l + 24)}>＋ Show {Math.min(24, all.length - limit)} more of {all.length - limit}</button> : null}
    </section>
  )
}

export default function ResultsPC() {
  const [state] = useStore()
  const [T, lang] = useT()
  const x = X[lang] || X.en
  const nav = useNavigate()
  const qc = useQuickCheck()
  const { schemes, error } = useSchemes()
  const [filter, setFilter] = useState('all')
  const me = actions.activeProfile() || state.profiles[0] || null
  const others = state.profiles.filter(p => me && p.id !== me.id)

  const allMine = useMemo(() => (schemes && me ? sortMatches(M.matchSchemes(me, schemes)) : []), [schemes, me])
  // top 10 always; more only after the "more documents" page
  const split = useMemo(() => (me ? splitResults(allMine, heldDocs(state.docs?.[me.id], me), !!me.extra_docs_done) : { top: [], unlocked: [], lockedCount: 0 }), [allMine, me, state.docs])
  const myMatches = useMemo(() => [...split.top, ...split.unlocked], [split])
  const otherMatches = useMemo(() => (schemes ? others.map(p => ({ p, ms: splitResults(M.matchSchemes(p, schemes), heldDocs(state.docs?.[p.id], p), false).top })) : []), [schemes, others]) // eslint-disable-line react-hooks/exhaustive-deps
  const total = schemes && me ? M.totalUnclaimed(allMine, me) : 0
  const nLikely = myMatches.filter(m => m.status === 'likely').length
  const nPossible = myMatches.filter(m => m.status === 'possible').length
  const nCheck = myMatches.filter(m => m.status === 'check').length
  const nDocs = me ? Object.keys(state.docs?.[me.id] || {}).length : 0
  const more = qc.totalPossible || 0
  const topId = myMatches.find(m => m.status === 'likely' && m.scheme.apply_via !== 'rti')?.scheme.id

  // remember what was matched (life-event "newly unlocked") – same as the phone screen
  const sig = schemes ? [me, ...others].filter(Boolean).map(p => p.id + ':' + benefitIds(M.matchSchemes(p, schemes)).join(',')).join(';') : ''
  useEffect(() => {
    if (!schemes) return
    for (const p of [me, ...others].filter(Boolean)) {
      const ids = benefitIds(M.matchSchemes(p, schemes))
      if ((state.lastMatchIds?.[p.id] || []).join(',') !== ids.join(',')) actions.setLastMatch(p.id, ids)
    }
  }, [sig]) // eslint-disable-line react-hooks/exhaustive-deps

  const aside = (
    <>
      <div className="pc-card is-dark rpc-claim grain">
        <span className="mono-label accent">{x.claim}</span>
        {nDocs === 0 ? (
          <>
            <h3>{total > 0 ? fmt(T('qc_claim_cta'), { x: Math.round(total).toLocaleString('en-IN') }).split('–')[0].trim() : x.claim_none}</h3>
            <p className="muted">{x.claim_none_sub}</p>
            <button type="button" className="btn btn-primary btn-block" onClick={() => nav('/wallet')}>📷 {x.claim_none} →</button>
          </>
        ) : (
          <>
            <h3>{x.claim_ready}</h3>
            <p className="muted">{fmt(x.claim_ready_sub, { n: nDocs })}</p>
            <button type="button" className="btn btn-primary btn-block" onClick={() => (topId ? nav('/apply/' + topId) : nav('/wallet'))}>{x.claim_ready} →</button>
          </>
        )}
      </div>
      <div className="rpc-links">
        <button type="button" className="pc-link-row" onClick={() => nav('/life')}><span className="ico"><PCIcon name="life" /></span><span className="grow">{x.changed}<small>{x.changed_sub}</small></span><span className="arrow">→</span></button>
        <button type="button" className="pc-link-row" onClick={() => nav('/rti')}><span className="ico"><PCIcon name="rti" /></span><span className="grow">{x.pension}<small>{x.pension_sub}</small></span><span className="arrow">→</span></button>
        <button type="button" className="pc-link-row" onClick={() => nav('/map')}><span className="ico"><PCIcon name="map" /></span><span className="grow">{x.map}<small>{x.map_sub}</small></span><span className="arrow">→</span></button>
        <button type="button" className="pc-link-row" onClick={() => nav('/family')}><span className="ico"><PCIcon name="family" /></span><span className="grow">{x.family}</span><span className="arrow">→</span></button>
        <button type="button" className="pc-link-row rpc-again" onClick={() => { qc.reset(); nav('/check') }}><span className="ico">↺</span><span className="grow">{x.again}<small>{x.again_sub}</small></span><span className="arrow">→</span></button>
      </div>
    </>
  )

  const title = <>{T('results_title')}{me?.name ? <> – <em>{me.name}</em></> : null}</>

  if (!me) return (
    <PCLayout title={T('results_title')} subtitle={x.sub} back>
      <div className="pc-card"><p>{T('no_profile')}</p><div><button type="button" className="btn btn-primary" onClick={() => nav('/check')}>{T('start')} →</button></div></div>
    </PCLayout>
  )
  if (error) return (
    <PCLayout title={title} subtitle={x.sub} aside={aside} back>
      <div className="pc-card is-danger"><p>{T('load_error')}</p><div><button type="button" className="btn btn-secondary" onClick={() => location.reload()}>{T('retry')}</button></div></div>
    </PCLayout>
  )
  if (!schemes) return <PCLayout title={title} subtitle={x.sub} back><div className="pc-card center" style={{ padding: 48 }}><Spinner /><p className="muted">{T('loading')}</p></div></PCLayout>

  const tabs = [['all', x.all, myMatches.length], ['likely', T('status_likely'), nLikely], ['possible', T('status_possible'), nPossible], ['check', T('status_check'), nCheck]]
  return (
    <PCLayout title={title} subtitle={x.sub} aside={aside} back
      actions={<button type="button" className="btn btn-primary" onClick={() => nav('/wallet')}>📷 {nDocs ? x.claim_ready : x.claim_none}</button>}>
      <div className="pc-kpi-row">
        <div className="pc-kpi is-hero grain">
          <span className="k-label">{T('total_label')}</span>
          <span className="k-value">{inr(total)}</span>
          <span className="k-note">{x.likely_total}</span>
        </div>
        <div className="pc-kpi">
          <span className="k-label">{x.more_label}</span>
          {more > 0 ? <span className="k-value money">+{inr(more)}</span> : <span className="k-value">{nPossible}</span>}
          <span className="k-note">{more > 0 ? x.more_note : x.more_note0}</span>
        </div>
        <div className="pc-kpi">
          <span className="k-label">{x.schemes}</span>
          <span className="k-value">{nLikely + nPossible}</span>
          <span className="k-note">{fmt(x.schemes_note, { l: nLikely, p: nPossible })}</span>
        </div>
        <button type="button" className="pc-kpi rpc-kpi-btn" onClick={() => nav('/wallet')}>
          <span className="k-label">{x.docs}</span>
          <span className="k-value">{nDocs}</span>
          <span className="k-note">{nDocs ? x.docs_note : x.docs_note_none} →</span>
        </button>
      </div>

      <div className="pc-toolbar">
        <div className="pc-tabs" role="group" aria-label="Filter">
          {tabs.map(([k, label, n]) => <button key={k} type="button" aria-pressed={filter === k} onClick={() => setFilter(k)}>{label}<span className="n">{n}</span></button>)}
        </div>
        <span className="mono-label">{fmt(x.sorted, {})}</span>
      </div>

      <Section title={me.name ? forLabel(T, me) : x.for_you} total={total} matches={split.top} filter={filter} x={x} T={T} />
      <UnlockCard lang={lang} profile={me} lockedCount={split.lockedCount} unlockedCount={split.unlocked.length} className="rpc-unlock" />
      {split.unlocked.length ? <Section title={MD_T[lang] || MD_T.en} total={0} matches={split.unlocked} filter={filter} x={x} T={T} /> : null}
      {otherMatches.map(({ p, ms }) => <Section key={p.id} title={forLabel(T, p)} total={M.totalUnclaimed(ms, p)} matches={ms} filter={filter} x={x} T={T} />)}
    </PCLayout>
  )
}

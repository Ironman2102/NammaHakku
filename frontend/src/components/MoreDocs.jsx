// "Have more documents?" – one page to tick the extra documents you have; more schemes unlock only after this.
// Shared by the phone screen (screens/MoreDocs.jsx) and the PC screen (screens/pc/MoreDocsPC.jsx).
import { useEffect, useMemo, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { useStore, actions } from '../lib/store.js'
import { loadSchemes } from '../lib/quickcheck.js'
import { matchSchemes } from '../lib/matching.js'
import { heldDocs, docSuggestions, splitResults } from '../lib/rank.js'
import './moredocs.css'

export const MD = {
  en: { title: 'More documents?', kicker: 'Unlock more schemes', sub: 'Tick the documents your family already has. We only show schemes whose papers you can give.',
    opens: 'opens {n}', have: 'I have it', how: 'How to get it', photo: 'Add a photo (optional)', show: 'Show my schemes', more: '+{n} more schemes',
    none: 'No extra documents needed for your top schemes.', skip: 'Skip – show only my top 10', top: 'Your top 10 are always shown.',
    card_t: 'Have more documents?', card_s: 'Tell us which papers you have – up to {n} more schemes can open.', card_b: 'Add documents', card_done: '{n} more schemes opened with your documents', card_edit: 'Change documents' },
  kn: { title: 'ಇನ್ನಷ್ಟು ದಾಖಲೆಗಳು?', kicker: 'ಇನ್ನಷ್ಟು ಯೋಜನೆಗಳನ್ನು ತೆರೆಯಿರಿ', sub: 'ನಿಮ್ಮ ಕುಟುಂಬದಲ್ಲಿ ಈಗಾಗಲೇ ಇರುವ ದಾಖಲೆಗಳನ್ನು ಗುರುತಿಸಿ. ನೀವು ಕೊಡಬಹುದಾದ ಯೋಜನೆಗಳನ್ನು ಮಾತ್ರ ತೋರಿಸುತ್ತೇವೆ.',
    opens: '{n} ತೆರೆಯುತ್ತದೆ', have: 'ನನ್ನ ಬಳಿ ಇದೆ', how: 'ಹೇಗೆ ಪಡೆಯುವುದು', photo: 'ಫೋಟೋ ಸೇರಿಸಿ (ಬೇಕಾದರೆ)', show: 'ನನ್ನ ಯೋಜನೆಗಳನ್ನು ತೋರಿಸಿ', more: '+{n} ಯೋಜನೆಗಳು',
    none: 'ನಿಮ್ಮ ಮುಖ್ಯ ಯೋಜನೆಗಳಿಗೆ ಹೆಚ್ಚಿನ ದಾಖಲೆ ಬೇಕಿಲ್ಲ.', skip: 'ಬೇಡ – ಮುಖ್ಯ 10 ಮಾತ್ರ ತೋರಿಸಿ', top: 'ನಿಮ್ಮ ಮುಖ್ಯ 10 ಯಾವಾಗಲೂ ಕಾಣುತ್ತವೆ.',
    card_t: 'ಇನ್ನಷ್ಟು ದಾಖಲೆಗಳಿವೆಯೇ?', card_s: 'ನಿಮ್ಮ ಬಳಿ ಯಾವ ದಾಖಲೆಗಳಿವೆ ಎಂದು ತಿಳಿಸಿ – ಇನ್ನೂ {n} ಯೋಜನೆಗಳು ತೆರೆಯಬಹುದು.', card_b: 'ದಾಖಲೆ ಸೇರಿಸಿ', card_done: 'ನಿಮ್ಮ ದಾಖಲೆಗಳಿಂದ ಇನ್ನೂ {n} ಯೋಜನೆಗಳು ತೆರೆದಿವೆ', card_edit: 'ದಾಖಲೆ ಬದಲಿಸಿ' },
  hi: { title: 'और दस्तावेज़?', kicker: 'और योजनाएँ खोलें', sub: 'आपके परिवार के पास जो दस्तावेज़ हैं उन पर निशान लगाएँ। हम सिर्फ़ वही योजनाएँ दिखाते हैं जिनके काग़ज़ आप दे सकते हैं।',
    opens: '{n} खुलेंगी', have: 'मेरे पास है', how: 'कैसे बनवाएँ', photo: 'फ़ोटो जोड़ें (ज़रूरी नहीं)', show: 'मेरी योजनाएँ दिखाएँ', more: '+{n} और योजनाएँ',
    none: 'आपकी मुख्य योजनाओं के लिए और दस्तावेज़ नहीं चाहिए।', skip: 'रहने दें – सिर्फ़ मुख्य 10 दिखाएँ', top: 'आपकी मुख्य 10 हमेशा दिखती हैं।',
    card_t: 'और दस्तावेज़ हैं?', card_s: 'बताइए आपके पास कौन-से काग़ज़ हैं – {n} तक और योजनाएँ खुल सकती हैं।', card_b: 'दस्तावेज़ जोड़ें', card_done: 'आपके दस्तावेज़ों से {n} और योजनाएँ खुलीं', card_edit: 'दस्तावेज़ बदलें' },
}
const f = (s, v) => String(s).replace(/\{(\w+)\}/g, (m, k) => (v[k] ?? m))

let catalog = null
const loadCatalog = () => (catalog ? Promise.resolve(catalog) : fetch('/data/doc_catalog.json').then(r => r.json()).then(c => (catalog = c)))

/** Card shown under the top 10 on Results (phone + PC). */
export function UnlockCard({ lang, profile, lockedCount, unlockedCount, className = '' }) {
  const nav = useNavigate()
  const x = MD[lang] || MD.en
  if (!profile?.extra_docs_done && !lockedCount) return null
  return (
    <div className={`md-card ${className}`}>
      <div className="md-card-ico" aria-hidden="true">📂</div>
      <div className="md-card-txt">
        <strong>{profile?.extra_docs_done ? f(x.card_done, { n: unlockedCount }) : x.card_t}</strong>
        {!profile?.extra_docs_done ? <span>{f(x.card_s, { n: lockedCount })}</span> : null}
      </div>
      <button type="button" className="btn btn-primary" onClick={() => nav('/more-docs')}>
        {profile?.extra_docs_done ? x.card_edit : x.card_b} →
      </button>
    </div>
  )
}

/** The documents page body. */
export function MoreDocsBody({ wide = false }) {
  const [state] = useStore()
  const nav = useNavigate()
  const lang = state.lang || 'kn'
  const x = MD[lang] || MD.en
  const me = actions.activeProfile() || state.profiles[0] || null
  const [schemes, setSchemes] = useState(null)
  const [cat, setCat] = useState(catalog)
  const [ticked, setTicked] = useState(() => new Set(me?.extra_docs || []))
  useEffect(() => { loadSchemes().then(setSchemes).catch(() => setSchemes([])); loadCatalog().then(setCat).catch(() => setCat([])) }, [])
  const wallet = me ? state.docs?.[me.id] : {}
  const matches = useMemo(() => (schemes && me ? matchSchemes(me, schemes) : []), [schemes, me])
  const baseHeld = useMemo(() => heldDocs(wallet, { ...me, extra_docs: [] }), [wallet, me])
  const suggestions = useMemo(() => docSuggestions(matches, baseHeld, 16, me), [matches, baseHeld, me])
  const heldNow = useMemo(() => new Set([...baseHeld, ...ticked]), [baseHeld, ticked])
  const gain = useMemo(() => splitResults(matches, heldNow, true).unlocked.length, [matches, heldNow])
  const info = k => (cat || []).find(c => c.key === k) || { key: k, label: { en: k.replace(/_/g, ' ') }, icon: '📄' }
  const toggle = k => setTicked(s => { const n = new Set(s); n.has(k) ? n.delete(k) : n.add(k); return n })
  const save = done => {
    if (me) actions.upsertProfile({ id: me.id, extra_docs: [...ticked], extra_docs_done: done })
    nav('/results')
  }
  if (!schemes || !cat) return <div className="md-wait"><span className="spinner" /></div>
  return (
    <div className={`md ${wide ? 'md-wide' : ''}`} lang={lang}>
      <p className="md-sub">{x.sub} <b>{x.top}</b></p>
      {suggestions.length ? (
        <ul className="md-list">
          {suggestions.map(({ doc, n }) => {
            const d = info(doc), on = ticked.has(doc) || !!wallet?.[doc]
            return (
              <li key={doc} className={`md-row${on ? ' on' : ''}`}>
                <button type="button" className="md-tick" aria-pressed={on} onClick={() => !wallet?.[doc] && toggle(doc)}>
                  <span className="md-ico" aria-hidden="true">{d.icon || '📄'}</span>
                  <span className="md-name">{d.label?.[lang] || d.label?.en}<small>{f(x.opens, { n })}</small></span>
                  <span className="md-check" aria-hidden="true">{on ? '✓' : ''}</span>
                </button>
                {d.how_to_get ? <details className="md-how"><summary>{x.how}</summary><p>{d.how_to_get[lang] || d.how_to_get.en}</p></details> : null}
              </li>
            )
          })}
        </ul>
      ) : <p className="md-none">{x.none}</p>}
      <div className="md-foot">
        <button type="button" className="btn btn-primary btn-big" onClick={() => save(true)}>
          {x.show}{gain ? <span className="md-gain">{f(x.more, { n: gain })}</span> : null} →
        </button>
        <button type="button" className="btn btn-ghost" onClick={() => nav('/wallet')}>📷 {x.photo}</button>
        <button type="button" className="btn btn-ghost" onClick={() => save(false)}>{x.skip}</button>
      </div>
    </div>
  )
}

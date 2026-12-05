// Owner: A5. Smart questionnaire: one question per screen, tap or speak.
import { useEffect, useState } from 'react'
import { useNavigate, Link } from 'react-router-dom'
import { useStore, actions } from '../lib/store'
import { api, LANG_CODE } from '../lib/api'
import Layout from '../components/Layout.jsx'
import SpeakButton from '../components/SpeakButton.jsx'
import MicButton from '../components/MicButton.jsx'
import { Button, Card, Steps, Spinner } from '../components/ui.jsx'
import { M, useSchemes, useT } from './Results.jsx'
import { QUESTIONS } from '../lib/questions.js'
// Manager fix: progress counts only real questions, not fields read from documents
const Q_FIELDS = new Set(QUESTIONS.map(q => q.field).filter(f => !['age', 'gender', 'ration_card'].includes(f)))

const MAX_Q = 7
const optValue = o => (o && typeof o === 'object' ? o.value : o)
const optLabel = (o, T, lang) => {
  if (o && typeof o === 'object') return (o.label && (o.label[lang] || o.label.en)) || o[lang] || o.en || String(o.value)
  const k = 'opt_' + o; const x = T(k); return x === k ? String(o) : x
}
function show(v, T) {
  if (v === true) return T('yes')
  if (v === false) return T('no')
  if (typeof v === 'number') return v.toLocaleString('en-IN')
  const k = 'opt_' + v; const x = T(k); return x === k ? String(v) : x
}

export default function Questions() {
  const [state] = useStore()
  const [T, lang] = useT()
  const nav = useNavigate()
  const { schemes, error } = useSchemes()
  const me = actions.activeProfile() || state.profiles[0] || null
  const q = schemes && me ? M.nextQuestion(me, schemes) : undefined
  const [num, setNum] = useState('')
  const [heard, setHeard] = useState(null)   // { text, value }
  const [busy, setBusy] = useState(false)
  const [micErr, setMicErr] = useState('')

  useEffect(() => { setNum(''); setHeard(null); setMicErr('') }, [q?.field])
  useEffect(() => { if (schemes && me && q === null) nav('/results', { replace: true }) }, [q, schemes, me, nav])

  if (!me) return <Layout title={T('q_title')} back><Card><p>{T('no_profile')}</p><Button big onClick={() => nav('/who')}>{T('start')}</Button></Card></Layout>
  if (error) return <Layout title={T('q_title')} back><Card tone="red"><p>{T('load_error')}</p></Card><Link to="/results">{T('skip_results')}</Link></Layout>
  if (!q) return <Layout title={T('q_title')} back><div className="center" style={{ padding: 40 }}><Spinner /></div></Layout>

  const asked = Object.keys(me.answered || {}).filter(k => me.answered[k] && Q_FIELDS.has(k)).length
  const qText = (q.q && (q.q[lang] || q.q.en)) || q.field
  const save = value => { actions.upsertProfile({ id: me.id, [q.field]: value, answered: { [q.field]: true } }) }
  const dontKnow = () => actions.upsertProfile({ id: me.id, answered: { [q.field]: true } })

  async function onVoice({ text }) {
    setMicErr(''); if (!text) return
    setBusy(true)
    try {
      const r = await api.extractProfile(text, q.field, LANG_CODE[lang] || 'kn-IN')
      let v = r?.fields?.[q.field]
      if (q.type === 'number' && typeof v === 'string') v = Number(v.replace(/[^\d.]/g, '')) || null
      setHeard({ text, value: v ?? null })
    } catch {
      setHeard({ text, value: null }); setMicErr(T('mic_fail'))
    } finally { setBusy(false) }
  }

  const big = { fontSize: 22, minHeight: 64 }
  return (
    <Layout title={T('q_title')} back>
      <div className="stack">
        <Steps current={Math.min(asked + 1, MAX_Q)} total={MAX_Q} />
        <Card>
          <div className="row" style={{ alignItems: 'flex-start', gap: 10 }}>
            <h2 className={lang === 'kn' ? 'kn' : undefined} style={{ flex: 1, fontSize: 26, lineHeight: 1.35, margin: 0 }}>{qText}</h2>
            <SpeakButton text={qText} lang={LANG_CODE[lang] || 'kn-IN'} />
          </div>
          {me.name ? <p className="muted" style={{ marginBottom: 0 }}>{T('asking_for', { name: me.name })}</p> : null}
        </Card>

        {q.type === 'yesno' && (
          <div className="stack">
            <Button variant="primary" big style={big} onClick={() => save(true)}>✅ {T('yes')}</Button>
            <Button variant="secondary" big style={big} onClick={() => save(false)}>❌ {T('no')}</Button>
          </div>
        )}
        {q.type === 'choice' && (
          <div className="stack">
            {(q.options || []).map(o => <Button key={String(optValue(o))} variant="secondary" big style={big} onClick={() => save(optValue(o))}>{optLabel(o, T, lang)}</Button>)}
          </div>
        )}
        {q.type === 'number' && (
          <form className="stack" onSubmit={e => { e.preventDefault(); if (num !== '') save(Number(num)) }}>
            <input type="number" inputMode="numeric" min="0" value={num} onChange={e => setNum(e.target.value)} placeholder={T('type_number')}
              style={{ fontSize: 28, padding: '14px 16px', borderRadius: 12, border: '2px solid #1B2A35', width: '100%', boxSizing: 'border-box' }} />
            <Button variant="primary" big style={big} type="submit" disabled={num === ''}>{T('next')} →</Button>
          </form>
        )}

        <Card>
          <div className="row" style={{ alignItems: 'center', gap: 12 }}>
            <MicButton lang={LANG_CODE[lang] || 'kn-IN'} onResult={onVoice} />
            <span className="muted">{busy ? T('understanding') : T('or_speak')}</span>
          </div>
          {heard ? (
            <div className="stack" style={{ marginTop: 10 }}>
              <div>{T('i_heard')}: “{heard.text}”</div>
              {heard.value != null ? (
                <>
                  <strong style={{ fontSize: 22 }}>→ {show(heard.value, T)}</strong>
                  <div className="row" style={{ gap: 8 }}>
                    <Button variant="primary" onClick={() => save(heard.value)}>✅ {T('correct')}</Button>
                    <Button variant="ghost" onClick={() => setHeard(null)}>{T('try_again')}</Button>
                  </div>
                </>
              ) : <div className="muted">{micErr || T('not_understood')}</div>}
            </div>
          ) : null}
        </Card>

        <Button variant="ghost" big onClick={dontKnow}>🤷 {T('dont_know')}</Button>
        <div className="center" style={{ marginTop: 8 }}><Link to="/results">{T('skip_results')} →</Link></div>
      </div>
    </Layout>
  )
}

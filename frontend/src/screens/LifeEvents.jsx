// Owner: A5. Life events: one tap → re-run matching on the phone → "N new benefits unlocked".
import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { useStore, actions } from '../lib/store'
import Layout from '../components/Layout.jsx'
import { Button, Card, Spinner } from '../components/ui.jsx'
import { M, useSchemes, useT, relLabel, forLabel, unlocked, benefitIds, SchemeCard, inr } from './Results.jsx'

const EVENTS = [
  { id: 'turned60', icon: '🎂', patch: p => ({ age: Math.max(p.age || 0, 60) }) },
  { id: 'college', icon: '🎓', child: true, patch: () => ({ is_student: true, education_level: 'college' }) },
  { id: 'lostjob', icon: '💼', patch: () => ({ monthly_income: 0, annual_income: 0, occupation: 'none' }) },
  { id: 'widowed', icon: '🕊️', patch: () => ({ marital_status: 'widow' }) },
  { id: 'disability', icon: '♿', patch: () => ({ disability: true }) },
  { id: 'moved', icon: '🏠', patch: () => ({}) },
]
const CHILD = ['daughter', 'son']

export default function LifeEvents() {
  const [state] = useStore()
  const [T] = useT()
  const nav = useNavigate()
  const { schemes, error } = useSchemes()
  const me = actions.activeProfile() || state.profiles[0] || null
  const [pickChild, setPickChild] = useState(false)
  const [result, setResult] = useState(null) // { ev, profile, matches:[match], total }

  function apply(ev, target) {
    if (!schemes || !target) return
    const patch = ev.patch(target)
    const before = M.matchSchemes(target, schemes)
    const answered = Object.fromEntries(Object.keys(patch).map(k => [k, true]))
    const next = { ...target, ...patch, answered: { ...(target.answered || {}), ...answered } }
    const after = M.matchSchemes(next, schemes)
    const ids = unlocked(before, after)
    actions.upsertProfile({ id: target.id, ...patch, answered })
    actions.setLastMatch(target.id, benefitIds(after))
    const matches = after.filter(m => ids.includes(m.scheme.id))
    setResult({ ev, profile: next, matches, total: M.totalUnclaimed(matches, next) })
    setPickChild(false)
  }
  function tap(ev) {
    setResult(null)
    if (ev.child) { setPickChild(true); return }
    apply(ev, me)
  }
  function newChild(relation) {
    const id = actions.upsertProfile({ relation, name: '', age: null, answered: {} })
    apply(EVENTS[1], { id, relation, name: '', age: null, answered: {} })
  }

  if (!me) return <Layout title={T('life_title')} back><Card><p>{T('no_profile')}</p><Button big onClick={() => nav('/who')}>{T('start')}</Button></Card></Layout>

  const children = state.profiles.filter(p => CHILD.includes(p.relation))
  return (
    <Layout title={T('life_title')} back>
      <div className="stack">
        <p className="muted">{T('life_sub', { name: me.name || relLabel(T, me.relation) })}</p>
        {error ? <Card tone="red">{T('load_error')}</Card> : null}
        {!schemes && !error ? <Spinner /> : null}
        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 10 }}>
          {EVENTS.map(ev => (
            <button key={ev.id} className="btn btn-secondary" disabled={!schemes}
              onClick={() => tap(ev)}
              style={{ minHeight: 96, display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', gap: 6, fontSize: 16, borderRadius: 16,
                outline: result?.ev.id === ev.id || (pickChild && ev.child) ? '3px solid var(--accent)' : undefined }}>
              <span style={{ fontSize: 30 }}>{ev.icon}</span>{T('ev_' + ev.id)}
            </button>
          ))}
        </div>

        {pickChild ? (
          <Card>
            <p><strong>{T('which_child')}</strong></p>
            <div className="stack">
              {children.map(c => <Button key={c.id} variant="secondary" big onClick={() => apply(EVENTS[1], c)}>{c.relation === 'son' ? '👦' : '👧'} {c.name || relLabel(T, c.relation)}</Button>)}
              <Button variant="ghost" onClick={() => newChild('daughter')}>➕ {T('add_child', { rel: relLabel(T, 'daughter') })}</Button>
              <Button variant="ghost" onClick={() => newChild('son')}>➕ {T('add_child', { rel: relLabel(T, 'son') })}</Button>
            </div>
          </Card>
        ) : null}

        {result ? (
          result.ev.id === 'moved' ? (
            <Card>
              <p>{T('moved_note')}</p>
              <Button variant="primary" big onClick={() => nav('/wallet')}>📷 {T('update_address')}</Button>
            </Card>
          ) : (
            <div className="stack">
              <Card tone={result.matches.length ? 'green' : undefined}>
                <div style={{ fontSize: 24, fontWeight: 800, color: result.matches.length ? 'var(--success)' : undefined }}>
                  {result.matches.length ? `🎉 ${T('n_unlocked', { n: result.matches.length })}` : T('none_unlocked')}
                </div>
                {result.total > 0 ? <div style={{ fontSize: 18 }}>+ {inr(result.total)} {T('per_year')}</div> : null}
                {result.profile.relation !== 'self' || result.profile.name ? <div className="muted">{forLabel(T, result.profile)}</div> : null}
              </Card>
              {result.matches.map(m => <SchemeCard key={m.scheme.id} match={m} highlight />)}
              <Button variant="primary" big onClick={() => { actions.setActive(result.profile.id); nav('/results') }}>{T('see_all')} →</Button>
            </div>
          )
        ) : null}
      </div>
    </Layout>
  )
}

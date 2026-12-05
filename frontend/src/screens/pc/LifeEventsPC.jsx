// Owner: A-PCApply – desktop life events (/life). Logic mirrors screens/LifeEvents.jsx (phone, untouched).
import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import PCLayout from '../../components/pc/PCLayout.jsx'
import { Button, Spinner } from '../../components/ui.jsx'
import { useStore, actions } from '../../lib/store.js'
import { M, useSchemes, useT, relLabel, forLabel, unlocked, benefitIds, SchemeCard, inr } from '../Results.jsx'
import { t } from '../../i18n/index.js'
import { langCls } from './pcaShared.jsx'
import './pcapply.css'

const EVENTS = [
  { id: 'turned60', icon: '🎂', patch: p => ({ age: Math.max(p.age || 0, 60) }) },
  { id: 'college', icon: '🎓', child: true, patch: () => ({ is_student: true, education_level: 'college' }) },
  { id: 'lostjob', icon: '💼', patch: () => ({ monthly_income: 0, annual_income: 0, occupation: 'none' }) },
  { id: 'widowed', icon: '🕊️', patch: () => ({ marital_status: 'widow' }) },
  { id: 'disability', icon: '♿', patch: () => ({ disability: true }) },
  { id: 'moved', icon: '🏠', patch: () => ({}) },
]
const CHILD = ['daughter', 'son']

export default function LifeEventsPC() {
  const [state] = useStore()
  const [T, lang] = useT()
  const nav = useNavigate()
  const { schemes, error } = useSchemes()
  const me = actions.activeProfile() || state.profiles[0] || null
  const [pickChild, setPickChild] = useState(false)
  const [result, setResult] = useState(null)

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

  if (!me) return (
    <PCLayout title={T('life_title')} back>
      <div className="pca"><div className="pca-card"><p>{T('no_profile')}</p><Button onClick={() => nav('/who')}>{T('start')}</Button></div></div>
    </PCLayout>)

  const children = state.profiles.filter(p => CHILD.includes(p.relation))
  return (
    <PCLayout title={T('life_title')} subtitle={T('life_sub', { name: me.name || relLabel(T, me.relation) })} back>
      <div className="pca">
        {error ? <div className="pca-card tone-red">{T('load_error')}</div> : null}
        {!schemes && !error ? <Spinner /> : null}
        <div className="pca-tiles">
          {EVENTS.map(ev => (
            <button key={ev.id} type="button" className={`pca-tile${result?.ev.id === ev.id || (pickChild && ev.child) ? ' on' : ''}`}
              disabled={!schemes} onClick={() => tap(ev)}>
              <span className="ic">{ev.icon}</span><span className={langCls(lang)}>{T('ev_' + ev.id)}</span>
            </button>
          ))}
        </div>

        {pickChild ? (
          <div className="pca-card tone-accent">
            <div className="pca-card-head"><h3 className={langCls(lang)}>{T('which_child')}</h3></div>
            <div className="pca-btn-row">
              {children.map(c => <button key={c.id} type="button" className="btn btn-secondary pca-sm" onClick={() => apply(EVENTS[1], c)}>{c.relation === 'son' ? '👦' : '👧'} {c.name || relLabel(T, c.relation)}</button>)}
              <button type="button" className="btn btn-ghost pca-sm" onClick={() => newChild('daughter')}>➕ {T('add_child', { rel: relLabel(T, 'daughter') })}</button>
              <button type="button" className="btn btn-ghost pca-sm" onClick={() => newChild('son')}>➕ {T('add_child', { rel: relLabel(T, 'son') })}</button>
            </div>
          </div>
        ) : null}

        {result ? (
          result.ev.id === 'moved' ? (
            <div className="pca-card">
              <p style={{ marginTop: 0 }} className={langCls(lang)}>{T('moved_note')}</p>
              <Button onClick={() => nav('/wallet')}>📷 {T('update_address')}</Button>
            </div>
          ) : (<>
            <div className={`pca-card${result.matches.length ? ' tone-green' : ''}`} style={{ display: 'flex', alignItems: 'center', gap: 20, justifyContent: 'space-between', flexWrap: 'wrap' }}>
              <div>
                <div className={`pca-unlock ${langCls(lang) || ''}`} style={result.matches.length ? null : { color: 'var(--ink)' }}>
                  {result.matches.length ? `🎉 ${T('n_unlocked', { n: result.matches.length })}` : T('none_unlocked')}
                </div>
                {result.total > 0 ? <div style={{ fontSize: '1.2rem', fontWeight: 700 }}>+ {inr(result.total)} {T('per_year')}</div> : null}
                {result.profile.relation !== 'self' || result.profile.name ? <div className="pca-muted">{forLabel(T, result.profile)}</div> : null}
              </div>
              <Button onClick={() => { actions.setActive(result.profile.id); nav('/results') }}>{T('see_all')} →</Button>
            </div>
            {result.matches.length ? <div className="pca-cards">{result.matches.map(m => <SchemeCard key={m.scheme.id} match={m} highlight />)}</div> : null}
          </>)
        ) : (!pickChild && schemes ? <div className="pca-card pca-empty"><div className="big">✨</div><p className={langCls(lang)}>{t('pca_lifeEmpty', lang)}</p></div> : null)}
      </div>
    </PCLayout>
  )
}

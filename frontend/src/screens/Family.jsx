// Owner: A5. Family profiles: list, switch, add, remove.
import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { useStore, actions } from '../lib/store'
import Layout from '../components/Layout.jsx'
import { Button, Card, Chip } from '../components/ui.jsx'
import { M, useSchemes, useT, relLabel, inr } from './Results.jsx'

const RELATIONS = ['self', 'spouse', 'daughter', 'son', 'mother', 'father', 'other']
const ICON = { self: '🙋', spouse: '💑', daughter: '👧', son: '👦', mother: '👵', father: '👴', other: '🧑' }

export default function Family() {
  const [state] = useStore()
  const [T] = useT()
  const nav = useNavigate()
  const { schemes } = useSchemes()
  const [adding, setAdding] = useState(false)

  const add = relation => {
    const id = actions.upsertProfile({ relation, name: '', answered: {} })
    actions.setActive(id)
    nav('/wallet')
  }
  const remove = p => { if (confirm(T('remove_confirm', { name: p.name || relLabel(T, p.relation) }))) actions.removeProfile(p.id) }

  return (
    <Layout title={T('family_title')} back>
      <div className="stack">
        {state.profiles.length === 0 ? <Card><p>{T('family_empty')}</p></Card> : null}
        {state.profiles.map(p => {
          const active = p.id === state.activeProfileId
          const ms = schemes ? M.matchSchemes(p, schemes).filter(m => m.status !== 'check') : null
          const tot = ms ? M.totalUnclaimed(ms, p) : 0
          return (
            <Card key={p.id} tone={active ? 'green' : undefined}>
              <div className="row" style={{ gap: 12, alignItems: 'center' }}>
                <div style={{ fontSize: 36 }}>{ICON[p.relation] || '🧑'}</div>
                <div style={{ flex: 1 }}>
                  <strong style={{ fontSize: 18 }}>{p.name || relLabel(T, p.relation)}</strong>
                  <div className="muted">{relLabel(T, p.relation)}{p.age != null ? ` · ${p.age}` : ''}</div>
                  <div>{ms ? T('n_matches', { n: ms.length }) : '…'}{tot > 0 ? ` · ${inr(tot)} ${T('per_year')}` : ''}</div>
                </div>
                {active ? <Chip tone="green">{T('active')}</Chip> : null}
              </div>
              <div className="row" style={{ gap: 8, marginTop: 10, flexWrap: 'wrap' }}>
                {!active ? <Button variant="primary" onClick={() => actions.setActive(p.id)}>{T('switch_to')}</Button> : null}
                <Button variant="secondary" onClick={() => { actions.setActive(p.id); nav('/results') }}>{T('see_benefits')}</Button>
                <Button variant="ghost" onClick={() => remove(p)}>🗑 {T('remove')}</Button>
              </div>
            </Card>
          )
        })}

        {adding ? (
          <Card>
            <p><strong>{T('who_add')}</strong></p>
            <div className="stack">
              {RELATIONS.filter(r => r !== 'self' || !state.profiles.some(p => p.relation === 'self')).map(r => (
                <Button key={r} variant="secondary" big onClick={() => add(r)}>{ICON[r]} {relLabel(T, r)}</Button>
              ))}
              <Button variant="ghost" onClick={() => setAdding(false)}>{T('cancel')}</Button>
            </div>
          </Card>
        ) : <Button variant="primary" big onClick={() => setAdding(true)}>➕ {T('btn_family')}</Button>}
      </div>
    </Layout>
  )
}

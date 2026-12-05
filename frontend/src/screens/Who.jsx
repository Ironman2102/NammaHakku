// Owner: A3. For me / for a family member.
import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import Layout from '../components/Layout.jsx'
import { Button, Steps } from '../components/ui.jsx'
import { useStore } from '../lib/store.js'
import { useT } from '../i18n/index.js'

const RELATIONS = ['mother', 'father', 'spouse', 'son', 'daughter', 'other']

export default function Who() {
  const nav = useNavigate()
  const tr = useT()
  const [state, actions] = useStore()
  const [mode, setMode] = useState(null)   // null | 'family'
  const [rel, setRel] = useState(null)

  const create = relation => {
    // Reuse an untouched profile with the same relation instead of piling up empties.
    const empty = state.profiles.find(p => p.relation === relation && !p.name && !Object.keys(p.answered || {}).length)
    const id = empty ? empty.id : actions.upsertProfile({ relation })
    actions.setActive(id)
    nav('/wallet')
  }

  return (
    <Layout title={tr('who_title')}>
      <Steps current={2} total={4} />
      <h2 style={{ marginTop: 4 }}>{tr('who_q')}</h2>
      <button type="button" className="choice" onClick={() => create('self')}>
        <span className="c-ico" aria-hidden="true">🙋‍♀️</span>
        <span className="stack" style={{ gap: 2 }}>
          <span>{tr('who_me')}</span>
          <span className="muted" style={{ fontWeight: 400 }}>{tr('who_me_sub')}</span>
        </span>
      </button>
      <button type="button" className={`choice${mode === 'family' ? ' selected' : ''}`} onClick={() => setMode('family')}>
        <span className="c-ico" aria-hidden="true">👨‍👩‍👧</span>
        <span className="stack" style={{ gap: 2 }}>
          <span>{tr('who_family')}</span>
          <span className="muted" style={{ fontWeight: 400 }}>{tr('who_family_sub')}</span>
        </span>
      </button>
      {mode === 'family' ? (
        <div className="card stack">
          <h3>{tr('who_relation')}</h3>
          <div className="chip-grid">
            {RELATIONS.map(r => (
              <button key={r} type="button" className="chip chip-grey" aria-pressed={rel === r} onClick={() => setRel(r)}>{tr('rel_' + r)}</button>
            ))}
          </div>
        </div>
      ) : null}
      {mode === 'family' ? (
        <div className="actions">
          <Button big disabled={!rel} onClick={() => create(rel)}>{tr('continue')} →</Button>
        </div>
      ) : null}
    </Layout>
  )
}

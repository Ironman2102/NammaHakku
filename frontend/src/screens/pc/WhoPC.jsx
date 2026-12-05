// Owner: A-PCShell. Desktop "who are we checking for?" chooser → /wallet.
import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import PCLayout from '../../components/pc/PCLayout.jsx'
import { useStore } from '../../lib/store.js'
import { useT } from '../../i18n/index.js'
import './pages-pc.css'

const RELATIONS = [['mother', '👵'], ['father', '👴'], ['spouse', '💑'], ['son', '👦'], ['daughter', '👧'], ['other', '🧑']]

export default function WhoPC() {
  const nav = useNavigate()
  const tr = useT()
  const [state, actions] = useStore()
  const [mode, setMode] = useState(null)
  const [rel, setRel] = useState(null)
  const create = relation => {
    const empty = state.profiles.find(p => p.relation === relation && !p.name && !Object.keys(p.answered || {}).length)
    const id = empty ? empty.id : actions.upsertProfile({ relation })
    actions.setActive(id)
    nav('/wallet')
  }
  return (
    <PCLayout title={tr('who_title')} subtitle={tr('who_q')} back>
      <div className="pc-grid-2">
        <button type="button" className="ppc-choice" onClick={() => create('self')}>
          <span className="ppc-choice-ico" aria-hidden="true">🙋‍♀️</span>
          <span className="ppc-choice-t">{tr('who_me')}</span>
          <span className="muted">{tr('who_me_sub')}</span>
          <span className="ppc-choice-go">→</span>
        </button>
        <button type="button" className={`ppc-choice${mode === 'family' ? ' is-on' : ''}`} onClick={() => setMode('family')} aria-pressed={mode === 'family'}>
          <span className="ppc-choice-ico" aria-hidden="true">👨‍👩‍👧</span>
          <span className="ppc-choice-t">{tr('who_family')}</span>
          <span className="muted">{tr('who_family_sub')}</span>
          <span className="ppc-choice-go">↓</span>
        </button>
      </div>
      {mode === 'family' ? (
        <section className="pc-card anim-slide">
          <h3>{tr('who_relation')}</h3>
          <div className="ppc-rels">
            {RELATIONS.map(([r, ico]) => (
              <button key={r} type="button" aria-pressed={rel === r} onClick={() => setRel(r)}><span aria-hidden="true">{ico}</span>{tr('rel_' + r)}</button>
            ))}
          </div>
          <div><button type="button" className="btn btn-primary" disabled={!rel} onClick={() => create(rel)}>{tr('continue')} →</button></div>
        </section>
      ) : null}
    </PCLayout>
  )
}

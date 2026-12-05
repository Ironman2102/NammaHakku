// Owner: A-PCApply – desktop family grid (/family). Logic mirrors screens/Family.jsx (phone, untouched).
import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import PCLayout from '../../components/pc/PCLayout.jsx'
import { Chip } from '../../components/ui.jsx'
import { useStore, actions } from '../../lib/store.js'
import { M, useSchemes, useT, relLabel, inr } from '../Results.jsx'
import { t } from '../../i18n/index.js'
import { langCls } from './pcaShared.jsx'
import './pcapply.css'

const RELATIONS = ['self', 'spouse', 'daughter', 'son', 'mother', 'father', 'other']
const ICON = { self: '🙋', spouse: '💑', daughter: '👧', son: '👦', mother: '👵', father: '👴', other: '🧑' }

export default function FamilyPC() {
  const [state] = useStore()
  const [T, lang] = useT()
  const nav = useNavigate()
  const { schemes } = useSchemes()
  const [adding, setAdding] = useState(false)

  const add = relation => {
    const id = actions.upsertProfile({ relation, name: '', answered: {} })
    actions.setActive(id)
    nav('/wallet')
  }
  const remove = p => { if (confirm(T('remove_confirm', { name: p.name || relLabel(T, p.relation) }))) actions.removeProfile(p.id) }

  const rows = state.profiles.map(p => {
    const ms = schemes ? M.matchSchemes(p, schemes).filter(m => m.status !== 'check') : null
    return { p, ms, tot: ms ? M.totalUnclaimed(ms, p) : 0 }
  })
  const famTotal = rows.reduce((s, r) => s + r.tot, 0)

  return (
    <PCLayout title={T('family_title')} subtitle={tr(t('pca_famMembers', lang), state.profiles.length)} back
      actions={<button type="button" className="btn btn-primary pca-sm" onClick={() => setAdding(true)}>➕ {T('btn_family')}</button>}
      aside={schemes && rows.length ? (
        <div className="pca pca-sticky">
          <div className="pca-card tone-green">
            <div className={`pca-muted ${langCls(lang) || ''}`}>{t('pca_famTotal', lang)}</div>
            <div className="pca-unlock">{inr(famTotal)} <span style={{ fontSize: '1rem' }}>{T('per_year')}</span></div>
            <div style={{ marginTop: 10, display: 'flex', flexDirection: 'column', gap: 6 }}>
              {rows.map(({ p, tot }) => (
                <div key={p.id} style={{ display: 'flex', justifyContent: 'space-between', gap: 8 }}>
                  <span>{ICON[p.relation] || '🧑'} {p.name || relLabel(T, p.relation)}</span><b>{inr(tot)}</b>
                </div>
              ))}
            </div>
          </div>
        </div>) : null}>
      <div className="pca">
        {state.profiles.length === 0 ? <div className="pca-card"><p>{T('family_empty')}</p></div> : null}
        <div className="pca-grid-auto">
          {rows.map(({ p, ms, tot }) => {
            const active = p.id === state.activeProfileId
            return (
              <div key={p.id} className={`pca-card pca-member${active ? ' active' : ''}`}>
                <div className="top">
                  <div className="av">{ICON[p.relation] || '🧑'}</div>
                  <div style={{ flex: 1, minWidth: 0 }}>
                    <div className="nm">{p.name || relLabel(T, p.relation)}</div>
                    <div className="pca-muted">{relLabel(T, p.relation)}{p.age != null ? ` · ${p.age}` : ''}</div>
                  </div>
                  {active ? <Chip tone="green">{T('active')}</Chip> : null}
                </div>
                <div>
                  <div className="money">{ms ? inr(tot) : '…'} <span style={{ fontSize: '.95rem', fontWeight: 600 }}>{T('per_year')}</span></div>
                  <div className={langCls(lang)}>{ms ? T('n_matches', { n: ms.length }) : '…'}</div>
                </div>
                <div className="pca-actions" style={{ marginTop: 'auto' }}>
                  {!active ? <button type="button" className="btn btn-primary pca-sm" onClick={() => actions.setActive(p.id)}>{T('switch_to')}</button> : null}
                  <button type="button" className="btn btn-secondary pca-sm" onClick={() => { actions.setActive(p.id); nav('/results') }}>{T('see_benefits')}</button>
                  <button type="button" className="btn btn-ghost pca-sm" onClick={() => remove(p)}>🗑 {T('remove')}</button>
                </div>
              </div>
            )
          })}
          <div className="pca-addtile" role={adding ? undefined : 'button'} tabIndex={adding ? undefined : 0}
            onClick={adding ? undefined : () => setAdding(true)} onKeyDown={e => { if (!adding && e.key === 'Enter') setAdding(true) }}
            style={adding ? { cursor: 'default', background: 'var(--card)' } : undefined}>
            {adding ? (<>
              <strong className={langCls(lang)}>{T('who_add')}</strong>
              <div className="pca-reltiles">
                {RELATIONS.filter(r => r !== 'self' || !state.profiles.some(p => p.relation === 'self')).map(r => (
                  <button key={r} type="button" className="btn btn-secondary pca-sm" onClick={() => add(r)}>{ICON[r]} {relLabel(T, r)}</button>
                ))}
              </div>
              <button type="button" className="btn btn-ghost pca-sm" onClick={() => setAdding(false)}>{T('cancel')}</button>
            </>) : (<><span style={{ fontSize: 40 }}>➕</span><span className={langCls(lang)}>{T('btn_family')}</span></>)}
          </div>
        </div>
      </div>
    </PCLayout>
  )
}

const tr = (s, n) => s.replaceAll('{n}', n)

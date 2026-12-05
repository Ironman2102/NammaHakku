// Owner: A3. Language, profiles, delete all data.
import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import Layout from '../components/Layout.jsx'
import { Button, Card, Chip } from '../components/ui.jsx'
import { useStore } from '../lib/store.js'
import { useT } from '../i18n/index.js'
import { LangToggle } from './Home.jsx'

const REL_ICO = { self: '🙋', spouse: '💑', son: '👦', daughter: '👧', father: '👴', mother: '👵', other: '🧑' }

export default function Settings() {
  const nav = useNavigate()
  const tr = useT()
  const [state, actions] = useStore()
  const [confirming, setConfirming] = useState(false)

  const wipe = () => { actions.clearAll(); nav('/', { replace: true }) }

  return (
    <Layout title={tr('settings_title')}>
      <Card>
        <h3>{tr('settings_lang')}</h3>
        <LangToggle />
      </Card>

      <Card>
        <h3>{tr('settings_profiles')}</h3>
        {state.profiles.length ? (
          <div>
            {state.profiles.map(p => (
              <div key={p.id} className="list-item" onClick={() => actions.setActive(p.id)} style={{ cursor: 'pointer' }}>
                <div className="avatar" aria-hidden="true">{REL_ICO[p.relation] || '🧑'}</div>
                <div className="grow">
                  <div style={{ fontWeight: 600 }}>{p.name || tr('unnamed')}</div>
                  <div className="muted">{tr('rel_' + (p.relation || 'other'))}{p.age ? ` · ${p.age}` : ''}{p.district ? ` · ${p.district}` : ''}</div>
                </div>
                {state.activeProfileId === p.id ? <Chip tone="green">{tr('settings_active')}</Chip> : null}
              </div>
            ))}
          </div>
        ) : <p className="muted">{tr('settings_no_profiles')}</p>}
      </Card>

      <Card tone="red">
        <h3>🔒 {tr('settings_privacy')}</h3>
        <p className="muted">{tr('settings_privacy_text')}</p>
        {confirming ? (
          <div className="stack">
            <p style={{ fontWeight: 600, color: 'var(--red)' }}>{tr('settings_delete_confirm')}</p>
            <div className="row">
              <Button variant="secondary" className="grow" onClick={() => setConfirming(false)}>{tr('cancel')}</Button>
              <Button className="grow btn-danger" onClick={wipe}>{tr('delete')}</Button>
            </div>
          </div>
        ) : (
          <Button variant="secondary" onClick={() => setConfirming(true)} style={{ borderColor: 'var(--red)', color: 'var(--red)' }}>🗑️ {tr('settings_delete')}</Button>
        )}
      </Card>
      <p className="muted center">NammaHakku – ನಮ್ಮ ಹಕ್ಕು</p>
    </Layout>
  )
}

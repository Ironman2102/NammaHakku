// Owner: A3. Privacy promise.
import { useNavigate } from 'react-router-dom'
import Layout from '../components/Layout.jsx'
import SpeakButton from '../components/SpeakButton.jsx'
import { Button, Card, Steps } from '../components/ui.jsx'
import { useStore } from '../lib/store.js'
import { LANG_CODE } from '../lib/api.js'
import { useT } from '../i18n/index.js'

const LINES = [
  { ico: '📱', k: 'privacy_1' },
  { ico: '🙈', k: 'privacy_2' },
  { ico: '🤝', k: 'privacy_3' },
]

export default function Privacy() {
  const nav = useNavigate()
  const tr = useT()
  const [state, actions] = useStore()
  const ok = () => { actions.patch({ privacyAccepted: true }); nav('/who') }
  return (
    <Layout title={tr('privacy_title')}>
      <Steps current={1} total={4} />
      <div className="center stack" style={{ gap: 8, paddingTop: 4 }}>
        <div style={{ fontSize: '3.2rem', lineHeight: 1 }} aria-hidden="true">🛡️</div>
        <h2>{tr('privacy_title')}</h2>
        <p className="muted">{tr('privacy_intro')}</p>
        <SpeakButton text={tr('privacy_speak')} lang={LANG_CODE[state.lang] || 'kn-IN'} />
      </div>
      <Card>
        {LINES.map((l, i) => (
          <div key={l.k}>
            {i ? <div className="divider" style={{ marginBottom: 12 }} /> : null}
            <div className="promise">
              <div className="p-ico" aria-hidden="true">{l.ico}</div>
              <div>
                <div className="p-text">{tr(l.k)}</div>
                <div className="p-sub">{tr(l.k + '_sub')}</div>
              </div>
            </div>
          </div>
        ))}
      </Card>
      <div className="actions">
        <Button big onClick={ok}>✓ {tr('privacy_ok')}</Button>
      </div>
    </Layout>
  )
}

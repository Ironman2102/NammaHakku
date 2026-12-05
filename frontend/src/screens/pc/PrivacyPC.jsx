// Owner: A-PCShell. Desktop privacy promise.
import { useNavigate } from 'react-router-dom'
import PCLayout from '../../components/pc/PCLayout.jsx'
import SpeakButton from '../../components/SpeakButton.jsx'
import { useStore } from '../../lib/store.js'
import { LANG_CODE } from '../../lib/api.js'
import { useT } from '../../i18n/index.js'
import './pages-pc.css'

const LINES = [{ ico: '📱', k: 'privacy_1', n: '01' }, { ico: '🙈', k: 'privacy_2', n: '02' }, { ico: '🤝', k: 'privacy_3', n: '03' }]

export default function PrivacyPC() {
  const nav = useNavigate()
  const tr = useT()
  const [state, actions] = useStore()
  const ok = () => { actions.patch({ privacyAccepted: true }); nav('/who') }
  return (
    <PCLayout title={tr('privacy_title')} subtitle={tr('privacy_intro')}
      actions={<SpeakButton text={tr('privacy_speak')} lang={LANG_CODE[state.lang] || 'kn-IN'} />}>
      <div className="pc-grid-3">
        {LINES.map(l => (
          <div key={l.k} className="pc-card ppc-promise">
            <div className="ppc-promise-top"><span className="ppc-ico" aria-hidden="true">{l.ico}</span><span className="ppc-num">{l.n}</span></div>
            <h3>{tr(l.k)}</h3>
            <p className="muted">{tr(l.k + '_sub')}</p>
          </div>
        ))}
      </div>
      <div className="pc-card is-dark ppc-band grain">
        <div className="grow">
          <span className="mono-label accent">🛡️ {tr('privacy_title')}</span>
          <p className="ppc-band-txt">{tr('privacy_speak')}</p>
        </div>
        <button type="button" className="btn btn-primary btn-big" style={{ width: 'auto' }} onClick={ok}>✓ {tr('privacy_ok')} →</button>
      </div>
    </PCLayout>
  )
}

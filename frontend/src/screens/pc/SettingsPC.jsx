// Owner: A-PCShell. Desktop Settings: language, people on this device, delete all data.
import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import PCLayout, { PCIcon } from '../../components/pc/PCLayout.jsx'
import { Chip } from '../../components/ui.jsx'
import { useStore } from '../../lib/store.js'
import { useT, LANGS } from '../../i18n/index.js'
import './pages-pc.css'

const REL_ICO = { self: '🙋', spouse: '💑', son: '👦', daughter: '👧', father: '👴', mother: '👵', other: '🧑' }
const X = {
  en: { sub: 'Language, the people you check for, and your data – all kept on this device.', add: 'Add family member', docs: 'docs', switch: 'Switch', storage: 'Stored on this device', profiles: 'profiles', applications: 'applications', documents: 'documents', note: 'No account, no server copy – nothing leaves this browser unless you apply.' },
  kn: { sub: 'ಭಾಷೆ, ನೀವು ಪರಿಶೀಲಿಸುವ ಜನರು ಮತ್ತು ನಿಮ್ಮ ಮಾಹಿತಿ – ಎಲ್ಲವೂ ಈ ಸಾಧನದಲ್ಲೇ.', add: 'ಕುಟುಂಬದ ಸದಸ್ಯರನ್ನು ಸೇರಿಸಿ', docs: 'ದಾಖಲೆ', switch: 'ಆಯ್ಕೆ', storage: 'ಈ ಸಾಧನದಲ್ಲಿ ಉಳಿಸಲಾಗಿದೆ', profiles: 'ಪ್ರೊಫೈಲ್', applications: 'ಅರ್ಜಿಗಳು', documents: 'ದಾಖಲೆಗಳು', note: 'ಖಾತೆ ಇಲ್ಲ, ಸರ್ವರ್ ಪ್ರತಿ ಇಲ್ಲ – ನೀವು ಅರ್ಜಿ ಹಾಕುವವರೆಗೆ ಏನೂ ಹೊರಗೆ ಹೋಗುವುದಿಲ್ಲ.' },
  hi: { sub: 'भाषा, जिनके लिए आप जाँचते हैं, और आपका डेटा – सब इसी डिवाइस पर।', add: 'परिवार का सदस्य जोड़ें', docs: 'दस्तावेज़', switch: 'चुनें', storage: 'इसी डिवाइस पर सहेजा', profiles: 'प्रोफ़ाइल', applications: 'आवेदन', documents: 'दस्तावेज़', note: 'कोई खाता नहीं, सर्वर पर कॉपी नहीं – आवेदन करने तक कुछ बाहर नहीं जाता।' },
}

export default function SettingsPC() {
  const nav = useNavigate()
  const tr = useT()
  const [state, actions] = useStore()
  const x = X[state.lang] || X.en
  const [confirming, setConfirming] = useState(false)
  const wipe = () => { actions.clearAll(); nav('/', { replace: true }) }
  const nDocs = Object.values(state.docs || {}).reduce((a, d) => a + Object.keys(d || {}).length, 0)

  const aside = (
    <div className="pc-card">
      <span className="pc-section-label">{x.storage}</span>
      <div className="ppc-stats">
        <div><b>{state.profiles.length}</b><span>{x.profiles}</span></div>
        <div><b>{nDocs}</b><span>{x.documents}</span></div>
        <div><b>{state.applications.length}</b><span>{x.applications}</span></div>
      </div>
      <p className="muted small">🔒 {x.note}</p>
    </div>
  )

  return (
    <PCLayout title={tr('settings_title')} subtitle={x.sub} aside={aside}>
      <section className="pc-card">
        <h3>{tr('settings_lang')}</h3>
        <div className="ppc-langs" role="group" aria-label="Language">
          {LANGS.map(l => (
            <button key={l.code} type="button" lang={l.code} aria-pressed={state.lang === l.code} onClick={() => actions.setLang(l.code)}>
              <span className="big">{l.label}</span><span className="code">{l.code.toUpperCase()}</span>
            </button>
          ))}
        </div>
      </section>

      <section className="pc-card">
        <div className="pc-toolbar">
          <h3>{tr('settings_profiles')}</h3>
          <button type="button" className="btn btn-secondary btn-sm" onClick={() => nav('/who')}>+ {x.add}</button>
        </div>
        {state.profiles.length ? (
          <table className="pc-table">
            <tbody>
              {state.profiles.map(p => {
                const on = state.activeProfileId === p.id
                const nd = Object.keys(state.docs?.[p.id] || {}).length
                return (
                  <tr key={p.id} onClick={() => actions.setActive(p.id)} style={{ cursor: 'pointer' }}>
                    <td style={{ width: 60 }}><span className="avatar" aria-hidden="true">{REL_ICO[p.relation] || '🧑'}</span></td>
                    <td><b>{p.name || tr('unnamed')}</b><div className="muted small">{tr('rel_' + (p.relation || 'other'))}{p.age ? ` · ${p.age}` : ''}{p.district ? ` · ${p.district}` : ''}</div></td>
                    <td className="muted small">{nd} {x.docs}</td>
                    <td style={{ textAlign: 'right' }}>{on ? <Chip tone="green">{tr('settings_active')}</Chip> : <button type="button" className="btn btn-ghost btn-sm">{x.switch}</button>}</td>
                  </tr>
                )
              })}
            </tbody>
          </table>
        ) : <p className="muted">{tr('settings_no_profiles')}</p>}
      </section>

      <section className="pc-card is-danger">
        <h3>🔒 {tr('settings_privacy')}</h3>
        <p className="muted">{tr('settings_privacy_text')}</p>
        {confirming ? (
          <div className="ppc-confirm">
            <p>{tr('settings_delete_confirm')}</p>
            <div className="row">
              <button type="button" className="btn btn-secondary" onClick={() => setConfirming(false)}>{tr('cancel')}</button>
              <button type="button" className="btn btn-danger" onClick={wipe}>🗑️ {tr('delete')}</button>
            </div>
          </div>
        ) : (
          <div><button type="button" className="btn btn-secondary ppc-del" onClick={() => setConfirming(true)}>🗑️ {tr('settings_delete')}</button></div>
        )}
      </section>
    </PCLayout>
  )
}

// Owner: A-PCDocs. /letter on PC – letter in (left) → 3 explanation cards (right). Phone: screens/Letter.jsx.
import { useRef, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { SFP_COMPLAINT } from '../Rti.jsx'
import PCLayout from '../../components/pc/PCLayout.jsx'
import { Button, Spinner } from '../../components/ui.jsx'
import SpeakButton from '../../components/SpeakButton.jsx'
import { useStore } from '../../lib/store.js'
import { api, LANG_CODE } from '../../lib/api.js'
import { redact, fill } from '../../lib/privacy.js'
import { t } from '../../i18n/index.js'
import { readImage, parsePensionLetter, mentionsOrdinaryFamilyPension } from '../../lib/ocr.js'
import './pcdocs.css'

const PARTS = [['says', 'l_says', '📄'], ['todo', 'l_todo', '✅'], ['deadline', 'l_deadline', '📅']]

export default function LetterPC() {
  const [state, actions] = useStore()
  const nav = useNavigate()
  const lang = state.lang
  const tr = k => t(k, lang)
  const profile = actions.activeProfile() || {}
  const [text, setText] = useState('')
  const [ocr, setOcr] = useState(null)
  const [busy, setBusy] = useState(false)
  const [err, setErr] = useState('')
  const [res, setRes] = useState(null)
  const [preview, setPreview] = useState(null)
  const [drag, setDrag] = useState(false)
  const gal = useRef(null)

  async function readPhoto(src) {
    setErr(''); setRes(null); setOcr(0)
    setPreview(typeof src === 'string' ? src : URL.createObjectURL(src))
    try { setText((await readImage(src, setOcr)).trim()) } catch (e) { console.warn(e); setErr(tr('w_err')) } finally { setOcr(null) }
  }
  const pickFile = f => { if (f && f.type?.startsWith('image/')) readPhoto(f) }

  async function explain() {
    if (!text.trim()) return
    setBusy(true); setErr(''); setRes(null)
    const pf = parsePensionLetter(text)
    if (profile.id && Object.keys(pf).length) actions.upsertProfile({ id: profile.id, ...pf, answered: { ...(profile.answered || {}), ...Object.fromEntries(Object.keys(pf).map(k => [k, true])) } })
    try { setRes(await api.letter(redact(text, profile), LANG_CODE[lang])) } catch (e) { console.warn(e); setErr(tr('l_err')) } finally { setBusy(false) }
  }

  const owedSpecial = mentionsOrdinaryFamilyPension(text) && profile.death_due_to_service === true
  const needsIncome = /income\s*certificate|ಆದಾಯ\s*ಪ್ರಮಾಣ|आय\s*प्रमाण/i.test(text + ' ' + JSON.stringify(res?.en || {}))
  const reading = ocr != null

  const reset = () => { setRes(null); setText(''); setPreview(null); setErr('') }

  const right = (
    <section className="pcd-explain">
      <h3 className="pcd-h" style={{ margin: 0 }}>{tr('pcw_letter_out')}</h3>
      {busy ? <div className="pcd-card pcd-row"><Spinner /><span>{tr('l_working')}</span></div> : null}
      {err ? <div className="pcd-card" style={{ borderLeft: '5px solid var(--danger)' }}><p style={{ margin: 0, color: 'var(--danger)' }}>⚠️ {err}</p></div> : null}
      {!res && !busy ? (
        <div className="pcd-empty"><div className="pcd-empty-icon" aria-hidden="true">💬</div><p style={{ margin: '8px 0 0' }}>{tr('pcw_letter_empty')}</p></div>
      ) : null}
      {res ? <>
        {PARTS.map(([k, key, icon]) => {
          const local = fill(res.local?.[k] || '', profile)
          const en = fill(res.en?.[k] || '', profile)
          const main = lang === 'en' ? en : (local || en)
          return (
            <div key={k} className={`pcd-card pcd-explain-card ${k}`}>
              <div className="pcd-row" style={{ justifyContent: 'space-between' }}>
                <div className="pcd-explain-title">{icon} {tr(key)}</div>
                <SpeakButton text={main} lang={LANG_CODE[lang]} />
              </div>
              <p className={`pcd-explain-main${lang === 'kn' ? ' kn' : ''}`}>{main || '—'}</p>
              {lang !== 'en' && en ? <p className="pcd-explain-en">{en}</p> : null}
            </div>
          )
        })}
        {owedSpecial ? (
          <div className="pcd-card pcd-sfp">
            <div className="pcd-row" style={{ justifyContent: 'space-between' }}>
              <div style={{ fontWeight: 800, fontSize: '1.15rem', color: 'var(--success-ink)' }}>⚠️ {tr('l_sfp_title')}</div>
              <SpeakButton text={tr('l_sfp_body')} lang={LANG_CODE[lang]} />
            </div>
            <p className={lang === 'kn' ? 'kn' : undefined} style={{ fontSize: '1.1rem', margin: '8px 0 12px', lineHeight: 1.5 }}>{tr('l_sfp_body')}</p>
            <Button big onClick={() => nav('/rti', { state: { complaint: SFP_COMPLAINT } })}>📝 {tr('l_sfp_btn')}</Button>
          </div>
        ) : null}
        <div className="pcd-row" style={{ flexWrap: 'wrap' }}>
          {needsIncome ? <Link to="/results" className="btn btn-primary btn-big" style={{ textDecoration: 'none' }}>{tr('l_income')}</Link> : null}
          <Button variant="secondary" onClick={reset}>↺ {tr('l_again')}</Button>
        </div>
      </> : null}
    </section>
  )

  return (
    <PCLayout title={tr('l_title')} subtitle={tr('l_ask')}
      actions={<SpeakButton text={tr('l_ask')} lang={LANG_CODE[lang]} />}>
      <div className="pcd-two" style={{ gridTemplateColumns: "minmax(0, 1fr) minmax(0, 1fr)" }}>
        <section className="pcd">
          <div className="pcd-card">
            <h3 className="pcd-h">{tr('pcw_letter_in')}</h3>
            <div className={`pcd-drop${drag ? ' on' : ''}`}
              onDragOver={e => { e.preventDefault(); setDrag(true) }}
              onDragLeave={e => { if (!e.currentTarget.contains(e.relatedTarget)) setDrag(false) }}
              onDrop={e => { e.preventDefault(); setDrag(false); pickFile(e.dataTransfer?.files?.[0]) }}>
              {preview ? <img src={preview} alt="" style={{ height: 96, maxWidth: 140, objectFit: 'cover', borderRadius: 8, border: '1px solid var(--border)' }} />
                : <span className="pcd-drop-icon" aria-hidden="true">⬇</span>}
              <div style={{ flex: 1, minWidth: 180 }}>
                <div style={{ fontWeight: 800 }}>{tr('pcw_drop_letter')}</div>
                <span className="pcd-muted">{tr('pcw_drop_or')}</span>
              </div>
              <Button disabled={reading || busy} onClick={() => gal.current?.click()}>📁 {tr('pcw_choose')}</Button>
              <input ref={gal} type="file" accept="image/*" hidden onChange={e => { const f = e.target.files?.[0]; e.target.value = ''; pickFile(f) }} />
            </div>
            {reading ? <div className="pcd-reading" role="status" style={{ marginTop: 10 }}>
              {tr('w_reading')} {ocr ? ocr + '%' : ''}
              <div className="pcd-bar"><div style={{ width: (ocr || 3) + '%' }} /></div>
            </div> : null}

            <label style={{ display: 'block', marginTop: 16 }}>
              <span className="pcd-flabel" style={{ marginBottom: 6 }}>{tr('l_or')}</span>
              <textarea className="pcd-letter-text" value={text} onChange={e => setText(e.target.value)} placeholder={tr('l_placeholder')} />
            </label>
            <p className="pcd-private" style={{ marginTop: 10 }}>{tr('l_private')}</p>
            <div className="pcd-row" style={{ marginTop: 14, flexWrap: 'wrap' }}>
              <Button big disabled={!text.trim() || busy || reading} onClick={explain}>💬 {tr('l_explain')}</Button>
              <Button variant="ghost" disabled={reading || busy} onClick={() => readPhoto('/samples/letter_sample.png')}>🧪 {tr('l_sample')}</Button>
              <Button variant="ghost" disabled={reading || busy} onClick={() => readPhoto('/samples/family_pension_letter_sample.jpg')}>🧪 {tr('w_ppo')}</Button>
            </div>
          </div>
        </section>
        {right}
      </div>
    </PCLayout>
  )
}

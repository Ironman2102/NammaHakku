// Owner: A4. Letter explainer: photo (on-phone OCR) or typed text → redact → /api/letter → 3 spoken cards.
import { useRef, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { SFP_COMPLAINT } from './Rti.jsx'
import Layout from '../components/Layout.jsx'
import { Button, Card, Spinner } from '../components/ui.jsx'
import SpeakButton from '../components/SpeakButton.jsx'
import { useStore } from '../lib/store.js'
import { api, LANG_CODE } from '../lib/api.js'
import { redact, fill } from '../lib/privacy.js'
import { t } from '../i18n/index.js'
import { readImage, parsePensionLetter, mentionsOrdinaryFamilyPension } from '../lib/ocr.js'

const PARTS = [['says', 'l_says', '📄'], ['todo', 'l_todo', '✅'], ['deadline', 'l_deadline', '📅']]

export default function Letter() {
  const [state, actions] = useStore()
  const nav = useNavigate()
  const tr = k => t(k, state.lang)
  const profile = actions.activeProfile() || {}
  const lang = state.lang
  const [text, setText] = useState('')
  const [ocr, setOcr] = useState(null)       // progress number while reading
  const [busy, setBusy] = useState(false)
  const [err, setErr] = useState('')
  const [res, setRes] = useState(null)
  const cam = useRef(null), gal = useRef(null)

  async function readPhoto(src) {
    setErr(''); setRes(null); setOcr(0)
    try { setText((await readImage(src, setOcr)).trim()) } catch (e) { console.warn(e); setErr(tr('w_err')) } finally { setOcr(null) }
  }
  const onPick = e => { const f = e.target.files?.[0]; e.target.value = ''; if (f) readPhoto(f) }

  async function explain() {
    if (!text.trim()) return
    setBusy(true); setErr(''); setRes(null)
    // a family pension letter also fills the profile (on the phone, no AI) so matching can flag the special family pension
    const pf = parsePensionLetter(text)
    if (profile.id && Object.keys(pf).length) actions.upsertProfile({ id: profile.id, ...pf, answered: { ...(profile.answered || {}), ...Object.fromEntries(Object.keys(pf).map(k => [k, true])) } })
    try { setRes(await api.letter(redact(text, profile), LANG_CODE[lang])) } catch (e) { console.warn(e); setErr(tr('l_err')) } finally { setBusy(false) }
  }

  // Naik Dharambir pattern: only ordinary family pension, but the death certificate says illness aggravated by service
  const owedSpecial = mentionsOrdinaryFamilyPension(text) && profile.death_due_to_service === true

  const needsIncome = /income\s*certificate|ಆದಾಯ\s*ಪ್ರಮಾಣ|आय\s*प्रमाण/i.test(text + ' ' + JSON.stringify(res?.en || {}))
  const reading = ocr != null

  return (
    <Layout title={tr('l_title')} back>
      <div className="stack">
        <div className="row" style={{ gap: 8, alignItems: 'flex-start' }}>
          <h3 style={{ margin: 0, flex: 1 }}>{tr('l_ask')}</h3>
          <SpeakButton text={tr('l_ask')} lang={LANG_CODE[lang]} />
        </div>

        {!res ? <>
          <div className="row" style={{ gap: 8, flexWrap: 'wrap' }}>
            <Button big disabled={reading || busy} onClick={() => cam.current?.click()}>📷 {tr('l_photo')}</Button>
            <Button variant="secondary" disabled={reading || busy} onClick={() => gal.current?.click()}>🖼 {tr('l_gallery')}</Button>
          </div>
          <input ref={cam} type="file" accept="image/*" capture="environment" hidden onChange={onPick} />
          <input ref={gal} type="file" accept="image/*" hidden onChange={onPick} />
          {reading ? <div className="row" style={{ gap: 8, alignItems: 'center' }}><Spinner /><span className="muted">{tr('w_reading')} {ocr ? ocr + '%' : ''}</span></div> : null}

          <label className="field">
            <span>{tr('l_or')}</span>
            <textarea value={text} onChange={e => setText(e.target.value)} rows={8} placeholder={tr('l_placeholder')}
              style={{ width: '100%', fontSize: '1rem', padding: 10, borderRadius: 10, boxSizing: 'border-box', fontFamily: 'inherit' }} />
          </label>
          <p className="muted" style={{ fontSize: '.88rem', margin: 0 }}>{tr('l_private')}</p>
          <Button big disabled={!text.trim() || busy || reading} onClick={explain}>💬 {tr('l_explain')}</Button>
          {!text ? <Button variant="ghost" disabled={reading} onClick={() => readPhoto('/samples/letter_sample.png')}>🧪 {tr('l_sample')}</Button> : null}
          {!text ? <Button variant="ghost" disabled={reading} onClick={() => readPhoto('/samples/family_pension_letter_sample.jpg')}>🧪 {tr('l_sample')}: {tr('w_ppo')}</Button> : null}
        </> : null}

        {busy ? <Card><div className="row" style={{ gap: 10, alignItems: 'center' }}><Spinner /><span>{tr('l_working')}</span></div></Card> : null}
        {err ? <Card tone="red"><p style={{ margin: 0, color: 'var(--danger)' }}>⚠️ {err}</p></Card> : null}

        {res ? <>
          {PARTS.map(([k, key, icon]) => {
            const local = fill(res.local?.[k] || '', profile)
            const en = fill(res.en?.[k] || '', profile)
            const main = lang === 'en' ? en : (local || en)
            return (
              <Card key={k}>
                <div className="row" style={{ gap: 8, alignItems: 'center', justifyContent: 'space-between' }}>
                  <div style={{ fontWeight: 700, color: 'var(--accent)' }}>{icon} {tr(key)}</div>
                  <SpeakButton text={main} lang={LANG_CODE[lang]} />
                </div>
                <p className={lang === 'kn' ? 'kn' : undefined} style={{ fontSize: '1.2rem', margin: '8px 0 4px', lineHeight: 1.5 }}>{main || '—'}</p>
                {lang !== 'en' && en ? <p className="muted" style={{ fontSize: '.85rem', margin: 0 }}>{en}</p> : null}
              </Card>
            )
          })}
          {owedSpecial ? (
            <Card tone="green">
              <div className="row" style={{ gap: 8, alignItems: 'center', justifyContent: 'space-between' }}>
                <div style={{ fontWeight: 700, fontSize: '1.15rem', color: 'var(--success)' }}>⚠️ {tr('l_sfp_title')}</div>
                <SpeakButton text={tr('l_sfp_body')} lang={LANG_CODE[lang]} />
              </div>
              <p className={lang === 'kn' ? 'kn' : undefined} style={{ fontSize: '1.1rem', margin: '8px 0', lineHeight: 1.5 }}>{tr('l_sfp_body')}</p>
              <Button big onClick={() => nav('/rti', { state: { complaint: SFP_COMPLAINT } })}>📝 {tr('l_sfp_btn')}</Button>
            </Card>
          ) : null}
          {needsIncome ? <Link to="/results" className="btn btn-primary btn-big" style={{ textAlign: 'center', textDecoration: 'none' }}>{tr('l_income')}</Link> : null}
          <Button variant="secondary" onClick={() => { setRes(null); setText('') }}>↺ {tr('l_again')}</Button>
        </> : null}
      </div>
    </Layout>
  )
}

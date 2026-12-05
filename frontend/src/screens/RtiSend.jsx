// Owner: A7. /rti/send – one step per screen, spoken in Kannada (pre-recorded /audio/rti/*.mp3), huge buttons.
// print → sign → fee (BPL) → how? → fee (cash/post) → office|post → show someone → I sent it → done + day-30 preview
import { useEffect, useMemo, useRef, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import Layout from '../components/Layout.jsx'
import SpeakButton from '../components/SpeakButton.jsx'
import { Button, Card, Steps } from '../components/ui.jsx'
import { useStore, today, addDays } from '../lib/store.js'
import { LANG_CODE } from '../lib/api.js'
import { fill } from '../lib/privacy.js'
import { t, useT } from '../i18n/index.js'
import { NoRti, pioLines, rtiProfile, isBpl } from './RtiResult.jsx'

const AUDIO = { print: 'print', sign: 'sign', fee_bpl: 'fee_bpl', fee_cash: 'fee_cash', fee_post: 'fee_post', office: 'office', post: 'post', sent: 'sent', done: 'day30' }
const EMOJI = { print: '🖨️', sign: '✍️', fee_bpl: '📄', fee_cash: '💵', fee_post: '📮', how: '🤔', office: '🏢', post: '📮', show: '👥', sent: '✅', done: '🔔' }
const TEXT = { print: 'rti_s_print', sign: 'rti_s_sign', fee_bpl: 'rti_s_fee_bpl', fee_cash: 'rti_s_fee_cash', fee_post: 'rti_s_fee_post', how: 'rti_s_how', office: 'rti_s_office', post: 'rti_s_post', show: 'rti_s_show', sent: 'rti_s_sent', done: 'rti_s_day30' }
const audioSrc = key => (AUDIO[key] ? `/audio/rti/${AUDIO[key]}.mp3` : undefined)

const humanCat = c => String(c || 'other').replace(/_/g, ' ')

function shrinkImage(file, max = 1000) {
  return new Promise((resolve, reject) => {
    const img = new Image(); const url = URL.createObjectURL(file)
    img.onload = () => {
      const s = Math.min(1, max / Math.max(img.width, img.height))
      const c = document.createElement('canvas'); c.width = Math.round(img.width * s); c.height = Math.round(img.height * s)
      c.getContext('2d').drawImage(img, 0, 0, c.width, c.height); URL.revokeObjectURL(url)
      resolve(c.toDataURL('image/jpeg', 0.7))
    }
    img.onerror = reject; img.src = url
  })
}

function Hero({ k }) {
  return (
    <div style={{ width: 132, height: 132, borderRadius: '50%', background: 'var(--gold-soft)', display: 'flex', alignItems: 'center',
      justifyContent: 'center', fontSize: 72, margin: '6px auto 4px', boxShadow: 'var(--shadow)' }} aria-hidden>{EMOJI[k]}</div>
  )
}

function SignPicture() {
  return (
    <div style={{ background: 'var(--card)', border: '1px solid var(--border)', borderRadius: 8, padding: '14px 16px', maxWidth: 260, margin: '0 auto', boxShadow: 'var(--shadow)' }} aria-hidden>
      {[90, 100, 70, 95, 60].map((w, i) => <div key={i} style={{ height: 6, width: w + '%', background: 'var(--border)', borderRadius: 3, margin: '7px 0' }} />)}
      <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginTop: 12 }}>
        <div style={{ flex: 1, height: 54, border: '3px dashed var(--gold)', borderRadius: 8, display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: 26 }}>✍️ 👍</div>
        <div style={{ fontSize: 34, color: 'var(--gold)', animation: 'rtiNudge 1s ease-in-out infinite' }}>⬅</div>
      </div>
      <style>{'@keyframes rtiNudge{0%,100%{transform:translateX(0)}50%{transform:translateX(-8px)}}'}</style>
    </div>
  )
}

function Pictogram({ items }) {
  return (
    <div className="row" style={{ justifyContent: 'center', gap: 10, flexWrap: 'wrap', fontSize: '1.05rem' }}>
      {items.map(([icon, label, bad], i) => (
        <div key={i} style={{ textAlign: 'center', padding: '10px 12px', borderRadius: 12, minWidth: 92,
          background: bad ? 'var(--red-soft)' : 'var(--green-soft)', border: `2px solid ${bad ? 'var(--red)' : 'var(--green)'}` }}>
          <div style={{ fontSize: 34 }}>{icon}</div>
          <div style={{ fontWeight: 700 }}>{label} {bad ? '❌' : '✅'}</div>
        </div>
      ))}
    </div>
  )
}

function AddressCard({ lines, label }) {
  return (
    <div style={{ border: label ? '3px dashed var(--navy)' : '1.5px solid var(--border)', borderRadius: 10, padding: '14px 16px', background: 'var(--card)', fontWeight: 600, lineHeight: 1.45 }}>
      {label && <div className="small muted" style={{ marginBottom: 4, fontWeight: 400 }}>✂ To,</div>}
      {lines.map((l, i) => <div key={i}>{l}</div>)}
    </div>
  )
}

export default function RtiSend() {
  const nav = useNavigate()
  const [state, actions] = useStore()
  const tr = useT()
  const rti = state.rti
  const [method, setMethod] = useState(rti?.method || null)
  const [i, setI] = useState(0)
  const [reply, setReply] = useState(null)
  const [receiptSaved, setReceiptSaved] = useState(false)
  const autoRef = useRef(null)
  const lang = state.lang || 'kn'

  const d = rti?.draft
  const profile = rti ? rtiProfile(state, rti) : {}
  const bpl = isBpl(profile, d)
  const steps = useMemo(() => [
    'print', 'sign', bpl ? 'fee_bpl' : null, 'how',
    !bpl ? (method === 'office' ? 'fee_cash' : 'fee_post') : null,
    method === 'office' ? 'office' : 'post', 'show', 'sent', 'done',
  ].filter(Boolean), [bpl, method])
  const k = steps[Math.min(i, steps.length - 1)]
  const appId = rti ? 'rti-' + String(rti.createdAt || '').replace(/\D/g, '').slice(0, 14) : null
  const app = state.applications.find(a => a.id === appId)

  // speak each step automatically (pre-recorded Kannada; other languages use the 🔊 button → TTS)
  useEffect(() => {
    autoRef.current?.pause()
    const src = audioSrc(k)
    if (lang !== 'kn' || !src) return
    const a = new Audio(src); autoRef.current = a
    a.play().catch(() => {})
    return () => a.pause()
  }, [k, lang])

  if (!d) return <NoRti />

  const next = () => { autoRef.current?.pause(); setI(x => Math.min(x + 1, steps.length - 1)); window.scrollTo(0, 0) }
  const prev = () => { autoRef.current?.pause(); setI(x => Math.max(x - 1, 0)) }
  const to = pioLines(d)
  const letter = fill(d.letter_en, profile)
  const text = tr(TEXT[k])
  const help = lg => [t(method === 'office' ? 'rti_help_office' : 'rti_help_post', lg), to.join(', ') + '.', t(bpl ? 'rti_help_bpl' : 'rti_help_fee', lg), t('rti_help_receipt', lg)].join(' ')
  const choose = m => { setMethod(m); actions.setRti({ ...rti, method: m }); autoRef.current?.pause(); setI(x => x + 1) }
  const markSent = () => {
    const on = today()
    actions.addApplication({ id: appId, kind: 'rti', title: 'RTI: ' + humanCat(d.category), appliedOn: on, expectedBy: addDays(on, 30), status: 'sent', profileId: profile.id || rti.profileId || null, dept: d.department, pio: d.pio_hint })
  }
  const onReceipt = async e => {
    const f = e.target.files?.[0]; if (!f || !appId) return
    try { actions.updateApplication(appId, { receiptDataUrl: await shrinkImage(f) }); setReceiptSaved(true) } catch { /* ignore */ }
  }
  const mapsUrl = 'https://www.google.com/maps/search/?api=1&query=' + encodeURIComponent(to.slice(1).join(', ') || d.pio_hint)
  const shareShop = () => window.open('https://wa.me/?text=' + encodeURIComponent('Please print 2 copies of this letter:\n\n' + letter), '_blank')

  const bigText = { fontSize: lang === 'en' ? '1.3rem' : '1.4rem', fontWeight: 600, lineHeight: 1.5, textAlign: 'center', margin: '4px 0' }
  const showDone = !['how', 'sent', 'done'].includes(k)

  return (
    <Layout title={tr('rti_how_send')}>
      <div className="stack" style={{ gap: 16 }}>
        <Steps current={i + 1} total={steps.length} />
        <Hero k={k} />
        <p className={lang === 'kn' ? 'kn' : ''} style={bigText}>{text}</p>
        <div className="center">
          <SpeakButton text={text} lang={LANG_CODE[lang]} src={lang === 'kn' ? audioSrc(k) : undefined} label={tr('rti_listen')} />
        </div>

        {k === 'print' && (
          <div className="stack" style={{ gap: 10 }}>
            <Button variant="secondary" big className="btn-block" onClick={shareShop}>📲 {tr('rti_share_shop')}</Button>
            <Button variant="secondary" big className="btn-block" onClick={() => nav('/rti/print')}>🖨️ {tr('rti_print')}</Button>
          </div>
        )}
        {k === 'sign' && <SignPicture />}
        {k === 'fee_bpl' && <Pictogram items={[['📄', 'BPL ×1'], ['💵', '₹0']]} />}
        {k === 'fee_cash' && <Pictogram items={[['💵', '₹10'], ['🧾', '✓']]} />}
        {k === 'fee_post' && <Pictogram items={[['📮', '₹10 IPO'], ['💵✉️', '', true]]} />}

        {k === 'how' && (
          <div className="stack" style={{ gap: 12 }}>
            {[['office', '🏢', 'rti_s_go_office'], ['post', '📮', 'rti_s_go_post']].map(([m, icon, key]) => (
              <button key={m} type="button" onClick={() => choose(m)} className="card"
                style={{ display: 'flex', alignItems: 'center', gap: 18, padding: '22px 20px', fontSize: '1.3rem', fontWeight: 700, cursor: 'pointer', textAlign: 'left',
                  border: method === m ? '3px solid var(--navy)' : '2px solid var(--border)', font: 'inherit' }}>
                <span style={{ fontSize: 54 }}>{icon}</span><span className={lang === 'kn' ? 'kn' : ''} style={{ fontSize: '1.25rem', fontWeight: 700 }}>{tr(key)}</span>
              </button>
            ))}
          </div>
        )}

        {k === 'office' && (
          <div className="stack" style={{ gap: 10 }}>
            <AddressCard lines={to} />
            <a className="btn btn-secondary btn-big btn-block" href={mapsUrl} target="_blank" rel="noreferrer" style={{ textAlign: 'center', textDecoration: 'none' }}>📍 {tr('rti_open_maps')}</a>
            <div className="small muted">🕙 {tr('rti_hours')}</div>
            <Card tone="gold"><b>🖨️×2</b> {tr('rti_two_copies')}</Card>
          </div>
        )}
        {k === 'post' && (
          <div className="stack" style={{ gap: 10 }}>
            <AddressCard lines={to} label />
            <Pictogram items={[['🚀', 'Speed Post'], ['🧾', '✓']]} />
          </div>
        )}

        {k === 'show' && (
          <Card tone="green">
            <p className="kn" style={{ fontSize: '1.15rem', lineHeight: 1.55, margin: '0 0 12px' }}>{help('kn')}</p>
            <hr className="divider" />
            <p style={{ fontSize: '1.05rem', lineHeight: 1.5, margin: '12px 0 0' }}>{help('en')}</p>
          </Card>
        )}

        {k === 'sent' && (
          <div className="stack" style={{ gap: 12 }}>
            {!app ? (
              <Button big variant="primary" className="btn-block btn-green" style={{ fontSize: '1.5rem', padding: '22px' }} onClick={markSent}>✅ {tr('rti_i_sent')}</Button>
            ) : (
              <>
                <Card tone="green" className="center">
                  <div style={{ fontSize: '1.2rem', fontWeight: 700 }}>✅ {tr('rti_tracking')}</div>
                  <div style={{ marginTop: 4 }}>{tr('rti_due_by')}: <b>{new Date(app.expectedBy).toLocaleDateString(lang === 'kn' ? 'kn-IN' : lang === 'hi' ? 'hi-IN' : 'en-IN', { day: 'numeric', month: 'long', year: 'numeric' })}</b></div>
                </Card>
                <label className="btn btn-secondary btn-big btn-block" style={{ textAlign: 'center', cursor: 'pointer' }}>
                  📸 {receiptSaved || app.receiptDataUrl ? '✓ ' + tr('rti_receipt_saved') : tr('rti_receipt')}
                  <input type="file" accept="image/*" capture="environment" onChange={onReceipt} style={{ display: 'none' }} />
                </label>
                {app.receiptDataUrl && <img src={app.receiptDataUrl} alt="receipt" style={{ maxHeight: 140, objectFit: 'contain', borderRadius: 8 }} />}
                <Button big className="btn-block" onClick={next}>{tr('rti_next')} →</Button>
              </>
            )}
          </div>
        )}

        {k === 'done' && (
          <div className="stack" style={{ gap: 12 }}>
            {app && (
              <Card tone="green" className="center">
                <div className="small muted">{tr('rti_due_by')}</div>
                <div style={{ fontSize: '1.6rem', fontWeight: 800 }}>{new Date(app.expectedBy).toLocaleDateString(lang === 'kn' ? 'kn-IN' : lang === 'hi' ? 'hi-IN' : 'en-IN', { day: 'numeric', month: 'long', year: 'numeric' })}</div>
              </Card>
            )}
            <div className="small muted center">{tr('rti_day30_preview')}</div>
            <div className="row" style={{ gap: 10 }}>
              <Button big variant={reply === 'yes' ? 'primary' : 'secondary'} style={{ flex: 1 }} onClick={() => setReply('yes')}>👍 {tr('rti_yes_reply')}</Button>
              <Button big variant={reply === 'no' ? 'primary' : 'secondary'} style={{ flex: 1 }} onClick={() => setReply('no')}>👎 {tr('rti_no_reply')}</Button>
            </div>
            {reply && <Card tone={reply === 'no' ? 'amber' : 'green'}><span className={lang === 'kn' ? 'kn' : ''}>{tr(reply === 'no' ? 'rti_appeal' : 'rti_got_reply')}</span></Card>}
            <div className="row" style={{ gap: 10 }}>
              <Button variant="secondary" style={{ flex: 1 }} onClick={() => nav('/tracker')}>📋 {tr('rti_tracker')}</Button>
              <Button variant="ghost" style={{ flex: 1 }} onClick={() => nav('/')}>🏠 {tr('rti_home')}</Button>
            </div>
          </div>
        )}

        {showDone && <Button big className="btn-block" style={{ fontSize: '1.45rem', padding: '20px' }} onClick={next}>{tr('rti_done')}</Button>}
        {i > 0 && <button type="button" className="btn btn-ghost" onClick={prev} style={{ alignSelf: 'center' }}>← </button>}
      </div>
    </Layout>
  )
}

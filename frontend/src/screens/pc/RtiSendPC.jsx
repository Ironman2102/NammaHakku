// Owner: A-PCRti. /rti/send on PC – the guided send steps as a desktop stepper (left step list, right big current step).
// Same steps / audio / tracker logic as the phone RtiSend (pre-recorded Kannada in /audio/rti/*.mp3).
import { useEffect, useMemo, useRef, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import PCLayout from '../../components/pc/PCLayout.jsx'
import SpeakButton from '../../components/SpeakButton.jsx'
import { Button } from '../../components/ui.jsx'
import { useStore, today, addDays } from '../../lib/store.js'
import { LANG_CODE } from '../../lib/api.js'
import { fill } from '../../lib/privacy.js'
import { t, useT } from '../../i18n/index.js'
import { pioLines, rtiProfile, isBpl } from '../RtiResult.jsx'
import { NoRtiPC } from './RtiResultPC.jsx'
import './rtipc.css'

const AUDIO = { print: 'print', sign: 'sign', fee_bpl: 'fee_bpl', fee_cash: 'fee_cash', fee_post: 'fee_post', office: 'office', post: 'post', sent: 'sent', done: 'day30' }
const EMOJI = { print: '🖨️', sign: '✍️', fee_bpl: '📄', fee_cash: '💵', fee_post: '📮', how: '🤔', office: '🏢', post: '📮', show: '👥', sent: '✅', done: '🔔' }
const TEXT = { print: 'rti_s_print', sign: 'rti_s_sign', fee_bpl: 'rti_s_fee_bpl', fee_cash: 'rti_s_fee_cash', fee_post: 'rti_s_fee_post', how: 'rti_s_how', office: 'rti_s_office', post: 'rti_s_post', show: 'rti_s_show', sent: 'rti_s_sent', done: 'rti_s_day30' }
const audioSrc = key => (AUDIO[key] ? `/audio/rti/${AUDIO[key]}.mp3` : undefined)
const humanCat = c => String(c || 'other').replace(/_/g, ' ')
const fmtDate = (iso, lang) => new Date(iso).toLocaleDateString(lang === 'kn' ? 'kn-IN' : lang === 'hi' ? 'hi-IN' : 'en-IN', { day: 'numeric', month: 'long', year: 'numeric' })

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

function SignPicture() {
  return (
    <div style={{ background: 'var(--card)', border: '1px solid var(--border)', borderRadius: 8, padding: '18px 22px', maxWidth: 420, boxShadow: 'var(--shadow)' }} aria-hidden>
      {[90, 100, 70, 95, 60].map((w, i) => <div key={i} style={{ height: 7, width: w + '%', background: 'var(--border)', borderRadius: 3, margin: '8px 0' }} />)}
      <div style={{ display: 'flex', alignItems: 'center', gap: 10, marginTop: 14 }}>
        <div style={{ flex: 1, height: 70, border: '3px dashed var(--accent)', borderRadius: 8, display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: 30 }}>✍️ 👍</div>
        <div style={{ fontSize: 40, color: 'var(--accent)', animation: 'pcrNudge 1s ease-in-out infinite' }}>⬅</div>
      </div>
      <style>{'@keyframes pcrNudge{0%,100%{transform:translateX(0)}50%{transform:translateX(-8px)}}'}</style>
    </div>
  )
}

function Pictogram({ items }) {
  return (
    <div className="pcr-row" style={{ gap: 14, flexWrap: 'wrap', fontSize: '1.1rem' }}>
      {items.map(([icon, label, bad], i) => (
        <div key={i} style={{ textAlign: 'center', padding: '14px 18px', borderRadius: 14, minWidth: 120,
          background: bad ? 'var(--danger-soft)' : 'var(--success-soft)', border: `2px solid ${bad ? 'var(--danger)' : 'var(--success)'}` }}>
          <div style={{ fontSize: 40 }}>{icon}</div>
          <div style={{ fontWeight: 700 }}>{label} {bad ? '❌' : '✅'}</div>
        </div>
      ))}
    </div>
  )
}

function AddressCard({ lines, label }) {
  return (
    <div style={{ border: label ? '3px dashed var(--ink)' : '1.5px solid var(--border)', borderRadius: 10, padding: '18px 22px', background: 'var(--card)', fontWeight: 600, lineHeight: 1.5, fontSize: '1.1rem', maxWidth: 520 }}>
      {label && <div className="pcr-muted" style={{ marginBottom: 4, fontWeight: 400, fontSize: '.9rem' }}>✂ To,</div>}
      {lines.map((l, i) => <div key={i}>{l}</div>)}
    </div>
  )
}

export default function RtiSendPC() {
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

  useEffect(() => {
    autoRef.current?.pause()
    const src = audioSrc(k)
    if (lang !== 'kn' || !src) return
    const a = new Audio(src); autoRef.current = a
    a.play().catch(() => {})
    return () => a.pause()
  }, [k, lang])

  if (!d) return <NoRtiPC />

  const go = n => { autoRef.current?.pause(); setI(Math.max(0, Math.min(n, steps.length - 1))); document.querySelector('.pcr-stepper')?.scrollIntoView({ block: 'nearest' }) }
  const next = () => go(i + 1)
  const prev = () => go(i - 1)
  const to = pioLines(d)
  const letter = fill(d.letter_en, profile)
  const text = tr(TEXT[k])
  const textKn = t(TEXT[k], 'kn')
  const textEn = t(TEXT[k], 'en')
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
  const showDone = !['how', 'sent', 'done'].includes(k)
  // furthest step the user may jump to: everything up to the current one, plus no skipping past the office/post choice
  const maxReach = method ? steps.length - 1 : steps.indexOf('how')

  const stepList = (
    <div className="pcr-card" style={{ padding: 0 }}>
      <ol className="pcr-steplist">
        <li style={{ padding: '2px 10px 0' }}>
          <div className="pcr-label">{tr('pcr_step').replace('{n}', i + 1).replace('{t}', steps.length)}</div>
          <div className="pcr-bar"><i style={{ width: `${((i + 1) / steps.length) * 100}%` }} /></div>
        </li>
        {steps.map((s, n) => (
          <li key={s}>
            <button type="button" className={n < i ? 'done' : n === i ? 'cur' : ''} disabled={n > Math.max(i, maxReach)} onClick={() => go(n)} aria-current={n === i ? 'step' : undefined}>
              <span className="num">{n < i ? '✓' : n + 1}</span>
              <span className="emo" aria-hidden>{EMOJI[s]}</span>
              <span className={`lbl${lang === 'kn' ? ' kn' : ''}`}>{tr('pcr_sl_' + s)}</span>
            </button>
          </li>
        ))}
      </ol>
    </div>
  )

  return (
    <PCLayout title={tr('rti_how_send')} subtitle={to.join(', ')}
      actions={<Button variant="secondary" onClick={() => nav('/rti/result')}>← {tr('pcr_back')}</Button>}>
      <div className="pcr-stepper">
        {stepList}
        <section className="pcr-card pcr-stage" aria-live="polite">
          <div className="pcr-stage-head">
            <div className="pcr-hero" aria-hidden>{EMOJI[k]}</div>
            <div>
              <p className={`pcr-steptext${lang === 'kn' ? ' kn' : ''}`}>{lang === 'en' ? textEn : text}</p>
              {lang !== 'en' && <p className="pcr-sub-en">{textEn}</p>}
              {lang === 'en' && <p className="pcr-sub-en kn">{textKn}</p>}
              <SpeakButton text={text} lang={LANG_CODE[lang]} src={lang === 'kn' ? audioSrc(k) : undefined} label={tr('rti_listen')} />
            </div>
          </div>

          <div className="pcr-stage-body">
            {k === 'print' && (
              <div className="pcr-row" style={{ gap: 12, flexWrap: 'wrap' }}>
                <Button big style={{ width: 'auto' }} onClick={() => nav('/rti/print')}>🖨️ {tr('rti_print')}</Button>
                <Button big variant="secondary" style={{ width: 'auto' }} onClick={shareShop}>📲 {tr('rti_share_shop')}</Button>
              </div>
            )}
            {k === 'sign' && <SignPicture />}
            {k === 'fee_bpl' && <Pictogram items={[['📄', 'BPL ×1'], ['💵', '₹0']]} />}
            {k === 'fee_cash' && <Pictogram items={[['💵', '₹10'], ['🧾', '✓']]} />}
            {k === 'fee_post' && <Pictogram items={[['📮', '₹10 IPO'], ['💵✉️', '', true]]} />}

            {k === 'how' && (
              <div className="pcr-choice">
                {[['office', '🏢', 'rti_s_go_office'], ['post', '📮', 'rti_s_go_post']].map(([m, icon, key]) => (
                  <button key={m} type="button" aria-pressed={method === m} onClick={() => choose(m)}>
                    <span className="ic" aria-hidden>{icon}</span><span className={lang === 'kn' ? 'kn' : ''}>{tr(key)}</span>
                  </button>
                ))}
              </div>
            )}

            {k === 'office' && (
              <>
                <AddressCard lines={to} />
                <div className="pcr-row" style={{ gap: 12, flexWrap: 'wrap' }}>
                  <a className="btn btn-secondary" href={mapsUrl} target="_blank" rel="noreferrer" style={{ textDecoration: 'none' }}>📍 {tr('rti_open_maps')}</a>
                  <span className="pcr-muted">🕙 {tr('rti_hours')}</span>
                </div>
                <div className="pcr-card" style={{ padding: '14px 18px', borderLeft: '6px solid var(--accent)' }}><b>🖨️×2</b> {tr('rti_two_copies')}</div>
              </>
            )}
            {k === 'post' && (
              <>
                <AddressCard lines={to} label />
                <Pictogram items={[['🚀', 'Speed Post'], ['🧾', '✓']]} />
                {d.is_central && <div>🌐 {tr('rti_online')} – <a href="https://rtionline.gov.in" target="_blank" rel="noreferrer">rtionline.gov.in</a></div>}
              </>
            )}

            {k === 'show' && (
              <div className="pcr-card" style={{ borderLeft: '6px solid var(--success)', display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 24 }}>
                <p className="kn" style={{ fontSize: '1.15rem', lineHeight: 1.6, margin: 0 }}>{help('kn')}</p>
                <p style={{ fontSize: '1.05rem', lineHeight: 1.55, margin: 0 }}>{help('en')}</p>
              </div>
            )}

            {k === 'sent' && (
              !app ? (
                <Button big className="btn-green" style={{ width: 'auto', minWidth: 360, fontSize: '1.5rem', padding: '22px 32px' }} onClick={markSent}>✅ {tr('rti_i_sent')}</Button>
              ) : (
                <div className="pcr-stack" style={{ gap: 12 }}>
                  <div className="pcr-card" style={{ borderLeft: '6px solid var(--success)' }}>
                    <div style={{ fontSize: '1.25rem', fontWeight: 700 }}>✅ {tr('rti_tracking')}</div>
                    <div style={{ marginTop: 4 }}>{tr('rti_due_by')}: <b>{fmtDate(app.expectedBy, lang)}</b></div>
                  </div>
                  <div className="pcr-row" style={{ gap: 12, flexWrap: 'wrap' }}>
                    <label className="btn btn-secondary" style={{ cursor: 'pointer' }}>
                      📸 {receiptSaved || app.receiptDataUrl ? '✓ ' + tr('rti_receipt_saved') : tr('rti_receipt')}
                      <input type="file" accept="image/*" onChange={onReceipt} style={{ display: 'none' }} />
                    </label>
                    {app.receiptDataUrl && <img src={app.receiptDataUrl} alt="receipt" style={{ maxHeight: 120, objectFit: 'contain', borderRadius: 8 }} />}
                  </div>
                </div>
              )
            )}

            {k === 'done' && (
              <>
                {app && (
                  <div className="pcr-card" style={{ borderLeft: '6px solid var(--success)' }}>
                    <div className="pcr-label">{tr('rti_due_by')}</div>
                    <div style={{ fontSize: '1.8rem', fontWeight: 800, fontFamily: 'var(--font-display)' }}>{fmtDate(app.expectedBy, lang)}</div>
                  </div>
                )}
                <div className="pcr-muted">{tr('rti_day30_preview')}</div>
                <div className="pcr-row" style={{ gap: 12 }}>
                  <Button big variant={reply === 'yes' ? 'primary' : 'secondary'} style={{ width: 'auto', minWidth: 200 }} onClick={() => setReply('yes')}>👍 {tr('rti_yes_reply')}</Button>
                  <Button big variant={reply === 'no' ? 'primary' : 'secondary'} style={{ width: 'auto', minWidth: 200 }} onClick={() => setReply('no')}>👎 {tr('rti_no_reply')}</Button>
                </div>
                {reply && <div className="pcr-card" style={{ borderLeft: `6px solid ${reply === 'no' ? 'var(--warning)' : 'var(--success)'}` }}><span className={lang === 'kn' ? 'kn' : ''}>{tr(reply === 'no' ? 'rti_appeal' : 'rti_got_reply')}</span></div>}
              </>
            )}
          </div>

          <div className="pcr-nav">
            {i > 0 ? <Button variant="ghost" onClick={prev}>← {tr('pcr_sl_' + steps[i - 1])}</Button> : <span />}
            {showDone && <Button big style={{ width: 'auto' }} onClick={next}>{tr('rti_done')}</Button>}
            {k === 'sent' && app && <Button big style={{ width: 'auto' }} onClick={next}>{tr('rti_next')} →</Button>}
            {k === 'done' && (
              <div className="pcr-row" style={{ gap: 10 }}>
                <Button variant="secondary" onClick={() => nav('/tracker')}>📋 {tr('rti_tracker')}</Button>
                <Button variant="ghost" onClick={() => nav('/')}>🏠 {tr('rti_home')}</Button>
              </div>
            )}
          </div>
        </section>
      </div>
    </PCLayout>
  )
}

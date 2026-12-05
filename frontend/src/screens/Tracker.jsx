// Owner: A6 – Application tracker (/tracker)
import { useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import Layout from '../components/Layout.jsx'
import { Button, Card, Chip } from '../components/ui.jsx'
import SpeakButton from '../components/SpeakButton.jsx'
import { useStore, today } from '../lib/store.js'
import { t } from '../i18n/index.js'
import { tr, toJpeg } from './Apply.jsx'

const DAY = 86400000
const days = (a, b) => Math.round((new Date(b) - new Date(a)) / DAY)
const fmt = iso => (iso ? iso.split('-').reverse().join('/') : '—')
const SMALL = { width: 'auto', display: 'inline-flex', fontSize: '0.9rem', padding: '6px 10px', minHeight: 0 }
const TONE = { ready: 'grey', applied: 'amber', sent: 'amber', approved: 'green', rejected: 'red' }

export default function Tracker() {
  const [state, actions] = useStore()
  const nav = useNavigate()
  const lang = state.lang || 'kn'
  const late = a => !['ready', 'approved', 'rejected'].includes(a.status) && a.expectedBy && a.expectedBy < today()
  const apps = [...state.applications].sort((a, b) => (late(b) - late(a)) || (a.expectedBy || '').localeCompare(b.expectedBy || ''))
  const who = id => state.profiles.find(p => p.id === id)?.name || ''

  return (
    <Layout title={t('tr.title', lang)} back>
      <div className="stack">
        {apps.length === 0 ? (
          <Card>
            <p style={{ marginTop: 0 }}>📭 {t('tr.empty', lang)}</p>
            <Button onClick={() => nav('/results')}>{t('tr.findSchemes', lang)}</Button>
          </Card>
        ) : apps.map(a => <AppCard key={a.id} a={a} who={who(a.profileId)} lang={lang} actions={actions} nav={nav} />)}
      </div>
    </Layout>
  )
}

function AppCard({ a, who, lang, actions, nav }) {
  const [editNo, setEditNo] = useState(false)
  const [no, setNo] = useState(a.appNo || '')
  const now = today()
  const isRti = a.kind === 'rti'
  const done = a.status === 'approved' || a.status === 'rejected'
  const started = a.status !== 'ready'
  const total = Math.max(1, days(a.appliedOn, a.expectedBy))
  const elapsed = Math.max(0, days(a.appliedOn, now))
  const pct = Math.min(100, Math.round((elapsed / total) * 100))
  const overdueBy = a.expectedBy ? days(a.expectedBy, now) : 0
  const overdue = started && !done && overdueBy > 0
  const day30 = isRti && a.status === 'sent' && overdueBy >= 0
  const set = p => actions.updateApplication(a.id, p)

  const onReceipt = async e => {
    const f = e.target.files?.[0]; e.target.value = ''
    if (f) set({ receiptDataUrl: await toJpeg(f, { maxSide: 1000, maxBytes: 300_000, quality: 0.7 }) })
  }

  return (
    <Card tone={overdue ? 'red' : undefined}>
      <div className="row" style={{ justifyContent: 'space-between', alignItems: 'flex-start', gap: 8 }}>
        <div style={{ flex: 1 }}>
          <div style={{ fontWeight: 700 }}>{isRti ? `📮 ${t('tr.rti', lang)}: ` : ''}{a.title}</div>
          {who && <div className="muted" style={{ fontSize: '0.9rem' }}>👤 {who}</div>}
        </div>
        <Chip tone={overdue ? 'red' : TONE[a.status] || 'grey'}>{t(`tr.st.${a.status}`, lang)}</Chip>
      </div>

      {started && (
        <>
          <div style={{ display: 'grid', gridTemplateColumns: 'auto 1fr', gap: '2px 10px', marginTop: 8, fontSize: '0.95rem' }}>
            <span className="muted">{t('tr.applied', lang)}</span><span>{fmt(a.appliedOn)}</span>
            <span className="muted">{t(isRti ? 'tr.replyDue' : 'tr.expected', lang)}</span><span>{fmt(a.expectedBy)}</span>
            {a.appNo && <><span className="muted">{t('tr.appNo', lang)}</span><span style={{ fontWeight: 600 }}>{a.appNo}</span></>}
          </div>
          {!done && (
            <div style={{ marginTop: 8 }}>
              <div style={{ height: 10, background: 'var(--border)', borderRadius: 5, overflow: 'hidden' }}>
                <div style={{ width: `${pct}%`, height: '100%', background: overdue ? 'var(--danger)' : 'var(--success)' }} />
              </div>
              <div style={{ fontSize: '0.9rem', marginTop: 4, fontWeight: overdue ? 700 : 400, color: overdue ? 'var(--danger)' : undefined }}>
                {overdue ? tr('tr.overdue', lang, { n: overdueBy }) : tr('tr.daysLeft', lang, { n: Math.max(0, -overdueBy) })}
              </div>
            </div>
          )}
        </>
      )}

      {overdue && !isRti && (
        <div style={{ marginTop: 8 }}><Button onClick={() => nav('/rti')}>{t('tr.whatCanIDo', lang)}</Button></div>
      )}

      {day30 && (
        <div style={{ marginTop: 10, padding: 10, background: 'var(--accent-soft)', borderRadius: 8 }}>
          <div className="row" style={{ justifyContent: 'space-between', alignItems: 'center' }}>
            <b>🔔 {t('tr.day30', lang)}</b><SpeakButton text={t('tr.day30', 'kn')} lang="kn-IN" />
          </div>
          {a.replyReceived === true ? <p style={{ margin: '6px 0 0' }}>{t('tr.gotReply', lang)}</p> : (
            <div className="row" style={{ gap: 8, marginTop: 6 }}>
              <Button variant="secondary" onClick={() => set({ replyReceived: true })}>{t('tr.yes', lang)}</Button>
              <Button variant="secondary" onClick={() => set({ replyReceived: false })}>{t('tr.no', lang)}</Button>
            </div>
          )}
          {a.replyReceived === false && (
            <div style={{ marginTop: 8 }}>
              <div className="row" style={{ gap: 8, alignItems: 'flex-start' }}>
                <p style={{ margin: 0, flex: 1, fontWeight: 600 }}>👥 {t('tr.appeal', lang)}</p>
                <SpeakButton text={t('tr.appeal', 'kn')} lang="kn-IN" />
              </div>
              <p className="muted" style={{ margin: '6px 0 0', fontSize: '0.9rem' }}>{t('tr.appealHelper', 'en')}</p>
            </div>
          )}
        </div>
      )}

      {a.receiptDataUrl && (
        <div className="row" style={{ alignItems: 'center', gap: 8, marginTop: 8 }}>
          <img src={a.receiptDataUrl} alt="" style={{ width: 48, height: 48, objectFit: 'cover', borderRadius: 6 }} />
          <span className="muted">{t('tr.receiptSaved', lang)}</span>
        </div>
      )}

      {editNo && (
        <div className="row" style={{ gap: 6, marginTop: 8 }}>
          <input value={no} onChange={e => setNo(e.target.value)} placeholder={t('tr.appNo', lang)}
            style={{ flex: 1, minWidth: 0, padding: '8px 10px', fontSize: '1rem', borderRadius: 8, border: '1px solid var(--border-strong)' }} />
          <Button variant="secondary" onClick={() => { set({ appNo: no.trim() }); setEditNo(false) }}>{t('ap.save', lang)}</Button>
        </div>
      )}

      <div className="row" style={{ gap: 6, flexWrap: 'wrap', marginTop: 10 }}>
        {a.status === 'ready' && a.kind === 'scheme' && a.schemeId && (
          <Link className="btn btn-primary" to={`/login-guide/${a.schemeId}`}>{t('tr.continue', lang)}</Link>
        )}
        {a.status === 'ready' && <Button variant="secondary" onClick={() => set({ status: 'applied', appliedOn: now, expectedBy: shift(a, now) })}>{t('tr.markApplied', lang)}</Button>}
        {started && !done && <Button variant="secondary" onClick={() => set({ status: 'approved' })}>{t('tr.markApproved', lang)}</Button>}
        {started && !done && <Button variant="secondary" onClick={() => set({ status: 'rejected' })}>{t('tr.markRejected', lang)}</Button>}
        {!editNo && <Button variant="ghost" style={SMALL} onClick={() => setEditNo(true)}>{a.appNo ? `✏️ ${t('tr.appNo', lang)}` : `➕ ${t('tr.addAppNo', lang)}`}</Button>}
        <label className="btn btn-ghost" style={{ ...SMALL, cursor: 'pointer' }}>
          {t('tr.receipt', lang)}
          <input type="file" accept="image/*" capture="environment" onChange={onReceipt} style={{ display: 'none' }} />
        </label>
        <Button variant="ghost" style={SMALL} onClick={() => { if (window.confirm(t('tr.confirmDelete', lang))) actions.removeApplication(a.id) }}>{t('tr.delete', lang)}</Button>
      </div>
    </Card>
  )
}

// keep the same duration when the user marks a 'ready' item as applied today
function shift(a, now) {
  const n = a.appliedOn && a.expectedBy ? days(a.appliedOn, a.expectedBy) : 30
  const d = new Date(now); d.setDate(d.getDate() + n); return d.toISOString().slice(0, 10)
}

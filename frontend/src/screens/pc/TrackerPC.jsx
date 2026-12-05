// Owner: A-PCApply – desktop application tracker (/tracker). Logic mirrors screens/Tracker.jsx (phone, untouched).
import { Fragment, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import PCLayout from '../../components/pc/PCLayout.jsx'
import { Button } from '../../components/ui.jsx'
import SpeakButton from '../../components/SpeakButton.jsx'
import { useStore, today } from '../../lib/store.js'
import { t } from '../../i18n/index.js'
import { tr, toJpeg } from '../Apply.jsx'
import { StatusChip, langCls } from './pcaShared.jsx'
import './pcapply.css'

const DAY = 86400000
const days = (a, b) => Math.round((new Date(b) - new Date(a)) / DAY)
const fmt = iso => (iso ? iso.split('-').reverse().join('/') : '—')
const isDone = a => a.status === 'approved' || a.status === 'rejected'
const isLate = (a, now) => a.status !== 'ready' && !isDone(a) && a.expectedBy && a.expectedBy < now
// keep the same duration when a 'ready' item is marked applied today
function shift(a, now) {
  const n = a.appliedOn && a.expectedBy ? days(a.appliedOn, a.expectedBy) : 30
  const d = new Date(now); d.setDate(d.getDate() + n); return d.toISOString().slice(0, 10)
}
const FILTERS = [
  ['all', 'pca_f_all', () => true], ['ready', 'pca_f_ready', a => a.status === 'ready'],
  ['active', 'pca_f_active', a => a.status !== 'ready' && !isDone(a)], ['overdue', 'pca_f_overdue', (a, now) => isLate(a, now)],
  ['done', 'pca_f_done', isDone],
]

export default function TrackerPC() {
  const [state, actions] = useStore()
  const nav = useNavigate()
  const lang = state.lang || 'kn'
  const now = today()
  const [filter, setFilter] = useState('all')
  const [q, setQ] = useState('')
  const who = id => state.profiles.find(p => p.id === id)?.name || ''
  const all = [...state.applications].sort((a, b) => (isLate(b, now) - isLate(a, now)) || (a.expectedBy || '').localeCompare(b.expectedBy || ''))
  const fn = FILTERS.find(f => f[0] === filter)[2]
  const needle = q.trim().toLowerCase()
  const apps = all.filter(a => fn(a, now) && (!needle || `${a.title} ${who(a.profileId)} ${a.appNo || ''}`.toLowerCase().includes(needle)))
  const kpi = [['pca_kpi_total', all.length, ''], ['pca_kpi_active', all.filter(a => a.status !== 'ready' && !isDone(a)).length, ''],
    ['pca_kpi_overdue', all.filter(a => isLate(a, now)).length, 'red'], ['pca_kpi_done', all.filter(a => a.status === 'approved').length, 'green']]

  return (
    <PCLayout title={t('tr.title', lang)} back
      actions={<Link className="btn btn-primary pca-sm" to="/results">➕ {t('tr.findSchemes', lang)}</Link>}>
      <div className="pca">
        {all.length === 0 ? (
          <div className="pca-card pca-empty">
            <div className="big">📭</div>
            <p className={langCls(lang)} style={{ fontSize: '1.1rem' }}>{t('tr.empty', lang)}</p>
            <Button onClick={() => nav('/results')}>{t('tr.findSchemes', lang)}</Button>
          </div>
        ) : (<>
          <div className="pca-kpis">
            {kpi.map(([k, v, tone]) => <div key={k} className={`pca-kpi ${tone}`}><div className="v">{v}</div><div className={`k ${langCls(lang) || ''}`}>{t(k, lang)}</div></div>)}
          </div>
          <div className="pca-toolbar">
            <div className="pca-filters" role="group">
              {FILTERS.map(([id, k]) => <button key={id} type="button" aria-pressed={filter === id} onClick={() => setFilter(id)} className={langCls(lang)}>{t(k, lang)}</button>)}
            </div>
            <input className="pca-input" style={{ maxWidth: 300 }} value={q} onChange={e => setQ(e.target.value)} placeholder={t('pca_search', lang)} />
          </div>
          <div className="pca-card" style={{ padding: '8px 12px', overflowX: 'auto' }}>
            {apps.length === 0 ? <p className="pca-muted" style={{ padding: 16 }}>{t('pca_noneHere', lang)}</p> : (
              <table className="pca-table">
                <thead><tr>
                  <th>{t('pca_col_title', lang)}</th><th>{t('pca_col_who', lang)}</th><th>{t('pca_status', lang)}</th>
                  <th>{t('pca_col_dates', lang)}</th><th>{t('pca_col_progress', lang)}</th><th>{t('pca_col_actions', lang)}</th>
                </tr></thead>
                <tbody>{apps.map(a => <AppRow key={a.id} a={a} who={who(a.profileId)} lang={lang} actions={actions} nav={nav} now={now} />)}</tbody>
              </table>
            )}
          </div>
        </>)}
      </div>
    </PCLayout>
  )
}

function AppRow({ a, who, lang, actions, nav, now }) {
  const [editNo, setEditNo] = useState(false)
  const [no, setNo] = useState(a.appNo || '')
  const isRti = a.kind === 'rti'
  const done = isDone(a)
  const started = a.status !== 'ready'
  const total = Math.max(1, days(a.appliedOn, a.expectedBy))
  const pct = Math.min(100, Math.round((Math.max(0, days(a.appliedOn, now)) / total) * 100))
  const overdueBy = a.expectedBy ? days(a.expectedBy, now) : 0
  const overdue = started && !done && overdueBy > 0
  const day30 = isRti && a.status === 'sent' && overdueBy >= 0
  const set = p => actions.updateApplication(a.id, p)
  const onReceipt = async e => {
    const f = e.target.files?.[0]; e.target.value = ''
    if (f) set({ receiptDataUrl: await toJpeg(f, { maxSide: 1000, maxBytes: 300_000, quality: 0.7 }) })
  }
  const sub = day30 || editNo || (overdue && !isRti)

  return (
    <Fragment>
      <tr className={overdue ? 'is-late' : ''}>
        <td style={{ minWidth: 220 }}>
          <div className="pca-strong" lang="en">{isRti ? `📮 ${t('tr.rti', lang)}: ` : ''}{a.title}{overdue ? <span className="pca-badge">{t('pca_f_overdue', lang)}</span> : null}</div>
          {a.appNo ? <div className="pca-muted">{t('tr.appNo', lang)}: <b>{a.appNo}</b></div> : null}
          {a.receiptDataUrl ? <div className="pca-actions" style={{ marginTop: 4 }}><img className="pca-thumb" style={{ width: 30, height: 30 }} src={a.receiptDataUrl} alt="" /><span className="pca-muted">{t('tr.receiptSaved', lang)}</span></div> : null}
        </td>
        <td>{who ? `👤 ${who}` : '—'}</td>
        <td><StatusChip status={a.status} lang={lang} late={overdue} /></td>
        <td style={{ whiteSpace: 'nowrap', fontSize: '.9rem' }}>
          {started ? (<>
            <div><span className="pca-muted">{t('tr.applied', lang)}:</span> {fmt(a.appliedOn)}</div>
            <div><span className="pca-muted">{t(isRti ? 'tr.replyDue' : 'tr.expected', lang)}:</span> {fmt(a.expectedBy)}</div>
          </>) : <span className="pca-muted">—</span>}
        </td>
        <td style={{ minWidth: 140 }}>
          {started && !done ? (<>
            <div className={`pca-bar${overdue ? ' late' : ''}`}><div style={{ width: `${pct}%` }} /></div>
            <div className={overdue ? 'pca-late' : 'pca-muted'} style={{ marginTop: 4 }}>
              {overdue ? tr('tr.overdue', lang, { n: overdueBy }) : tr('tr.daysLeft', lang, { n: Math.max(0, -overdueBy) })}
            </div>
          </>) : done ? <span className="pca-muted">✓</span> : <span className="pca-muted">—</span>}
        </td>
        <td>
          <div className="pca-actions">
            {a.status === 'ready' && a.kind === 'scheme' && a.schemeId && <Link className="btn btn-primary pca-xs" to={`/login-guide/${a.schemeId}`}>{t('tr.continue', lang)}</Link>}
            {a.status === 'ready' && <button type="button" className="btn btn-secondary pca-xs" onClick={() => set({ status: 'applied', appliedOn: now, expectedBy: shift(a, now) })}>{t('tr.markApplied', lang)}</button>}
            {started && !done && <button type="button" className="btn btn-secondary pca-xs" onClick={() => set({ status: 'approved' })}>{t('tr.markApproved', lang)}</button>}
            {started && !done && <button type="button" className="btn btn-secondary pca-xs" onClick={() => set({ status: 'rejected' })}>{t('tr.markRejected', lang)}</button>}
            <button type="button" className="btn btn-ghost pca-xs" onClick={() => setEditNo(e => !e)}>{a.appNo ? `✏️ ${t('tr.appNo', lang)}` : `➕ ${t('tr.addAppNo', lang)}`}</button>
            <label className="btn btn-ghost pca-xs" style={{ cursor: 'pointer' }}>{t('tr.receipt', lang)}
              <input type="file" accept="image/*" onChange={onReceipt} style={{ display: 'none' }} /></label>
            <button type="button" className="btn btn-ghost pca-xs" onClick={() => { if (window.confirm(t('tr.confirmDelete', lang))) actions.removeApplication(a.id) }}>{t('tr.delete', lang)}</button>
          </div>
        </td>
      </tr>
      {sub ? (
        <tr className="is-sub">
          <td colSpan={6}>
            <div className="pca-actions" style={{ gap: 14 }}>
              {editNo && (
                <form className="pca-actions" onSubmit={e => { e.preventDefault(); set({ appNo: no.trim() }); setEditNo(false) }}>
                  <input className="pca-input" style={{ width: 260 }} value={no} onChange={e => setNo(e.target.value)} placeholder={t('tr.appNo', lang)} autoFocus />
                  <button type="submit" className="btn btn-secondary pca-sm">{t('ap.save', lang)}</button>
                </form>
              )}
              {overdue && !isRti && <button type="button" className="btn btn-primary pca-sm" onClick={() => nav('/rti')}>{t('tr.whatCanIDo', lang)}</button>}
              {day30 && (
                <div className="pca-actions" style={{ gap: 10 }}>
                  <b className={langCls(lang)}>🔔 {t('tr.day30', lang)}</b><SpeakButton text={t('tr.day30', 'kn')} lang="kn-IN" />
                  {a.replyReceived === true ? <span>{t('tr.gotReply', lang)}</span> : (<>
                    <button type="button" className="btn btn-secondary pca-xs" onClick={() => set({ replyReceived: true })}>{t('tr.yes', lang)}</button>
                    <button type="button" className="btn btn-secondary pca-xs" onClick={() => set({ replyReceived: false })}>{t('tr.no', lang)}</button>
                  </>)}
                  {a.replyReceived === false && (
                    <div style={{ flexBasis: '100%' }}>
                      <div className="pca-actions"><b className={langCls(lang)}>👥 {t('tr.appeal', lang)}</b><SpeakButton text={t('tr.appeal', 'kn')} lang="kn-IN" /></div>
                      <div className="pca-muted">{t('tr.appealHelper', 'en')}</div>
                    </div>
                  )}
                </div>
              )}
            </div>
          </td>
        </tr>
      ) : null}
    </Fragment>
  )
}

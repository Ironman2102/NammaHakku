// Owner: A-PCDocs. /wallet on PC – desktop document workspace (phone version: screens/Wallet.jsx, untouched).
import { useEffect, useMemo, useRef, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import PCLayout from '../../components/pc/PCLayout.jsx'
import { Button } from '../../components/ui.jsx'
import SpeakButton from '../../components/SpeakButton.jsx'
import { LANG_CODE } from '../../lib/api.js'
import { walletMatch, walletKeys } from '../../lib/docTree.js'
import { t } from '../../i18n/index.js'
import { DOCS, useDocWallet, pagesOf, fieldsFromDoc, FIELD_LABELS, fmtField } from './docLogic.js'
import './pcdocs.css'

const fill = (s, o) => String(s).replace(/\{(\w+)\}/g, (_, k) => o[k] ?? '')

export function Lightbox({ src, onClose, closeLabel }) {
  useEffect(() => {
    if (!src) return
    const on = e => { if (e.key === 'Escape') onClose() }
    window.addEventListener('keydown', on); return () => window.removeEventListener('keydown', on)
  }, [src, onClose])
  if (!src) return null
  return (
    <div className="pcd-lightbox" onClick={onClose} role="dialog" aria-modal="true">
      <img src={src} alt="" onClick={e => e.stopPropagation()} />
      <Button variant="secondary" onClick={onClose}>✕ {closeLabel}</Button>
    </div>
  )
}

export function FieldTable({ fields, tr }) {
  const rows = FIELD_LABELS.map(([k, key]) => [k, key, fmtField(k, fields[k], tr)]).filter(r => r[2] != null)
  if (!rows.length) return null
  return (
    <table className="pcd-table">
      <tbody>{rows.map(([k, key, v]) => (
        <tr key={k}><th>{tr(key)}</th><td className={k === 'aadhaarLast4' || k === 'bank_account_last4' ? 'pcd-mono' : undefined}>{v}</td></tr>
      ))}</tbody>
    </table>
  )
}

const imgFiles = list => Array.from(list || []).filter(f => f.type?.startsWith('image/'))

function useServicesData() {
  const [data, setData] = useState(null)
  useEffect(() => {
    let alive = true
    Promise.all(['/data/services_docs.json', '/data/doc_catalog.json'].map(u => fetch(u).then(r => r.json())))
      .then(([services, catalog]) => { if (alive) setData({ services, catalog }) })
      .catch(e => console.warn('services data', e))
    return () => { alive = false }
  }, [])
  return data
}

export default function WalletPC() {
  const { state, profile, docs, busy, msg, addDoc, loadSamples, removeDoc } = useDocWallet()
  const nav = useNavigate()
  const lang = state.lang
  const tr = k => t(k, lang)
  const pick = useRef({})
  const dropPick = useRef(null)
  const [dragOver, setDragOver] = useState(null)      // doc type or 'zone'
  const [dropType, setDropType] = useState('aadhaar')
  const [big, setBig] = useState(null)
  const sdata = useServicesData()

  const needed = DOCS.filter(d => d.needed)
  const haveNeeded = needed.filter(d => docs[d.type]).length

  const match = useMemo(() => {
    if (!sdata) return null
    const held = walletKeys(Object.keys(docs), sdata.catalog)
    return walletMatch(sdata.services, held, { ignore: ['other'] })
  }, [sdata, docs])

  const dropHandlers = type => ({
    onDragOver: e => { e.preventDefault(); if (dragOver !== type) setDragOver(type) },
    onDragLeave: e => { if (!e.currentTarget.contains(e.relatedTarget)) setDragOver(null) },
    onDrop: e => {
      e.preventDefault(); setDragOver(null)
      const fs = imgFiles(e.dataTransfer?.files)
      if (fs.length && !busy) addDoc(type === 'zone' ? dropType : type, type === 'photo' ? fs.slice(0, 1) : fs, { replace: type === 'photo' })
    },
  })
  const onPick = type => e => {
    const fs = imgFiles(e.target.files); e.target.value = ''
    if (fs.length) addDoc(type, type === 'photo' ? fs.slice(0, 1) : fs, { replace: type === 'photo' })
  }

  const busyText = b => b.stage === 'ocr' ? `${tr('pcw_reading_ocr')} ${b.progress ? b.progress + '%' : ''}`
    : b.stage === 'face' ? tr('pcw_face') : tr('pcw_reading_ai')

  const renderDoc = d => {
    const doc = docs[d.type]
    const have = !!doc
    const pages = pagesOf(doc)
    const isBusy = busy?.type === d.type
    const fields = msg[d.type]?.fields || (have ? fieldsFromDoc(d.type, doc) : {})
    return (
      <div key={d.type} className={`pcd-card pcd-doc${d.needed ? ' needed' : ''}${have ? ' have' : ''}${dragOver === d.type ? ' drag' : ''}`} {...dropHandlers(d.type)}>
        <div className="pcd-row" style={{ alignItems: 'flex-start' }}>
          <span style={{ fontSize: '1.6rem' }} aria-hidden="true">{d.icon}</span>
          <div style={{ flex: 1, minWidth: 0 }}>
            <div className="pcd-doc-title">{tr(d.key)}</div>
            {d.hint ? <div className="pcd-doc-hint">{tr(d.hint)}</div> : null}
          </div>
          {have ? <span className="pcd-badge ok">✓ {tr('w_added')}{pages.length > 1 ? ` · ${pages.length} 📷` : ''}</span>
            : <span className={`pcd-badge ${d.needed ? 'need' : 'opt'}`}>{d.needed ? tr('w_needed') : tr('w_add')}</span>}
        </div>

        <div className="pcd-thumbs">
          {pages.length ? pages.map((u, i) => <img key={i} src={u} alt={`${tr(d.key)} ${i + 1}`} onClick={() => setBig(u)} />)
            : <div className="pcd-thumb-empty">⬇ {tr('pcw_drop')}</div>}
        </div>
        {d.type === 'photo' && doc?.fromAadhaar ? <div className="pcd-doc-hint" style={{ color: 'var(--warning-ink)' }}>🪪 {tr('w_photo_from_aadhaar')}</div> : null}

        {isBusy ? (
          <div className="pcd-reading" role="status">
            🤖 {busyText(busy)}
            <div className={`pcd-bar${busy.stage === 'ocr' ? '' : ' indet'}`}><div style={busy.stage === 'ocr' ? { width: (busy.progress || 3) + '%' } : undefined} /></div>
          </div>
        ) : null}
        {!isBusy && Object.keys(fields).length ? <FieldTable fields={fields} tr={tr} /> : null}
        {!isBusy && msg[d.type]?.err ? <p className="pcd-err">{tr(msg[d.type].err)}</p> : null}

        <div className="pcd-actions" style={{ marginTop: 'auto' }}>
          <Button variant={have ? 'secondary' : 'primary'} disabled={!!busy} onClick={() => pick.current[d.type]?.click()}>
            📁 {have && d.type !== 'photo' ? tr('w_take_more') : tr('pcw_choose')}
          </Button>
          {have ? <Button variant="ghost" disabled={!!busy} onClick={() => removeDoc(d.type)}>✕ {tr('w_remove')}</Button> : null}
        </div>
        <input ref={el => (pick.current[d.type] = el)} type="file" accept="image/*" multiple={d.type !== 'photo'} hidden onChange={onPick(d.type)} />
      </div>
    )
  }

  // profile summary (aside)
  const p = profile || {}
  const summary = FIELD_LABELS.map(([k, key]) => [k, key, fmtField(k, p[k], tr)]).filter(r => r[2] != null)

  const aside = (
    <div className="pcd-aside">
      <div className="pcd-card">
        <h3 className="pcd-h">{tr('pcw_summary')}</h3>
        {docs.photo?.dataUrl || p.name ? (
          <div className="pcd-row" style={{ marginBottom: 10 }}>
            {docs.photo?.dataUrl ? <img className="pcd-face" src={docs.photo.dataUrl} alt="" /> : null}
            <div style={{ fontWeight: 800, fontSize: '1.15rem' }}>{p.name || ''}</div>
          </div>
        ) : null}
        {summary.length ? <FieldTable fields={p} tr={tr} /> : <p className="pcd-muted" style={{ margin: 0 }}>{tr('pcw_nothing')}</p>}
      </div>

      <div className="pcd-card">
        {match ? <>
          <div className="pcd-kpi">{match.ready.length}</div>
          <div style={{ fontWeight: 700, marginTop: 6 }}>{fill(tr('pcw_services'), { n: match.ready.length })}</div>
          {match.oneAway.length ? <div className="pcd-muted" style={{ fontSize: '.88rem', marginTop: 4 }}>{fill(tr('pcw_oneaway'), { n: match.oneAway.length })}</div> : null}
        </> : <div className="pcd-muted">…</div>}
        <div style={{ marginTop: 10 }}><Link className="pcd-link" to="/map">🗺️ {tr('pcw_open_map')} →</Link></div>
      </div>

      <p className="pcd-private">{tr('w_private')}</p>
      <Button variant="secondary" className="pcd-btn-block" disabled={!!busy} onClick={loadSamples}>🧪 {tr('w_sample')}</Button>
      <Button big className="pcd-btn-block" disabled={!docs.aadhaar || !!busy} onClick={() => nav('/confirm')}>{tr('w_continue')} →</Button>
      <Button variant="ghost" className="pcd-btn-block" disabled={!!busy} onClick={() => nav('/confirm')}>✏️ {tr('w_manual')}</Button>
    </div>
  )

  return (
    <PCLayout title={tr('w_title')} subtitle={tr('w_intro')} aside={aside}
      actions={<SpeakButton text={tr('w_title') + '. ' + tr('w_intro')} lang={LANG_CODE[lang]} />}>
      <div className="pcd">
        <div className="pcd-card pcd-progress">
          <div className="pcd-progress-text">{fill(tr('pcw_progress'), { n: haveNeeded, m: needed.length })}</div>
          <div className="pcd-bar"><div style={{ width: (haveNeeded / needed.length) * 100 + '%' }} /></div>
          {busy ? <span className="pcd-reading" role="status">🤖 {busyText(busy)}</span> : null}
        </div>

        <div className={`pcd-drop${dragOver === 'zone' ? ' on' : ''}`} {...dropHandlers('zone')}>
          <span className="pcd-drop-icon" aria-hidden="true">⬇</span>
          <div style={{ flex: 1, minWidth: 220 }}>
            <div style={{ fontWeight: 800, fontSize: '1.1rem' }}>{tr('pcw_drop')}</div>
            <div className="pcd-muted" style={{ fontSize: '.9rem' }}>💡 {tr('w_tip1')} · {tr('w_tip2')} · {tr('w_tip3')} · {tr('w_tip4')}</div>
          </div>
          <label className="pcd-row" style={{ gap: 8 }}>
            <span style={{ fontWeight: 600 }}>{tr('pcw_drop_as')}</span>
            <select value={dropType} onChange={e => setDropType(e.target.value)}>
              {DOCS.map(d => <option key={d.type} value={d.type}>{tr(d.key)}</option>)}
            </select>
          </label>
          <span className="pcd-muted">{tr('pcw_drop_or')}</span>
          <Button disabled={!!busy} onClick={() => dropPick.current?.click()}>📁 {tr('pcw_choose')}</Button>
          <input ref={dropPick} type="file" accept="image/*" multiple hidden onChange={onPick(dropType)} />
        </div>

        <h3 className="pcd-h" style={{ margin: 0 }}>{tr('w_needed')}</h3>
        <div className="pcd-grid">{needed.map(renderDoc)}</div>
        <h3 className="pcd-h" style={{ margin: 0 }}>{tr('w_optional')}</h3>
        <div className="pcd-grid">{DOCS.filter(d => !d.needed).map(renderDoc)}</div>
      </div>
      <Lightbox src={big} onClose={() => setBig(null)} closeLabel={tr('pcw_close')} />
    </PCLayout>
  )
}

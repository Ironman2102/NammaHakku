// Owner: A-MapUI. Service list (searchable) + service detail. Used as the laptop side panel and the phone sheet.
import { useEffect, useMemo, useRef, useState } from 'react'
import { DocChips } from './bits.jsx'

const days = (tr, s) => (s.delivery_days ? tr('dm_days', { n: s.delivery_days }) : tr('dm_days_na'))
const fee = (tr, s) => (s.fee && String(s.fee).trim()) || tr('dm_fee_na')

export function ServiceList({ ctx, tr, ids, missingOf, onPick, filter = true, rankKeep }) {
  const [q, setQ] = useState('')
  const rows = useMemo(() => {
    let list = ids.map(id => ctx.byId.get(id)).filter(Boolean)
    if (q.trim()) list = ctx.lib.searchServices(list, q)
    else if (!rankKeep) list = [...list].sort((a, b) => (ctx.readySet.has(b.id) - ctx.readySet.has(a.id)) || a.name.localeCompare(b.name))
    return list
  }, [ids, q, ctx, rankKeep])
  return (
    <div className="dm-list-wrap">
      {filter && ids.length > 6 && (
        <label className="dm-filter">
          <span aria-hidden="true">⌕</span>
          <input type="search" value={q} onChange={e => setQ(e.target.value)} placeholder={tr('dm_filter_ph')} aria-label={tr('dm_filter_ph')} />
        </label>
      )}
      <ul className="dm-list" role="list">
        {rows.map((s, i) => (
          <li key={s.id} style={{ animationDelay: `${Math.min(i, 12) * 22}ms` }}>
            <button className={'dm-row' + (ctx.readySet.has(s.id) ? ' ready' : '')} onClick={() => onPick(s.id)}>
              <span className="dm-row-name">{s.name}</span>
              <span className="dm-row-dept">{s.dept}</span>
              <DocChips ctx={ctx} tr={tr} docs={s.docs} max={5} missingFocus={missingOf?.get(s.id)} />
              <span className="dm-row-meta">⏱ {days(tr, s)} · {tr('dm_fee')}: {fee(tr, s)}</span>
            </button>
          </li>
        ))}
        {!rows.length && <li className="dm-empty">{tr('dm_no_match')}</li>}
      </ul>
    </div>
  )
}

export function ServiceDetail({ ctx, tr, id, onReveal }) {
  const s = ctx.byId.get(id)
  const [copied, setCopied] = useState(false)
  if (!s) return null
  const docs = ['aadhaar', ...(s.docs || []).filter(d => d !== 'aadhaar')]
  const schemeId = ctx.schemeByName.get(ctx.norm(s.name))
  const path = ctx.lib.pathTo(ctx.tree, s.id)
  const copy = async () => {
    try { await navigator.clipboard.writeText(s.name) } catch {
      const ta = document.createElement('textarea'); ta.value = s.name; document.body.appendChild(ta); ta.select(); document.execCommand('copy'); ta.remove()
    }
    setCopied(true); setTimeout(() => setCopied(false), 1600)
  }
  return (
    <article className="dm-detail anim-slide">
      <p className="mono-label">{s.dept}</p>
      <h2 className="dm-detail-name">{s.name}</h2>
      {ctx.readySet.has(s.id) && <p className="dm-ready-badge">✅ {tr('dm_ready_title')}</p>}

      <div className="dm-facts">
        <div><span className="mono-label">{tr('dm_delivery')}</span><b>{days(tr, s)}</b></div>
        <div><span className="mono-label">{tr('dm_fee')}</span><b>{fee(tr, s)}</b></div>
      </div>

      <h3 className="dm-h3">{tr('dm_required')}</h3>
      <ul className="dm-reqs" role="list">
        {docs.map(d => {
          const neutral = d === 'other', ok = ctx.held.has(d)
          const how = !ok && !neutral ? ctx.howTo(d) : ''
          return (
            <li key={d} className={neutral ? 'neutral' : ok ? 'ok' : 'miss'}>
              <span className="dm-req-ic" aria-hidden="true">{neutral ? '•' : ok ? '✅' : '⚠️'}</span>
              <span className="dm-req-txt">
                <b>{ctx.docIcon(d)} {ctx.docLabel(d)}</b>
                <small>{neutral ? '' : ok ? tr('dm_held') : tr('dm_missing')}{how ? ` · ${tr('dm_how_get')}: ${how}` : ''}</small>
              </span>
            </li>
          )
        })}
      </ul>
      {s.docs_raw && (
        <details className="dm-raw">
          <summary>{tr('dm_as_listed')}</summary>
          <p>{s.docs_raw}</p>
        </details>
      )}
      {s.eligibility && (
        <details className="dm-raw">
          <summary>{tr('dm_eligibility')}</summary>
          <p>{s.eligibility}</p>
        </details>
      )}

      {path.length > 0 && (
        <div className="dm-detail-path">
          <span className="mono-label">{tr('dm_on_map')}</span>
          <span className="dm-mini-path">
            {path.map((n, i) => <span key={n.id}>{i > 0 && <i>›</i>}{ctx.docIcon(n.doc)} {ctx.nodeLabel(n)}</span>)}
          </span>
          {onReveal && <button className="dm-link" onClick={() => onReveal(s.id)}>{tr('dm_show_on_map')} →</button>}
        </div>
      )}

      <div className="dm-actions">
        {schemeId && <a className="dm-btn pack" href={`/apply/${schemeId}`}>📦 {tr('dm_pack')}</a>}
        <a className="dm-btn primary" href={ctx.SS_URL} target="_blank" rel="noopener noreferrer">{tr('dm_open_ss')} ↗</a>
        <button className="dm-btn ghost" onClick={copy} aria-live="polite">{copied ? tr('dm_copied') : '⧉ ' + tr('dm_copy')}</button>
      </div>
    </article>
  )
}

export function ServicePanel({ ctx, tr, data, detail, setDetail, onClose, onReveal }) {
  const bodyRef = useRef(null), listScroll = useRef(0)
  useEffect(() => {
    const el = bodyRef.current; if (!el) return
    el.scrollTop = detail ? 0 : listScroll.current
  }, [detail])
  const pick = id => { listScroll.current = bodyRef.current?.scrollTop || 0; setDetail(id) }
  return (
    <aside className="dm-panel anim-slide" aria-label={data.title}>
      <header className="dm-panel-head">
        {detail
          ? <button className="dm-icon-btn" onClick={() => setDetail(null)} aria-label={tr('dm_back')}>←</button>
          : <span className="dm-panel-ic" aria-hidden="true">{data.icon}</span>}
        <div className="grow">
          <p className="dm-panel-title">{data.title}</p>
          <p className="mono-label">{tr('dm_n_services', { n: data.ids.length })}</p>
        </div>
        <button className="dm-icon-btn" onClick={onClose} aria-label={tr('dm_close')}>✕</button>
      </header>
      <div className="dm-panel-body" ref={bodyRef}>
        {detail
          ? <ServiceDetail ctx={ctx} tr={tr} id={detail} onReveal={onReveal} />
          : <ServiceList ctx={ctx} tr={tr} ids={data.ids} missingOf={data.missingOf} onPick={pick} filter={!data.isSearch} rankKeep={data.isSearch} />}
      </div>
    </aside>
  )
}

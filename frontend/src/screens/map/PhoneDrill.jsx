// Owner: A-MapUI. Phone: drill-down "narrowing" UI – no long page scroll.
import { useEffect, useRef, useState } from 'react'
import { ServiceList, ServiceDetail } from './ServicePanel.jsx'
import { LangSwitch, WalletBanner } from './bits.jsx'

export default function PhoneDrill({ ctx, lang, tr, setLang, otherCount }) {
  const { tree, nodeById, nodeLabel, docIcon, held, readyCount, desc, isNone, onWalletPath } = ctx
  const [stack, setStack] = useState([tree.id])
  const [list, setList] = useState(null) // null | {title, ids, missingOf?, isSearch?}
  const [sheet, setSheet] = useState(null) // service id
  const [more, setMore] = useState(false)
  const [query, setQuery] = useState('')

  const cur = nodeById.get(stack[stack.length - 1])
  const kids = cur.children || []
  const leaf = !kids.length
  // first 6, but keep up to 2 branches the user's wallet reaches visible
  const pinned = kids.filter(k => held.has(k.doc) && onWalletPath(k)).slice(0, 2)
  const head = kids.filter(k => !pinned.includes(k)).slice(0, 6 - pinned.length)
  const shownKids = more ? kids : kids.filter(k => head.includes(k) || pinned.includes(k))
  const chipsRef = useRef(null)
  useEffect(() => { const el = chipsRef.current; if (el) el.scrollTo({ left: el.scrollWidth, behavior: 'smooth' }) }, [stack])
  const go = id => { setStack(s => [...s, id]); setMore(false); setList(null) }
  const back = () => { if (list) setList(null); else if (stack.length > 1) { setStack(s => s.slice(0, -1)); setMore(false) } }
  const onSearch = q => {
    setQuery(q)
    if (q.trim().length >= 2) setList({ kind: 'search', isSearch: true })
    else if (list?.isSearch) setList(null)
  }
  const jumpTo = sid => {
    const p = ctx.lib.pathTo(tree, sid)
    if (p.length) { setStack(p.map(n => n.id)); setList(null); setQuery(''); setSheet(null) }
  }

  const listData = l => {
    if (!l) return null
    if (l.kind === 'search') return { title: tr('dm_search_title', { q: query.trim() }), ids: ctx.lib.searchServices(ctx.services, query).map(s => s.id), isSearch: true }
    if (l.kind === 'ready') return { title: tr('dm_ready_title'), ids: ctx.match.ready }
    if (l.kind === 'one') return { title: tr('dm_oneaway_title'), ids: ctx.match.oneAway.map(o => o.id), missingOf: new Map(ctx.match.oneAway.map(o => [o.id, o.missing])) }
    const n = nodeById.get(l.id); return { title: nodeLabel(n), ids: desc.get(n.id) || [] }
  }
  const showList = listData(list || (leaf ? { kind: 'node', id: cur.id } : null))

  return (
    <div className="full-bleed dm-root dm-phone dark flat grain" lang={lang}>
      <header className="dm-ptop">
        {(stack.length > 1 || list)
          ? <button className="dm-icon-btn" onClick={back} aria-label={tr('dm_back')}>←</button>
          : <a className="dm-icon-btn" href="/" aria-label={tr('dm_back_home')}>⌂</a>}
        <span className="mono-label grow">{tr('dm_kicker')}</span>
        <LangSwitch lang={lang} setLang={setLang} tr={tr} />
      </header>

      <label className="dm-search phone">
        <span aria-hidden="true">🔎</span>
        <input type="search" value={query} placeholder={tr('dm_search_ph')} aria-label={tr('dm_search_ph')} onChange={e => onSearch(e.target.value)} />
      </label>

      <WalletBanner compact ctx={ctx} tr={tr}
        onReady={() => setList({ kind: 'ready' })}
        onOne={() => setList({ kind: 'one' })} />

      <nav className="dm-pchips" ref={chipsRef} aria-label={tr('dm_path')}>
        {stack.map((id, i) => {
          const n = nodeById.get(id)
          return (
            <button key={id} className={'dm-crumb' + (held.has(n.doc) ? ' held' : '') + (i === stack.length - 1 ? ' cur' : '')}
              onClick={() => { setStack(s => s.slice(0, i + 1)); setList(null); setMore(false) }}>
              {i > 0 && !isNone(n.doc) && <b>+</b>}{docIcon(n.doc)} {nodeLabel(n)}
            </button>
          )
        })}
      </nav>

      {showList ? (
        <section className="dm-pbody list">
          <div className="dm-pcount small">
            <span className="money">{showList.ids.length}</span>
            <span>{tr('dm_services')} · {showList.title}</span>
          </div>
          <ServiceList ctx={ctx} tr={tr} ids={showList.ids} missingOf={showList.missingOf} onPick={setSheet} filter={!showList.isSearch} rankKeep={showList.isSearch} />
        </section>
      ) : (
        <section className="dm-pbody">
          <div className={'dm-pcount' + (onWalletPath(cur) ? ' wallet' : '')} key={cur.id}>
            <span className="money anim-pop">{cur.count}</span>
            <span>{tr('dm_services')}{readyCount.get(cur.id) ? <em className="dm-ready"> · {tr('dm_ready_n', { n: readyCount.get(cur.id) })}</em> : null}</span>
          </div>
          {stack.length === 1 && <p className="dm-note">🪪 {tr('dm_aadhaar_all')}</p>}
          <p className="mono-label accent">{tr('dm_next_docs')}</p>
          <div className={'dm-cards' + (more ? ' more' : '')}>
            {shownKids.map((k, i) => (
              <button key={k.id} className={'dm-card anim-pop' + (held.has(k.doc) ? ' held' : '') + (onWalletPath(k) ? ' wallet' : '') + (isNone(k.doc) ? ' none' : '')}
                style={{ animationDelay: `${i * 40}ms` }} onClick={() => go(k.id)}
                aria-label={`${isNone(k.doc) ? '' : '+ '}${nodeLabel(k)} → ${tr('dm_n_services', { n: k.count })}`}>
                <span className="dm-card-ic" aria-hidden="true">{docIcon(k.doc)}{held.has(k.doc) && <i className="dm-tick">✓</i>}</span>
                <span className="dm-card-lbl">{!isNone(k.doc) && <b className="dm-plus">+</b>}{nodeLabel(k)}</span>
                <span className="dm-card-n">→ {k.count}</span>
              </button>
            ))}
          </div>
          {kids.length > shownKids.length || more ? (
            <button className="dm-link" onClick={() => setMore(m => !m)}>{more ? tr('dm_less') : tr('dm_more', { n: kids.length - shownKids.length })}</button>
          ) : null}
          <button className="dm-btn primary wide" onClick={() => setList({ kind: 'node', id: cur.id })}>
            {tr('dm_see_list', { n: cur.count })} →
          </button>
          <p className="dm-foot phone">ⓘ {tr('dm_foot', { n: otherCount })}</p>
        </section>
      )}

      {sheet && (
        <div className="dm-sheet-back" onClick={e => { if (e.target === e.currentTarget) setSheet(null) }}>
          <div className="dm-sheet" role="dialog" aria-modal="true">
            <div className="dm-sheet-bar">
              <span className="dm-grip" aria-hidden="true" />
              <button className="dm-icon-btn" onClick={() => setSheet(null)} aria-label={tr('dm_close')}>✕</button>
            </div>
            <ServiceDetail ctx={ctx} tr={tr} id={sheet} onReveal={list ? jumpTo : null} />
          </div>
        </div>
      )}
    </div>
  )
}

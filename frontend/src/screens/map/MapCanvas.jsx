// Owner: A-MapUI. Laptop flowchart: tidy left-to-right tree, SVG curved edges, pan/zoom, side panel.
import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react'
import { ServicePanel } from './ServicePanel.jsx'
import { LangSwitch, WalletBanner } from './bits.jsx'

const NW = 292, NH = 74, COL = 372, ROW = 88

const MAXKIDS = 7
function layout(tree, expanded, showAll, keep) {
  const nodes = [], edges = []
  let slot = 0, maxDepth = 0
  const visit = (n, depth, parent) => {
    const item = { n, depth, x: depth * COL, y: 0, parent }
    nodes.push(item)
    maxDepth = Math.max(maxDepth, depth)
    let kids = expanded.has(n.id) ? (n.children || []) : []
    if (kids.length > MAXKIDS + 1 && !showAll.has(n.id)) {
      // keep the first MAXKIDS, but never hide a branch the user's wallet reaches
      const pinned = new Set(kids.filter(keep).slice(0, 2).map(c => c.id))
      const head = []
      for (const c of kids) if (head.length < MAXKIDS - pinned.size && !pinned.has(c.id)) head.push(c.id)
      const vis = new Set([...head, ...pinned])
      const rest = kids.filter(c => !vis.has(c.id))
      kids = [...kids.filter(c => vis.has(c.id)), { id: n.id + '::more', more: true, owner: n.id, doc: '__more', count: rest.reduce((a, c) => a + c.count, 0), hidden: rest.length, children: [] }]
    }
    if (kids.length) {
      const cs = kids.map(c => visit(c, depth + 1, item))
      item.y = (cs[0].y + cs[cs.length - 1].y) / 2
      cs.forEach(c => edges.push({ from: item, to: c }))
    } else item.y = slot++ * ROW
    return item
  }
  visit(tree, 0, null)
  return { nodes, edges, width: maxDepth * COL + NW, height: Math.max(1, slot) * ROW }
}

const edgePath = (a, b) => {
  const x1 = a.x + NW, y1 = a.y + NH / 2, x2 = b.x, y2 = b.y + NH / 2, mx = (x1 + x2) / 2
  return `M ${x1} ${y1} C ${mx} ${y1}, ${mx} ${y2}, ${x2} ${y2}`
}

const clamp = (v, a, b) => Math.max(a, Math.min(b, v))

export default function MapCanvas({ ctx, lang, tr, setLang, otherCount }) {
  const { tree, nodeById, desc, readyCount, nodeLabel, docIcon, held, onWalletPath, isNone, pathOf, lib, services, byId } = ctx
  const [expanded, setExpanded] = useState(() => new Set([tree.id]))
  const [showAll, setShowAll] = useState(() => new Set())
  const [selected, setSelected] = useState(tree.id)
  const [panel, setPanel] = useState(null) // {kind:'node'|'ready'|'one'|'search', id?}
  const [detail, setDetail] = useState(null)
  const [query, setQuery] = useState('')
  const [view, setView] = useState({ x: 40, y: 40, k: 1 })
  const [animView, setAnimView] = useState(false)
  const vpRef = useRef(null)
  const viewRef = useRef(view); viewRef.current = view
  const seen = useRef(new Map()) // id -> first-rendered time (for enter animation)

  const lay = useMemo(() => layout(tree, expanded, showAll, c => c.doc !== 'aadhaar' && held.has(c.doc) && onWalletPath(c)), [tree, expanded, showAll, held, onWalletPath])
  const itemById = useMemo(() => new Map(lay.nodes.map(i => [i.n.id, i])), [lay])
  const now = performance.now()
  for (const id of [...seen.current.keys()]) if (!itemById.has(id)) seen.current.delete(id)
  const isNewId = id => { if (!seen.current.has(id)) seen.current.set(id, seen.current.size ? now : -1e9); return now - seen.current.get(id) < 650 }
  const selPath = useMemo(() => new Set(pathOf(selected)), [pathOf, selected])
  const rootCount = tree.count || 1
  const panelOpen = !!panel

  // ---------- view helpers ----------
  const vpSize = () => {
    const r = vpRef.current?.getBoundingClientRect()
    // reserve the breadcrumb bar (top) and legend strip (bottom)
    return { w: (r?.width || 1000) - (panelOpen ? 440 : 0), h: (r?.height || 600) - 128, top: 58 }
  }
  const animTimer = useRef(0)
  const animateTo = useCallback(v => { viewRef.current = v; setAnimView(true); setView(v); clearTimeout(animTimer.current); animTimer.current = setTimeout(() => setAnimView(false), 520) }, [])
  const fitBox = useCallback((box, maxK = 1.05, minK = 0.72) => {
    const { w, h, top } = vpSize(), pad = 24
    const k = clamp(Math.min((w - pad * 2) / Math.max(box.w, 1), (h - pad * 2) / Math.max(box.h, 1), maxK), minK, 1.6)
    // when the tree is too tall to fit readably, keep it readable and centre on the root row instead
    const cy = box.h * k > h ? h / 2 - (box.cy ?? box.y + box.h / 2) * k : (h - box.h * k) / 2 - box.y * k
    animateTo({ k, x: Math.max(pad, (w - box.w * k) / 2 - box.x * k), y: cy + top })
  }, [animateTo, panelOpen]) // eslint-disable-line react-hooks/exhaustive-deps
  const fitAll = () => {
    const ys = lay.nodes.map(i => i.y)
    const minY = Math.min(...ys)
    fitBox({ x: 0, y: minY, w: lay.width, h: Math.max(...ys) - minY + NH, cy: lay.nodes[0].y + NH / 2 })
  }
  // keep a subtree (or node) in view without jumping when it already fits
  const focusItems = useCallback(ids => {
    const items = ids.map(id => itemById.get(id)).filter(Boolean)
    if (!items.length) return
    const minX = Math.min(...items.map(i => i.x)), maxX = Math.max(...items.map(i => i.x)) + NW
    const minY = Math.min(...items.map(i => i.y)), maxY = Math.max(...items.map(i => i.y)) + NH
    const { w, h, top } = vpSize(), v = viewRef.current, pad = 24
    const sx = minX * v.k + v.x, ex = maxX * v.k + v.x, sy = minY * v.k + v.y - top, ey = maxY * v.k + v.y - top
    if (sx >= pad && ex <= w - pad && sy >= pad && ey <= h - pad) return
    const bw = maxX - minX, bh = maxY - minY
    const k = clamp(Math.min(Math.max(v.k, 0.8), (w - pad * 2) / bw, (h - pad * 2) / bh), 0.72, 1.6)
    const y = bh * k > h - pad * 2 ? pad - minY * k : (h - bh * k) / 2 - minY * k
    animateTo({ k, x: Math.max(pad, (w - bw * k) / 2) - minX * k, y: y + top })
  }, [itemById, animateTo, panelOpen]) // eslint-disable-line react-hooks/exhaustive-deps

  // first paint: fit
  const didFit = useRef(false)
  useLayoutEffect(() => { if (!didFit.current) { didFit.current = true; fitAll() } }) // eslint-disable-line react-hooks/exhaustive-deps

  // after expand/collapse, keep the touched node + its visible children in view
  const pendingFocus = useRef(null)
  useEffect(() => {
    const id = pendingFocus.current; if (!id) return
    pendingFocus.current = null
    const it = itemById.get(id); if (!it) return
    const kids = expanded.has(id) ? lay.edges.filter(e => e.from === it).map(e => e.to.n.id) : []
    focusItems([id, ...kids])
  }, [lay]) // eslint-disable-line react-hooks/exhaustive-deps

  // ---------- pan / zoom ----------
  const drag = useRef(null)
  const onPointerDown = e => {
    if (e.button !== 0 || e.target.closest('.dm-panel, .dm-ctrl, .dm-legend, .dm-crumbs')) return
    drag.current = { sx: e.clientX, sy: e.clientY, vx: viewRef.current.x, vy: viewRef.current.y, moved: false, id: e.pointerId }
  }
  const onPointerMove = e => {
    const d = drag.current; if (!d) return
    const dx = e.clientX - d.sx, dy = e.clientY - d.sy
    if (!d.moved && Math.hypot(dx, dy) < 5) return
    if (!d.moved) { d.moved = true; vpRef.current?.setPointerCapture?.(d.id); vpRef.current?.classList.add('dragging') }
    setView(v => ({ ...v, x: d.vx + dx, y: d.vy + dy }))
  }
  const onPointerUp = () => {
    const d = drag.current; drag.current = null
    vpRef.current?.classList.remove('dragging')
    if (d?.moved) { suppress.current = true; setTimeout(() => { suppress.current = false }, 0) }
  }
  const suppress = useRef(false)
  const onClickCapture = e => { if (suppress.current) { e.stopPropagation(); e.preventDefault(); suppress.current = false } }

  useEffect(() => {
    const el = vpRef.current; if (!el) return
    const onWheel = e => {
      if (e.target.closest('.dm-panel')) return
      e.preventDefault()
      const r = el.getBoundingClientRect(), mx = e.clientX - r.left, my = e.clientY - r.top
      setAnimView(false)
      setView(v => {
        const k = clamp(v.k * Math.exp(-e.deltaY * (e.ctrlKey ? 0.01 : 0.0016)), 0.2, 2.2)
        return { k, x: mx - (mx - v.x) * (k / v.k), y: my - (my - v.y) * (k / v.k) }
      })
    }
    el.addEventListener('wheel', onWheel, { passive: false })
    return () => el.removeEventListener('wheel', onWheel)
  }, [])
  const zoomBy = f => {
    const { w, h } = vpSize(), v = viewRef.current, k = clamp(v.k * f, 0.2, 2.2)
    animateTo({ k, x: w / 2 - (w / 2 - v.x) * (k / v.k), y: h / 2 - (h / 2 - v.y) * (k / v.k) })
  }

  // ---------- interactions ----------
  const toggle = id => {
    pendingFocus.current = id
    setExpanded(prev => {
      const next = new Set(prev)
      if (next.has(id)) {
        // collapse the whole subtree
        const drop = n => { next.delete(n.id); (n.children || []).forEach(drop) }
        drop(nodeById.get(id))
      } else next.add(id)
      return next
    })
  }
  const clickNode = n => {
    if (n.more) { pendingFocus.current = n.owner; setShowAll(p => new Set(p).add(n.owner)); return }
    setSelected(n.id)
    if (n.children?.length) toggle(n.id)
    else { setPanel({ kind: 'node', id: n.id }); setDetail(null) }
  }
  const showServices = n => { setSelected(n.id); setPanel({ kind: 'node', id: n.id }); setDetail(null) }
  const reveal = sid => {
    const p = lib.pathTo(tree, sid)
    if (!p.length) return
    const leaf = p[p.length - 1]
    setExpanded(prev => { const next = new Set(prev); p.slice(0, -1).forEach(n => next.add(n.id)); return next })
    setShowAll(prev => { const next = new Set(prev); p.slice(0, -1).forEach(n => next.add(n.id)); return next })
    setSelected(leaf.id)
    pendingFocus.current = null
    focusLeaf.current = leaf.id
  }
  const focusLeaf = useRef(null)
  useEffect(() => {
    const id = focusLeaf.current; if (!id || !itemById.get(id)) return
    focusLeaf.current = null
    const it = itemById.get(id), { w, h, top } = vpSize(), k = Math.max(viewRef.current.k, 0.85)
    animateTo({ k, x: w * 0.6 - (it.x + NW) * k, y: top + h / 2 - (it.y + NH / 2) * k })
  })

  const onSearch = q => {
    setQuery(q)
    if (q.trim().length >= 2) { setPanel({ kind: 'search' }); setDetail(null) }
    else if (panel?.kind === 'search') setPanel(null)
  }

  const onKeyNode = (e, item) => {
    const n = item.n
    const go = id => { const el = document.querySelector(`[data-nid="${CSS.escape(id)}"]`); el?.focus(); if (el) setSelected(id) }
    if (e.key === 'ArrowRight') { e.preventDefault(); if (n.children?.length) { if (!expanded.has(n.id)) toggle(n.id); else go(n.children[0].id) } else if (n.more) clickNode(n) }
    else if (e.key === 'ArrowLeft') { e.preventDefault(); if (expanded.has(n.id) && n.children?.length) toggle(n.id); else if (item.parent) go(item.parent.n.id) }
    else if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
      e.preventDefault()
      const sibs = item.parent ? lay.edges.filter(x => x.from === item.parent).map(x => x.to.n) : [n]
      const i = sibs.findIndex(s => s.id === n.id) + (e.key === 'ArrowDown' ? 1 : -1)
      if (sibs[i]) go(sibs[i].id)
    }
  }

  // panel content
  const panelData = useMemo(() => {
    if (!panel) return null
    if (panel.kind === 'node') {
      const n = nodeById.get(panel.id)
      return { title: n.id === tree.id ? tr('dm_root_hint') : nodeLabel(n), icon: docIcon(n.doc), node: n, ids: desc.get(n.id) || [] }
    }
    if (panel.kind === 'ready') return { title: tr('dm_ready_title'), icon: '✅', ids: ctx.match.ready }
    if (panel.kind === 'one') return { title: tr('dm_oneaway_title'), icon: '➕', ids: ctx.match.oneAway.map(o => o.id), missingOf: new Map(ctx.match.oneAway.map(o => [o.id, o.missing])) }
    if (panel.kind === 'search') return { title: tr('dm_search_title', { q: query.trim() }), icon: '🔎', ids: lib.searchServices(services, query).map(s => s.id), isSearch: true }
    return null
  }, [panel, query, lang, ctx]) // eslint-disable-line react-hooks/exhaustive-deps

  // refit when the panel opens/closes so the tree is not hidden
  const prevPanelOpen = useRef(panelOpen)
  useEffect(() => { if (prevPanelOpen.current === panelOpen) return; prevPanelOpen.current = panelOpen; if (selected && itemById.get(selected)) focusItems([selected]) }, [panelOpen]) // eslint-disable-line react-hooks/exhaustive-deps

  const crumbs = pathOf(selected).map(id => nodeById.get(id))
  const maxStroke = 16

  return (
    <div className="full-bleed dm-root dm-laptop dark flat grain" lang={lang}>
      <header className="dm-top">
        <a className="dm-home" href="/" aria-label={tr('dm_back_home')}>← <span>NammaHakku</span></a>
        <span className="mono-label">{tr('dm_kicker')}</span>
        <div className="grow" />
        <label className="dm-search">
          <span aria-hidden="true">🔎</span>
          <input type="search" value={query} placeholder={tr('dm_search_ph')} aria-label={tr('dm_search_ph')} onChange={e => onSearch(e.target.value)} />
        </label>
        <LangSwitch lang={lang} setLang={setLang} tr={tr} />
      </header>

      <section className="dm-hero">
        <div className="dm-hero-text">
          <h1>{tr('dm_title_a')} <em className="serif-em accent">{tr('dm_title_em')}</em> {tr('dm_title_b')}</h1>
          <p className="dm-sub">{tr('dm_sub', { n: rootCount })}</p>
        </div>
        <WalletBanner ctx={ctx} tr={tr} onReady={() => { setPanel({ kind: 'ready' }); setDetail(null) }} onOne={() => { setPanel({ kind: 'one' }); setDetail(null) }} />
      </section>


      <div className={'dm-stage' + (panelOpen ? ' with-panel' : '')} ref={vpRef}
        onPointerDown={onPointerDown} onPointerMove={onPointerMove} onPointerUp={onPointerUp} onPointerCancel={onPointerUp} onClickCapture={onClickCapture}>
        <div className={'dm-world' + (animView ? ' anim' : '')} style={{ transform: `translate(${view.x}px, ${view.y}px) scale(${view.k})` }}>
          <svg className="dm-edges" width={lay.width + 40} height={lay.height + 40} aria-hidden="true">
            {lay.edges.map(({ from, to }) => {
              const isNew = isNewId(to.n.id)
              const w = 1.5 + (maxStroke - 1.5) * Math.sqrt(to.n.count / rootCount)
              const cls = 'dm-edge' + (to.n.more ? ' more' : '') + (!to.n.more && onWalletPath(to.n) ? ' wallet' : '') + (selPath.has(to.n.id) ? ' sel' : '') + (isNew ? ' enter' : '')
              return <path key={to.n.id} className={cls} pathLength="1" style={{ d: `path("${edgePath(from, to)}")`, strokeWidth: w }} />
            })}
          </svg>
          {lay.nodes.map(item => {
            const n = item.n, leaf = !n.children?.length, isOpen = expanded.has(n.id)
            const isNew = isNewId(n.id)
            if (n.more) return (
              <div key={n.id} className="dm-node-pos" style={{ transform: `translate(${item.x}px, ${item.y}px)` }}>
                <div className={'dm-node-wrap' + (isNew ? ' enter' : '')}>
                  <button className="dm-node more" data-nid={n.id} onClick={() => clickNode(n)} onKeyDown={e => onKeyNode(e, item)}>
                    <span className="dm-ic" aria-hidden="true">⋯</span>
                    <span className="dm-txt"><span className="dm-lbl">{tr('dm_more_docs', { n: n.hidden })}</span><span className="dm-meta">{tr('dm_n_services', { n: n.count })}</span></span>
                    <span className="dm-count">{n.count}</span>
                  </button>
                </div>
              </div>
            )
            const ready = readyCount.get(n.id) || 0
            const cls = ['dm-node', item.depth === 0 && 'root', leaf && 'leaf', isNone(n.doc) && 'none', held.has(n.doc) && 'held',
              onWalletPath(n) && 'wallet', selPath.has(n.id) && 'insel', selected === n.id && 'selected', isOpen && 'open'].filter(Boolean).join(' ')
            return (
              <div key={n.id} className="dm-node-pos" style={{ transform: `translate(${item.x}px, ${item.y}px)` }}>
                <div className={'dm-node-wrap' + (isNew ? ' enter' : '')} style={isNew ? { animationDelay: `${Math.min(8, (item.parent?.n.children || []).indexOf(n)) * 35}ms` } : undefined}>
                  <button className={cls} data-nid={n.id} onClick={() => clickNode(n)} onKeyDown={e => onKeyNode(e, item)}
                    aria-expanded={leaf ? undefined : isOpen}
                    aria-label={`${item.depth > 0 && !isNone(n.doc) ? '+ ' : ''}${nodeLabel(n)}: ${tr('dm_n_services', { n: n.count })}${leaf ? '' : ', ' + (isOpen ? tr('dm_collapse') : tr('dm_expand'))}`}>
                    <span className="dm-ic" aria-hidden="true">{docIcon(n.doc)}{held.has(n.doc) && <i className="dm-tick">✓</i>}</span>
                    <span className="dm-txt">
                      <span className="dm-lbl" title={nodeLabel(n)}>{item.depth > 0 && !isNone(n.doc) && <b className="dm-plus">+</b>}{nodeLabel(n)}</span>
                      <span className="dm-meta">
                        {item.depth === 0 ? '' : leaf ? tr('dm_n_services', { n: n.count }) + ' →' : tr('dm_branches', { n: n.children.length })}
                        {ready > 0 && <span className="dm-ready">{item.depth === 0 ? '✓ ' : ' · '}{tr('dm_ready_n', { n: ready })}</span>}
                      </span>
                    </span>
                    <span className="dm-count">{n.count}</span>
                    {!leaf && <span className="dm-chev" aria-hidden="true">{isOpen ? '‹' : '›'}</span>}
                  </button>
                  {!leaf && (
                    <button className="dm-list-btn" onClick={() => showServices(n)} aria-label={`${tr('dm_show_services')}: ${nodeLabel(n)}`} title={tr('dm_show_services')}>≡</button>
                  )}
                </div>
              </div>
            )
          })}
        </div>

        <nav className="dm-crumbs glass on-dark" aria-label={tr('dm_path')}>
        <span className="mono-label">{tr('dm_path')}</span>
        {crumbs.map((n, i) => (
          <button key={n.id} className={'dm-crumb' + (held.has(n.doc) ? ' held' : '') + (i === crumbs.length - 1 ? ' cur' : '')}
            onClick={() => { setSelected(n.id); pendingFocus.current = n.id; setExpanded(p => new Set(p)) }}>
            {i > 0 && !isNone(n.doc) && <b>+</b>} <span aria-hidden="true">{docIcon(n.doc)}</span> {nodeLabel(n)} <span className="dm-crumb-n">{n.count}</span>
          </button>
        ))}
      </nav>
        <div className="dm-legend glass on-dark" aria-label={tr('dm_legend')}>
          <span className="mono-label">{tr('dm_legend')}</span>
          <span><i className="lg-held">✓</i>{tr('dm_lg_held')}</span>
          <span><i className="lg-path" />{tr('dm_lg_path')}</span>
          <span><i className="lg-width" />{tr('dm_lg_width')}</span>
          <span><i className="lg-count">22</i>{tr('dm_lg_count')}</span>
          <span className="dm-foot">ⓘ {tr('dm_foot', { n: otherCount })}</span>
          <span className="dm-tip">{tr('dm_tip')}</span>
        </div>

        <div className="dm-ctrl" role="group" aria-label="zoom">
          <button onClick={() => zoomBy(1.25)} aria-label={tr('dm_zoom_in')} title={tr('dm_zoom_in')}>+</button>
          <button onClick={() => zoomBy(0.8)} aria-label={tr('dm_zoom_out')} title={tr('dm_zoom_out')}>−</button>
          <button onClick={fitAll} aria-label={tr('dm_fit')} title={tr('dm_fit')}>⤢</button>
        </div>

        {panelData && (
          <ServicePanel key={panel.kind + (panel.id || '')} ctx={ctx} tr={tr} lang={lang} data={panelData}
            detail={detail} setDetail={setDetail}
            onClose={() => { setPanel(null); setDetail(null); if (panel.kind === 'search') setQuery('') }}
            onReveal={panelData.node ? null : sid => reveal(sid)} byId={byId} />
        )}
      </div>
    </div>
  )
}

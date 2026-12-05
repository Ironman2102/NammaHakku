// Owner: A-Story. 2D canvas visual for the landing scroll story. Driven by scroll progress p ∈ [0,1].
// 01 an unreadable letter · 02 years racing 1987→2024 · 03 a field of 1,624 services (842 flicker grey)
// 04 the dots converge into a shield/profile, ₹ counter climbs to Lakshmi's real ₹33,600/yr, green checks pop.

const N = 1624, NO_ELIG = 842, YEARS = 37
// Lakshmi, 58 (demo profile): Gruha Lakshmi ₹24,000 + Destitute Widow Pension ₹9,600 = ₹33,600/yr (real engine result)
const OWED = 33600
const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x))
const smoother = x => { const t = clamp(x); return t * t * t * (t * (t * 6 - 15) + 10) }
const band = (p, a, b, f = 0.04) => Math.min(smoother((p - a + f) / f), 1 - smoother((p - b) / f))
const backOut = x => { const t = clamp(x), c = 1.9; return 1 + (c + 1) * Math.pow(t - 1, 3) + c * Math.pow(t - 1, 2) }

function rng(seed) { let s = seed >>> 0; return () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296 } }

// Resolve ANY CSS colour string (hex, rgb(), color-mix(), oklch(), var(...)) to [r,g,b] via the browser itself:
// a hidden probe element computes it, a 1×1 canvas rasterises it. No colour literals live in this file.
let probeEl = null, probeCtx = null
function resolveColor(str) {
  const s = (str || '').trim()
  if (!s || typeof document === 'undefined') return null
  try {
    if (!probeEl) {
      probeEl = document.createElement('span'); probeEl.setAttribute('aria-hidden', 'true')
      probeEl.style.cssText = 'position:absolute;width:0;height:0;overflow:hidden;pointer-events:none;visibility:hidden'
      const c = document.createElement('canvas'); c.width = c.height = 1
      probeCtx = c.getContext('2d', { willReadFrequently: true })
    }
    if (!probeEl.isConnected) document.body.appendChild(probeEl)
    probeEl.style.color = ''; probeEl.style.color = s
    if (!probeEl.style.color) return null // invalid colour
    const computed = getComputedStyle(probeEl).color
    probeCtx.clearRect(0, 0, 1, 1); probeCtx.fillStyle = computed; probeCtx.fillRect(0, 0, 1, 1)
    const d = probeCtx.getImageData(0, 0, 1, 1).data
    return d[3] ? [d[0], d[1], d[2]] : null
  } catch { return null }
}
/** First token (on :root, then on the host) that resolves to a colour. */
function tokenColor(rootCS, hostCS, names, prev) {
  for (const n of names) {
    for (const cs of [rootCS, hostCS]) {
      const v = cs?.getPropertyValue(n)
      const c = v && resolveColor(v)
      if (c) return c
    }
  }
  return prev || [128, 128, 128] // only if no token resolves at all (neutral mid-grey, not a palette colour)
}
const rgba = (c, a) => `rgba(${c[0] | 0},${c[1] | 0},${c[2] | 0},${clamp(a).toFixed(3)})`
const mix = (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t]

// Shield in unit space (width 1.6, height 2, centred). Person silhouette inside.
function shieldPath(cx, cy, s) {
  const p = new Path2D()
  const X = x => cx + x * s, Y = y => cy + y * s
  p.moveTo(X(0), Y(-1))
  p.bezierCurveTo(X(0.35), Y(-0.82), X(0.62), Y(-0.8), X(0.8), Y(-0.8))
  p.lineTo(X(0.8), Y(0.02))
  p.bezierCurveTo(X(0.8), Y(0.55), X(0.38), Y(0.85), X(0), Y(1))
  p.bezierCurveTo(X(-0.38), Y(0.85), X(-0.8), Y(0.55), X(-0.8), Y(0.02))
  p.lineTo(X(-0.8), Y(-0.8))
  p.bezierCurveTo(X(-0.62), Y(-0.8), X(-0.35), Y(-0.82), X(0), Y(-1))
  p.closePath()
  return p
}
const inPerson = (x, y) => {
  if ((x * x) + (y + 0.3) * (y + 0.3) < 0.2 * 0.2) return true // head
  const dy = (y - 0.38) / 0.3, dx = x / 0.46
  return y > 0.02 && y < 0.62 && dx * dx + dy * dy < 1 // shoulders
}

export function createStory(canvas, host) {
  const ctx = canvas.getContext('2d')
  const R = rng(340)
  let W = 1, H = 1, dpr = 1, raf = 0, alive = true, visible = true
  let target = 0, sp = 0, px = 0, py = 0, tpx = 0, tpy = 0
  let labels = {}
  let C = {}, fonts = {}

  // Colours come ONLY from CSS custom properties; re-read on init, resize, `themechange`, and every ~1.5s
  // (cheap) so a palette swap / CSS hot-reload repaints the canvas without a page reload.
  const readTheme = () => {
    const root = getComputedStyle(document.documentElement), hs = getComputedStyle(host)
    C = {
      accent: tokenColor(root, hs, ['--accent-on-dark', '--accent', '--h-accent'], C.accent), // canvas sits on the dark stage, same as home.css --h-accent
      green: tokenColor(root, hs, ['--success', '--primary', '--h-green'], C.green), // --success is the brighter one on the dark stage
      gray: tokenColor(root, hs, ['--gray', '--muted-on-dark', '--muted', '--h-gray'], C.gray),
      paper: tokenColor(root, hs, ['--text-on-dark', '--h-paper', '--bg'], C.paper),
      stage: tokenColor(root, hs, ['--bg-stage', '--ink', '--h-stage'], C.stage),
    }
    const font = (names, fb) => { for (const n of names) { const v = (hs.getPropertyValue(n) || root.getPropertyValue(n)).trim(); if (v) return v } return fb }
    fonts = {
      display: font(['--h-display', '--font-display'], 'system-ui, sans-serif'),
      mono: font(['--h-mono', '--font-mono'], 'ui-monospace, monospace'),
      serif: font(['--h-serif', '--font-serif'], 'Georgia, serif'),
    }
    themeAt = performance.now()
  }
  let themeAt = 0
  const onTheme = () => { readTheme(); kick() }

  // ── static data ──
  const dots = Array.from({ length: N }, (_, i) => ({ i, r: R(), ph: R() * 6.28, sp: 1.5 + R() * 3, no: false, gx: 0, gy: 0, tx: 0, ty: 0, person: false, delay: R(), order: 0 }))
  const idx = dots.map((_, i) => i).sort(() => R() - 0.5)
  for (let k = 0; k < NO_ELIG; k++) dots[idx[k]].no = true
  const dust = Array.from({ length: 70 }, () => ({ x: R(), y: R(), z: 0.3 + R() * 0.7, v: 0.004 + R() * 0.01, ph: R() * 6.28 }))
  // Letter glyph rows (scribbles nobody can read)
  const rows = Array.from({ length: 11 }, (_, r) => {
    const len = r === 10 ? 0.45 : 0.72 + R() * 0.28
    const g = []; let x = 0
    while (x < len) { const w = 0.015 + R() * 0.035; g.push({ x, w, h: 0.25 + R() * 0.75, k: (R() * 4) | 0 }); x += w + (R() < 0.18 ? 0.04 : 0.008) }
    return { g, hi: r === 5 }
  })
  const checks = [
    { key: 'hs_vis_c1', at: 0.715, side: -1, row: -1 },
    { key: 'hs_vis_c2', at: 0.745, side: 1, row: -1 },
    { key: 'hs_vis_c3', at: 0.775, side: -1, row: 1 },
    { key: 'hs_vis_c4', at: 0.805, side: 1, row: 1 },
  ]

  let L = {}
  const layout = () => {
    const mobile = W < 760
    const cx = mobile ? W / 2 : W * 0.66, cy = mobile ? H * 0.36 : H * 0.52
    const areaW = mobile ? W * 0.84 : Math.min(W * 0.44, 860), areaH = mobile ? H * 0.34 : H * 0.48
    const cols = Math.max(8, Math.round(Math.sqrt(N * areaW / areaH))), rowsN = Math.ceil(N / cols)
    const gap = Math.min(areaW / cols, areaH / rowsN)
    const gw = gap * (cols - 1), gh = gap * (rowsN - 1)
    const S = mobile ? Math.min(W * 0.8, H * 0.4) : Math.min(W * 0.36, H * 0.62)
    const sh = mobile ? Math.min(H * 0.15, W * 0.26) : Math.min(H * 0.25, W * 0.17) // shield half-height unit
    const scy = mobile ? cy - H * 0.03 : cy - H * 0.06
    L = { mobile, cx, cy, gap, cols, rowsN, gw, gh, S, sh, scy, dot: Math.max(1.6, gap * 0.42) }
    // grid + shield targets
    const pth = shieldPath(0, 0, 1)
    const pts = []; const rr = rng(77)
    while (pts.length < N) {
      const x = (rr() * 2 - 1) * 0.8, y = rr() * 2 - 1
      if (ctx.isPointInPath(pth, x, y)) pts.push([x, y])
    }
    // sort shield targets top→bottom and grid by row so motion feels like a pour
    pts.sort((a, b) => a[1] - b[1] || a[0] - b[0])
    dots.forEach((d, i) => {
      const c = i % cols, r = (i / cols) | 0
      d.gx = cx - gw / 2 + c * gap; d.gy = cy - gh / 2 + r * gap
      const [ux, uy] = pts[i]
      d.tx = cx + ux * sh; d.ty = scy + uy * sh; d.person = inPerson(ux, uy)
      const dx = d.gx - cx, dy = d.gy - cy
      d.order = Math.hypot(dx / (gw || 1), dy / (gh || 1)) * 0.8 + d.r * 0.2
    })
  }

  const resize = () => {
    dpr = Math.min(window.devicePixelRatio || 1, 2)
    const r = canvas.getBoundingClientRect()
    W = Math.max(1, r.width); H = Math.max(1, r.height)
    canvas.width = Math.round(W * dpr); canvas.height = Math.round(H * dpr)
    ctx.setTransform(1, 0, 0, 1, 0, 0)
    readTheme()
    layout()
  }

  const text = (s, x, y, font, color, align = 'left', base = 'alphabetic') => {
    ctx.font = font; ctx.fillStyle = color; ctx.textAlign = align; ctx.textBaseline = base; ctx.fillText(s, x, y)
  }

  // ── phases ──
  function drawLetter(t, a) {
    if (a <= 0.001) return
    const { cx, cy, S, mobile } = L
    const w = S * 0.62, h = S * 0.82
    const zoom = 1 + sp * 0.5
    ctx.save()
    ctx.globalAlpha = a
    ctx.translate(cx + px * 10, cy + py * 8 + Math.sin(t * 0.8) * 6 - sp * H * 0.4)
    ctx.rotate(-0.07 + Math.sin(t * 0.5) * 0.015 + sp * 0.4)
    ctx.scale(zoom, zoom)
    // shadow + glow
    ctx.shadowColor = rgba(C.accent, 0.18); ctx.shadowBlur = 80
    ctx.fillStyle = rgba(C.paper, 0.96)
    ctx.beginPath(); ctx.roundRect(-w / 2, -h / 2, w, h, 6); ctx.fill()
    ctx.shadowBlur = 0
    // folds
    ctx.strokeStyle = rgba(C.gray, 0.35); ctx.lineWidth = 1
    ctx.beginPath(); ctx.moveTo(-w / 2, -h / 6); ctx.lineTo(w / 2, -h / 6 + 4); ctx.moveTo(-w / 2, h / 6); ctx.lineTo(w / 2, h / 6 - 3); ctx.stroke()
    // emblem
    const ink = C.stage
    ctx.strokeStyle = rgba(ink, 0.7); ctx.lineWidth = 1.4
    ctx.beginPath(); ctx.arc(0, -h * 0.38, w * 0.055, 0, 6.283); ctx.stroke()
    ctx.fillStyle = rgba(ink, 0.6)
    ctx.fillRect(-w * 0.2, -h * 0.3, w * 0.4, 2.2); ctx.fillRect(-w * 0.13, -h * 0.27, w * 0.26, 1.6)
    // scribble rows – re-shuffle every ~140ms so it reads as "unreadable"
    const tick = Math.floor(t * 7)
    const x0 = -w * 0.4, lw = w * 0.8, rowH = h * 0.03, top = -h * 0.19
    rows.forEach((row, ri) => {
      const y = top + ri * h * 0.046
      if (row.hi) {
        ctx.fillStyle = rgba(C.accent, 0.16 + 0.1 * Math.sin(t * 3))
        ctx.fillRect(x0 - 3, y - rowH * 0.9, lw + 6, rowH * 1.2)
      }
      ctx.strokeStyle = row.hi ? rgba(C.accent, 0.9) : rgba(ink, 0.55)
      ctx.lineWidth = mobile ? 1 : 1.2
      ctx.beginPath()
      row.g.forEach((g, gi) => {
        const j = ((tick + gi * 7 + ri * 13) % 5) / 5
        const gx = x0 + g.x * lw, gw = g.w * lw, gh = rowH * (g.h * 0.7 + j * 0.3)
        const k = (g.k + tick + gi) % 4
        if (k === 0) { ctx.moveTo(gx, y); ctx.quadraticCurveTo(gx + gw / 2, y - gh * 1.4, gx + gw, y) }
        else if (k === 1) { ctx.moveTo(gx, y - gh); ctx.lineTo(gx + gw * 0.5, y); ctx.lineTo(gx + gw, y - gh * 0.6) }
        else if (k === 2) { ctx.moveTo(gx + gw, y - gh * 0.5); ctx.arc(gx + gw / 2, y - gh * 0.5, gw / 2, 0, 6.283) }
        else { ctx.moveTo(gx, y - gh * 0.2); ctx.bezierCurveTo(gx + gw * 0.3, y - gh, gx + gw * 0.7, y + gh * 0.2, gx + gw, y - gh * 0.8) }
      })
      ctx.stroke()
    })
    // signature + stamp
    ctx.strokeStyle = rgba(ink, 0.6); ctx.lineWidth = 1.3
    ctx.beginPath(); ctx.moveTo(w * 0.08, h * 0.38); ctx.bezierCurveTo(w * 0.16, h * 0.3, w * 0.2, h * 0.44, w * 0.36, h * 0.35); ctx.stroke()
    ctx.save(); ctx.translate(-w * 0.24, h * 0.36); ctx.rotate(-0.25 + Math.sin(t) * 0.02)
    ctx.strokeStyle = rgba(C.accent, 0.75); ctx.lineWidth = 2
    ctx.beginPath(); ctx.arc(0, 0, w * 0.1, 0, 6.283); ctx.stroke()
    ctx.beginPath(); ctx.arc(0, 0, w * 0.075, 0, 6.283); ctx.stroke()
    text('1987', 0, 0, `700 ${Math.round(w * 0.045)}px ${fonts.mono}`, rgba(C.accent, 0.85), 'center', 'middle')
    ctx.restore()
    ctx.restore()
    // a floating question mark
    const qa = a * (0.4 + 0.3 * Math.sin(t * 2))
    text('?', cx + w * 0.62 + px * 20, cy - h * 0.38 + Math.sin(t * 1.3) * 8, `italic 400 ${Math.round(S * 0.3)}px ${fonts.serif}`, rgba(C.accent, qa), 'center', 'middle')
  }

  function drawYears(t, a) {
    if (a <= 0.001) return
    const { cx, cy, S, mobile } = L
    const e = smoother((sp - 0.23) / 0.15)
    const n = Math.round(e * YEARS)
    const year = 1987 + n
    const Rr = S * 0.5
    ctx.save(); ctx.globalAlpha = a
    ctx.translate(cx + px * 10, cy + py * 8)
    // ticks
    const rot = -Math.PI / 2 + t * 0.03
    for (let i = 0; i < YEARS; i++) {
      const ang = rot + (i / YEARS) * Math.PI * 2
      const lit = i < n, cur = i === n - 1
      const r1 = Rr * (lit ? 0.9 : 0.93), r2 = Rr * (cur ? 1.1 : 1.0)
      ctx.strokeStyle = lit ? rgba(C.accent, cur ? 1 : 0.85) : rgba(C.gray, 0.22)
      ctx.lineWidth = cur ? 4 : 2.4
      ctx.beginPath(); ctx.moveTo(Math.cos(ang) * r1, Math.sin(ang) * r1); ctx.lineTo(Math.cos(ang) * r2, Math.sin(ang) * r2); ctx.stroke()
    }
    // arc
    ctx.strokeStyle = rgba(C.accent, 0.35); ctx.lineWidth = 1
    ctx.beginPath(); ctx.arc(0, 0, Rr * 0.82, rot, rot + e * Math.PI * 2); ctx.stroke()
    ctx.strokeStyle = rgba(C.gray, 0.1)
    ctx.beginPath(); ctx.arc(0, 0, Rr * 1.18, 0, 6.283); ctx.stroke()
    // flying calendar pages
    for (let k = 0; k < 6; k++) {
      const ph = (t * 0.35 + k / 6) % 1
      const ang = k * 1.1 + 0.6
      const d = Rr * (0.25 + ph * 1.1)
      ctx.save(); ctx.translate(Math.cos(ang) * d, Math.sin(ang) * d - ph * 20); ctx.rotate(ph * 2 + k)
      ctx.globalAlpha = a * (1 - ph) * 0.35 * (e > 0.02 && e < 0.99 ? 1 : 0.3)
      ctx.fillStyle = rgba(C.paper, 1); ctx.fillRect(-9, -11, 18, 22)
      ctx.fillStyle = rgba(C.accent, 1); ctx.fillRect(-9, -11, 18, 5)
      ctx.restore()
    }
    ctx.globalAlpha = a
    const fs = Math.round(S * (mobile ? 0.3 : 0.27))
    text(String(year), 0, fs * 0.08, `800 ${fs}px ${fonts.display}`, e >= 0.999 ? rgba(C.accent, 1) : rgba(C.paper, 0.96), 'center', 'middle')
    const ls = Math.max(10, Math.round(S * 0.032))
    text(`${String(n).padStart(2, '0')} ${(labels.years || '').toUpperCase()}`, 0, fs * 0.72, `600 ${ls}px ${fonts.mono}`, rgba(C.gray, 0.85), 'center', 'middle')
    text('1987', -Rr * 0.0, -Rr * 1.3, `500 ${ls}px ${fonts.mono}`, rgba(C.gray, 0.5), 'center', 'middle')
    ctx.restore()
  }

  function drawDots(t, aGrid) {
    const { cx, gap, mobile, gw, gh, cy, sh, scy } = L
    const appear = smoother((sp - 0.41) / 0.065)
    const grey = smoother((sp - 0.465) / 0.035)
    const k = smoother((sp - 0.63) / 0.16)
    if (appear <= 0.001) return
    const vis = 1 - 0.82 * smoother((sp - 0.85) / 0.06)
    const ds = L.dot * (1 - k * 0.25)
    const ox = px * 14, oy = py * 10
    // glow behind shield
    if (k > 0.01) {
      const g = ctx.createRadialGradient(cx + ox, scy + oy, 0, cx + ox, scy + oy, sh * 1.6)
      g.addColorStop(0, rgba(C.green, 0.22 * k * vis)); g.addColorStop(1, rgba(C.green, 0))
      ctx.fillStyle = g; ctx.fillRect(cx - sh * 2, scy - sh * 2, sh * 4, sh * 4)
    }
    for (let i = 0; i < N; i++) {
      const d = dots[i]
      const on = clamp((appear * 1.25 - d.order) / 0.15)
      if (on <= 0) continue
      const kd = smoother((k * 1.5 - d.delay * 0.5))
      const bend = Math.sin(kd * Math.PI) * (d.r - 0.5) * gap * 18
      let x = d.gx + (d.tx - d.gx) * kd + bend + ox
      let y = d.gy + (d.ty - d.gy) * kd + oy
      let col, al
      if (d.no && grey > 0) {
        const fl = 0.07 + 0.33 * Math.abs(Math.sin(t * d.sp + d.ph))
        col = mix(C.paper, C.gray, grey); al = 0.85 * (1 - grey) + fl * grey
      } else { col = C.paper; al = 0.85 }
      if (kd > 0) {
        const tc = d.person ? C.green : C.paper
        col = mix(col, tc, kd); al = al + ((d.person ? 1 : 0.3) - al) * kd
      }
      const s = ds * (0.6 + 0.4 * on) * (d.person && kd > 0.9 ? 1.15 : 1)
      ctx.fillStyle = rgba(col, al * on * aGrid * vis)
      ctx.fillRect(x - s / 2, y - s / 2, s, s)
    }
    // shield outline
    if (k > 0.6) {
      ctx.save(); ctx.globalAlpha = smoother((k - 0.6) / 0.4) * vis
      ctx.strokeStyle = rgba(C.green, 0.9); ctx.lineWidth = 1.5
      ctx.shadowColor = rgba(C.green, 0.8); ctx.shadowBlur = 18
      ctx.stroke(shieldPath(cx + ox, scy + oy, sh * 1.1))
      ctx.restore()
    }
    // counters for chapter 3
    const ca = band(sp, 0.44, 0.63, 0.04) * vis
    if (ca > 0.01) {
      const fs = Math.round(Math.min(W, H) * (mobile ? 0.085 : 0.075))
      const n = appear > 0.995 ? N : Math.round(clamp(appear * 1.05) * N)
      const lx = cx - gw / 2, ly = cy - gh / 2 - (mobile ? 18 : 28)
      ctx.globalAlpha = ca
      text(n.toLocaleString('en-IN'), lx + ox, ly + oy, `800 ${fs}px ${fonts.display}`, rgba(C.accent, 1))
      const ls = Math.max(10, Math.round(fs * 0.2))
      text((labels.services || '').toUpperCase(), lx + ox, ly + oy - fs * 0.95, `600 ${ls}px ${fonts.mono}`, rgba(C.gray, 0.85))
      if (grey > 0.01) {
        ctx.globalAlpha = ca * grey
        const rx = cx + gw / 2
        text((grey > 0.995 ? NO_ELIG : Math.round(grey * NO_ELIG)).toLocaleString('en-IN'), rx + ox, ly + oy, `800 ${fs}px ${fonts.display}`, rgba(C.gray, 0.9), 'right')
        text((labels.noelig || '').toUpperCase(), rx + ox, ly + oy - fs * 0.95, `600 ${ls}px ${fonts.mono}`, rgba(C.gray, 0.7), 'right')
      }
      ctx.globalAlpha = 1
    }
    // chapter 4: ₹ counter + checks
    const ra = smoother((sp - 0.69) / 0.05) * vis
    if (ra > 0.01) {
      const ea = smoother((sp - 0.7) / 0.13)
      const amt = ea > 0.995 ? OWED : Math.round(OWED * ea / 100) * 100
      const fs = Math.round(Math.min(W, H) * (mobile ? 0.1 : 0.085))
      const y = scy + sh * 1.1 + fs * (mobile ? 1.05 : 1.15)
      ctx.globalAlpha = ra
      text('₹' + amt.toLocaleString('en-IN'), cx + ox, y + oy, `800 ${fs}px ${fonts.display}`, rgba(C.accent, 1), 'center')
      const ls = Math.max(10, Math.round(fs * 0.17))
      text((labels.owed || '').toUpperCase(), cx + ox, y + oy + ls * 2.2, `600 ${ls}px ${fonts.mono}`, rgba(C.gray, 0.85), 'center')
      ctx.globalAlpha = 1
      checks.forEach((c, ci) => {
        const pop = backOut((sp - c.at) / 0.035)
        const on = clamp((sp - c.at) / 0.02)
        if (on <= 0) return
        const r = mobile ? 11 : 15
        const bx = cx + ox + c.side * (mobile ? sh * 1.25 : sh * 1.25 + 26)
        const by = scy + oy + c.row * sh * (mobile ? 0.55 : 0.45)
        ctx.save(); ctx.globalAlpha = on * vis; ctx.translate(bx, by); ctx.scale(pop, pop)
        ctx.fillStyle = rgba(C.green, 1); ctx.shadowColor = rgba(C.green, 0.7); ctx.shadowBlur = 16
        ctx.beginPath(); ctx.arc(0, 0, r, 0, 6.283); ctx.fill(); ctx.shadowBlur = 0
        ctx.strokeStyle = rgba(C.stage, 1); ctx.lineWidth = mobile ? 2 : 2.6; ctx.lineCap = 'round'; ctx.lineJoin = 'round'
        ctx.beginPath(); ctx.moveTo(-r * 0.42, 0); ctx.lineTo(-r * 0.1, r * 0.32); ctx.lineTo(r * 0.45, -r * 0.3); ctx.stroke()
        if (!mobile) {
          const lab = labels['c' + (ci + 1)] || ''
          if (lab) drawCheckLabel(lab, c.side, bx, by, r, Math.max(1, pop), on)
        }
        ctx.restore()
      })
    }
  }

  // Check-mark label that never runs off-canvas, into the progress rail (right) or over the chapter text (left):
  // one line → two balanced lines → smaller font → finally centred above the tick. Called inside translate(bx,by).
  function drawCheckLabel(lab, side, bx, by, r, pop, on) {
    const f0 = Math.round(Math.min(W, H) * 0.019), gap = r + 10
    const font = f => `600 ${f}px ${fonts.display}`
    let room
    if (side > 0) room = W - (bx + gap) - (clamp(W * 0.03, 16, 40) + 22)
    else {
      room = bx - gap - 16
      const ch = host.querySelectorAll('.hs-chapter')[3]
      if (ch && on > 0) {
        const cr = ch.getBoundingClientRect(), kr = canvas.getBoundingClientRect()
        const top = cr.top - kr.top - 10, bottom = cr.bottom - kr.top, right = cr.right - kr.left + 18
        if (by + f0 * 1.3 > top && by - f0 * 1.3 < bottom) room = Math.min(room, bx - gap - right)
      }
    }
    room /= pop
    const width = (str, f) => { ctx.font = font(f); return ctx.measureText(str).width }
    let lines = [lab], f = f0
    if (width(lab, f) > room && lab.includes(' ')) {
      const words = lab.split(' '); let best = null
      for (let i = 1; i < words.length; i++) {
        const l = [words.slice(0, i).join(' '), words.slice(i).join(' ')]
        const m = Math.max(width(l[0], f), width(l[1], f))
        if (!best || m < best.m) best = { l, m }
      }
      lines = best.l
    }
    let mw = Math.max(...lines.map(l => width(l, f)))
    if (mw > room) { f = Math.max(11, Math.floor(f * room / mw)); mw = Math.max(...lines.map(l => width(l, f))) }
    const col = rgba(C.paper, 0.92)
    if (mw > room + 1) { // no room beside the tick: centre the label above it
      lines.forEach((l, i) => text(l, 0, -r - 8 - (lines.length - 1 - i) * f0 * 1.15, font(f0), col, 'center', 'bottom'))
      return
    }
    const lh = f * 1.15, y0 = -((lines.length - 1) * lh) / 2 + 1
    lines.forEach((l, i) => text(l, side * gap, y0 + i * lh, font(f), col, side > 0 ? 'left' : 'right', 'middle'))
  }

  function drawDust(t) {
    for (const d of dust) {
      const x = ((d.x + Math.sin(t * 0.1 + d.ph) * 0.02) * W - px * 26 * d.z + W) % W
      const y = ((d.y - t * d.v * d.z + 10) % 1) * H - py * 18 * d.z
      ctx.fillStyle = rgba(C.gray, 0.05 + 0.12 * d.z)
      const s = 1 + d.z * 1.6
      ctx.fillRect(x, y, s, s)
    }
  }

  const frame = now => {
    raf = 0
    if (!alive) return
    const t = now / 1000
    if (now - themeAt > 1500) readTheme()
    sp += (target - sp) * 0.14; if (Math.abs(target - sp) < 0.0005) sp = target
    px += (tpx - px) * 0.06; py += (tpy - py) * 0.06
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0)
    ctx.clearRect(0, 0, W, H)
    // ambient light that warms toward the end
    const warm = smoother((sp - 0.62) / 0.2)
    const g = ctx.createRadialGradient(L.cx, L.cy, 0, L.cx, L.cy, Math.max(W, H) * 0.6)
    g.addColorStop(0, rgba(mix(C.accent, C.green, warm), 0.09))
    g.addColorStop(1, rgba(C.stage, 0))
    ctx.fillStyle = g; ctx.fillRect(0, 0, W, H)
    drawDust(t)
    drawLetter(t, 1 - smoother((sp - 0.16) / 0.06))
    drawYears(t, band(sp, 0.215, 0.405, 0.04))
    drawDots(t, 1)
    if (visible) raf = requestAnimationFrame(frame)
  }
  const kick = () => { if (!raf && alive && visible) raf = requestAnimationFrame(frame) }

  const io = new IntersectionObserver(([e]) => { visible = e.isIntersecting; kick() })
  io.observe(canvas)
  window.addEventListener('themechange', onTheme); document.addEventListener('themechange', onTheme)
  resize(); kick()

  return {
    setProgress(p) { target = p; kick() },
    jump(p) { target = p; sp = p; kick() },
    setPointer(x, y) { tpx = x; tpy = y },
    setLabels(l) { labels = l },
    refreshTheme() { readTheme(); kick() },
    resize() { resize(); kick() },
    dispose() {
      alive = false; cancelAnimationFrame(raf); io.disconnect()
      window.removeEventListener('themechange', onTheme); document.removeEventListener('themechange', onTheme)
    },
  }
}

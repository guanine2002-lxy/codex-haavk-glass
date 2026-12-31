// SPDX-License-Identifier: AGPL-3.0-only
import { ink, pieces } from './haavk-shape.ts'

export interface ParticleMarkOptions {
  /** Accepted for compatibility. The startup overlay owns the entrance. */
  replayOnMount?: boolean
}

export interface ParticleMarkHandle {
  setAnchor: (anchor: HTMLElement | null) => void
  replayAssembly: () => void
  setDark: (dark: boolean) => void
  setPointerEnabled: (enabled: boolean) => void
  setOpacity: (percent: number) => void
  setSize: (percent: number) => void
  dispose: () => void
}

const W = 702, H = 720
// Displacement and padding share the same reference space as the original mark.
const PAD = 130, RADIUS = 153, LIMIT = PAD - 6
const WIDTH = W + 2 * PAD, HEIGHT = H + 2 * PAD
const clamp = (n: number, lo: number, hi: number) => Math.max(lo, Math.min(hi, n))

interface Dot {
  x: number; y: number; color: string; twist: number
  dx: number; dy: number; vx: number; vy: number
}

/** Intersect horizontal scanlines with each outline, on a common dot grid. */
function sample(pitch: number, dark: boolean): Dot[] {
  const dots: Dot[] = []
  for (let y = pitch / 2; y < H; y += pitch) {
    for (const face of pieces) {
      const edges: number[] = []
      for (let i = 0, j = face.length - 2; i < face.length; j = i, i += 2) {
        const a = face[i + 1], b = face[j + 1]
        if ((a > y) !== (b > y)) edges.push(face[i] + (y - a) * (face[j] - face[i]) / (b - a))
      }
      edges.sort((a, b) => a - b)
      for (let i = 0; i + 1 < edges.length; i += 2) {
        const start = (Math.ceil(edges[i] / pitch - .5) + .5) * pitch
        for (let x = start; x < edges[i + 1]; x += pitch) {
          const [r, g, b] = ink(x, y)
          const color = dark ? 'rgb(' + r + ',' + g + ',' + b + ')'
            : 'rgb(15,' + Math.round(g * .58) + ',' + Math.round(175 + r * .26) + ')'
          // Fixed per-dot deflection keeps the fan stable between pointer events.
          const twist = .37 * Math.sin(x * 43.712 + y * 7.253)
          dots.push({ x, y, color, twist, dx: 0, dy: 0, vx: 0, vy: 0 })
        }
      }
    }
  }
  return dots.sort((a, b) => a.color < b.color ? -1 : a.color > b.color ? 1 : 0)
}

export function mountParticleMark(
  host: HTMLElement, mainAnchor: HTMLElement, dark: boolean, pointer = true, _options: ParticleMarkOptions = {},
): ParticleMarkHandle {
  const holder = document.createElement('div')
  holder.setAttribute('data-codex-particle-mark', 'haavk')
  holder.setAttribute('data-scheme', dark ? 'dark' : 'light')
  holder.setAttribute('aria-hidden', 'true')
  holder.style.cssText = 'position:absolute;pointer-events:none;opacity:.55;transform:translate(-50%,-50%)'
  const canvas = document.createElement('canvas')
  canvas.style.cssText = 'display:block;width:100%;height:100%'
  const ctx = canvas.getContext('2d')
  const noop = () => {}
  if (!ctx) return {
    setAnchor: noop, replayAssembly: noop, setDark: noop, setPointerEnabled: noop,
    setOpacity: noop, setSize: noop, dispose: noop,
  }
  holder.appendChild(canvas)
  host.appendChild(holder)

  const motion = window.matchMedia('(prefers-reduced-motion: reduce)')
  let resolution = window.matchMedia('(resolution: ' + window.devicePixelRatio + 'dppx)')
  let anchor: HTMLElement | null = mainAnchor
  let disposed = false, visible = false
  let size = 100, scale = 0, pitch = 0, cx = 0, cy = 0
  let dots: Dot[] = []
  let frame = 0, lastFrame = 0, lastMove = -Infinity
  let mx = 0, my = 0

  // The last frame remains in the canvas indefinitely, with no idle timer or CSS drift.
  function draw(): void {
    const side = pitch * .65
    ctx!.clearRect(-PAD, -PAD, WIDTH, HEIGHT)
    let color = ''
    for (const d of dots) {
      if (color !== d.color) ctx!.fillStyle = color = d.color
      ctx!.fillRect(d.x + d.dx - side / 2, d.y + d.dy - side / 2, side, side)
    }
  }

  function settle(repaint = true): void {
    if (!frame && !lastFrame) return
    if (frame) cancelAnimationFrame(frame)
    frame = lastFrame = 0
    lastMove = -Infinity
    for (const d of dots) d.dx = d.dy = d.vx = d.vy = 0
    if (repaint) draw()
  }

  function layout(): void {
    if (disposed) return
    const area = anchor?.getBoundingClientRect()
    const base = host.getBoundingClientRect()
    const left = Math.max(area?.left ?? 0, base.left), right = Math.min(area?.right ?? 0, base.right)
    const top = Math.max(area?.top ?? 0, base.top), bottom = Math.min(area?.bottom ?? 0, base.bottom)
    visible = !!area && !document.hidden && right > left && bottom > top
    holder.style.display = visible ? '' : 'none'
    if (!visible) { settle(); return }
    cx = (left + right) / 2
    cy = (top + bottom) / 2
    scale = Math.min(365 * size / (100 * W), (right - left) / WIDTH, (bottom - top) / HEIGHT)
    holder.style.left = (cx - base.left) + 'px'
    holder.style.top = (cy - base.top) + 'px'
    holder.style.width = (WIDTH * scale) + 'px'
    holder.style.height = (HEIGHT * scale) + 'px'
    const density = scale * Math.min(window.devicePixelRatio || 1, 2.5)
    const width = Math.max(1, Math.round(WIDTH * density)), height = Math.max(1, Math.round(HEIGHT * density))
    const nextPitch = clamp(Math.ceil(2.2 / density), 6, 11)
    if (pitch === nextPitch && width === canvas.width && height === canvas.height) return
    settle(false)
    if (pitch !== nextPitch) dots = sample(pitch = nextPitch, dark)
    canvas.width = width
    canvas.height = height
    ctx!.setTransform(width / WIDTH, 0, 0, height / HEIGHT, PAD * width / WIDTH, PAD * height / HEIGHT)
    draw()
  }

  function tick(now: number): void {
    frame = 0
    if (disposed || !visible || document.hidden || !pointer || motion.matches) { settle(); return }
    const dt = lastFrame ? clamp((now - lastFrame) / 1000, 0, 1 / 30) : 1 / 60
    lastFrame = now
    const pushing = now - lastMove < 110
    let moving = false
    for (const d of dots) {
      let tx = 0, ty = 0
      if (pushing) {
        const x = d.x - mx, y = d.y - my
        const r2 = x * x + y * y
        if (r2 < RADIUS * RADIUS) {
          const r = Math.sqrt(r2)
          const kick = 105 * (1 - r / RADIUS) ** 1.5
          tx = r ? (x - d.twist * y) * kick / r : kick
          ty = r ? (y + d.twist * x) * kick / r : kick * d.twist
        }
      }
      if (!(tx || ty || d.dx || d.dy || d.vx || d.vy)) continue
      const k = tx || ty ? 630 : 220
      const damping = tx || ty ? 36 : 19
      d.vx += ((tx - d.dx) * k - damping * d.vx) * dt
      d.vy += ((ty - d.dy) * k - damping * d.vy) * dt
      d.dx = clamp(d.dx + d.vx * dt, -LIMIT, LIMIT)
      d.dy = clamp(d.dy + d.vy * dt, -LIMIT, LIMIT)
      if (Math.abs(d.dx) + Math.abs(d.dy) > .05 || Math.abs(d.vx) + Math.abs(d.vy) > .6) moving = true
      else d.dx = d.dy = d.vx = d.vy = 0
    }
    if (!moving) { settle(); return }
    draw()
    frame = requestAnimationFrame(tick)
  }

  function onMove(event: PointerEvent): void {
    if (disposed || !visible || document.hidden || !pointer || motion.matches) return
    mx = (event.clientX - cx) / scale + W / 2
    my = (event.clientY - cy) / scale + H / 2
    if (mx < -RADIUS || mx > W + RADIUS || my < -RADIUS || my > H + RADIUS) {
      lastMove = -Infinity
      return
    }
    if (!frame && !dots.some(d => (d.x - mx) ** 2 + (d.y - my) ** 2 < RADIUS ** 2)) return
    lastMove = performance.now()
    if (!frame) frame = requestAnimationFrame(tick)
  }

  function onResolution(): void {
    resolution.removeEventListener('change', onResolution)
    resolution = window.matchMedia('(resolution: ' + window.devicePixelRatio + 'dppx)')
    resolution.addEventListener('change', onResolution)
    layout()
  }
  const reset = () => settle()
  const observer = new ResizeObserver(layout)
  observer.observe(host)
  observer.observe(mainAnchor)
  window.addEventListener('pointermove', onMove, { passive: true, capture: true })
  window.addEventListener('blur', reset)
  window.addEventListener('resize', layout)
  document.addEventListener('visibilitychange', layout)
  motion.addEventListener('change', reset)
  resolution.addEventListener('change', onResolution)
  layout()

  return {
    setAnchor(next) {
      if (disposed || anchor === next) return
      settle()
      if (anchor && anchor !== host) observer.unobserve(anchor)
      anchor = next
      if (anchor) observer.observe(anchor)
      layout()
    },
    replayAssembly: noop,
    setDark(next) {
      if (disposed || dark === next) return
      dark = next
      holder.setAttribute('data-scheme', dark ? 'dark' : 'light')
      pitch = 0
      layout()
    },
    setPointerEnabled(enabled) {
      if (disposed || pointer === enabled) return
      pointer = enabled
      if (!enabled) settle()
    },
    setOpacity(percent) {
      if (!disposed && Number.isFinite(percent)) holder.style.opacity = String(clamp(percent, 5, 100) / 100)
    },
    setSize(percent) {
      if (disposed || !Number.isFinite(percent)) return
      const next = clamp(percent, 50, 150)
      if (size === next) return
      size = next
      layout()
    },
    dispose() {
      if (disposed) return
      disposed = true
      settle(false)
      anchor = null
      dots = []
      observer.disconnect()
      window.removeEventListener('pointermove', onMove, true)
      window.removeEventListener('blur', reset)
      window.removeEventListener('resize', layout)
      document.removeEventListener('visibilitychange', layout)
      motion.removeEventListener('change', reset)
      resolution.removeEventListener('change', onResolution)
      holder.remove()
      canvas.width = canvas.height = 1
    },
  }
}

// The sums behind the canvas. A box is { x, y, w, h, r }: its corner before it is turned, its size, and how far it is turned
// around its middle, in degrees.

export const clamp = (v, least, most) => Math.min(most, Math.max(least, v))
export const middle = (b) => ({ x: b.x + b.w / 2, y: b.y + b.h / 2 })
export const distance = (a, b) => Math.hypot(a.x - b.x, a.y - b.y)

/** A point turned around another. */
export function turned(p, around, degrees) {
  if (!degrees) return { x: p.x, y: p.y }
  const a = (degrees * Math.PI) / 180
  const [dx, dy] = [p.x - around.x, p.y - around.y]
  return { x: around.x + dx * Math.cos(a) - dy * Math.sin(a), y: around.y + dx * Math.sin(a) + dy * Math.cos(a) }
}

const cornersOf = (b) =>
  [[b.x, b.y], [b.x + b.w, b.y], [b.x + b.w, b.y + b.h], [b.x, b.y + b.h]].map(([x, y]) => turned({ x, y }, middle(b), b.r))

/** The upright box around points; null if there are none. */
export function around(points) {
  if (!points.length) return null
  const xs = points.map((p) => p.x)
  const ys = points.map((p) => p.y)
  const [x, y] = [Math.min(...xs), Math.min(...ys)]
  return { x, y, w: Math.max(...xs) - x, h: Math.max(...ys) - y }
}
/** The upright box around boxes, turned ones included. */
export const boundsOf = (boxes) => around(boxes.flatMap(cornersOf))

export const touches = (a, b) => a.x <= b.x + b.w && b.x <= a.x + a.w && a.y <= b.y + b.h && b.y <= a.y + a.h
export const holds = (a, b) => b.x >= a.x && b.y >= a.y && b.x + b.w <= a.x + a.w && b.y + b.h <= a.y + a.h

/**
 * A box with one of its handles pulled to `p`; the opposite side stays where it is, however the box is turned.
 * `hx`, `hy`: which handle, from -1 (left, top) over 0 to 1. `ratio`: keep its shape.
 */
export function resized(box, hx, hy, p, { ratio = false, least = 24 } = {}) {
  const c = middle(box)
  const fixed = turned({ x: c.x - (hx * box.w) / 2, y: c.y - (hy * box.h) / 2 }, c, box.r)
  const pulled = turned(p, fixed, -(box.r || 0))
  let w = hx ? Math.max(least, (pulled.x - fixed.x) * hx) : box.w
  let h = hy ? Math.max(least, (pulled.y - fixed.y) * hy) : box.h
  if (ratio) {
    const by = Math.max(hx ? w / box.w : 0, hy ? h / box.h : 0, least / Math.min(box.w, box.h))
    w = box.w * by
    h = box.h * by
  }
  const to = turned({ x: fixed.x + (hx * w) / 2, y: fixed.y + (hy * h) / 2 }, fixed, box.r)
  return { x: to.x - w / 2, y: to.y - h / 2, w, h }
}

// ---- Sticking to what is near

/**
 * How far to move a box so that an edge or its middle is level with one of `others`, where one is within `reach`.
 * `edges`: which of its lines to look at, as [left, middle, right] and [top, middle, bottom].
 */
export function snapped(box, others, reach, edges = [[1, 1, 1], [1, 1, 1]]) {
  const lines = []
  const along = (at, size, across, long, which) => {
    let best = null
    for (const o of others)
      for (const to of [o[at], o[at] + o[size] / 2, o[at] + o[size]])
        [0, 0.5, 1].forEach((part, i) => {
          const by = to - (box[at] + box[size] * part)
          if (which[i] && Math.abs(by) <= reach && (!best || Math.abs(by) < Math.abs(best.by))) best = { by, to, o }
        })
    if (!best) return 0
    lines.push({ [at]: best.to, from: Math.min(box[across], best.o[across]), until: Math.max(box[across] + box[long], best.o[across] + best.o[long]) })
    return best.by
  }
  return { x: along('x', 'w', 'y', 'h', edges[0]), y: along('y', 'h', 'x', 'w', edges[1]), lines }
}

// ---- Lines between things

/** Where the straight way from the middle of a box to `toward` leaves it, `gap` further on. */
export function edgeOf(box, toward, gap = 0) {
  const c = middle(box)
  const p = turned(toward, c, -(box.r || 0))
  const [dx, dy] = [p.x - c.x, p.y - c.y]
  const far = Math.hypot(dx, dy)
  if (!far) return c
  const [w, h] = [box.w / 2 || 1, box.h / 2 || 1]
  const part =
    box.shape === 'ellipse' ? 1 / Math.hypot(dx / w, dy / h) : box.shape === 'diamond' ? 1 / (Math.abs(dx) / w + Math.abs(dy) / h) : Math.min(w / Math.abs(dx || 1e-9), h / Math.abs(dy || 1e-9))
  const by = Math.min(part + gap / far, 1)
  return turned({ x: c.x + dx * by, y: c.y + dy * by }, c, box.r)
}

const GAP = 5
const along = (p, n, by) => ({ x: p.x + n.x * by, y: p.y + n.y * by })
const short = (n) => Math.round(n * 10) / 10
const at = (p) => `${short(p.x)} ${short(p.y)}`
const angle = (from, to) => (Math.atan2(to.y - from.y, to.x - from.x) * 180) / Math.PI

/** The middle of the side of a box that looks along `n`. */
const sideOf = (box, n) => {
  const b = boundsOf([box])
  const c = middle(b)
  return { x: c.x + n.x * (b.w / 2 + GAP), y: c.y + n.y * (b.h / 2 + GAP) }
}

/** A way with corners, each rounded off. */
function rounded(points, r = 12) {
  let d = `M${at(points[0])}`
  for (let i = 1; i < points.length - 1; i++) {
    const [a, b, c] = points.slice(i - 1, i + 2)
    const by = Math.min(r, distance(a, b) / 2, distance(b, c) / 2)
    const cut = (to) => (distance(b, to) ? along(b, { x: (to.x - b.x) / distance(b, to), y: (to.y - b.y) / distance(b, to) }, by) : b)
    d += `L${at(cut(a))}Q${at(b)} ${at(cut(c))}`
  }
  return `${d}L${at(points.at(-1))}`
}

/**
 * The way of a line. Each end is a point { x, y }, or a box it is attached to: then it starts at the edge of that, on the
 * side that looks to the other end. Gives back the path, its ends with the angle each arrow has, and its middle.
 */
export function routeOf(kind, a, b) {
  const isBox = (e) => 'w' in e
  const [ca, cb] = [a, b].map((e) => (isBox(e) ? middle(e) : e))
  if (kind === 'straight') {
    const from = isBox(a) ? edgeOf(a, cb, GAP) : a
    const to = isBox(b) ? edgeOf(b, ca, GAP) : b
    const turn = angle(from, to)
    return { d: `M${at(from)}L${at(to)}`, from, to, turnFrom: turn + 180, turnTo: turn, middle: { x: (from.x + to.x) / 2, y: (from.y + to.y) / 2 } }
  }
  const [dx, dy] = [cb.x - ca.x, cb.y - ca.y]
  // Across or down: whichever leaves more room between the two.
  const room = (size, d) => Math.abs(d) - ((isBox(a) ? a[size] : 0) + (isBox(b) ? b[size] : 0)) / 2
  const across = room('w', dx) >= room('h', dy)
  const n = across ? { x: Math.sign(dx) || 1, y: 0 } : { x: 0, y: Math.sign(dy) || 1 }
  const back = { x: -n.x, y: -n.y }
  const from = isBox(a) ? sideOf(a, n) : a
  const to = isBox(b) ? sideOf(b, back) : b
  const turnTo = angle({ x: 0, y: 0 }, n)
  const ends = { from, to, turnFrom: turnTo + 180, turnTo }
  if (kind === 'elbow') {
    const half = across ? (from.x + to.x) / 2 : (from.y + to.y) / 2
    const [p, q] = across ? [{ x: half, y: from.y }, { x: half, y: to.y }] : [{ x: from.x, y: half }, { x: to.x, y: half }]
    return { d: rounded([from, p, q, to]), ...ends, middle: { x: (p.x + q.x) / 2, y: (p.y + q.y) / 2 } }
  }
  const pull = Math.max(24, Math.min(160, distance(from, to) * 0.45))
  const [p, q] = [along(from, n, pull), along(to, back, pull)]
  const mid = (u) => (from[u] + 3 * p[u] + 3 * q[u] + to[u]) / 8
  return { d: `M${at(from)}C${at(p)} ${at(q)} ${at(to)}`, ...ends, middle: { x: mid('x'), y: mid('y') } }
}

// ---- Drawing by hand

/** Leave out the points that are within `off` of the way without them (Ramer, Douglas and Peucker). */
export function simplified(points, off) {
  if (points.length < 3) return points
  const keep = new Set([0, points.length - 1])
  const todo = [[0, points.length - 1]]
  while (todo.length) {
    const [first, last] = todo.pop()
    const [a, b] = [points[first], points[last]]
    const long = distance(a, b)
    let far = off
    let which = -1
    for (let i = first + 1; i < last; i++) {
      const p = points[i]
      const d = long ? Math.abs((b.x - a.x) * (a.y - p.y) - (a.x - p.x) * (b.y - a.y)) / long : distance(a, p)
      if (d > far) [far, which] = [d, i]
    }
    if (which < 0) continue
    keep.add(which)
    todo.push([first, which], [which, last])
  }
  return points.filter((_, i) => keep.has(i))
}

/** A smooth way through numbers [x, y, x, y, …], stretched by `sx` and `sy`. */
export function inkPath(numbers, sx = 1, sy = 1) {
  const p = []
  for (let i = 0; i + 1 < numbers.length; i += 2) p.push({ x: numbers[i] * sx, y: numbers[i + 1] * sy })
  if (!p.length) return ''
  if (p.length < 3) return `M${at(p[0])}L${at(p.at(-1))}`
  let d = `M${at(p[0])}`
  for (let i = 1; i < p.length - 1; i++) d += `Q${at(p[i])} ${at(i === p.length - 2 ? p[i + 1] : { x: (p[i].x + p[i + 1].x) / 2, y: (p[i].y + p[i + 1].y) / 2 })}`
  return d
}

// ---- Shapes

export function shapePath(kind, w, h, inset = 1) {
  const [l, t, r, b] = [inset, inset, w - inset, h - inset]
  const [x, y] = [w / 2, h / 2]
  const way = (...points) => `M${points.map(([px, py]) => `${short(px)} ${short(py)}`).join('L')}Z`
  if (kind === 'ellipse') return `M${l} ${y}A${x - inset} ${y - inset} 0 1 1 ${r} ${y}A${x - inset} ${y - inset} 0 1 1 ${l} ${y}Z`
  if (kind === 'diamond') return way([x, t], [r, y], [x, b], [l, y])
  if (kind === 'triangle') return way([x, t], [r, b], [l, b])
  if (kind === 'hexagon') return way([l + w * 0.2, t], [r - w * 0.2, t], [r, y], [r - w * 0.2, b], [l + w * 0.2, b], [l, y])
  if (kind === 'star') return way(...Array.from({ length: 10 }, (_, i) => [x + Math.sin((i * Math.PI) / 5) * (x - inset) * (i % 2 ? 0.45 : 1), y - Math.cos((i * Math.PI) / 5) * (y - inset) * (i % 2 ? 0.45 : 1)]))
  const c = kind === 'round' ? Math.min(w, h, 60) / 2.6 : 3
  return `M${l + c} ${t}H${r - c}Q${r} ${t} ${r} ${t + c}V${b - c}Q${r} ${b} ${r - c} ${b}H${l + c}Q${l} ${b} ${l} ${b - c}V${t + c}Q${l} ${t} ${l + c} ${t}Z`
}

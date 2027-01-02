// What can be put on a page, as plain numbers, and the shape of each. The same shapes are drawn on screen (view.js) and
// written into the PDF (work/marks.js), so a page looks the same before it is saved and after.
//
// An item is { id, page, t, c: colour, w: thickness, … }, with places in points from the top left corner of the page as it
// is seen. An item is never changed: another takes its place, so that going back is only a matter of keeping the old list.
//   ink    p: [x, y, x, y, …]; m: 1 for a marker, which can be seen through
//   line   p: [x, y, x, y]; h: 1 for an arrow
//   rect, oval   p: two corners
//   text   x, y: its top left corner; s: the words; l: the lines they are on; f: size

/** PT Sans, which the words are written in: how far it goes up and down from the line, in parts of its size. */
export const ASCENT = 1.018
export const DESCENT = 0.276
export const LEADING = 1.3
export const MARKER = 0.4

export const box = ({ p }) => ({ x: Math.min(p[0], p[2]), y: Math.min(p[1], p[3]), w: Math.abs(p[2] - p[0]), h: Math.abs(p[3] - p[1]) })

/** A line through what was drawn by hand, smooth: [['M', x, y], ['C', …6], ['L', x, y]]. */
function inkOf(p) {
  const out = [['M', p[0], p[1]]]
  if (p.length <= 2) return [...out, ['L', p[0] + 0.01, p[1]]]
  if (p.length === 4) return [...out, ['L', p[2], p[3]]]
  // From the middle of each two places to the middle of the next two, bent by the place between them.
  let [x, y] = [(p[0] + p[2]) / 2, (p[1] + p[3]) / 2]
  out.push(['L', x, y])
  for (let i = 2; i + 3 < p.length; i += 2) {
    const [bx, by] = [p[i], p[i + 1]]
    const [nx, ny] = [(bx + p[i + 2]) / 2, (by + p[i + 3]) / 2]
    out.push(['C', x + ((bx - x) * 2) / 3, y + ((by - y) * 2) / 3, nx + ((bx - nx) * 2) / 3, ny + ((by - ny) * 2) / 3, nx, ny])
    ;[x, y] = [nx, ny]
  }
  out.push(['L', p.at(-2), p.at(-1)])
  return out
}

function lineOf({ p: [x, y, ex, ey], w, h }) {
  const out = [['M', x, y], ['L', ex, ey]]
  const long = Math.hypot(ex - x, ey - y)
  if (!h || long < 1) return out
  const size = Math.min(7 + w * 2.6, long)
  const turn = Math.atan2(ey - y, ex - x)
  const side = (by) => [ex - Math.cos(turn + by) * size, ey - Math.sin(turn + by) * size]
  return [...out, ['M', ...side(0.5)], ['L', ex, ey], ['L', ...side(-0.5)]]
}

const ROUND = 0.5523
function ovalOf(item) {
  const { x, y, w, h } = box(item)
  const [rx, ry] = [w / 2, h / 2]
  const [cx, cy] = [x + rx, y + ry]
  const [kx, ky] = [rx * ROUND, ry * ROUND]
  return [
    ['M', cx + rx, cy],
    ['C', cx + rx, cy + ky, cx + kx, cy + ry, cx, cy + ry],
    ['C', cx - kx, cy + ry, cx - rx, cy + ky, cx - rx, cy],
    ['C', cx - rx, cy - ky, cx - kx, cy - ry, cx, cy - ry],
    ['C', cx + kx, cy - ry, cx + rx, cy - ky, cx + rx, cy],
    ['Z'],
  ]
}
function rectOf(item) {
  const { x, y, w, h } = box(item)
  return [['M', x, y], ['L', x + w, y], ['L', x + w, y + h], ['L', x, y + h], ['Z']]
}

/** The line of an item that is not words, piece by piece. */
export const pathOf = (item) => ({ ink: () => inkOf(item.p), line: () => lineOf(item), rect: () => rectOf(item), oval: () => ovalOf(item) })[item.t]()
const short = (v) => Math.round(v * 100) / 100
/** The same as an SVG path. */
export const svgPath = (item) => pathOf(item).map(([kind, ...at]) => kind + at.map(short).join(' ')).join('')

/** All the room it takes: { x0, y0, x1, y1 }. */
export function boundsOf(item) {
  if (item.t === 'text') return { x0: item.x, y0: item.y, x1: item.x + item.wide, y1: item.y + item.l.length * item.f * LEADING }
  const all = pathOf(item).flatMap(([, ...at]) => at)
  const xs = all.filter((_, i) => i % 2 === 0)
  const ys = all.filter((_, i) => i % 2)
  // (Not `Math.min(...xs)`: a long line has more places than a call may have.)
  const least = (list) => list.reduce((a, b) => Math.min(a, b), Infinity)
  const most = (list) => list.reduce((a, b) => Math.max(a, b), -Infinity)
  const by = item.w / 2
  return { x0: least(xs) - by, y0: least(ys) - by, x1: most(xs) + by, y1: most(ys) + by }
}

export function moved(item, dx, dy) {
  if (item.t === 'text') return { ...item, x: short(item.x + dx), y: short(item.y + dy) }
  return { ...item, p: item.p.map((v, i) => short(v + (i % 2 ? dy : dx))) }
}

const toPiece = (x, y, ax, ay, bx, by) => {
  const long = (bx - ax) ** 2 + (by - ay) ** 2
  const t = long ? Math.max(0, Math.min(1, ((x - ax) * (bx - ax) + (y - ay) * (by - ay)) / long)) : 0
  return Math.hypot(x - ax - t * (bx - ax), y - ay - t * (by - ay))
}
/** Whether a place on the page is on the item, or no further than `near` from it. */
export function isOn(item, x, y, near) {
  const b = boundsOf(item)
  if (x < b.x0 - near || x > b.x1 + near || y < b.y0 - near || y > b.y1 + near) return false
  if (item.t === 'text') return true
  const far = near + item.w / 2
  if (item.t === 'rect') {
    const { x: l, y: t, w, h } = box(item)
    return toPiece(x, y, l, t, l + w, t) <= far || toPiece(x, y, l + w, t, l + w, t + h) <= far || toPiece(x, y, l, t + h, l + w, t + h) <= far || toPiece(x, y, l, t, l, t + h) <= far
  }
  if (item.t === 'oval') {
    const { x: l, y: t, w, h } = box(item)
    const [rx, ry] = [Math.max(w / 2, 0.1), Math.max(h / 2, 0.1)]
    const out = Math.hypot((x - l - rx) / rx, (y - t - ry) / ry)
    return Math.abs(out - 1) * Math.min(rx, ry) <= far
  }
  const { p } = item
  if (p.length === 2) return Math.hypot(x - p[0], y - p[1]) <= far
  for (let i = 0; i + 3 < p.length; i += 2) if (toPiece(x, y, p[i], p[i + 1], p[i + 2], p[i + 3]) <= far) return true
  return false
}

/** Words on as many lines as they need: `wide` is how much room there is, `measure` how wide words are. */
export function linesOf(words, wide, measure) {
  const out = []
  for (const line of words.split('\n')) {
    let now = ''
    for (const piece of line.match(/\s+|\S+/g) ?? ['']) {
      if (measure(now + piece.trimEnd()) <= wide || (!now && measure(piece) <= wide)) {
        now += piece
        continue
      }
      if (now.trim()) out.push(now.trimEnd())
      now = ''
      if (!piece.trim()) continue
      // A word longer than the line is cut where it has to be.
      for (const letter of piece) {
        if (now && measure(now + letter) > wide) {
          out.push(now)
          now = ''
        }
        now += letter
      }
    }
    out.push(now.trimEnd())
  }
  return out
}

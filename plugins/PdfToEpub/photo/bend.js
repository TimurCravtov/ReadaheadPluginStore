// The lines of text in a photo of a page, and how the paper bends: a page of an open book curves towards the fold, and
// its lines with it. Lines that should be straight and are not say how to make the page flat.

import { evened, greyOf, inkOf } from '../ocr/ink.js'
import { marksOf } from '../ocr/marks.js'
import { heightOf, median, widthOf } from '../read/box.js'

/** The height of a small letter in a photo, in pixels. */
function letterIn(marks) {
  const counts = new Float64Array(82)
  for (const m of marks) if (heightOf(m) >= 5 && heightOf(m) <= 80 && widthOf(m) >= 2 && widthOf(m) < heightOf(m) * 3) counts[heightOf(m)]++
  let [best, most] = [0, 20]
  for (let h = 5; h <= 80; h++) {
    const near = counts[h - 1] + counts[h] + counts[h + 1]
    if (near > most) [best, most] = [h, near]
  }
  return best
}

/** Letters one after the other. Each looks for the next one beside it, wherever the line has got to by then. */
function rowsOf(marks, letter) {
  const all = marks.filter((m) => heightOf(m) > letter * 0.55 && heightOf(m) < letter * 2.6 && widthOf(m) < letter * 8 && widthOf(m) > 1).sort((a, b) => a.x0 - b.x0)
  const CELL = letter * 4
  const cells = new Map()
  const cellOf = (x, y) => `${Math.floor(x / CELL)},${Math.floor(y / CELL)}`
  for (const m of all) {
    m.y = (m.y0 + m.y1) / 2
    const key = cellOf(m.x0, m.y)
    cells.set(key, [...(cells.get(key) ?? []), m])
    m.next = m.last = null
  }
  const far = (m, n) => Math.max(0, n.x0 - m.x1) + Math.abs(n.y1 - m.y1) * 1.5
  for (const m of all) {
    let least = Infinity
    for (let i = 0; i < 2; i++)
      for (let j = -1; j <= 1; j++)
        for (const n of cells.get(cellOf(m.x1 + i * CELL, m.y + j * CELL)) ?? []) {
          if (n === m || n.x0 < m.x0 + 1 || n.x0 - m.x1 > letter * 2.6 || n.x0 - m.x1 < -letter * 0.6) continue
          if (Math.min(m.y1, n.y1) - Math.max(m.y0, n.y0) < Math.min(heightOf(m), heightOf(n)) * 0.35) continue
          const away = far(m, n)
          if (away < least) [m.next, least] = [n, away]
        }
  }
  // It has to be so from both sides, or two lines would run into one.
  for (const m of all) if (m.next && (!m.next.last || far(m, m.next) < far(m.next.last, m.next))) m.next.last = m
  const rows = []
  for (const m of all) {
    if (m.last && m.last.next === m) continue
    const row = [m]
    for (let n = m.next; n && n.last === row.at(-1); n = n.next) row.push(n)
    rows.push(row)
  }
  return rows
}

/** The numbers that fit best: `rows` are [values, wanted, weight], and `stiff` holds each number back. */
export function solved(rows, count, stiff = () => 0) {
  const A = Array.from({ length: count }, () => new Float64Array(count + 1))
  for (const [values, wanted, weight = 1] of rows)
    for (const [i, v] of values)
      if (v) {
        for (const [j, w] of values) A[i][j] += v * w * weight
        A[i][count] += v * wanted * weight
      }
  for (let i = 0; i < count; i++) A[i][i] += stiff(i) + 1e-9
  for (let i = 0; i < count; i++) {
    let p = i
    for (let r = i + 1; r < count; r++) if (Math.abs(A[r][i]) > Math.abs(A[p][i])) p = r
    ;[A[i], A[p]] = [A[p], A[i]]
    for (let r = 0; r < count; r++) {
      if (r === i || !A[r][i]) continue
      const f = A[r][i] / A[i][i]
      for (let c = i; c <= count; c++) A[r][c] -= f * A[i][c]
    }
  }
  return A.map((row, i) => row[count] / row[i])
}

/** Where a line of letters stands, along it: [[x, y], …], without the tails of p and g. */
function footOf(row, letter) {
  const x0 = row[0].x0
  const wide = row.at(-1).x1 - x0
  const powers = wide > letter * 30 ? 3 : wide > letter * 12 ? 2 : 1
  let points = row.filter((m) => heightOf(m) > letter * 0.7).map((m) => [(m.x0 + m.x1) / 2, m.y1])
  if (points.length < 5) return null
  const terms = (x) => Array.from({ length: powers + 1 }, (_, k) => [k, ((x - x0) / wide) ** k])
  for (const near of [0.6, 0.3, 0.2]) {
    const fit = solved(points.map(([x, y]) => [terms(x), y]), powers + 1)
    const away = ([x, y]) => y - terms(x).reduce((sum, [k, v]) => sum + v * fit[k], 0)
    // Tails hang below: what stands is the upper half of the feet.
    const middle = median(points.map(away))
    const kept = points.filter((p) => Math.abs(away(p) - middle) < letter * near)
    if (kept.length < 5) break
    points = kept
  }
  return points
}

/**
 * The lines of text in a picture (a canvas): { width, height, letter, lines, marks, grey }. Each line is
 * { x0, x1, y0, y1, row (its marks), points, left: [x, y], right: [x, y] }, and `letter` the height of a small letter, or 0.
 */
export function linesIn(canvas) {
  const grey = evened(greyOf(canvas))
  const { marks } = marksOf(inkOf(grey), grey.width, grey.height)
  const letter = letterIn(marks)
  const base = { width: grey.width, height: grey.height, letter, marks, grey, lines: [] }
  if (!letter) return base
  for (const row of rowsOf(marks, letter)) {
    if (row.length < 6 || row.at(-1).x1 - row[0].x0 < letter * 7) continue
    const points = footOf(row, letter)
    if (!points) continue
    const [first, last] = [points[0], points.at(-1)]
    base.lines.push({ row, x0: row[0].x0, x1: Math.max(...row.map((m) => m.x1)), y0: Math.min(...row.map((m) => m.y0)), y1: Math.max(...row.map((m) => m.y1)), points, left: [row[0].x0, first[1]], right: [row.at(-1).x1, last[1]] })
  }
  return base
}

/** Whether the lines stand on their heads: more letters go up, as b and capitals do, than hang down, as p does. */
export function isOnHead(lines, letter) {
  let [up, down] = [0, 0]
  for (const { row } of lines)
    for (const [i, m] of row.entries()) {
      const beside = [row[i - 1], row[i + 1]].filter((n) => n && heightOf(n) < letter * 1.2)
      if (!beside.length || heightOf(m) < letter * 1.25 || heightOf(m) > letter * 2.1) continue
      const [over, under] = [Math.min(...beside.map((n) => n.y0)) - m.y0, m.y1 - Math.max(...beside.map((n) => n.y1))]
      if (over > letter * 0.2 && under < letter * 0.15) up++
      if (under > letter * 0.2 && over < letter * 0.15) down++
    }
  return down > up
}

/** How many times the sideways place, and the place down the page, are multiplied into the bend. */
const ACROSS = 5
const DOWN = 2

/**
 * How far below its place on the flat page each point of the photo is: gives back `bend(x, v)`, in pixels, for the line
 * that would be at `v`. It is 0 in the middle of the lines. Null if there are too few lines to tell.
 */
export function bendOf(lines, letter) {
  const long = lines.filter((l) => l.x1 - l.x0 > letter * 12)
  if (long.length < 3) return null
  const [x0, x1] = [Math.min(...lines.map((l) => l.x0)), Math.max(...lines.map((l) => l.x1))]
  const [y0, y1] = [Math.min(...lines.map((l) => l.y0)), Math.max(...lines.map((l) => l.y1))]
  const [mx, my, w, h] = [(x0 + x1) / 2, (y0 + y1) / 2, (x1 - x0) / 2, Math.max((y1 - y0) / 2, letter * 8)]
  const within = (v) => Math.max(-1.08, Math.min(1.08, v))
  // Where few lines are, nothing is said about a change down the page.
  const down = long.length > 7 ? DOWN : long.length > 4 ? 1 : 0
  const terms = ACROSS * (down + 1)
  const termsAt = (x, v) => {
    const [X, V] = [within((x - mx) / w), within((v - my) / h)]
    const out = []
    for (let k = 0; k <= down; k++) for (let j = 1; j <= ACROSS; j++) out.push([k * ACROSS + j - 1, X ** j * V ** k])
    return out
  }
  let at = lines.map((l) => median(l.points.map((p) => p[1])))
  let fit = null
  let used = lines.map((l) => l.points)
  for (const near of [1.2, 0.5, 0.3, 0]) {
    const rows = used.flatMap((points, i) => points.map(([x, y]) => [[...termsAt(x, at[i]), [terms + i, 1]], y, 1]))
    // The higher the power, the more has to speak for it.
    fit = solved(rows, terms + lines.length, (i) => (i < terms ? 0.02 * ((i % ACROSS) + 1) ** 2 * (Math.floor(i / ACROSS) + 1) : 0))
    at = lines.map((_, i) => (used[i].length ? fit[terms + i] : at[i]))
    if (near) used = used.map((points, i) => points.filter(([x, y]) => Math.abs(y - at[i] - termsAt(x, at[i]).reduce((sum, [k, v]) => sum + v * fit[k], 0)) < letter * near))
  }
  const bend = (x, v) => termsAt(x, v).reduce((sum, [k, f]) => sum + f * fit[k], 0)
  return Object.assign(bend, { at, span: { x0, x1, y0, y1 } })
}

/** The place on the flat page of a point in the photo: only how far down it is changes. */
export function flatAt(bend, x, y) {
  let v = y
  for (let i = 0; i < 6; i++) v = y - bend(x, v)
  return v
}

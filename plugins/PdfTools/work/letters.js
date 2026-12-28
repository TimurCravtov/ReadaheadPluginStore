// Letters that look the same, kept once. Two are the same only when nothing but the grain along their edges is different:
// a bar, a gap or a dot more, and they are two. A 6 never becomes an 8 that way, as it did in some copying machines.

import { bitmapOf, pixelIn } from './jbig2.js'

const LARGEST = 160

const bits = (v) => {
  v -= (v >>> 1) & 0x55555555
  v = (v & 0x33333333) + ((v >>> 2) & 0x33333333)
  return (((v + (v >>> 4)) & 0x0f0f0f0f) * 0x01010101) >>> 24
}

/** { ink, x, y } of a bitmap: how many pixels, and where their middle is. */
function middleOf({ w, h, wide, rows }) {
  let [ink, x, y] = [0, 0, 0]
  for (let r = 0; r < h; r++)
    for (let c = 0; c < w; c++)
      if ((rows[r * wide + (c >> 5)] >>> (31 - (c & 31))) & 1) {
        ink++
        x += c
        y += r
      }
  return { ink, x: x / ink, y: y / ink }
}

/** Whether `b`, moved by `dx` and `dy`, is the same letter as `a`. */
function isSame(a, b, dx, dy, ink) {
  const [top, bottom] = [Math.min(0, dy), Math.max(a.h, b.h + dy)]
  const [left, right] = [Math.min(0, dx), Math.max(a.w, b.w + dx)]
  const wide = ((right - left + 31) >> 5) + 1
  const word = (m, y, at) => {
    // 32 pixels from `at` on, which can begin before the first and end after the last.
    if (y < 0 || y >= m.h || at <= -32 || at >= m.w) return 0
    const [k, off] = [at >> 5, at & 31]
    const one = k >= 0 && k < m.wide ? m.rows[y * m.wide + k] : 0
    if (!off) return one
    const two = k + 1 >= 0 && k + 1 < m.wide ? m.rows[y * m.wide + k + 1] : 0
    return ((one << off) | (two >>> (32 - off))) >>> 0
  }
  const isSmall = Math.min(a.h, b.h) < 24
  const most = Math.max(3, ink * (isSmall ? 0.1 : 0.12))
  const high = bottom - top
  const rows = new Uint32Array(high * wide)
  let differ = 0
  for (let y = 0; y < high; y++)
    for (let k = 0; k < wide; k++) {
      const v = word(a, y + top, left + k * 32) ^ word(b, y + top - dy, left - dx + k * 32)
      rows[y * wide + k] = v
      if (v && (differ += bits(v)) > most) return false
    }
  // Grain is spread along the edges. Many of them in one place, five pixels wide and high, are a part of a letter.
  const mostInPlace = isSmall ? 5 : 8
  const at = (y, x) => (y < 0 || y >= high || x < 0 || x >= right - left ? 0 : (rows[y * wide + (x >> 5)] >>> (31 - (x & 31))) & 1)
  for (let y = 0; y < high; y++)
    for (let k = 0; k < wide; k++)
      for (let v = rows[y * wide + k]; v; ) {
        const bit = Math.clz32(v)
        v = (v & ~(0x80000000 >>> bit)) >>> 0
        const x = k * 32 + bit
        // Each block is looked at from the pixel in the middle of its upper row.
        let count = 0
        for (let r = 0; r < 5; r++) for (let c = -2; c <= 2; c++) count += at(y + r, x + c)
        if (count > mostInPlace || (at(y, x + 1) && at(y + 1, x) && at(y + 1, x + 1) && (isSmall || at(y + 2, x) + at(y + 2, x + 1) + at(y, x + 2) + at(y + 1, x + 2) > 1))) return false
      }
  return true
}

/** Collects letters, each { bitmap, x, y: where its upper left corner is }. */
export class Alphabet {
  shapes = []
  bySize = new Map()
  count = 0

  /** Gives back what stands for it: { shape, x, y }, or null when it is too large to come twice. */
  add(bitmap, x, y) {
    const { w, h } = bitmap
    if (w > LARGEST || h > LARGEST) return null
    const m = middleOf(bitmap)
    this.count++
    let shape = null
    let moved = [0, 0]
    look: for (let dh = -1; dh <= 1; dh++)
      for (let dw = -1; dw <= 1; dw++)
        for (const s of this.bySize.get((h + dh) * 1024 + w + dw) ?? []) {
          if (Math.abs(s.ink - m.ink) > Math.max(3, s.ink * 0.13)) continue
          const [dx, dy] = [Math.round(s.mx - m.x), Math.round(s.my - m.y)]
          if (Math.abs(dx) > 1 || Math.abs(dy) > 1 || !isSame(s.bitmap, bitmap, dx, dy, Math.min(s.ink, m.ink))) continue
          shape = s
          moved = [dx, dy]
          break look
        }
    if (!shape) {
      shape = { bitmap, ink: m.ink, mx: m.x, my: m.y, uses: 0, votes: null }
      this.shapes.push(shape)
      const key = h * 1024 + w
      this.bySize.has(key) ? this.bySize.get(key).push(shape) : this.bySize.set(key, [shape])
    }
    if (shape.uses++ && shape.uses < 60) this.vote(shape, bitmap, ...moved)
    return { shape, x: x - moved[0], y: y - moved[1] }
  }
  /** What most of them have is the cleanest picture of the letter. */
  vote(shape, bitmap, dx, dy) {
    const { w, h } = shape.bitmap
    if (!shape.votes) {
      shape.votes = new Uint8Array(w * h)
      shape.voters = 1
      for (let y = 0, i = 0; y < h; y++) for (let x = 0; x < w; x++, i++) shape.votes[i] = pixelIn(shape.bitmap, x, y)
    }
    shape.voters++
    for (let y = 0, i = 0; y < h; y++) for (let x = 0; x < w; x++, i++) shape.votes[i] += pixelIn(bitmap, x - dx, y - dy)
  }
  /** The shape in its cleanest picture. */
  cleaned({ bitmap, votes, voters }) {
    if (!votes) return bitmap
    const { w, h, wide } = bitmap
    const made = bitmapOf(w, h)
    for (let y = 0, k = 0; y < h; y++) for (let x = 0; x < w; x++, k++) if (votes[k] * 2 > voters) made.rows[y * wide + (x >> 5)] |= 1 << (31 - (x & 31))
    return made
  }
  /** Those that come more than once, in the order they are to be written in. */
  repeated() {
    // Without their grain more of them are the same, so all are looked at once more, those that come often first.
    const often = this.shapes.map((s) => ({ s, ...middleOf((s.made = this.cleaned(s))) })).sort((a, b) => b.s.uses - a.s.uses)
    const bySize = new Map()
    for (const it of often) {
      const { w, h } = it.s.made
      if (it.ink) this.join(it, bySize)
      if (it.s.into) continue
      const key = h * 1024 + w
      bySize.has(key) ? bySize.get(key).push(it) : bySize.set(key, [it])
    }
    const all = this.shapes.filter((s) => !s.into && s.uses > 1).sort((a, b) => a.made.h - b.made.h || a.made.w - b.made.w)
    for (const s of this.shapes) s.number = -1
    all.forEach((s, i) => (s.number = i))
    return all
  }
  join({ s, ink, x, y }, bySize) {
    const { w, h } = s.made
    for (let dh = -1; dh <= 1; dh++)
      for (let dw = -1; dw <= 1; dw++)
        for (const o of bySize.get((h + dh) * 1024 + w + dw) ?? []) {
          if (Math.abs(o.ink - ink) > Math.max(3, o.ink * 0.12)) continue
          const [dx, dy] = [Math.round(o.x - x), Math.round(o.y - y)]
          if (Math.abs(dx) > 1 || Math.abs(dy) > 1 || !isSame(o.s.made, s.made, dx, dy, Math.min(o.ink, ink))) continue
          s.into = o.s
          s.moved = [dx, dy]
          o.s.uses += s.uses
          return
        }
  }
}

/** The shape that a letter ended up with, and where that one is: { shape, x, y }, or null when it stands alone. */
export function settled(is) {
  if (!is) return null
  const { shape } = is
  const it = shape.into ? { shape: shape.into, x: is.x - shape.moved[0], y: is.y - shape.moved[1] } : is
  return it.shape.number >= 0 ? it : null
}

/** Letters of a line stand on it, not a pixel above or below: `letters` are { x, y: of their lower edge, w }. */
export function levelled(letters) {
  const lines = []
  for (const l of [...letters].sort((a, b) => a.x - b.x)) {
    let line = null
    for (const o of lines) if (Math.abs(o.y - l.y) <= 1 && l.x - o.x < 90 && (!line || Math.abs(o.y - l.y) < Math.abs(line.y - l.y))) line = o
    if (!line) lines.push((line = { was: 0 }))
    // One that is a pixel off for long is on a line that is not quite straight.
    line.off = line.y !== undefined && l.y !== line.y ? (line.off ?? 0) + 1 : 0
    if (line.y === undefined || line.off > 4) {
      line.y = l.y
      line.off = 0
    }
    line.x = l.x + l.w
    l.y = line.y
  }
  return letters
}

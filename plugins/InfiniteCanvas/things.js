// What can be on a canvas. Each thing is a plain object, kept as an item of its own:
//
//   t: its kind        x, y, w, h, r: its box (geometry.js)     z: how far to the front     c: the name of its color
//   s: its words       f, b, i, al: their size, bold, italic, side                          g: its group     k: locked
//
// and what only some have: `shape` and `fill`; `lines` of a checklist; `p`, the way of the pen, drawn when the box was `pw`
// by `ph`; `img`, the id of a picture; `cfi`, `book` and `where` of something from a book; a line's two ends `a` and `e`,
// each { x, y } or { id } of the thing it is attached to, and how it looks: `way`, `heads`, `dash`, `thick`.
import { clamp } from './geometry.js'

export const COLORS = ['plain', 'yellow', 'orange', 'red', 'pink', 'purple', 'blue', 'green', 'gray']
export const SHAPES = ['rect', 'round', 'ellipse', 'diamond', 'triangle', 'hexagon', 'star']
export const FILLS = ['soft', 'solid', 'none']
export const WAYS = ['curve', 'elbow', 'straight']
export const PAPERS = ['dots', 'grid', 'lines', 'plain']

/** How each kind starts, and what it can do. `grows`: it is at least as tall as its words. `fixed`: they are the book's. */
export const KINDS = {
  note: { w: 200, h: 200, c: 'yellow', f: 17, words: true, grows: true, turns: true },
  text: { w: 260, h: 30, c: 'plain', f: 22, words: true, grows: true, turns: true },
  shape: { w: 180, h: 120, c: 'blue', f: 16, words: true, grows: true, turns: true },
  list: { w: 250, h: 60, c: 'plain', f: 15, words: true, grows: true },
  quote: { w: 320, h: 60, c: 'yellow', f: 15, words: true, fixed: true, grows: true },
  person: { w: 260, h: 60, c: 'plain', f: 15, words: true, grows: true },
  frame: { w: 640, h: 420, c: 'gray', f: 16, words: true },
  image: { w: 320, h: 240, ratio: true, turns: true },
  ink: { w: 10, h: 10, c: 'plain', turns: true },
  line: { c: 'plain', f: 14, words: true },
}

const MOST_WORDS = 20_000
const FAR = 5_000_000
export const newId = () => `${Date.now().toString(36)}${Math.random().toString(36).slice(2, 7)}`

/** A thing with only what it should have, or null: what comes from a file, the clipboard or a sync could be anything. */
export function sane(raw) {
  const kind = raw && typeof raw === 'object' && Object.hasOwn(KINDS, raw.t) ? KINDS[raw.t] : null
  if (!kind) return null
  const number = (v, usual, least = -FAR, most = FAR) => (Number.isFinite(v) ? clamp(Math.round(v * 100) / 100, least, most) : usual)
  const words = (v, most = MOST_WORDS) => (typeof v === 'string' ? v.slice(0, most) : '')
  const one = (v, all, usual) => (all.includes(v) ? v : usual)
  const id = (v) => typeof v === 'string' && /^[\w-]{1,40}$/.test(v)
  const out = { t: raw.t, z: number(raw.z, 0) }
  if (kind.c) out.c = one(raw.c, COLORS, kind.c)
  if (kind.words) {
    out.s = words(raw.s)
    out.f = number(raw.f, kind.f, 6, 400)
    if (raw.b) out.b = 1
    if (raw.i) out.i = 1
    if (['left', 'center', 'right'].includes(raw.al)) out.al = raw.al
  }
  if (id(raw.g)) out.g = raw.g
  if (raw.k) out.k = 1
  if (raw.t === 'line') {
    const end = (v) => (id(v?.id) ? { id: v.id } : { x: number(v?.x, 0), y: number(v?.y, 0) })
    return Object.assign(out, { a: end(raw.a), e: end(raw.e), way: one(raw.way, WAYS, 'curve'), heads: number(raw.heads, 1, 0, 2), thick: number(raw.thick, 2, 1, 12) }, raw.dash ? { dash: 1 } : {})
  }
  Object.assign(out, { x: number(raw.x, 0), y: number(raw.y, 0), w: number(raw.w, kind.w, 1, 100_000), h: number(raw.h, kind.h, 1, 100_000) })
  if (kind.turns && raw.r) out.r = number(raw.r, 0, -360, 360)
  if (raw.t === 'shape') Object.assign(out, { shape: one(raw.shape, SHAPES, 'rect'), fill: one(raw.fill, FILLS, 'soft') })
  if (raw.t === 'list') out.lines = (Array.isArray(raw.lines) ? raw.lines : []).slice(0, 300).map((l) => ({ s: words(l?.s, 2000), ...(l?.d ? { d: 1 } : {}) }))
  if (raw.t === 'image') {
    if (!id(raw.img)) return null
    out.img = raw.img
  }
  if (raw.t === 'ink') {
    if (!Array.isArray(raw.p) || raw.p.length < 2) return null
    Object.assign(out, { p: raw.p.slice(0, 20_000).map((v) => number(v, 0)), pw: number(raw.pw, out.w, 0.1), ph: number(raw.ph, out.h, 0.1), thick: number(raw.thick, 3, 0.2, 200) }, raw.marker ? { marker: 1 } : {})
  }
  if (raw.t === 'quote' || raw.t === 'person') {
    if (typeof raw.cfi === 'string') out.cfi = raw.cfi.slice(0, 2000)
    if (typeof raw.book === 'string') out.book = raw.book.slice(0, 200)
    if (raw.where) out.where = words(raw.where, 200)
    if (raw.note) out.note = words(raw.note)
  }
  return out
}

/** Its words as they are read, for a file or another app. */
export function wordsOf(thing) {
  if (thing.t === 'list') return [thing.s, ...thing.lines.map((l) => `- [${l.d ? 'x' : ' '}] ${l.s}`)].filter(Boolean).join('\n')
  if (thing.t === 'quote') return [`> ${thing.s.replace(/\n/g, '\n> ')}`, thing.where && `> — ${thing.where}`, thing.note && `\n${thing.note}`].filter(Boolean).join('\n')
  if (thing.t === 'person') return [`**${thing.s}**`, thing.note].filter(Boolean).join('\n')
  return thing.s ?? ''
}

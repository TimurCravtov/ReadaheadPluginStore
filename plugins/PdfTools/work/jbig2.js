// Writes JBIG2 (ITU-T T.88), the closest packing a PDF can have for pictures in black and white. Each pixel is guessed from
// the ones around it, and only how far the guess is off is written. A shape that comes again and again, as letters do, is
// kept once, and then only where it stands.
//
// A bitmap is { w, h, rows }: 1 for ink, 32 pixels in a number, the first in its highest bit, `wide` numbers to a row.

export const bitmapOf = (w, h) => ({ w, h, wide: (w + 31) >> 5, rows: new Uint32Array(((w + 31) >> 5) * h) })
export const pixelIn = ({ w, h, wide, rows }, x, y) => (x < 0 || y < 0 || x >= w || y >= h ? 0 : (rows[y * wide + (x >> 5)] >>> (31 - (x & 31))) & 1)

// How likely the guess is, and where to go from there when it was right or wrong: [Qe, right, wrong, turn] (table E.1).
const STEPS = [
  [0x5601, 1, 1, 1], [0x3401, 2, 6, 0], [0x1801, 3, 9, 0], [0x0ac1, 4, 12, 0], [0x0521, 5, 29, 0], [0x0221, 38, 33, 0],
  [0x5601, 7, 6, 1], [0x5401, 8, 14, 0], [0x4801, 9, 14, 0], [0x3801, 10, 14, 0], [0x3001, 11, 17, 0], [0x2401, 12, 18, 0],
  [0x1c01, 13, 20, 0], [0x1601, 29, 21, 0], [0x5601, 15, 14, 1], [0x5401, 16, 14, 0], [0x5101, 17, 15, 0], [0x4801, 18, 16, 0],
  [0x3801, 19, 17, 0], [0x3401, 20, 18, 0], [0x3001, 21, 19, 0], [0x2801, 22, 19, 0], [0x2401, 23, 20, 0], [0x2201, 24, 21, 0],
  [0x1c01, 25, 22, 0], [0x1801, 26, 23, 0], [0x1601, 27, 24, 0], [0x1401, 28, 25, 0], [0x1201, 29, 26, 0], [0x1101, 30, 27, 0],
  [0x0ac1, 31, 28, 0], [0x09c1, 32, 29, 0], [0x08a1, 33, 30, 0], [0x0521, 34, 31, 0], [0x0441, 35, 32, 0], [0x02a1, 36, 33, 0],
  [0x0221, 37, 34, 0], [0x0141, 38, 35, 0], [0x0111, 39, 36, 0], [0x0085, 40, 37, 0], [0x0049, 41, 38, 0], [0x0025, 42, 39, 0],
  [0x0015, 43, 40, 0], [0x0009, 44, 41, 0], [0x0005, 45, 42, 0], [0x0001, 45, 43, 0], [0x5601, 46, 46, 0],
]
const QE = Uint16Array.from(STEPS, (s) => s[0])
const RIGHT = Uint8Array.from(STEPS, (s) => s[1])
const WRONG = Uint8Array.from(STEPS, (s) => s[2])
const TURN = Uint8Array.from(STEPS, (s) => s[3])

/** The MQ coder (annex E). What is known of a place is one byte: the step, and the likelier bit in its lowest. */
class Coder {
  out = new Uint8Array(4096)
  size = 0
  a = 0x8000
  c = 0
  left = 12
  last = -1

  bit(places, at, bit) {
    const place = places[at]
    const step = place >> 1
    const likely = place & 1
    const qe = QE[step]
    this.a -= qe
    if (bit === likely) {
      if (this.a & 0x8000) {
        this.c += qe
        return
      }
      if (this.a < qe) this.a = qe
      else this.c += qe
      places[at] = (RIGHT[step] << 1) | likely
    } else {
      if (this.a < qe) this.c += qe
      else this.a = qe
      places[at] = (WRONG[step] << 1) | (likely ^ TURN[step])
    }
    do {
      this.a = (this.a << 1) & 0xffff
      this.c = (this.c << 1) >>> 0
      if (!--this.left) this.byteOut()
    } while (!(this.a & 0x8000))
  }
  put(byte) {
    if (this.last >= 0) {
      if (this.size === this.out.length) {
        const more = new Uint8Array(this.size * 2)
        more.set(this.out)
        this.out = more
      }
      this.out[this.size++] = this.last
    }
    this.last = byte
  }
  byteOut() {
    if (this.last !== 0xff && this.c >= 0x8000000) {
      this.last++
      this.c &= 0x7ffffff
    }
    const short = this.last === 0xff
    this.put(this.c >>> (short ? 20 : 19))
    this.c &= short ? 0xfffff : 0x7ffff
    this.left = short ? 7 : 8
  }
  end() {
    const most = this.c + this.a
    this.c = (this.c | 0xffff) >>> 0
    if (this.c >= most) this.c -= 0x8000
    for (let i = 0; i < 2; i++) {
      this.c = (this.c << this.left) >>> 0
      this.byteOut()
    }
    if (this.last !== 0xff) this.put(0xff)
    this.put(0xac)
    this.put(0)
    return this.out.slice(0, this.size)
  }
}

/** Whole numbers, each kind with places of its own (annex A). `null` ends a list. */
class Numbers {
  kinds = {}
  constructor(coder) {
    this.coder = coder
  }
  put(kind, value) {
    const places = (this.kinds[kind] ??= new Uint8Array(512))
    let before = 1
    const bit = (b) => {
      this.coder.bit(places, before, b)
      before = before < 256 ? (before << 1) | b : (((before << 1) | b) & 511) | 256
    }
    const v = Math.abs(value ?? 0)
    bit(value === null || value < 0 ? 1 : 0)
    const kindOf = [[4, 2], [20, 4], [84, 6], [340, 8], [4436, 12], [Infinity, 32]]
    const k = kindOf.findIndex(([top]) => v < top)
    for (let i = 0; i < Math.min(k, 5); i++) bit(1)
    if (k < 5) bit(0)
    const rest = v - (k ? kindOf[k - 1][0] : 0)
    for (let i = kindOf[k][1] - 1; i >= 0; i--) bit(Math.floor(rest / 2 ** i) & 1)
  }
  /** Which shape it is. */
  shape(number, bits) {
    this.shapes ??= new Uint8Array(2 ** (bits + 1))
    let before = 1
    for (let i = bits - 1; i >= 0; i--) {
      const b = (number >> i) & 1
      this.coder.bit(this.shapes, before, b)
      before = (before << 1) | b
    }
  }
}

/** The pixels, each guessed from the 16 before it (6.2, template 0). `skips`: say once that a row is as the one above. */
function pixels(coder, places, { w, h, wide, rows }, skips) {
  const empty = new Uint32Array(wide)
  let was = 0
  for (let y = 0; y < h; y++) {
    const row = rows.subarray(y * wide, (y + 1) * wide)
    const up = y ? rows.subarray((y - 1) * wide, y * wide) : empty
    const over = y > 1 ? rows.subarray((y - 2) * wide, (y - 1) * wide) : empty
    if (skips) {
      const same = row.every((v, i) => v === up[i]) ? 1 : 0
      coder.bit(places, 0x9b25, same ^ was)
      was = same
      if (same) continue
    }
    const at = (line, x) => (x < w ? (line[x >> 5] >>> (31 - (x & 31))) & 1 : 0)
    let a = (at(over, 0) << 1) | at(over, 1)
    let b = (at(up, 0) << 2) | (at(up, 1) << 1) | at(up, 2)
    let c = 0
    for (let x = 0; x < w; x++) {
      a = ((a << 1) | at(over, x + 2)) & 31
      b = ((b << 1) | at(up, x + 3)) & 127
      const bit = at(row, x)
      coder.bit(places, (a << 11) | (b << 4) | c, bit)
      c = ((c << 1) | bit) & 15
    }
  }
}

const four = (v) => [(v >>> 24) & 255, (v >>> 16) & 255, (v >>> 8) & 255, v & 255]
const NEAR = [3, -1, -3, -1, 2, -2, -2, -2].map((v) => v & 255)

function segment(number, type, page, data, uses = []) {
  // No PDF made here comes near 256 of them in one picture.
  return [Uint8Array.from([...four(number), type, uses.length << 5, ...uses, page, ...four(data.length)]), data]
}
const joined = (parts) => {
  const out = new Uint8Array(parts.reduce((sum, p) => sum + p.length, 0))
  let at = 0
  for (const p of parts) {
    out.set(p, at)
    at += p.length
  }
  return out
}

/** The shapes that pictures share, as a PDF keeps them beside the pictures. They have to come from low to high. */
export function shapesFile(shapes) {
  const coder = new Coder()
  const numbers = new Numbers(coder)
  const places = new Uint8Array(65536)
  let high = 0
  for (let i = 0; i < shapes.length; ) {
    const { h } = shapes[i]
    numbers.put('high', h - high)
    high = h
    let w = 0
    for (; i < shapes.length && shapes[i].h === h; i++) {
      numbers.put('wide', shapes[i].w - w)
      w = shapes[i].w
      pixels(coder, places, shapes[i], false)
    }
    numbers.put('wide', null)
  }
  // All of them can be used by others.
  numbers.put('given', 0)
  numbers.put('given', shapes.length)
  return joined(segment(0, 0, 0, joined([Uint8Array.from([0, 0, ...NEAR, ...four(shapes.length), ...four(shapes.length)]), coder.end()])))
}

/**
 * A picture. `rest`: a bitmap as large as all of it. `letters`: [{ shape, x, y }], the number of a shape in the file of them
 * and where its lower left corner is. `count`: how many shapes are in there. `isLevel`: whether the letters of a line are all
 * at one height, which is then kept once.
 */
export function pictureFile(rest, letters = [], count = 0, isLevel = false) {
  const strip = isLevel ? 0 : 3
  const { w, h } = rest
  const where = [...four(w), ...four(h), 0, 0, 0, 0, 0, 0, 0, 0, 0]
  const parts = segment(1, 48, 1, Uint8Array.from([...four(w), ...four(h), 0, 0, 0, 0, 0, 0, 0, 0, 0x40, 0, 0]))
  if (letters.length) {
    const coder = new Coder()
    const numbers = new Numbers(coder)
    const bits = Math.ceil(Math.log2(count))
    const strips = new Map()
    for (const l of letters) {
      const s = l.y >> strip
      strips.has(s) ? strips.get(s).push(l) : strips.set(s, [l])
    }
    numbers.put('down', 0)
    let [last, first] = [0, 0]
    for (const [s, of] of [...strips].sort((a, b) => a[0] - b[0])) {
      of.sort((a, b) => a.x - b.x)
      numbers.put('down', s - last)
      last = s
      let x = 0
      of.forEach((l, i) => {
        if (i) numbers.put('on', l.x - x)
        else {
          numbers.put('first', l.x - first)
          first = l.x
        }
        if (strip) numbers.put('in', l.y - (s << strip))
        numbers.shape(l.shape, bits)
        x = l.x + l.w - 1
      })
      numbers.put('on', null)
    }
    parts.push(...segment(2, 6, 1, joined([Uint8Array.from([...where, 0, strip << 2, ...four(letters.length)]), coder.end()]), [0]))
  }
  if (!letters.length || rest.rows.some((v) => v)) {
    const coder = new Coder()
    pixels(coder, new Uint8Array(65536), rest, true)
    parts.push(...segment(3, 38, 1, joined([Uint8Array.from([...where, 8, ...NEAR]), coder.end()])))
  }
  return joined(parts)
}

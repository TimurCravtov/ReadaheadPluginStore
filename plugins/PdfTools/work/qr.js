// QR codes (ISO/IEC 18004), up to version 20 with medium correction: enough for any address or a short text.

const EXP = new Uint8Array(512)
const LOG = new Uint8Array(256)
for (let i = 0, x = 1; i < 255; i++) {
  EXP[i] = EXP[i + 255] = x
  LOG[x] = i
  x = (x << 1) ^ (x & 128 ? 0x11d : 0)
}
const times = (a, b) => (a && b ? EXP[LOG[a] + LOG[b]] : 0)

/** For each version: [codes for correction in a block, blocks of one length, their data, blocks one longer]. */
const BLOCKS = [
  [10, 1, 16, 0], [16, 1, 28, 0], [26, 1, 44, 0], [18, 2, 32, 0], [24, 2, 43, 0], [16, 4, 27, 0], [18, 4, 31, 0], [22, 2, 38, 2], [22, 3, 36, 2], [26, 4, 43, 1],
  [30, 1, 50, 4], [22, 6, 36, 2], [22, 8, 37, 1], [24, 4, 40, 5], [24, 5, 41, 5], [28, 7, 45, 3], [28, 10, 46, 1], [26, 9, 43, 4], [26, 3, 44, 11], [26, 3, 41, 13],
]
const sizeOf = ([, a, data, b]) => a * data + b * (data + 1)

function correction(data, count) {
  let maker = [1]
  for (let i = 0; i < count; i++) {
    const next = Array(maker.length + 1).fill(0)
    maker.forEach((v, k) => {
      next[k] ^= v
      next[k + 1] ^= times(v, EXP[i])
    })
    maker = next
  }
  const left = [...data, ...Array(count).fill(0)]
  for (let i = 0; i < data.length; i++) {
    const by = left[i]
    if (by) maker.forEach((v, k) => (left[i + k] ^= times(v, by)))
  }
  return left.slice(data.length)
}

function placesOf(version) {
  if (version === 1) return []
  const count = Math.floor(version / 7) + 2
  const last = version * 4 + 10
  const step = Math.ceil((last - 6) / (count - 1) / 2) * 2
  return [6, ...Array.from({ length: count - 1 }, (_, i) => last - i * step).reverse()]
}

/** Rows of true (dark) and false for `text`. */
export function qrOf(text) {
  const bytes = new TextEncoder().encode(text)
  const version = BLOCKS.findIndex((b, i) => bytes.length + (i < 9 ? 2 : 3) <= sizeOf(b)) + 1
  if (!version) throw new Error('This is too long for a QR code')
  const block = BLOCKS[version - 1]
  const bits = []
  const put = (v, n) => {
    for (let i = n - 1; i >= 0; i--) bits.push((v >> i) & 1)
  }
  put(4, 4)
  put(bytes.length, version < 10 ? 8 : 16)
  for (const b of bytes) put(b, 8)
  const room = sizeOf(block) * 8
  put(0, Math.min(4, room - bits.length))
  while (bits.length % 8) bits.push(0)
  const data = Array.from({ length: bits.length / 8 }, (_, i) => parseInt(bits.slice(i * 8, i * 8 + 8).join(''), 2))
  for (let i = 0; data.length < room / 8; i++) data.push(i % 2 ? 17 : 236)

  const parts = []
  for (let i = 0, at = 0; i < block[1] + block[3]; i++) {
    const n = block[2] + (i < block[1] ? 0 : 1)
    parts.push(data.slice(at, (at += n)))
  }
  const fixes = parts.map((p) => correction(p, block[0]))
  const codes = []
  for (let i = 0; i <= block[2]; i++) for (const p of parts) if (i < p.length) codes.push(p[i])
  for (let i = 0; i < block[0]; i++) for (const f of fixes) codes.push(f[i])

  const size = version * 4 + 17
  const cells = Array.from({ length: size }, () => Array(size).fill(false))
  const fixed = Array.from({ length: size }, () => Array(size).fill(false))
  const set = (x, y, v) => {
    if (x < 0 || y < 0 || x >= size || y >= size) return
    cells[y][x] = !!v
    fixed[y][x] = true
  }
  for (const [cx, cy] of [[3, 3], [size - 4, 3], [3, size - 4]])
    for (let y = -4; y <= 4; y++)
      for (let x = -4; x <= 4; x++) {
        const d = Math.max(Math.abs(x), Math.abs(y))
        set(cx + x, cy + y, d !== 2 && d !== 4)
      }
  for (let i = 8; i < size - 8; i++) {
    set(i, 6, i % 2 === 0)
    set(6, i, i % 2 === 0)
  }
  const places = placesOf(version)
  for (const y of places)
    for (const x of places) {
      if (fixed[y][x] && !(x === 6 || y === 6)) continue
      if ((x < 9 && y < 9) || (x > size - 10 && y < 9) || (x < 9 && y > size - 10)) continue
      for (let dy = -2; dy <= 2; dy++) for (let dx = -2; dx <= 2; dx++) set(x + dx, y + dy, Math.max(Math.abs(dx), Math.abs(dy)) !== 1)
    }
  const format = (mask) => {
    let v = mask << 10
    for (let i = 4; i >= 0; i--) if (v & (1 << (i + 10))) v ^= 0x537 << i
    const all = ((mask << 10) | v) ^ 0x5412
    const bit = (i) => (all >> i) & 1
    for (let i = 0; i < 6; i++) set(8, i, bit(i))
    set(8, 7, bit(6))
    set(8, 8, bit(7))
    set(7, 8, bit(8))
    for (let i = 9; i < 15; i++) set(14 - i, 8, bit(i))
    for (let i = 0; i < 8; i++) set(size - 1 - i, 8, bit(i))
    for (let i = 8; i < 15; i++) set(8, size - 15 + i, bit(i))
    set(8, size - 8, true)
  }
  format(0)
  if (version > 6) {
    let v = version << 12
    for (let i = 5; i >= 0; i--) if (v & (1 << (i + 12))) v ^= 0x1f25 << i
    const all = (version << 12) | v
    for (let i = 0; i < 18; i++) {
      const [a, b] = [size - 11 + (i % 3), Math.floor(i / 3)]
      set(a, b, (all >> i) & 1)
      set(b, a, (all >> i) & 1)
    }
  }
  let k = 0
  for (let right = size - 1; right > 0; right -= 2) {
    if (right === 6) right = 5
    for (let i = 0; i < size; i++)
      for (const x of [right, right - 1]) {
        const y = (((right + 1) & 2) === 0) ? size - 1 - i : i
        if (fixed[y][x] || k >= codes.length * 8) continue
        cells[y][x] = !!((codes[k >> 3] >> (7 - (k & 7))) & 1)
        k++
      }
  }
  const MASKS = [(x, y) => (x + y) % 2, (x, y) => y % 2, (x) => x % 3, (x, y) => (x + y) % 3, (x, y) => (Math.floor(x / 3) + Math.floor(y / 2)) % 2, (x, y) => ((x * y) % 2) + ((x * y) % 3), (x, y) => (((x * y) % 2) + ((x * y) % 3)) % 2, (x, y) => (((x + y) % 2) + ((x * y) % 3)) % 2]
  const flip = (m) => {
    for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) if (!fixed[y][x] && MASKS[m](x, y) === 0) cells[y][x] = !cells[y][x]
  }
  /** The more there is that a camera may trip over, the higher. */
  const trouble = () => {
    let sum = 0
    let dark = 0
    for (const at of [(a, b) => cells[a][b], (a, b) => cells[b][a]])
      for (let a = 0; a < size; a++) {
        let run = 0
        let row = ''
        for (let b = 0; b < size; b++) {
          run = b && at(a, b) === at(a, b - 1) ? run + 1 : 1
          if (run === 5) sum += 3
          else if (run > 5) sum++
          row += at(a, b) ? 1 : 0
        }
        for (const p of ['10111010000', '00001011101']) for (let i = row.indexOf(p); i >= 0; i = row.indexOf(p, i + 1)) sum += 40
      }
    for (let y = 0; y < size; y++)
      for (let x = 0; x < size; x++) {
        if (cells[y][x]) dark++
        if (x && y && cells[y][x] === cells[y - 1][x] && cells[y][x] === cells[y][x - 1] && cells[y][x] === cells[y - 1][x - 1]) sum += 3
      }
    return sum + Math.floor(Math.abs((dark * 20) / (size * size) - 10)) * 10
  }
  let best = [Infinity, 0]
  for (let m = 0; m < 8; m++) {
    flip(m)
    format(m)
    best = [trouble(), m].map((v, i, now) => (now[0] < best[0] ? v : best[i]))
    flip(m)
  }
  flip(best[1])
  format(best[1])
  return cells
}

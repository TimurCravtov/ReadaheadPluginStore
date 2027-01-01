// The land behind the page: a sky, mountains, a castle and a wood at the top, and small things scattered under the books.

/** How tall it is, in its own pixels, and from which row on it fades into the page. */
export const TALL = 80
const FADE = 56
const ORDER = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5]
const dither = (x, y) => (ORDER[(x & 3) + (y & 3) * 4] + 0.5) / 16

/** The same number, from 0 to 1, for the same place each time. */
function chance(x, y) {
  let h = Math.imul(x + 101, 374761393) ^ Math.imul(y + 57, 668265263)
  h = Math.imul(h ^ (h >>> 13), 1274126177)
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296
}
const ease = (t) => t * t * (3 - 2 * t)
/** A line that rises and falls, from 0 to 1. `wide`: from one top to the next. */
function ridge(x, wide, salt) {
  const i = Math.floor(x / wide)
  const t = ease(x / wide - i)
  return chance(i, salt) * (1 - t) + chance(i + 1, salt) * t
}

const TIMES = {
  night: { sky: ['#10142b', '#1a2146', '#2a2f62', '#473f7c'], light: '#f3eecb', dent: '#d6cda0', far: '#353a6b', cap: '#7f86bd', hills: '#232a52', near: '#172038', tree: '#101829', castle: '#0f1427', window: '#f6c453', cloud: '#2f3670' },
  day: { sky: ['#7cc4ee', '#9bd5f3', '#bfe6f6', '#f3ecd2'], light: '#ffe27a', dent: '#ffe27a', far: '#8fb3cf', cap: '#f6fbff', hills: '#7fbf7d', near: '#5aa35c', tree: '#37794a', castle: '#8b8fa6', window: '#4b5068', cloud: '#ffffff' },
}
const CASTLE = [
  '......f..............', '......ff.............', '......f..........f...', '.....###.........ff..', '....#####........f...', '...#######......###..', '...#.#.#.#.....#####.', '...#######.....#.#.#.', '....#####......#####.', '....##o##.#.#.#.###..', '....#####.#####.#o#..', '....############.##..', '....###############..', '....##o####o##o####..', '....###############..', '....######ooo######..', '....#####ooooo#####..', '....#####ooooo#####..',
]

const rgb = (hex) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16))

/** `w` pixels of it. `page`: the colour it fades into, [red, green, blue], which all of it is a little like. */
export function drawScene(w, time, page) {
  const look = Object.fromEntries(Object.entries(TIMES[time]).map(([name, c]) => [name, (Array.isArray(c) ? c : [c]).map((hex) => rgb(hex).map((v, i) => Math.round(v * 0.86 + page[i] * 0.14)))]))
  const canvas = document.createElement('canvas')
  canvas.width = w
  canvas.height = TALL
  const ctx = canvas.getContext('2d')
  const picture = ctx.createImageData(w, TALL)
  const set = (x, y, [r, g, b]) => {
    if (x < 0 || y < 0 || x >= w || y >= TALL) return
    picture.data.set([r, g, b, y < FADE || (y - FADE) / (TALL - FADE) < dither(x, y) ? 255 : 0], (y * w + x) * 4)
  }
  // The sky, each of its colours giving way to the next in dots.
  for (let y = 0; y < TALL; y++)
    for (let x = 0; x < w; x++) {
      const at = Math.min(2.99, (y / 46) * 3)
      set(x, y, look.sky[Math.floor(at) + (at % 1 > dither(x, y) ? 1 : 0)])
    }
  if (time === 'night')
    for (let i = 0; i < w / 5; i++) {
      const [x, y] = [Math.floor(chance(i, 1) * w), Math.floor(chance(i, 2) * 34)]
      set(x, y, look.light[0])
      if (chance(i, 3) > 0.9) for (const [a, b] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) set(x + a, y + b, look.cloud[0].map((v) => Math.min(255, v + 70)))
    }
  const [mx, my, mr] = [Math.round(w * 0.24), 15, 8]
  for (let y = -mr; y <= mr; y++)
    for (let x = -mr; x <= mr; x++)
      if (x * x + y * y < mr * mr + 3) set(mx + x, my + y, (x + 3) ** 2 + (y + 2) ** 2 < 5 || (x - 3) ** 2 + (y - 3) ** 2 < 7 ? look.dent[0] : look.light[0])
  // Clouds: flat below, round above.
  for (let i = 0; i < w / 60; i++) {
    const [cx, cy, size] = [Math.floor((i + chance(i, 11)) * 60), 7 + Math.floor(chance(i, 12) * 20), 7 + Math.floor(chance(i, 13) * 7)]
    for (let y = -size; y <= 0; y++)
      for (let x = -size * 2; x <= size * 2; x++)
        if ([[0, 0, 0.62], [-0.75, 0, 0.42], [0.8, 0, 0.48]].some(([a, b, r]) => (x - a * size) ** 2 + (y - b * size) ** 2 < (r * size) ** 2)) set(cx + x, cy + y, look.cloud[0])
  }
  const castle = Math.round(w * 0.7)
  /** The ground in front, with a hill under the castle. */
  const top = (x) => 52 - Math.round(ridge(x, 34, 22) * 6 + 9 * ease(Math.max(0, 1 - Math.abs(x - castle - 10) / 30)))
  for (let x = 0; x < w; x++) {
    const far = 43 - Math.round(ridge(x, 26, 20) * 17 + ridge(x, 7, 21) * 4)
    for (let y = far; y < TALL; y++) set(x, y, far < 31 && y < far + 2 + Math.round(chance(x, 24) * 3) ? look.cap[0] : look.far[0])
    for (let y = 50 - Math.round(ridge(x, 44, 25) * 11); y < TALL; y++) set(x, y, look.hills[0])
  }
  const base = Math.min(...Array.from({ length: 21 }, (_, i) => top(castle + i))) + 2
  CASTLE.forEach((row, y) => [...row].forEach((c, x) => c !== '.' && set(castle + x, base - CASTLE.length + y, { '#': look.castle, o: look.window, f: [[196, 61, 72]] }[c][0])))
  for (let x = 0; x < w; x++) for (let y = top(x); y < TALL; y++) set(x, y, look.near[0])
  // The wood: firs, thicker away from the castle.
  for (let x = 2; x < w; x += 3 + Math.floor(chance(x, 30) * 7)) {
    if (x > castle - 5 && x < castle + 26) continue
    const high = 7 + Math.floor(chance(x, 31) * 7)
    const foot = top(x) + 2
    for (let y = 0; y < high; y++) {
      const half = Math.floor((y % 4) / 1.6 + (y / high) * 2.6)
      for (let i = -half; i <= half; i++) set(x + i, foot - high + y, look.tree[0])
    }
  }
  ctx.putImageData(picture, 0, 0)
  return canvas
}

// What an adventurer carries.
const THINGS = [
  ['........##', '.......###', '......###.', '.....###..', '#...###...', '##.###....', '.####.....', '..###.....', '.##.##....', '##...#....'],
  ['...###...', '...###...', '....#....', '...###...', '..#...#..', '.#.....#.', '.#######.', '.#######.', '.#######.', '..#####..'],
  ['.##.##.', '#######', '#######', '.#####.', '..###..', '...#...'],
  ['.###.....', '#...#....', '#...#####', '#...#.#.#', '.###..#..'],
  ['.#######.', '#.......#', '.######.#', '.#....#..', '.#.##.#..', '.#....#..', '.#.##.###', '.#......#', '..#######'],
  ['....#....', '....#....', '...###...', '.#######.', '...###...', '....#....', '....#....'],
]
/** The pattern under the books, as the address of a picture. `colour`: that of the words on the page. */
export function drawPattern([r, g, b]) {
  const size = 96
  const canvas = document.createElement('canvas')
  canvas.width = canvas.height = size
  const ctx = canvas.getContext('2d')
  ctx.fillStyle = `rgb(${r} ${g} ${b} / 0.05)`
  THINGS.forEach((rows, i) => {
    const [x, y] = [6 + (i % 3) * 32 + (i > 2 ? 14 : 0), 8 + Math.floor(i / 3) * 48 + (i % 2) * 12]
    rows.forEach((row, v) => [...row].forEach((c, u) => c === '#' && ctx.fillRect((x + u) % size, y + v, 1, 1)))
  })
  for (let i = 0; i < 26; i++) ctx.fillRect(Math.floor(chance(i, 50) * size), Math.floor(chance(i, 51) * size), 1, 1)
  return canvas.toDataURL()
}

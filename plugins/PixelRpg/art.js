// What is drawn a pixel at a time: the hero, the small signs, and the covers.

function canvasOf(w, h) {
  const canvas = document.createElement('canvas')
  canvas.width = w
  canvas.height = h
  return canvas
}

/** A picture from rows of letters, each a colour of `palette`. */
function sprite(rows, palette) {
  const canvas = canvasOf(Math.max(...rows.map((r) => r.length)), rows.length)
  const ctx = canvas.getContext('2d')
  rows.forEach((row, y) => [...row].forEach((c, x) => {
    if (!palette[c]) return
    ctx.fillStyle = palette[c]
    ctx.fillRect(x, y, 1, 1)
  }))
  return canvas
}

// ---- The hero

// o outline, h and H hair, s and S skin, e eye, t and T coat, b belt, p trousers, k boots, c cape
const HEAD = [
    '.....oooooo.....', '....ohHHHHho....', '...ohHHhhhhho...', '...ohhhhhhhho...', '...ohhsssshho...', '...ohsesseSho...', '...oSsesseSSo...', '....osssssSo....']
const BODY = ['...oottttttoo...', '..ostttttttTso..', '..osottttTtoso..', '...oobbbbbboo...']
const LEGS = ['....oppooppo....', '....okkookko....', '.....oo..oo.....']

const SKIN = { o: '#26202f', s: '#f4c79d', S: '#d79f74', e: '#2b2335' }
const KINDS = {
  knight: { ...SKIN, h: '#a9b3c6', H: '#dfe6f0', t: '#3f6fc4', T: '#2d5199', b: '#e0b64a', p: '#5a6076', k: '#3b3f52', c: '#c43d48', C: '#962b38' },
  mage: { ...SKIN, h: '#8a5a35', H: '#a8734a', t: '#6a48b5', T: '#4f3490', b: '#f0d264', p: '#4f3490', k: '#33254f', c: '#6a48b5', C: '#4f3490' },
  ranger: { ...SKIN, h: '#3c8a4c', H: '#57a862', t: '#8c6239', T: '#6c4a2a', b: '#3b2a1e', p: '#4a5a3c', k: '#4a3423', c: '#3c8a4c', C: '#2b6639' },
  bard: { ...SKIN, h: '#d9792f', H: '#f39c4a', t: '#d4486a', T: '#a63350', b: '#f3e3b0', p: '#3a6a78', k: '#5b3a2a', c: '#f0c04e', C: '#c6963a' },
}
/** What is worn on the head, over the sprite, from so many rows above it. r and R: its colours, y: what shines. */
const HATS = {
  knight: { up: 3, r: '#c43d48', R: '#962b38', y: '#dfe6f0', rows: ['.......rr.......', '......rrrR......', '......orRo......'] },
  mage: { up: 6, r: '#6a48b5', R: '#4f3490', y: '#f0d264', rows: ['.........oo.....', '.......oorro....', '......orrRo.....', '.....orrrRo.....', '.....orrrrRo....', '....orrryrRo....', '....oyyyyyyo....', '..oorrrrrrrRoo..', '..oooooooooooo..'] },
  bard: { up: 2, r: '#3a6a78', R: '#2a4d59', y: '#f6f0dc', rows: ['....ooooooo.yy..', '...orrrrrrroyy..', '..orrrrrrrRRyo..', '..oooooooooooo..'] },
}

const TALL = 23
/** The hero, 16 by 23 with the feet at the bottom. `up`: a little higher on them, as when one breathes in. */
export function drawHero(kind, up = 0) {
  const palette = KINDS[kind] ?? KINDS.knight
  const hat = HATS[kind]
  const canvas = canvasOf(16, TALL)
  const ctx = canvas.getContext('2d')
  const body = sprite([...HEAD, ...BODY], palette)
  const top = TALL - 3 - body.height + 1 - up
  ctx.drawImage(sprite(LEGS, palette), 0, TALL - 3)
  ctx.drawImage(body, 0, top)
  if (hat) ctx.drawImage(sprite(hat.rows, { ...hat, o: palette.o }), 0, top - hat.up)
  return canvas
}

// ---- What is given for it

const FLAME = sprite(['...r...', '...rr..', '..rrr..', '.rror.r', '.rooorr', 'rrooyor', 'royyyor', 'royyyor', '.ryyyr.', '..rrr..'], { r: '#e2572b', o: '#f59a2e', y: '#ffe07a' })
const STAR = sprite(['.....o.....', '....oyo....', '....oYo....', 'ooooyYyoooo', 'oyYYYYYyyyo', '.oyYYyyyyo.', '..oyYyyyo..', '..oyyyyyo..', '.oyyyoyyyo.', '.oyoo.ooyo.', '.oo.....oo.'], { o: '#5c3708', y: '#f6b92c', Y: '#ffe783' })
const RIBBON = sprite(['orRRRRo', 'orRRRRo', 'orRRRRo', 'orRyRRo', 'orRRRRo', 'orRRRRo', 'orRRRRo', 'orRooRo', 'oroo.oo', 'oo....o'], { o: '#4b1016', r: '#a42a34', R: '#d8414e', y: '#ffe07a' })
/** One of them for the page, where a canvas can only be in one place. */
const copyOf = (art, name) => {
  const canvas = canvasOf(art.width, art.height)
  canvas.className = name
  canvas.getContext('2d').drawImage(art, 0, 0)
  return canvas
}
export const drawFlame = () => copyOf(FLAME, 'flame')
export const drawStar = () => copyOf(STAR, 'star')
export const drawRibbon = () => copyOf(RIBBON, 'ribbon')

// ---- The signs, in the colour of the words around them

const SIGNS = {
  search: ['..####...', '.#....#..', '#......#.', '#......#.', '#......#.', '#......#.', '.#....#..', '..####.#.', '........#'],
  play: ['##.....', '####...', '######.', '#######', '######.', '####...', '##.....'],
  more: ['##.##.##', '##.##.##'],
  back: ['...##', '..##.', '.##..', '##...', '.##..', '..##.', '...##'],
  check: ['......##', '.....##.', '##..##..', '.####...', '..##....'],
  folder: ['.####......', '######.....', '###########', '#.........#', '#.........#', '#.........#', '#.........#', '###########'],
}
export function sign(name) {
  const rows = SIGNS[name]
  const make = (tag, given) => {
    const node = document.createElementNS('http://www.w3.org/2000/svg', tag)
    for (const [key, value] of Object.entries(given)) node.setAttribute(key, value)
    return node
  }
  const svg = make('svg', { viewBox: `0 0 ${rows[0].length} ${rows.length}`, class: 'sign', 'shape-rendering': 'crispEdges', fill: 'currentColor', 'aria-hidden': 'true' })
  svg.style.setProperty('--w', rows[0].length)
  rows.forEach((row, y) => {
    for (const run of row.matchAll(/#+/g)) svg.append(make('rect', { x: run.index, y, width: run[0].length, height: 1 }))
  })
  return svg
}

// ---- Covers

const ORDER = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5]
/** A cover in `w` by `h` pixels and few colours. */
export function pixelCover(image, w, h) {
  // From a big picture to a small one in steps, or most of it would not count.
  const scale = Math.max(w / image.width, h / image.height)
  const [cw, ch] = [w / scale, h / scale]
  let from = image
  let crop = [(image.width - cw) / 2, (image.height - ch) / 2, cw, ch]
  for (let f = Math.floor(Math.log2(1 / scale)); f > 0; f--) {
    const step = canvasOf(w * 2 ** f, h * 2 ** f)
    const ctx = step.getContext('2d')
    ctx.imageSmoothingQuality = 'high'
    ctx.drawImage(from, ...crop, 0, 0, step.width, step.height)
    from = step
    crop = [0, 0, step.width, step.height]
  }
  const canvas = canvasOf(w, h)
  const ctx = canvas.getContext('2d', { willReadFrequently: true })
  ctx.imageSmoothingQuality = 'high'
  ctx.drawImage(from, ...crop, 0, 0, w, h)
  const picture = ctx.getImageData(0, 0, w, h)
  const d = picture.data
  const STEP = 28
  for (let i = 0; i < d.length; i += 4) {
    const n = i / 4
    const lean = (ORDER[(n % w % 4) + (Math.floor(n / w) % 4) * 4] / 16 - 0.47) * STEP * 0.6
    for (let c = 0; c < 3; c++) d[i + c] = Math.round(((d[i + c] - 128) * 1.1 + 128 + lean) / STEP) * STEP
  }
  ctx.putImageData(picture, 0, 0)
  return canvas
}

const CLOTHS = ['#8c3a3f', '#3a5a8c', '#3f7a56', '#7a5a34', '#67468a', '#2f6f78', '#a0602c', '#4a4f66']
/** A tome of `w` by `h` pixels, for a book without a cover. Its title is written over it. */
export function tome(id, w, h) {
  let n = 0
  for (const c of id) n = (n * 31 + c.charCodeAt(0)) >>> 0
  const canvas = canvasOf(w, h)
  const ctx = canvas.getContext('2d')
  const box = (colour, x, y, wide, tall) => {
    ctx.fillStyle = colour
    ctx.fillRect(x, y, wide, tall)
  }
  box(CLOTHS[n % CLOTHS.length], 0, 0, w, h)
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) if ((x * 7 + y * 13 + ((x * y + n) % 11)) % 9 === 0) box('rgb(0 0 0 / 0.1)', x, y, 1, 1)
  box('rgb(0 0 0 / 0.28)', 0, 0, 4, h)
  box('rgb(255 255 255 / 0.14)', 4, 0, 1, h)
  const gold = '#e9c46a'
  const [left, right, top, bottom] = [7, w - 4, 3, h - 4]
  for (const [x, y, wide, tall] of [[left, top, right - left, 1], [left, bottom, right - left, 1], [left, top, 1, bottom - top], [right, top, 1, bottom - top + 1]]) box(gold, x, y, wide, tall)
  for (const x of [left, right - 2]) for (const y of [top, bottom - 2]) box(gold, x, y, 3, 3)
  return canvas
}

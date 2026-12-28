// A scan taken apart, as DjVu does it: the ink on it as sharp shapes of one colour each, and the paper with its pictures,
// which can do with far fewer pixels. Only what one flat colour can stand for becomes a shape, so a photo stays a photo.

import { bitmapOf } from './jbig2.js'

const CELL = 0.107 // inches: about as high as a line of text
const FEWEST = 34 // shades between ink and paper

/** Rows of pixels that belong together, as { x0, y0, x1, y1, area, runs: [y, from, to, …], kind }. `kinds`: 0 for none. */
export function shapesIn(kinds, width, height) {
  const [ys, froms, tos, parent] = [[], [], [], []]
  const root = (i) => {
    while (parent[i] !== i) i = parent[i] = parent[parent[i]]
    return i
  }
  let [last, here] = [0, 0]
  for (let y = 0; y < height; y++) {
    const [first, start] = [last, here]
    last = here
    let up = first
    for (let x = 0, at = y * width; x < width; ) {
      const kind = kinds[at + x]
      if (!kind) {
        x++
        continue
      }
      const from = x
      while (x < width && kinds[at + x] === kind) x++
      parent.push(here)
      ys.push(y)
      froms.push(from)
      tos.push(x)
      // Corners count as touching.
      while (up < start && tos[up] < from) up++
      for (let u = up; u < start && froms[u] <= x; u++) {
        if (kinds[(y - 1) * width + froms[u]] !== kind) continue
        const [a, b] = [root(u), root(here)]
        if (a < b) parent[b] = a
        else parent[a] = b
      }
      here++
    }
  }
  const found = new Map()
  for (let i = 0; i < here; i++) {
    const r = root(i)
    let s = found.get(r)
    if (!s) found.set(r, (s = { x0: froms[i], y0: ys[i], x1: tos[i], y1: ys[i] + 1, area: 0, runs: [], kind: kinds[ys[i] * width + froms[i]] }))
    s.x0 = Math.min(s.x0, froms[i])
    s.x1 = Math.max(s.x1, tos[i])
    s.y1 = ys[i] + 1
    s.area += tos[i] - froms[i]
    s.runs.push(ys[i], froms[i], tos[i])
  }
  return [...found.values()]
}

/** Put the runs of a shape into a bitmap that begins at `x`, `y`. */
export function drawn(bitmap, { runs }, x = 0, y = 0) {
  const { wide, rows } = bitmap
  for (let i = 0; i < runs.length; i += 3) {
    const at = (runs[i] - y) * wide
    for (let from = runs[i + 1] - x, to = runs[i + 2] - x; from < to; ) {
      const [word, off] = [from >> 5, from & 31]
      const count = Math.min(32 - off, to - from)
      rows[at + word] |= (count === 32 ? 0xffffffff : ((1 << count) - 1) << (32 - off - count)) >>> 0
      from += count
    }
  }
  return bitmap
}
export const bitmapFor = (s) => drawn(bitmapOf(s.x1 - s.x0, s.y1 - s.y0), s, s.x0, s.y0)

/** Each pixel evened a little with those beside it, so that the grain of a scan is not taken for edges. */
function smoothed(width, height, data) {
  const across = new Uint16Array(width * height)
  for (let y = 0; y < height; y++) {
    const at = y * width
    for (let x = 0; x < width; x++) across[at + x] = data[at + (x ? x - 1 : 0)] + 2 * data[at + x] + data[at + (x < width - 1 ? x + 1 : x)]
  }
  const out = new Uint8Array(width * height)
  for (let y = 0, i = 0; y < height; y++) {
    const [up, down] = [y ? -width : 0, y < height - 1 ? width : 0]
    for (let x = 0; x < width; x++, i++) out[i] = (across[i + up] + 2 * across[i] + across[i + down] + 8) >> 4
  }
  return out
}

/** For each cell: the shade of its paper, and from which shades on something may be ink, or lighter than what is around. */
function shadesOf(grey, width, height, cell) {
  const [columns, rows] = [Math.ceil(width / cell), Math.ceil(height / cell)]
  const counts = new Uint32Array(columns * rows * 64)
  for (let y = 0; y < height; y += 2) {
    const r = ((y / cell) | 0) * columns
    for (let x = y & 2 ? 1 : 0; x < width; x += 2) counts[(r + ((x / cell) | 0)) * 64 + (grey[y * width + x] >> 2)]++
  }
  const paper = new Uint8Array(columns * rows)
  const dark = new Int16Array(columns * rows)
  const light = new Int16Array(columns * rows)
  const near = new Uint32Array(64)
  const gather = (r, c) => {
    near.fill(0)
    let all = 0
    for (let dr = -1; dr <= 1; dr++)
      for (let dc = -1; dc <= 1; dc++) {
        if (r + dr < 0 || r + dr >= rows || c + dc < 0 || c + dc >= columns) continue
        const from = ((r + dr) * columns + c + dc) * 64
        const weight = dr || dc ? 1 : 2
        for (let v = 0; v < 64; v++) {
          near[v] += counts[from + v] * weight
          all += counts[from + v] * weight
        }
      }
    return all
  }
  const usual = new Uint32Array(64)
  for (let r = 0; r < rows; r++)
    for (let c = 0; c < columns; c++) {
      gather(r, c)
      let [best, most] = [0, -1]
      for (let v = 0; v < 64; v++) {
        const n = near[v] * 2 + (near[v - 1] ?? 0) + (near[v + 1] ?? 0)
        if (n > most) [most, best] = [n, v]
      }
      usual[best]++
      paper[r * columns + c] = best * 4 + 2
    }
  const page = usual.indexOf(Math.max(...usual)) * 4 + 2
  for (let r = 0; r < rows; r++)
    for (let c = 0; c < columns; c++) {
      const i = r * columns + c
      const all = gather(r, c)
      // A dark bar is ink too, and white letters on it are where there is none. Unless there is something darker on it.
      if (page > 150 && paper[i] < page - 50) {
        let darker = 0
        for (let v = 0; v * 4 < paper[i] - FEWEST; v++) darker += near[v]
        if (darker < all * 0.015) paper[i] = page
      }
      let [low, high] = [0, 63]
      for (let left = all * 0.004; low < 63 && (left -= near[low]) > 0; ) low++
      for (let left = all * 0.004; high > 0 && (left -= near[high]) > 0; ) high--
      dark[i] = paper[i] - Math.max(FEWEST - 6, (paper[i] - low * 4) * 0.2)
      light[i] = paper[i] + Math.max(FEWEST - 6, (high * 4 - paper[i]) * 0.2)
    }
  return { columns, rows, paper, dark, light }
}

/**
 * The layers of a picture with writing on it, or null when it is not one. `image`: its pixels (ImageData) at `dpi`.
 * `to`: { dpi: of the paper, colours: how many at most for the ink, plain: how far from the usual paper is still paper, all in
 * one colour }.
 * Gives { shapes: [{ …, colour }], colours: [[r, g, b]], paper: [r, g, b], picture: null when all is paper,
 * or { pixels: ImageData, x, y, width, height }: a part of the page, which is 1 wide and high, from its lower left corner }.
 */
export function layersOf({ width, height, data }, dpi, to) {
  const flat = new Uint8Array(width * height)
  for (let i = 0, k = 0; i < flat.length; i++, k += 4) flat[i] = (data[k] * 77 + data[k + 1] * 150 + data[k + 2] * 29) >> 8
  const grey = smoothed(width, height, flat)
  const cell = Math.max(8, Math.round(dpi * CELL))
  const shades = shadesOf(grey, width, height, cell)
  const { columns, rows } = shades
  const kinds = new Uint8Array(width * height)
  for (let y = 0, i = 0; y < height; y++) {
    const r = ((y / cell) | 0) * columns
    for (let c = 0, x = 0; c < columns; c++) {
      const [dark, light] = [shades.dark[r + c], shades.light[r + c]]
      for (const end = Math.min(width, x + cell); x < end; x++, i++) kinds[i] = grey[i] < dark ? 1 : grey[i] > light ? 2 : 0
    }
  }

  // Each ends half way between its own ink and the paper: a thin grey line as well as the black letters beside it.
  const counts = new Uint32Array(64)
  const paperAt = (i) => shades.paper[((i / width / cell) | 0) * columns + (((i % width) / cell) | 0)]
  for (const { runs, area, kind, x0, x1, y0, y1 } of shapesIn(kinds, width, height)) {
    counts.fill(0)
    for (let k = 0; k < runs.length; k += 3) for (let i = runs[k] * width + runs[k + 1], end = runs[k] * width + runs[k + 2]; i < end; i++) counts[grey[i] >> 2]++
    let v = kind === 1 ? 0 : 63
    for (let left = Math.max(1, area * 0.12); (left -= counts[v]) > 0; ) v += kind === 1 ? 1 : -1
    const ink = v * 4 + 2
    const all = paperAt(((y0 + y1) >> 1) * width + ((x0 + x1) >> 1))
    const isLetter = x1 - x0 < cell * 3 && y1 - y0 < cell * 3
    for (let k = 0; k < runs.length; k += 3)
      for (let i = runs[k] * width + runs[k + 1], end = runs[k] * width + runs[k + 2]; i < end; i++) {
        const paper = isLetter ? all : paperAt(i)
        if (kind === 1 ? grey[i] > paper - Math.max(FEWEST, (paper - ink) * 0.42) : grey[i] < paper + Math.max(FEWEST, (ink - paper) * 0.5)) kinds[i] = 0
      }
  }

  // Which of them one colour can stand for: those that are the same shade deep inside, and end where they seem to.
  const least = Math.max(3, (dpi / 300) ** 2 * 9)
  const deep = Math.max(2, Math.round(dpi / 100))
  const kept = []
  const doubted = []
  const IS = 4 // in `kinds`: a pixel of a shape that is kept
  const isIn = (i, kind) => (kinds[i] & 3) === kind
  for (const s of shapesIn(kinds, width, height)) {
    if (s.area < least) {
      // A speck of dust: neither a letter nor a picture.
      for (let k = 0; k < s.runs.length; k += 3) kinds.fill(3, s.runs[k] * width + s.runs[k + 1], s.runs[k] * width + s.runs[k + 2])
      continue
    }
    const { kind, runs } = s
    let [n, sum, squares, all] = [0, 0, 0, 0]
    s.color = [0, 0, 0]
    for (let k = 0; k < runs.length; k += 3) {
      const at = runs[k] * width
      for (let i = at + runs[k + 1]; i < at + runs[k + 2]; i++) all += grey[i]
      if (runs[k] < deep || runs[k] >= height - deep) continue
      for (let i = at + runs[k + 1] + deep; i < at + runs[k + 2] - deep; i++) {
        if (!isIn(i - deep * width, kind) || !isIn(i + deep * width, kind)) continue
        n++
        sum += grey[i]
        squares += grey[i] * grey[i]
        for (let c = 0; c < 3; c++) s.color[c] += data[i * 4 + c]
      }
    }
    s.isThick = n >= 12
    const shade = s.isThick ? sum / n : all / s.area
    if (s.isThick) {
      s.color = s.color.map((v) => v / n)
      if (Math.sqrt(Math.max(0, squares / n - shade ** 2)) > 17) {
        doubted.push(s)
        continue
      }
    }
    // A little outside of it there has to be something else. In a photo it goes on, only a little lighter.
    let [edge, open] = [0, 0]
    const look = (i, y) => {
      edge++
      if (isIn(i, kind)) return
      const paper = shades.paper[((y / cell) | 0) * columns + (((i % width) / cell) | 0)]
      const here = kind === 1 ? Math.max(paper, shade + FEWEST) : Math.min(paper, shade - FEWEST)
      if (Math.abs(grey[i] - shade) < Math.abs(here - shade) * 0.42) open++
    }
    for (let k = 0; k < runs.length; k += 3) {
      const [y, from, to] = [runs[k], runs[k + 1], runs[k + 2]]
      const at = y * width
      if (from >= deep) look(at + from - deep, y)
      if (to + deep <= width) look(at + to - 1 + deep, y)
      if (y >= deep && y < height - deep)
        for (let i = at + from; i < at + to; i++) {
          if (!isIn(i - width, kind)) look(i - deep * width, y - deep)
          if (!isIn(i + width, kind)) look(i + deep * width, y + deep)
        }
    }
    if (open > edge * (s.isThick ? 0.16 : 0.3)) doubted.push(s)
    else kept.push(s)
  }
  // What is as large as a letter may still be one, though smudged: that is for what is around it to say.
  for (const s of doubted) {
    if (s.x1 - s.x0 >= cell * 3 || s.y1 - s.y0 >= cell * 3) continue
    s.inDoubt = true
    kept.push(s)
  }
  const paint = (s, how) => {
    for (let k = 0; k < s.runs.length; k += 3) for (let i = s.runs[k] * width + s.runs[k + 1], end = s.runs[k] * width + s.runs[k + 2]; i < end; i++) kinds[i] = how(kinds[i])
  }
  for (const s of kept) paint(s, (v) => v | IS)

  // Where much is left that is neither ink nor paper, there is a picture, and what looks like letters there is part of it.
  const busy = new Uint8Array(columns * rows)
  const around = Math.max(1, Math.round(dpi / 110))
  const isNear = nearTo(kinds, IS, width, height, around)
  for (let r = 0; r < rows; r++)
    for (let c = 0; c < columns; c++) {
      let [all, sum, off] = [0, 0, 0]
      const each = (look) => {
        for (let y = r * cell; y < Math.min(height, (r + 1) * cell); y++) for (let i = y * width + c * cell, end = Math.min((y + 1) * width, i + cell); i < end; i++) if (!isNear[i] && kinds[i] !== 3) look(grey[i])
      }
      each((v) => {
        all++
        sum += v
      })
      // Next to its own middle: the shadow along the fold of a book is still paper.
      const middle = sum / Math.max(1, all)
      const isPaper = Math.abs(middle - shades.paper[r * columns + c]) < 24
      each((v) => {
        if (!isPaper || Math.abs(v - middle) > 16) off++
      })
      busy[r * columns + c] = off > cell * cell * 0.03 && off > all * 0.12 ? 1 : 0
    }
  const shapes = kept.filter((s) => {
    let [all, off] = [0, 0]
    const more = s.inDoubt ? 1 : 0
    for (let r = Math.max(0, ((s.y0 / cell) | 0) - more); r <= Math.min(rows - 1, (((s.y1 - 1) / cell) | 0) + more); r++)
      for (let c = Math.max(0, ((s.x0 / cell) | 0) - more); c <= Math.min(columns - 1, (((s.x1 - 1) / cell) | 0) + more); c++) {
        all++
        off += busy[r * columns + c]
      }
    if (off * (s.inDoubt ? 5 : 2) < all) return true
    paint(s, (v) => v & ~IS)
    return false
  })
  const ink = shapes.reduce((sum, s) => sum + s.area, 0)
  if (shapes.length < 30 || ink > width * height * 0.45) return null

  const paper = usualPaper(shades, grey, kinds, data)
  const { colours, left } = coloursOf(shapes, grey, data, width, paper, to.colours)
  for (const s of left) paint(s, (v) => v & ~IS)
  const isInk = nearTo(kinds, IS, width, height, around)
  return { shapes: shapes.filter((s) => s.colour >= 0), colours, paper, picture: pictureOf({ width, height, data, dpi, cell, grey, kinds, isInk, shades, busy, paper }, to) }
}

/** 1 for each pixel that has one with `bit` within `far` of it. */
function nearTo(kinds, bit, width, height, far) {
  const across = new Uint8Array(width * height)
  for (let y = 0; y < height; y++) {
    const at = y * width
    for (let x = 0, last = -far - 1; x < width; x++) {
      if (kinds[at + x] & bit) last = x
      if (x - last <= far) across[at + x] = 1
    }
    for (let x = width - 1, last = width + far; x >= 0; x--) {
      if (kinds[at + x] & bit) last = x
      if (last - x <= far) across[at + x] = 1
    }
  }
  const out = across.slice()
  for (let d = 1; d <= far; d++)
    for (let i = d * width; i < out.length; i++) {
      if (across[i]) out[i - d * width] = 1
      if (across[i - d * width]) out[i] = 1
    }
  return out
}

/** The colour of the paper that there is the most of. */
function usualPaper({ paper }, grey, kinds, data) {
  const counts = new Uint32Array(64)
  for (const v of paper) counts[v >> 2]++
  const most = counts.indexOf(Math.max(...counts)) * 4 + 2
  const sum = [0, 0, 0]
  let n = 0
  for (let i = 0; i < grey.length; i += 7) {
    if (kinds[i] || Math.abs(grey[i] - most) > 6) continue
    n++
    for (let c = 0; c < 3; c++) sum[c] += data[i * 4 + c]
  }
  return sum.map((v) => (n ? Math.round(v / n) : most))
}

/** Give each shape one of a few colours. `left`: those that none of them is right for. */
function coloursOf(shapes, grey, data, width, paper, most) {
  const colours = []
  const apart = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2])
  for (const s of shapes) {
    if (s.isThick) continue
    // The edges are a mix with the paper, so it is the darker half that counts.
    let sum = 0
    const { runs } = s
    for (let k = 0; k < runs.length; k += 3) for (let i = runs[k] * width + runs[k + 1], end = runs[k] * width + runs[k + 2]; i < end; i++) sum += grey[i]
    const middle = sum / s.area
    let n = 0
    s.color = [0, 0, 0]
    for (let k = 0; k < runs.length; k += 3)
      for (let i = runs[k] * width + runs[k + 1], end = runs[k] * width + runs[k + 2]; i < end; i++) {
        if (s.kind === 1 ? grey[i] > middle : grey[i] < middle) continue
        n++
        for (let c = 0; c < 3; c++) s.color[c] += data[i * 4 + c]
      }
    s.color = s.color.map((v) => v / Math.max(1, n))
  }
  /** How far a shape is from a colour. A thin line is never as dark as its ink: it can be a part of the way to the paper. */
  const far = (s, color) => {
    if (s.isThick || s.kind === 2) return apart(s.color, color)
    const way = paper.map((v, c) => v - color[c])
    const long = way.reduce((sum, v) => sum + v * v, 0) || 1
    const part = Math.max(0, Math.min(0.27, way.reduce((sum, v, c) => sum + v * (s.color[c] - color[c]), 0) / long))
    return apart(s.color, color.map((v, c) => v + way[c] * part))
  }
  const thickFirst = [...shapes].sort((a, b) => b.isThick - a.isThick || b.area - a.area)
  for (const s of thickFirst) {
    let [best, least] = [null, Infinity]
    for (const c of colours) {
      const d = far(s, c.color)
      if (d < least) [best, least] = [c, d]
    }
    if (!best || (least > 40 && colours.length < most)) colours.push((best = { color: s.color, sum: [0, 0, 0], area: 0 }))
    else if (least > (most < 8 ? 70 : 48)) continue
    s.of = best
    // Thin ones only count where there is nothing better.
    if (s.isThick || !best.isThick) {
      best.isThick ||= s.isThick
      best.area += s.area
      s.color.forEach((v, c) => (best.sum[c] += v * s.area))
    }
  }
  // Two that ended up close together are one ink.
  for (const [i, c] of colours.entries()) {
    c.mean = c.sum.map((v) => v / c.area)
    c.into = colours.slice(0, i).find((o) => !o.into && apart(o.mean, c.mean) < (most < 8 ? 52 : 36))
    if (!c.into) continue
    c.into.area += c.area
    c.sum.forEach((v, k) => (c.into.sum[k] += v))
    c.into.mean = c.into.sum.map((v) => v / c.into.area)
  }
  const left = shapes.filter((s) => !s.of)
  const all = colours.filter((c) => !c.into)
  for (const s of shapes) s.colour = s.of ? all.indexOf(s.of.into ?? s.of) : -1
  return { left, colours: all.map((c) => c.mean.map(Math.round)) }
}

/** What is left without the ink, small: under the letters it is filled in from around them. Null when it is only paper. */
function pictureOf({ width, height, data, dpi, cell, grey, kinds, isInk, shades, busy, paper }, to) {
  const by = Math.max(1, dpi / to.dpi)
  const [w, h] = [Math.max(1, Math.round(width / by)), Math.max(1, Math.round(height / by))]
  const sums = new Float32Array(w * h * 3)
  const counts = new Float32Array(w * h)
  const low = new Uint8Array(w * h).fill(255)
  const high = new Uint8Array(w * h)
  const column = Uint16Array.from({ length: width }, (_, x) => Math.min(w - 1, ((x * w) / width) | 0))
  for (let y = 0, i = 0; y < height; y++) {
    const row = Math.min(h - 1, ((y * h) / height) | 0) * w
    for (let x = 0; x < width; x++, i++) {
      if (isInk[i]) continue
      const at = row + column[x]
      counts[at]++
      for (let c = 0; c < 3; c++) sums[at * 3 + c] += data[i * 4 + c]
      if (kinds[i] === 3) continue
      if (grey[i] < low[at]) low[at] = grey[i]
      if (grey[i] > high[at]) high[at] = grey[i]
    }
  }
  for (let i = 0; i < counts.length; i++) if (counts[i]) for (let c = 0; c < 3; c++) sums[i * 3 + c] /= counts[i]
  const shade = (r, g, b) => (r * 77 + g * 150 + b * 29) / 256
  const usual = shade(...paper)
  const canBePlain = !!to.plain && usual > 150
  // What the lid of the scanner left along the edges is no reason to keep a picture of the paper.
  const margin = Math.round(Math.min(w, h) * 0.03)
  let atEdge = 0
  let box = { x0: w, y0: h, x1: 0, y1: 0 }
  if (canBePlain)
    for (let y = 0, i = 0; y < h; y++)
      for (let x = 0; x < w; x++, i++) {
        const near = Math.min(shades.rows - 1, (((y + 0.5) * by) / cell) | 0) * shades.columns + Math.min(shades.columns - 1, (((x + 0.5) * by) / cell) | 0)
        const v = [sums[i * 3], sums[i * 3 + 1], sums[i * 3 + 2]]
        // All ink: it gets the colour of what is around it.
        if (!counts[i]) continue
        const s = shade(...v)
        // A few pixels between letters have some of their colour. That says nothing of the paper.
        const tint = counts[i] > by * by * 0.3 ? Math.max(...v.map((p, c) => Math.abs(p - s - (paper[c] - usual)))) : 0
        // Faint pencil, a stamp or a grey field is not paper.
        if (!busy[near] && Math.abs(s - usual) < to.plain && tint < 12 && low[i] > shades.paper[near] - to.plain * 0.8 && high[i] < shades.paper[near] + to.plain) {
          for (let c = 0; c < 3; c++) sums[i * 3 + c] = paper[c]
        } else if (x < margin || y < margin || x >= w - margin || y >= h - margin) atEdge++
        else box = { x0: Math.min(box.x0, x), y0: Math.min(box.y0, y), x1: Math.max(box.x1, x + 1), y1: Math.max(box.y1, y + 1) }
      }
  if (!canBePlain || atEdge >= w * h * 0.02) box = { x0: 0, y0: 0, x1: w, y1: h }
  if (!box.x1) return null
  fill(sums, counts, w, h)
  // Only the part where there is something: the rest is painted in the colour of the paper.
  const picture = new ImageData(box.x1 - box.x0, box.y1 - box.y0)
  for (let y = box.y0, at = 0; y < box.y1; y++)
    for (let x = box.x0; x < box.x1; x++, at += 4) {
      for (let c = 0; c < 3; c++) picture.data[at + c] = Math.round(sums[(y * w + x) * 3 + c])
      picture.data[at + 3] = 255
    }
  return { pixels: picture, x: box.x0 / w, y: 1 - box.y1 / h, width: (box.x1 - box.x0) / w, height: (box.y1 - box.y0) / h }
}

/** Give each place without a colour that of the ones around it, from smaller and smaller pictures. */
function fill(colors, counts, w, h) {
  if (counts.every((n) => n > 0) || (w === 1 && h === 1)) return
  const [w2, h2] = [Math.ceil(w / 2), Math.ceil(h / 2)]
  const small = new Float32Array(w2 * h2 * 3)
  const has = new Float32Array(w2 * h2)
  for (let y = 0, i = 0; y < h; y++)
    for (let x = 0; x < w; x++, i++) {
      if (!counts[i]) continue
      const at = (y >> 1) * w2 + (x >> 1)
      has[at]++
      for (let c = 0; c < 3; c++) small[at * 3 + c] += colors[i * 3 + c]
    }
  for (let i = 0; i < has.length; i++) if (has[i]) for (let c = 0; c < 3; c++) small[i * 3 + c] /= has[i]
  fill(small, has, w2, h2)
  for (let y = 0, i = 0; y < h; y++)
    for (let x = 0; x < w; x++, i++) if (!counts[i]) for (let c = 0; c < 3; c++) colors[i * 3 + c] = small[((y >> 1) * w2 + (x >> 1)) * 3 + c]
}

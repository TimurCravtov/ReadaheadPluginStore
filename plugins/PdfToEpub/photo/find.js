// Where the page is in a photo. A page of text is found by its lines, and not by its edges: those may be out of the
// picture, on a table of the same colour, or the fold of an open book. A cover or a picture is found by its edges.

import { marksOf } from '../ocr/marks.js'
import { areaOf, median } from '../read/box.js'
import { canvasOf } from '../read/canvas.js'
import { bendOf, flatAt, isOnHead, linesIn } from './bend.js'

/** Lines are looked for in a picture this high or wide: small print can still be told apart in it. */
const LOOK_AT = 1600

/** A smaller copy of a canvas, at most `most` pixels high and wide, turned by `turn` degrees. */
export function copyOf(canvas, most, turn = 0) {
  const by = Math.min(1, most / Math.max(canvas.width, canvas.height))
  const [w, h] = [Math.max(1, Math.round(canvas.width * by)), Math.max(1, Math.round(canvas.height * by))]
  const out = turn % 180 ? canvasOf(h, w) : canvasOf(w, h)
  const g = out.getContext('2d', { willReadFrequently: true })
  g.imageSmoothingQuality = 'high'
  g.translate(out.width / 2, out.height / 2)
  g.rotate((turn * Math.PI) / 180)
  g.drawImage(canvas, -w / 2, -h / 2, w, h)
  return out
}

/** A straight side that most lines start at: [a, b] for x = a + b·v. `out` is -1 for the left side, and 1 for the right. */
function sideOf(points, letter, out) {
  const furthest = points.reduce((far, [x]) => (out < 0 ? Math.min(far, x) : Math.max(far, x)), out < 0 ? Infinity : -Infinity)
  let best = [furthest, 0]
  let most = 0
  const [low, high] = [Math.min(...points.map((p) => p[1])), Math.max(...points.map((p) => p[1]))]
  for (const [i, [x0, v0]] of points.entries())
    for (const [x1, v1] of points.slice(i + 1)) {
      if (Math.abs(v1 - v0) < Math.max((high - low) * 0.25, letter * 2)) continue
      const b = (x1 - x0) / (v1 - v0)
      if (Math.abs(b) > 0.35) continue
      const a = x0 - b * v0
      let score = -Math.abs(b) * 4
      for (const [x, v] of points) {
        const over = (x - a - b * v) * out
        // A line may start further in, but few start further out.
        if (Math.abs(over) < letter * 0.8) score++
        else if (over > 0) score -= 2
      }
      if (score > most) [best, most] = [[a, b], score]
    }
  return best
}

/** The lines of each page: an open book shows two, and between them is a gap that no line crosses. */
function groupsOf(lines, letter, width) {
  // Seen along the page, or a book that lies a little turned has no gap.
  const lean = median(lines.map((l) => (l.right[1] - l.left[1]) / (l.right[0] - l.left[0])))
  const from = (l) => l.left[0] + lean * l.left[1]
  const to = (l) => l.right[0] + lean * l.right[1]
  const least = Math.floor(Math.min(...lines.map(from)))
  const counts = new Uint16Array(Math.ceil(Math.max(...lines.map(to))) - least + 1)
  for (const l of lines) for (let x = Math.floor(from(l)) - least; x <= to(l) - least; x++) counts[x]++
  const few = Math.max(...counts) * 0.07
  const parts = []
  for (let x = 0; x < counts.length; x++) {
    if (counts[x] <= few) continue
    const start = x
    while (x < counts.length && counts[x] > few) x++
    parts.push({ from: start + least, to: x + least, lines: [] })
  }
  for (const l of lines) {
    const middle = (from(l) + to(l)) / 2
    parts.reduce((a, b) => (Math.abs(middle - (b.from + b.to) / 2) - (b.to - b.from) / 2 < Math.abs(middle - (a.from + a.to) / 2) - (a.to - a.from) / 2 ? b : a)).lines.push(l)
  }
  /** How the lines run at one end of them. */
  const slope = (part, end) =>
    median(
      part.lines.map(({ points }) => {
        const some = end < 0 ? points.slice(0, 8) : points.slice(-8)
        return (some.at(-1)[1] - some[0][1]) / Math.max(1, some.at(-1)[0] - some[0][0])
      }),
    )
  const groups = []
  for (const part of parts.filter((p) => p.lines.length)) {
    const before = groups.at(-1)
    const gap = before && (part.from - before.to) / letter
    // Two columns of a page run on in one direction. At the fold the paper turns, and the gap is as wide as two margins.
    if (before && (gap < 3 || (gap < 12 && Math.abs(slope(before, 1) - slope(part, -1)) < 0.1))) {
      before.lines.push(...part.lines)
      before.to = part.to
    } else groups.push(Object.assign(part, { before: gap ? gap * letter : Infinity, after: Infinity }))
  }
  for (const [i, g] of groups.entries()) if (groups[i + 1]) g.after = groups[i + 1].before
  for (const g of groups) {
    g.size = g.lines.reduce((sum, l) => sum + l.x1 - l.x0, 0)
    const cut = (isCut) => g.lines.filter(isCut).length > g.lines.length * 0.4
    g.isCut = cut((l) => l.x0 < letter) || cut((l) => l.x1 > width - letter)
  }
  const most = Math.max(...groups.map((g) => g.size))
  const whole = groups.filter((g) => !g.isCut && g.lines.length > 2 && g.size > most * 0.45)
  return whole.length ? whole : groups.filter((g) => g.size === most)
}

/** Paper is lighter than this once the shade on it is taken away. */
const WHITE = 226
const INK = 150

/** What is dark but not the table the book lies on, in tiles: the pictures. The table goes on past the photo's edge. */
function tilesIn({ grey, letter }) {
  const size = letter * 2
  const [columns, rows] = [Math.floor(grey.width / size), Math.floor(grey.height / size)]
  const dark = new Uint8Array(columns * rows)
  // There is white between letters, and none on a thumb.
  const white = new Uint8Array(columns * rows)
  const clean = new Uint8Array(columns * rows)
  for (let r = 0; r < rows; r++)
    for (let c = 0; c < columns; c++) {
      let [sum, light, ink, n] = [0, 0, 0, 0]
      for (let y = Math.floor(r * size); y < (r + 1) * size; y += 2)
        for (let x = Math.floor(c * size); x < (c + 1) * size; x += 2, n++) {
          const v = grey.data[y * grey.width + x]
          sum += v
          if (v > WHITE) light++
          else if (v < INK) ink++
        }
      dark[r * columns + c] = sum / n < 185 ? 1 : 0
      white[r * columns + c] = light > n * 0.3 ? 1 : 0
      clean[r * columns + c] = ink < n * 0.02 ? 1 : 0
    }
  const open = []
  const visit = (c, r) => {
    if (c < 0 || r < 0 || c >= columns || r >= rows || dark[r * columns + c] !== 1) return
    dark[r * columns + c] = 2
    open.push([c, r])
  }
  for (let c = 0; c < columns; c++) visit(c, 0), visit(c, rows - 1)
  for (let r = 0; r < rows; r++) visit(0, r), visit(columns - 1, r)
  while (open.length) {
    const [c, r] = open.pop()
    visit(c + 1, r), visit(c - 1, r), visit(c, r + 1), visit(c, r - 1)
  }
  return { size, columns, rows, isPicture: (c, r) => dark[r * columns + c] === 1, isTable: (c, r) => dark[r * columns + c] === 2, isPaper: (c, r) => white[r * columns + c] === 1 || dark[r * columns + c] === 1, isClean: (c, r) => white[r * columns + c] === 1 && clean[r * columns + c] === 1 }
}

/** No more of a page than this is blank on one side of its text. */
const BLANK = 0.2

/** The four corners of a page around its lines, from the upper left one on, in the photo. */
function cornersOf(seen, group, tiles) {
  const { letter } = seen
  const bend = bendOf(group.lines, letter) ?? Object.assign(() => 0, { at: group.lines.map((l) => (l.left[1] + l.right[1]) / 2) })
  const flat = ([x, y]) => [x, flatAt(bend, x, y)]
  const left = sideOf(group.lines.map((l) => flat(l.left)), letter, -1)
  const right = sideOf(group.lines.map((l) => flat(l.right)), letter, 1)
  let top = Math.min(...bend.at) - letter * 1.9
  let bottom = Math.max(...bend.at) + letter * 0.7
  // A picture over or under the text is a part of the page, if there is only paper between them.
  const beyond = (from, step) => {
    let end = null
    for (let r = Math.floor(from / tiles.size) + step; r >= 0 && r < tiles.rows; r += step) {
      const v = (r + 0.5) * tiles.size
      const [c0, c1] = [left, right].map(([a, b]) => Math.max(0, Math.min(tiles.columns - 1, Math.floor((a + b * v) / tiles.size))))
      let [table, picture] = [0, 0]
      for (let c = c0; c <= c1; c++) {
        const y = Math.floor((v + bend((c + 0.5) * tiles.size, v)) / tiles.size)
        if (y < 0 || y >= tiles.rows || tiles.isTable(c, y)) table++
        else if (tiles.isPicture(c, y)) picture++
      }
      if (table > (c1 - c0 + 1) * 0.3) break
      if (picture > 1) end = (r + (step > 0 ? 1 : 0)) * tiles.size
    }
    return end
  }
  top = Math.min(top, beyond(top, -1) ?? top)
  bottom = Math.max(bottom, beyond(bottom, 1) ?? bottom)
  const room = [Math.min(letter * 2.2, group.before / 2), Math.min(letter * 2.2, group.after / 2)]
  top -= letter * 1.6
  bottom += letter * 1.6
  // From there on it goes as far as there is paper: up to the table, a thumb, or the fold.
  // Beside the text there is nothing, or it is the page beside this one; over and under it are a title and a number.
  const isOn = ([x, v], is) => {
    const [c, r] = [Math.floor(x / tiles.size), Math.floor((v + bend(x, v)) / tiles.size)]
    return c >= 0 && r >= 0 && c < tiles.columns && r < tiles.rows && is(c, r)
  }
  // `specks`: so many of the 24 points may be something else. Under the text there are none, for that is where thumbs are.
  // Beside it a speck is soon over: what is not is the next page, and it goes no further than to where that began. (Over
  // it, one corner is where the paper bends into the fold.)
  const grow = (from, most, is, specks, side) => {
    let out = from
    const since = Array(24).fill(null)
    for (let by = from; by <= most; by += tiles.size / 2) {
      const isOff = since.map((_, i) => !isOn(side(i / 23, by), is))
      if (isOff.filter(Boolean).length > specks) break
      isOff.forEach((off, i) => (since[i] = off ? (since[i] ?? by) : null))
      if (is === tiles.isClean && since.some((v) => v !== null && by - v > tiles.size)) break
      out = by
    }
    if (is !== tiles.isClean) return out
    return Math.max(from, Math.min(out, ...since.filter((v) => v !== null).map((v) => v - tiles.size / 2)))
  }
  const [wide, high] = [right[0] - left[0], bottom - top]
  const down = (k) => top + high * k
  room[0] = grow(room[0], Math.min(wide * BLANK, group.before / 2), tiles.isClean, 1, (k, by) => [left[0] + left[1] * down(k) - by, down(k)])
  room[1] = grow(room[1], Math.min(wide * BLANK, group.after / 2), tiles.isClean, 1, (k, by) => [right[0] + right[1] * down(k) + by, down(k)])
  const across = (k, v) => {
    const [a, b] = [left[0] + left[1] * v - room[0], right[0] + right[1] * v + room[1]]
    return [a + (b - a) * k, v]
  }
  const [over, under] = [grow(0, high * BLANK, tiles.isPaper, 3, (k, by) => across(k, top - by)), grow(0, high * BLANK, tiles.isPaper, 0, (k, by) => across(k, bottom + by))]
  top -= over
  bottom += under
  const at = ([a, b], v, by) => {
    const x = a + b * v + by
    return [x, v + bend(x, v)]
  }
  const corners = [at(left, top, -room[0]), at(right, top, room[1]), at(right, bottom, room[1]), at(left, bottom, -room[0])]
  // Its upper and its lower edge as the paper bends, from left to right.
  const edge = (v) => {
    const [from, to] = [left[0] + left[1] * v - room[0], right[0] + right[1] * v + room[1]]
    return Array.from({ length: EDGE }, (_, i) => from + ((to - from) * i) / (EDGE - 1)).map((x) => [x, v + bend(x, v)])
  }
  return { corners, outline: [...edge(top), ...edge(bottom).reverse()] }
}

/** So many points are given of an edge. */
export const EDGE = 9
/** The outline of a page with straight edges. */
export const straight = ([a, b, c, d]) => {
  const between = ([x0, y0], [x1, y1]) => Array.from({ length: EDGE }, (_, i) => [x0 + ((x1 - x0) * i) / (EDGE - 1), y0 + ((y1 - y0) * i) / (EDGE - 1)])
  return [...between(a, b), ...between(c, d)]
}
/** A point of a photo that was turned by `turn` degrees, where it was before. */
export const unturned = ([x, y], turn) => (turn === 90 ? [y, 1 - x] : turn === 180 ? [1 - x, 1 - y] : turn === 270 ? [1 - y, x] : [x, y])

/** A thing that stands out from what it lies on: a cover, or a page without text. Null if nothing does. */
function edgesIn(canvas) {
  const small = copyOf(canvas, 260)
  const { width, height } = small
  const { data } = small.getContext('2d').getImageData(0, 0, width, height)
  // What is at the edges of the photo is the table. It may have a few colours.
  const colours = []
  let count = 0
  const rim = Math.max(2, Math.round(Math.min(width, height) * 0.03))
  const apart = (i, [r, g, b]) => Math.hypot((data[i] - r) * 0.8, data[i + 1] - g, (data[i + 2] - b) * 0.6)
  for (let y = 0; y < height; y++)
    for (let x = 0; x < width; x++) {
      if (x >= rim && y >= rim && x < width - rim && y < height - rim) continue
      const i = (y * width + x) * 4
      count++
      const same = colours.find((c) => apart(i, c.mean) < 26)
      if (!same) colours.push({ mean: [data[i], data[i + 1], data[i + 2]], count: 1 })
      else {
        same.count++
        for (let k = 0; k < 3; k++) same.mean[k] += (data[i + k] - same.mean[k]) / same.count
      }
    }
  const table = colours.filter((c) => c.count > count * 0.02).map((c) => c.mean)
  const stands = new Uint8Array(width * height)
  for (let i = 0; i < stands.length; i++) stands[i] = table.every((c) => apart(i * 4, c) > 30) ? 1 : 0
  const { marks, labels } = marksOf(stands, width, height)
  const thing = marks.reduce((a, b) => (b.ink > (a?.ink ?? 0) ? b : a), null)
  if (!thing || areaOf(thing) < width * height * 0.12) return null
  const label = marks.indexOf(thing) + 1
  const corners = [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([dx, dy]) => {
    let [best, most] = [null, -Infinity]
    for (let y = thing.y0; y < thing.y1; y++)
      for (let x = thing.x0; x < thing.x1; x++) if (labels[y * width + x] === label && x * dx + y * dy > most) [best, most] = [[x + (dx > 0 ? 1 : 0), y + (dy > 0 ? 1 : 0)], x * dx + y * dy]
    return best
  })
  const area = Math.abs(corners.reduce((sum, [x, y], i) => sum + x * corners[(i + 1) % 4][1] - corners[(i + 1) % 4][0] * y, 0)) / 2
  // Its corners make a page only if it fills what is between them.
  if (area < areaOf(thing) * 0.7 || area < width * height * 0.1) return null
  return corners.map(([x, y]) => [x / width, y / height])
}

export const WHOLE = [[0, 0], [1, 0], [1, 1], [0, 1]]

/**
 * The pages in a photo, from left to right: [{ corners, turn, outline, isFound }]. A corner is [x, y], from 0 to 1 in the
 * photo as it is after `turn`: it is 90 or 270 when the book lies on its side in the photo, and `aside` says which one it
 * was before. A cover, or a photo without text, is one page. `outline` goes around the page as the paper bends, and
 * `isFound` is false when it is only the whole photo. `quick`: a little less exact, for where the camera is held now.
 */
export function pagesIn(canvas, { isCover = false, aside, quick = false } = {}) {
  if (!isCover) {
    const read = (turn) => {
      const seen = linesIn(copyOf(canvas, LOOK_AT, turn))
      // How the paper bends can be told from fewer letters.
      if (quick) for (const l of seen.lines) l.points = l.points.filter((_, i, all) => i % Math.ceil(all.length / 9) === 0 || i === all.length - 1)
      return { seen, turn, count: seen.lines.reduce((sum, l) => sum + l.points.length, 0) }
    }
    let best = read(0)
    const letters = best.seen.marks.filter((m) => m.y1 - m.y0 > best.seen.letter * 0.7 && m.y1 - m.y0 < best.seen.letter * 2.4).length
    if (best.seen.letter && letters > 40 && best.count < letters * 0.3) {
      let other = read(aside ?? 90)
      if (!aside && isOnHead(other.seen.lines, other.seen.letter)) other = read(270)
      if (other.count > best.count * 2) best = other
    }
    const { seen, turn } = best
    if (seen.lines.length > 2) {
      const tiles = tilesIn(seen)
      const inPhoto = ([x, y]) => [Math.max(0, Math.min(1, x / seen.width)), Math.max(0, Math.min(1, y / seen.height))]
      return groupsOf(seen.lines, seen.letter, seen.width).map((g) => {
        const { corners, outline } = cornersOf(seen, g, tiles)
        return { turn, corners: corners.map(inPhoto), outline: outline.map(inPhoto), isFound: true }
      })
    }
  }
  const corners = edgesIn(canvas)
  return [{ turn: 0, corners: corners ?? WHOLE, outline: straight(corners ?? WHOLE), isFound: !!corners }]
}

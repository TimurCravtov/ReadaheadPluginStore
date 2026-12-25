// Makes a flat page out of the part of a photo that is between four corners: seen from straight above, with straight
// lines, and white where the paper is.

import { canvasOf } from '../read/canvas.js'
import { bendOf, flatAt, linesIn } from './bend.js'
import { copyOf } from './find.js'
import { whiten } from './white.js'

/** Where each point of the flat page is, counted in squares of this many pixels: what is in between is close enough. */
const STEP = 16
/** Lines are looked for in a picture this high or wide. */
const LOOK_AT = 1600

/** From the corners of a square (0 to 1) to four points: gives back `at(u, v)`. */
export function squareTo([[x0, y0], [x1, y1], [x2, y2], [x3, y3]]) {
  const [dx1, dx2, dx3] = [x1 - x2, x3 - x2, x0 - x1 + x2 - x3]
  const [dy1, dy2, dy3] = [y1 - y2, y3 - y2, y0 - y1 + y2 - y3]
  const d = dx1 * dy2 - dx2 * dy1 || 1e-9
  const g = (dx3 * dy2 - dx2 * dy3) / d
  const h = (dx1 * dy3 - dx3 * dy1) / d
  return (u, v) => {
    const w = g * u + h * v + 1
    return [((x1 - x0 + g * x1) * u + (x3 - x0 + h * x3) * v + x0) / w, ((y1 - y0 + g * y1) * u + (y3 - y0 + h * y3) * v + y0) / w]
  }
}

/** Whether a point is between the corners, which go around clockwise. */
const isInside = (x, y, corners) => corners.every(([x0, y0], i) => {
  const [x1, y1] = corners[(i + 1) % 4]
  return (x1 - x0) * (y - y0) - (y1 - y0) * (x - x0) >= 0
})

/**
 * `photo` is a canvas, and `corners` are the four of the page in it, from 0 to 1. `isCover`: it has no lines to go by, and
 * its colours stay as they are. Gives back a canvas.
 */
export function flattened(photo, corners, { isCover = false } = {}) {
  const { width: W, height: H } = photo
  const points = corners.map(([x, y]) => [x * W, y * H])
  let bend = null
  if (!isCover) {
    const small = copyOf(photo, LOOK_AT)
    const by = W / small.width
    const { lines, letter } = linesIn(small)
    const own = corners.map(([x, y]) => [x * small.width, y * small.height])
    const found = bendOf(lines.filter((l) => isInside((l.x0 + l.x1) / 2, (l.y0 + l.y1) / 2, own)), letter)
    if (found) bend = (x, v) => found(x / by, v / by) * by
  }
  const from = squareTo(bend ? points.map(([x, y]) => [x, flatAt(bend, x, y)]) : points)
  const [a, b, c, d] = points
  const long = (p, q) => Math.hypot(p[0] - q[0], p[1] - q[1])
  const [width, height] = [Math.max(long(a, b), long(d, c)), Math.max(long(a, d), long(b, c))].map((v) => Math.max(8, Math.round(v)))

  // Where the corners of each square are in the photo.
  const [columns, rows] = [Math.ceil(width / STEP) + 1, Math.ceil(height / STEP) + 1]
  const places = new Float32Array(columns * rows * 2)
  for (let r = 0, i = 0; r < rows; r++)
    for (let c = 0; c < columns; c++) {
      const [x, v] = from((c * STEP) / width, (r * STEP) / height)
      places[i++] = x
      places[i++] = bend ? v + bend(x, v) : v
    }
  const source = photo.getContext('2d', { willReadFrequently: true }).getImageData(0, 0, W, H).data
  const out = canvasOf(width, height)
  const g = out.getContext('2d', { willReadFrequently: true })
  const pixels = g.createImageData(width, height)
  const to = pixels.data
  for (let y = 0, i = 0; y < height; y++) {
    const r = Math.floor(y / STEP)
    const fy = y / STEP - r
    for (let x = 0; x < width; x++, i += 4) {
      const c = (x / STEP) | 0
      const fx = x / STEP - c
      const [p, q] = [(r * columns + c) * 2, ((r + 1) * columns + c) * 2]
      const [w0, w1, w2, w3] = [(1 - fx) * (1 - fy), fx * (1 - fy), (1 - fx) * fy, fx * fy]
      const px = Math.max(0, Math.min(W - 1.001, places[p] * w0 + places[p + 2] * w1 + places[q] * w2 + places[q + 2] * w3))
      const py = Math.max(0, Math.min(H - 1.001, places[p + 1] * w0 + places[p + 3] * w1 + places[q + 1] * w2 + places[q + 3] * w3))
      const [x0, y0] = [px | 0, py | 0]
      const [sx, sy] = [px - x0, py - y0]
      const s = (y0 * W + x0) * 4
      const t = s + W * 4
      const [k0, k1, k2, k3] = [(1 - sx) * (1 - sy), sx * (1 - sy), (1 - sx) * sy, sx * sy]
      to[i] = source[s] * k0 + source[s + 4] * k1 + source[t] * k2 + source[t + 4] * k3
      to[i + 1] = source[s + 1] * k0 + source[s + 5] * k1 + source[t + 1] * k2 + source[t + 5] * k3
      to[i + 2] = source[s + 2] * k0 + source[s + 6] * k1 + source[t + 2] * k2 + source[t + 6] * k3
      to[i + 3] = 255
    }
  }
  if (!isCover) whiten(pixels)
  g.putImageData(pixels, 0, 0)
  return out
}

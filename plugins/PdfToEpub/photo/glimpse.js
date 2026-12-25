// A page as it will be, at once: cut out of what the camera saw when the reader pressed the button. The real one, from the
// photo, takes its place a moment later.

import { canvasOf } from '../read/canvas.js'
import { copyOf } from './find.js'
import { squareTo } from './flat.js'

const WIDE = 210

/** `picture` is an ImageBitmap, and `place` is { corners, turn } or null for all of it. Gives back a small canvas. */
export function glimpseOf(picture, place, isCover) {
  const seen = canvasOf(picture.width, picture.height)
  seen.getContext('2d', { willReadFrequently: true }).drawImage(picture, 0, 0)
  if (!place) return copyOf(seen, WIDE * 1.4)
  const photo = place.turn ? copyOf(seen, 1e9, place.turn) : seen
  const { width: W, height: H } = photo
  const points = place.corners.map(([x, y]) => [x * W, y * H])
  const long = (p, q) => Math.hypot(p[0] - q[0], p[1] - q[1])
  const [a, b, c, d] = points
  const shape = (long(a, d) + long(b, c)) / Math.max(1, long(a, b) + long(d, c))
  const [width, height] = [WIDE, Math.round(WIDE * Math.max(0.3, Math.min(3, shape)))]
  const from = photo.getContext('2d', { willReadFrequently: true }).getImageData(0, 0, W, H).data
  const at = squareTo(points)
  const out = canvasOf(width, height)
  const g = out.getContext('2d')
  const pixels = g.createImageData(width, height)
  const to = pixels.data
  const counts = new Uint32Array(256)
  // Four points of the photo to each of its own: letters stay letters.
  const near = [0.25, 0.75]
  for (let y = 0, i = 0; y < height; y++)
    for (let x = 0; x < width; x++, i += 4) {
      let [red, green, blue] = [0, 0, 0]
      for (const dy of near)
        for (const dx of near) {
          const [px, py] = at((x + dx) / width, (y + dy) / height)
          const s = (Math.max(0, Math.min(H - 1, py | 0)) * W + Math.max(0, Math.min(W - 1, px | 0))) * 4
          red += from[s]
          green += from[s + 1]
          blue += from[s + 2]
        }
      to[i] = red / 4
      to[i + 1] = green / 4
      to[i + 2] = blue / 4
      to[i + 3] = 255
      counts[to[i + 1]]++
    }
  if (!isCover) {
    // Most of a page is paper, and paper is white.
    let paper = 255
    for (let seen = 0; paper > 60 && (seen += counts[paper]) < width * height * 0.3; ) paper--
    const by = 262 / paper
    for (let i = 0; i < to.length; i += 4) {
      const grey = (to[i] + to[i + 1] * 2 + to[i + 2]) / 4
      const v = Math.min(255, 255 * ((Math.min(255, grey * by) / 255) ** 1.25))
      to[i] = to[i + 1] = to[i + 2] = v
    }
  }
  g.putImageData(pixels, 0, 0)
  return out
}

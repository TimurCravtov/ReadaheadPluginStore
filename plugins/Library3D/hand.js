// A hand: its shape, its bones, and how it holds a book. A right hand, with its fingers up (+y), its palm to the reader (+z)
// and its thumb at the right (+x). The left one is its mirror image. In metres, from the wrist.
import { egg, limb, melt, sculpt } from './clay.js'
import { add, cross, lerp, rotate, unit } from './math.js'

/** From the little finger's neighbour to the thumb: where it begins, which way it goes, its three parts and how thick they are. */
const FINGERS = [
  { root: [0.027, 0.092, 0], way: [0.07, 1, 0], parts: [0.04, 0.025, 0.02], thick: [0.0096, 0.0087, 0.008, 0.0068] },
  { root: [0.0085, 0.096, -0.001], way: [0.01, 1, 0], parts: [0.045, 0.029, 0.021], thick: [0.0098, 0.0089, 0.0081, 0.007] },
  { root: [-0.0105, 0.092, 0], way: [-0.05, 1, 0], parts: [0.041, 0.027, 0.021], thick: [0.0093, 0.0084, 0.0077, 0.0066] },
  { root: [-0.028, 0.082, 0.001], way: [-0.13, 1, 0], parts: [0.032, 0.02, 0.018], thick: [0.0083, 0.0075, 0.0068, 0.0058] },
  { root: [0.02, 0.018, 0.005], way: [0.74, 0.64, 0.2], parts: [0.045, 0.034, 0.026], thick: [0.0142, 0.0116, 0.0104, 0.0082] },
].map((f) => ({ ...f, way: unit(f.way) }))
const THUMB = 4
/** The palm, then three for each finger. */
export const BONES = 16

/** Where the joints of a finger are, when its parts go these ways. */
function joints({ root, parts }, ways) {
  const all = [root]
  parts.forEach((long, i) => all.push(add(all[i], ways[i].map((v) => v * long))))
  return all
}
const RESTING = FINGERS.map((f) => joints(f, [f.way, f.way, f.way]))

function palm(p) {
  let d = limb(p, [-0.013, -0.045, 0], [0.013, -0.045, 0], 0.0175)
  d = melt(d, limb(p, [-0.012, -0.005, 0], [0.013, -0.005, 0], 0.0165), 0.03)
  for (const [x, f] of [[0.015, 0], [0.005, 1], [-0.006, 2], [-0.016, 3]]) d = melt(d, limb(p, [x, 0.005, 0], FINGERS[f].root, 0.0145, 0.0108), 0.012)
  // The heels of the hand, under the thumb and under the little finger.
  d = melt(d, egg(p, [0.021, 0.034, 0.008], [0.016, 0.03, 0.013]), 0.014)
  return melt(d, egg(p, [-0.023, 0.036, 0.006], [0.012, 0.032, 0.012]), 0.014)
}
const finger = (p, f) => {
  const [at, { thick }] = [RESTING[f], FINGERS[f]]
  return [0, 1, 2].reduce((d, i) => melt(d, limb(p, at[i], at[i + 1], thick[i], thick[i + 1]), 0.003), 1)
}

/** Corners of [place, normal, two bones, the weight of the first, what it is (0 skin, 1 a nail, 2 wool), u, v]. */
export function handMesh() {
  const far = (p) => {
    let d = palm(p)
    let fingers = 1
    for (let f = 0; f < 5; f++) fingers = melt(fingers, finger(p, f), 0.0012)
    return melt(d, fingers, 0.009)
  }
  const out = []
  const known = new Map()
  for (const c of sculpt(far, [-0.062, -0.075, -0.03], [0.1, 0.202, 0.038], 0.0033)) {
    // Six triangles share a corner.
    if (known.has(c)) {
      out.push(...known.get(c))
      continue
    }
    const p = c.slice(0, 3)
    // The bone it is nearest to, and the one next to that on the same finger.
    const inPalm = palm(p)
    let best = { bone: 0, d: inPalm, f: -1, i: 0 }
    for (let f = 0; f < 5; f++)
      for (let i = 0; i < 3; i++) {
        const d = limb(p, RESTING[f][i], RESTING[f][i + 1], FINGERS[f].thick[i], FINGERS[f].thick[i + 1])
        if (d < best.d) best = { bone: 1 + f * 3 + i, d, f, i }
      }
    let [other, weight, nail] = [best.bone, 1, 0]
    if (best.f >= 0) {
      const { f, i } = best
      const along = FINGERS[f].way.reduce((sum, v, n) => sum + v * (p[n] - RESTING[f][i][n]), 0) / FINGERS[f].parts[i]
      const bend = f === THUMB && !i ? 0.7 : 0.3
      if (along < bend) [other, weight] = [i ? best.bone - 1 : 0, 0.5 + (0.5 * Math.max(along, -bend)) / bend]
      else if (along > 1 - 0.3 && i < 2) [other, weight] = [best.bone + 1, 0.5 + (0.5 * (1 - along)) / 0.3]
      const outside = f === THUMB ? 1 : -1
      if (i === 2 && along > 0.32 && along < 1.18 && c[5] * outside > 0.6) nail = 1
    }
    known.set(c, [...c, best.bone, other, Math.min(1, Math.max(0, weight)), nail, 0, 0])
    out.push(...known.get(c))
  }
  // The sleeve of a jumper: a folded cuff, then wider towards the elbow.
  const outline = [[0.024, -0.034], [0.031, -0.031], [0.0345, -0.037], [0.0355, -0.055], [0.036, -0.082], [0.033, -0.088], [0.036, -0.095], [0.041, -0.14], [0.045, -0.22], [0.05, -0.36], [0.054, -0.52], [0.057, -0.72]]
  const steps = 40
  let run = 0
  for (let i = 0; i < outline.length - 1; i++) {
    const [[r0, y0], [r1, y1]] = [outline[i], outline[i + 1]]
    const long = Math.hypot(r1 - r0, y1 - y0)
    for (let k = 0; k < steps; k++) {
      const at = (r, y, n, v) => {
        const a = (n / steps) * Math.PI * 2
        const [s, c] = [Math.sin(a), Math.cos(a)]
        const normal = unit([(c * (y0 - y1)) / long, (r1 - r0) / long, (s * (y0 - y1)) / long / 0.8])
        return [c * r * 1.08, y, s * r * 0.86, ...normal, 0, 0, 1, 2, (n / steps) * 0.24, v]
      }
      const [a, b, c, d] = [at(r0, y0, k, run), at(r0, y0, k + 1, run), at(r1, y1, k + 1, run + long), at(r1, y1, k, run + long)]
      out.push(...a, ...b, ...c, ...a, ...c, ...d)
    }
    run += long
  }
  return { data: new Float32Array(out), size: 12 }
}

// ---- How it is held: for each finger, the ways its three parts go

const bent = (out, first, second, third) => [first, first + second, first + second + third].map((a) => unit([out * Math.cos(a), Math.cos(a), Math.sin(a)]))
const POSES = {
  /** Around the edge of a book: the fingers flat behind it. The thumb goes where the cover is (`thumbTo`). */
  hold: [bent(0.1, 0.02, 0.1, 0.08), bent(0.02, 0.04, 0.1, 0.1), bent(-0.05, 0.05, 0.13, 0.12), bent(-0.14, 0.08, 0.16, 0.14), null],
  /** Reaching for something. */
  reach: [bent(0.08, 0.1, 0.12, 0.1), bent(0.02, 0.28, 0.3, 0.2), bent(-0.04, 0.42, 0.42, 0.3), bent(-0.12, 0.55, 0.5, 0.35), [unit([0.55, 0.75, 0.36]), unit([0.2, 0.9, 0.42]), unit([0.05, 0.95, 0.3])]],
}

/** The thumb's parts, so that its tip comes to `target`. */
function thumbTo(target) {
  const f = FINGERS[THUMB]
  let at = joints(f, [unit([0.62, 0.52, 0.62]), unit([0.12, 0.8, 0.6]), unit([-0.15, 0.98, 0.05])])
  const long = (a, b, l) => add(a, unit(b.map((v, i) => v - a[i])).map((v) => v * l))
  for (let i = 0; i < 8; i++) {
    at[3] = target
    for (const n of [2, 1]) at[n] = long(at[n + 1], at[n], f.parts[n])
    for (const n of [1, 2, 3]) at[n] = long(at[n - 1], at[n], f.parts[n - 1])
  }
  return [0, 1, 2].map((i) => unit(at[i + 1].map((v, n) => v - at[i][n])))
}

/**
 * The bones, as matrices for the shader. `hold`: from 0, reaching, to 1, holding. `thick`: how thick what it holds is, and
 * `lift`: how far the thumb is off it.
 */
export function bonesOf(hold, thick, lift) {
  const out = new Float32Array(BONES * 16)
  out.set([1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1])
  const thumb = thumbTo([0.02 + lift * 0.4, 0.093, 0.0145 + thick + 0.0085 + lift])
  FINGERS.forEach((f, n) => {
    const held = POSES.hold[n] ?? thumb
    const ways = held.map((way, i) => unit(lerp(POSES.reach[n][i], way, hold)))
    const at = joints(f, ways)
    ways.forEach((way, i) => {
      const [x, y, z] = [[1, 0, 0], [0, 1, 0], [0, 0, 1]].map((axis) => swung(f.way, way, axis))
      const from = RESTING[n][i]
      const moved = at[i].map((v, c) => v - (x[c] * from[0] + y[c] * from[1] + z[c] * from[2]))
      out.set([...x, 0, ...y, 0, ...z, 0, ...moved, 1], (1 + n * 3 + i) * 16)
    })
  })
  return out
}
/** `v`, after the shortest turn that brings `a` to `b`. */
function swung(a, b, v) {
  const axis = cross(a, b)
  const w = 1 + a[0] * b[0] + a[1] * b[1] + a[2] * b[2]
  return rotate(unit([...axis, Math.max(w, 1e-5)]), v)
}

// What each sound is like: a few bell curves for every one, learned from the recording itself.
import { ANY, OTHER, PAUSE } from './letters.js'
import { WIDE } from './features.js'

/** Bell curves for a sound, at most, and the frames each needs to be worth having. */
const CURVES = 4
const ENOUGH = 60
const FLOOR = 0.08

/** What sound in general is worth, each frame, beside the letters: between a text that is right
 * and one that is wrong (learn.js), and little as long as the letters are not known. */
const OTHER_AT_FIRST = -0.9

/** `curves`: for every kind a list of { weight, mean, spread (squared) }, or null where there is none yet. */
export function modelOf(names, curves, other = OTHER_AT_FIRST) {
  const known = new Map(names.map((name, i) => [name, i + 3]))
  const kinds = names.length + 3
  const flat = []
  for (let k = 0; k < kinds; k++) {
    const own = curves[k] ?? curves[ANY]
    flat.push({
      n: own.length,
      means: Float32Array.from(own.flatMap((c) => [...c.mean])),
      halves: Float32Array.from(own.flatMap((c) => [...c.spread].map((v) => 0.5 / v))),
      base: Float32Array.from(own, (c) => Math.log(c.weight) - 0.5 * c.spread.reduce((sum, v) => sum + Math.log(2 * Math.PI * v), 0)),
    })
  }
  return {
    names,
    known,
    kinds,
    curves,
    other,
    /** How well frame `t` fits each kind, in `out`. */
    hear(frames, t, out) {
      const at = t * WIDE
      for (let k = 0; k < kinds; k++) {
        const { n, means, halves, base } = flat[k]
        let best = -1e30
        for (let c = 0, i = 0; c < n; c++) {
          let sum = base[c]
          for (let d = 0; d < WIDE; d++, i++) {
            const x = frames[at + d] - means[i]
            sum -= x * x * halves[i]
          }
          if (sum > best) best = sum
        }
        out[k] = best
      }
      // What is not in the text can be anything.
      out[OTHER] = Math.max(out[ANY], out[PAUSE])
    },
  }
}

/** The bell curves that fit `rows`, the numbers of the frames of one sound one after another. */
export function curvesFor(rows, most = CURVES) {
  const n = rows.length / WIDE
  const wanted = Math.max(1, Math.min(most, Math.floor(n / ENOUGH)))
  let curves = [{ weight: 1, ...spreadOf(rows, null, 0) }]
  while (curves.length < wanted) {
    // The widest is split in two along its spread, and all of them settle again.
    const at = curves.reduce((best, c, i) => (c.weight > curves[best].weight ? i : best), 0)
    const { weight, mean, spread } = curves[at]
    const moved = (sign) => ({ weight: weight / 2, spread, mean: mean.map((m, d) => m + sign * 0.3 * Math.sqrt(spread[d])) })
    curves.splice(at, 1, moved(1), moved(-1))
    for (let round = 0; round < 4; round++) {
      const owner = new Uint8Array(n)
      for (let i = 0; i < n; i++) {
        let best = -1e30
        curves.forEach((c, k) => {
          let sum = Math.log(c.weight)
          for (let d = 0; d < WIDE; d++) sum -= (rows[i * WIDE + d] - c.mean[d]) ** 2 / (2 * c.spread[d]) + 0.5 * Math.log(c.spread[d])
          if (sum > best) {
            best = sum
            owner[i] = k
          }
        })
      }
      curves = curves.map((c, k) => ({ ...spreadOf(rows, owner, k) })).filter((c) => c.count > 8).map((c) => ({ ...c, weight: c.count / n }))
    }
  }
  return curves
}
function spreadOf(rows, owner, k) {
  const mean = new Array(WIDE).fill(0)
  const spread = new Array(WIDE).fill(0)
  let count = 0
  for (let i = 0; i < rows.length / WIDE; i++) {
    if (owner && owner[i] !== k) continue
    count++
    for (let d = 0; d < WIDE; d++) {
      const x = rows[i * WIDE + d]
      mean[d] += x
      spread[d] += x * x
    }
  }
  for (let d = 0; d < WIDE; d++) {
    mean[d] /= Math.max(1, count)
    spread[d] = Math.max(FLOOR, spread[d] / Math.max(1, count) - mean[d] ** 2)
  }
  return { mean, spread, count }
}

/** A first idea, from what letters have in common: hissing ones, loud ones, and the rest. */
export function firstModel(names, frames) {
  const n = frames.length / WIDE
  const of = { quiet: [], hiss: [], loud: [], soft: [] }
  for (let i = 0; i < n; i++) {
    const [energy, tilt] = [frames[i * WIDE], frames[i * WIDE + 1]]
    const kind = energy < -0.9 ? 'quiet' : tilt < -0.7 ? 'hiss' : energy > 0.35 ? 'loud' : 'soft'
    if (of[kind].length < 20000 * WIDE) for (let d = 0; d < WIDE; d++) of[kind].push(frames[i * WIDE + d])
  }
  const [quiet, hiss, loud, soft] = ['quiet', 'hiss', 'loud', 'soft'].map((k) => curvesFor(of[k], 1))
  const all = curvesFor([...of.hiss, ...of.loud, ...of.soft], 1)
  const curves = [quiet, all, all, ...names.map((name) => (/^(s|z|x|c|sh|ch|ж|ш|щ|ч|ц|с|з)$/.test(name) ? hiss : /^[aeiouyаеиоуыэюяαειουω]$/.test(name) ? loud : soft))]
  return modelOf(names, curves)
}

// Goes through the sound with the row of letters beside it, and finds when each sentence is said.
import { ANY, OTHER, PAUSE } from './letters.js'

const NEVER = -1e30
/** What it costs to stay with a sound, to go on, and to leave one out (a letter that is not said). */
export const STAY = -0.35
export const GO = -1.25
const MUTE = -5
/** How much the sound counts against those. */
export const WEIGHT = 0.35

/** What it costs to come to each state from two and from three before it, going over what is not heard. */
function costsOf(kinds) {
  const quiet = (s) => kinds[s] === PAUSE || kinds[s] === OTHER
  const cost = new Float32Array(kinds.length * 3).fill(NEVER)
  for (let s = 0; s < kinds.length; s++) {
    if (s > 0) cost[s * 3] = GO
    if (s > 1) cost[s * 3 + 1] = quiet(s - 1) ? GO : quiet(s) ? NEVER : GO + MUTE
    if (s > 2 && quiet(s - 1)) cost[s * 3 + 2] = quiet(s - 2) ? GO : GO + MUTE
  }
  return cost
}

/** Which state every frame from `t0` to `t1` is in, when states `s0` to `s1` are all of it. null if they do not fit. */
export function trace(model, frames, row, t0, t1, s0, s1) {
  const { kinds } = row
  const cost = (row.costs ??= costsOf(kinds))
  const [n, m] = [t1 - t0, s1 - s0]
  let now = new Float32Array(m).fill(NEVER)
  let next = new Float32Array(m)
  const came = new Uint8Array(n * m)
  const heard = new Float32Array(model.kinds)
  for (let t = 0; t < n; t++) {
    model.hear(frames, t0 + t, heard)
    for (let s = 0; s < m; s++) {
      let best = t ? now[s] + STAY : s < 2 ? 0 : NEVER
      let from = 0
      const at = (s0 + s) * 3
      for (let b = 1; b <= 3 && b <= s; b++) {
        const v = now[s - b] + cost[at + b - 1]
        if (v > best) {
          best = v
          from = b
        }
      }
      next[s] = best + WEIGHT * heard[kinds[s0 + s]]
      came[t * m + s] = from
    }
    ;[now, next] = [next, now]
  }
  let s = m - 1
  if (m > 1 && now[m - 2] > now[s]) s = m - 2
  if (now[s] < NEVER / 2) return null
  const states = new Int32Array(n)
  const score = now[s]
  for (let t = n - 1; t >= 0; t--) {
    states[t] = s0 + s
    s -= came[t * m + s]
  }
  return { states, score: score / n }
}

/** How many states ahead it looks for where the voice goes on, when it leaves sentences out. */
const AHEAD = 4000
/** What is so much worse than the best is given up. */
const BEAM = 75

/**
 * When each sentence is said, from frame `t0` to `t1`: { starts }, in frames, -1 for those that are not. It begins with one
 * of the sentences `from`, and comes no further than the one before `until`; `whole`: it is said up to there. `skips`: what
 * it costs to go over sentences, 0 for never. `onProgress` gets the frame it is at, and stops it by giving true.
 */
export function follow(model, frames, row, { t0 = 0, t1, from = [0], until = row.first.length, beam = BEAM, skips = 0, whole = false, onProgress }) {
  const { kinds, first, last, of, blocks } = row
  const cost = (row.costs ??= costsOf(kinds))
  const end = until < first.length ? first[until] : kinds.length
  const now = new Float32Array(kinds.length + 1).fill(NEVER)
  /** The last entry of each: where its sentence began, and what came before. */
  const entry = new Int32Array(kinds.length + 1).fill(-1)
  let entries = { at: new Int32Array(1 << 16), sentence: new Int32Array(1 << 16), before: new Int32Array(1 << 16) }
  let count = 0
  const enter = (t, sentence, before) => {
    if (count === entries.at.length) for (const k in entries) {
      const larger = new Int32Array(count * 2)
      larger.set(entries[k])
      entries[k] = larger
    }
    entries.at[count] = t
    entries.sentence[count] = sentence
    entries.before[count] = before
    return count++
  }
  const heard = new Float32Array(model.kinds)
  const starters = new Set(from)
  // Before the first sentence and after the last there may be anything: where it came from is remembered apart.
  let [outside, outsideEntry, isBefore] = [0, -1, true]
  let [lo, hi] = [end, 0]
  for (const i of starters) {
    lo = Math.min(lo, first[i])
    hi = Math.max(hi, first[i])
  }
  let best = 0
  let cells = 0
  let span = 0
  for (let t = t0; t < t1; t++) {
    model.hear(frames, t, heard)
    span += hi - lo
    const top = Math.min(end - 1, hi + 3)
    const floor = best - beam
    let newBest = NEVER
    let [newLo, newHi] = [end, 0]
    // The best of the sentences that have ended so far, for going over the next ones.
    let ended = NEVER
    let endedEntry = -1
    const jumps = []
    const reach = Math.min(end - 1, hi + 3)
    // A few times a second is enough: it is in a pause.
    if (skips && !(t % 4) && heard[PAUSE] > heard[ANY]) for (let i = of[lo] < 0 ? 0 : of[lo]; i < until && first[i] <= Math.min(end - 1, hi + AHEAD); i++) {
      if (blocks[i] && ended + skips > floor) jumps.push(i, ended + skips, endedEntry)
      if (i >= from[0] && last[i] <= reach) {
        const e = last[i]
        const [v, at] = now[e] > now[e - 1] ? [now[e], entry[e]] : [now[e - 1], entry[e - 1]]
        if (v > ended) [ended, endedEntry] = [v, at]
      }
    }
    for (let s = top; s >= lo; s--) {
      const at = s * 3
      let value = now[s] + STAY
      let came = s
      let v = s > lo ? now[s - 1] + GO : NEVER
      if (v > value) [value, came] = [v, s - 1]
      v = s > lo + 1 ? now[s - 2] + cost[at + 1] : NEVER
      if (v > value) [value, came] = [v, s - 2]
      v = s > lo + 2 ? now[s - 3] + cost[at + 2] : NEVER
      if (v > value) [value, came] = [v, s - 3]
      if (value < floor) {
        now[s] = NEVER
        continue
      }
      cells++
      let of1 = of[came] === of[s] ? entry[came] : ~came
      // A new sentence began: the entry is made only for one that is kept.
      if (of1 < -1) of1 = of[s] < 0 ? -1 : kinds[s] === OTHER ? entry[s - (s - ~of1)] : enter(t, of[s], entry[~of1])
      value += WEIGHT * heard[kinds[s]] + (kinds[s] === OTHER ? model.other - STAY : 0)
      now[s] = value
      entry[s] = of1
      if (value > newBest) newBest = value
      if (s < newLo) newLo = s
      if (s > newHi) newHi = s
    }
    const jump = (i, value, before) => {
      const s = first[i]
      const v = value + WEIGHT * heard[kinds[s]]
      if (v < floor || v <= now[s]) return
      now[s] = v
      entry[s] = enter(t, i, before)
      if (v > newBest) newBest = v
      if (s < newLo) newLo = s
      if (s > newHi) newHi = s
    }
    for (let j = 0; j < jumps.length; j += 3) jump(jumps[j], jumps[j + 1], jumps[j + 2])
    if (isBefore && outside > floor) for (const i of starters) jump(i, outside + GO, -1)
    outside += model.other + WEIGHT * heard[OTHER]
    if (outside > newBest) newBest = outside
    best = newBest
    if (newLo <= newHi) [lo, hi] = [newLo, newHi]
    if (onProgress && !((t - t0) % 1000) && onProgress(t)) return null
  }
  // The end: the best of the sentences that have been said to their end, or the best of all if the sound is cut.
  let [s, value] = [-1, NEVER]
  for (let i = lo; i <= hi; i++) if (now[i] > value) [s, value] = [i, now[i]]
  if (whole && Math.max(now[end - 1], now[end - 2]) > NEVER / 2) s = now[end - 1] > now[end - 2] ? end - 1 : end - 2
  const starts = new Int32Array(until).fill(-1)
  for (let e = s < 0 ? -1 : entry[s]; e >= 0; e = entries.before[e]) starts[entries.sentence[e]] = entries.at[e]
  return { starts, until: t1, score: (value - 0) / (t1 - t0), last: s < 0 ? -1 : of[s], count, cells: cells / (t1 - t0), span: span / (t1 - t0) }
}

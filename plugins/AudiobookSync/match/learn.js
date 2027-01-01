// Learns the voice: which sentence is where tells what each letter sounds like, and that tells better where each is.
import { FPS, WIDE } from './features.js'
import { WEIGHT, follow, trace } from './follow.js'
import { ANY, OTHER, PAUSE, rowOf, soundsOf } from './letters.js'
import { curvesFor, firstModel, modelOf } from './model.js'

/** A letter has to be heard so often to have a sound of its own, and is not listened to for longer than needed. */
const OFTEN = 15
const MOST = 6000
/** A sentence longer than this is one that something else was taken into. */
const LONGEST = 50 * FPS

/** The sounds in the text, the most frequent first. */
export function namesIn(sentences) {
  const counts = new Map()
  for (const { text } of sentences) for (const word of soundsOf(text)) for (const sound of word) counts.set(sound, (counts.get(sound) ?? 0) + 1)
  counts.delete('#')
  return [...counts].filter(([, n]) => n >= OFTEN).sort((a, b) => b[1] - a[1]).slice(0, 120).map(([name]) => name)
}

/** The sentences that were found, each with its frames: [sentence, from, to]. */
export const spansOf = ({ starts, until }) => {
  const said = []
  starts.forEach((t, i) => t >= 0 && said.push(i))
  return said.map((i, k) => [i, starts[i], k + 1 < said.length ? starts[said[k + 1]] : until]).filter(([, a, b]) => b - a > 4 && b - a < LONGEST)
}

/** What was heard of each sound where `found` says, and a model made of it. `parts`: [{ frames, row, found }]. */
export function learn(model, parts, most) {
  const rows = Array.from({ length: model.kinds }, () => [])
  const spans = parts.flatMap((part) => spansOf(part.found).map((span) => [part, span]))
  const step = Math.max(1, Math.floor(spans.length / 700))
  for (let n = 0; n < spans.length; n += step) {
    const [{ frames, row }, [i, from, to]] = spans[n]
    const path = trace(model, frames, row, from, to, row.first[i], row.last[i] + 1)
    path?.states.forEach((s, j) => {
      const into = rows[row.kinds[s]]
      const at = (from + j) * WIDE
      if (into.length < MOST * WIDE) for (let d = 0; d < WIDE; d++) into.push(frames[at + d])
    })
  }
  const all = []
  rows.slice(ANY).forEach((own) => {
    for (let i = 0; i < own.length; i += WIDE * 6) for (let d = 0; d < WIDE; d++) all.push(own[i + d])
  })
  const any = all.length ? curvesFor(all, 4) : model.curves[ANY]
  return modelOf(model.names, rows.map((own, k) => (k === OTHER || k === ANY || own.length < 30 * WIDE ? (k === PAUSE ? model.curves[k] : any) : curvesFor(own, most))))
}

const middle = (list) => list.sort((a, b) => a - b)[list.length >> 1]
/** How much better than sound in general the text fits where it was found, and another text there: { right, wrong }, each frame. */
export function fitOf(model, parts, most = 60) {
  const heard = new Float32Array(model.kinds)
  const spans = parts.flatMap((part) => spansOf(part.found).filter(([, a, b]) => b - a > 60 && b - a < 1200).map((span) => [part, span]))
  const step = Math.max(1, Math.floor(spans.length / most))
  const [right, wrong] = [[], []]
  for (let n = 0; n < spans.length; n += step) {
    const [{ frames, row }, [i, from, to]] = spans[n]
    let any = 0
    for (let t = from; t < to; t++) {
      model.hear(frames, t, heard)
      any += heard[OTHER]
    }
    const size = (q) => row.last[q] - row.first[q]
    const of = (q) => {
      const path = trace(model, frames, row, from, to, row.first[q], row.last[q] + 1)
      return path && path.score - (WEIGHT * any) / (to - from)
    }
    const other = row.first.findIndex((_, q) => Math.abs(q - i) > 2 && Math.abs(size(q) - size(i)) < 0.1 * size(i))
    const [a, b] = [of(i), other < 0 ? null : of(other)]
    if (a != null) right.push(a)
    if (b != null) wrong.push(b)
  }
  return { right: middle(right) ?? 0, wrong: middle(wrong) ?? 0 }
}

/** How far apart those are once the letters are known. */
export const CLEAR = 0.4

/** A model that knows where to draw the line between what is in the text and what is not. */
export function judged(model, parts) {
  const { right, wrong } = fitOf(model, parts)
  return Object.assign(right - wrong > CLEAR ? modelOf(model.names, model.curves, (right + wrong) / 2) : modelOf(model.names, model.curves), { right, wrong })
}

/** Learn a voice from nothing but the sound and its text: `parts` are [{ frames, sentences }]. */
export function learnFromNothing(parts, rounds = [1, 1, 2, 4, 4]) {
  let model = firstModel(namesIn(parts.flatMap((p) => p.sentences)), parts[0].frames)
  for (const curves of rounds) {
    const heard = parts.map(({ frames, sentences }) => {
      const row = rowOf(sentences, model.known)
      return { frames, row, found: follow(model, frames, row, { t1: frames.length / WIDE, beam: 250 }) }
    })
    model = judged(learn(model, heard, curves), heard)
  }
  return model
}

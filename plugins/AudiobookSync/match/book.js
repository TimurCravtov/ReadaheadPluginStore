// Matches a recording with its book. Short samples of each file are listened to (../hear), which says where in the book they
// are. Between two such places it is known what is said, so there the voice is learned; and then each sentence is found.
import { FPS, RATE, WIDE, listener } from './features.js'
import { GO, STAY, WEIGHT, follow, trace } from './follow.js'
import { learn, judged, learnFromNothing, spansOf } from './learn.js'
import { OTHER, rowOf } from './letters.js'
import { placesIn } from './places.js'
import { Stopped } from './stopped.js'

/** Seconds of a sample; where the first is looked for, and the last from the end; and how far apart they are in between. */
const SAMPLE = 14
const FIRST = [40, 12, 75, 120, 180, 260, 400, 600]
const LAST = [45, 90, 150, 240, 400]
const APART = 420
/** Seconds of speech the voice is learned from. */
const LESSON = 540
/** Seconds without a sentence that is surely said, after which it is lost and listens again; and how often it does, within another. */
const LOST = 50
const AGAIN = 3
/** Letters a second, at most: how far back the beginning of a file can be from its first known place. */
const FASTEST = 26
const SKIPS = -60
/** Seconds of sound that are looked at together, at least. */
const LEAST = 150
/** Letters in a sentence that is too short to be sure of by itself. */
const SHORT = 24

/**
 * `sentences`: of the whole book, [{ text, block, opens }]. `files`: [{ seconds }]. `soundOf(file, from, seconds)` gives a
 * piece of the sound at RATE, and `hear(sound)` the words in it, [{ text, start, end }]. `tell(part, step)`: how far it is,
 * from 0 to 1. Gives back { found, files }: for each sentence { file, from, to } in seconds, or null, and for each file
 * whether it has to do with the book.
 */
export async function matchBook({ sentences, files, soundOf, hear, tell, stopped }) {
  const find = placesIn(sentences)
  const check = () => {
    if (stopped?.()) throw new Stopped()
  }
  const total = files.reduce((sum, f) => sum + f.seconds, 0)
  const places = files.map(() => [])
  let done = 0

  // ---- Where the files are in the book
  async function sample(file, at) {
    check()
    const { seconds } = files[file]
    const from = Math.max(0, Math.min(at, seconds - SAMPLE))
    const place = find(await hear(await soundOf(file, from, Math.min(SAMPLE, seconds - from))))
    if (place) for (const s of place.starts) s.seconds += from
    return place && { ...place, firstAt: place.firstAt + from, lastAt: place.lastAt + from }
  }
  const samples = files.reduce((sum, f) => sum + 2 + Math.floor(f.seconds / APART), 0)
  const step = () => tell?.((0.3 * ++done) / samples, 'places')
  for (let f = 0; f < files.length; f++) {
    const { seconds } = files[f]
    const tried = []
    const look = async (wanted) => {
      for (const at of wanted) {
        if (at < 0 || at > Math.max(0, seconds - SAMPLE / 2) || tried.some((t) => Math.abs(t - at) < SAMPLE / 2)) continue
        tried.push(at)
        const place = await sample(f, at)
        if (place) places[f].push(place)
        // One in which a sentence begins says more than one from the middle of a long one.
        if (place?.starts.length) return
      }
    }
    await look(seconds < 50 ? [0, seconds / 2] : FIRST.filter((at) => at < seconds * 0.6))
    step()
    for (let at = APART; at < seconds - APART / 2; at += APART) {
      await look([at, at + 40, at + 100])
      step()
    }
    if (places[f].length) await look(LAST.map((back) => seconds - back).filter((at) => at > seconds * 0.5))
    step()
    places[f].sort((a, b) => a.firstAt - b.firstAt)
  }
  inOrder(places)
  if (!places.some((p) => p.length)) return null

  // ---- The voice
  /** What is between two places: known sentences, and when the first and the one after the last begin. */
  const stretches = places.flatMap((own, file) => {
    const marks = own.map((p) => p.starts[0]).filter(Boolean)
    return marks.slice(1).map((b, i) => ({ file, a: marks[i], b })).filter(({ a, b }) => b.seconds - a.seconds > 60 && b.sentence > a.sentence)
  })
  const framesOf = async (file, from, to) => {
    const ear = listener()
    const PIECE = 120
    for (let at = from; at < to; at += PIECE) {
      check()
      ear.add(await soundOf(file, at, Math.min(PIECE, to - at)))
    }
    return ear.end()
  }
  /** A stretch with one letter for about every 1/14 of a second: one much slower or faster has something else in it. */
  const paceOf = ({ a, b }) => {
    let letters = 0
    for (let i = a.sentence; i < b.sentence; i++) letters += sentences[i].text.length
    return letters / (b.seconds - a.seconds)
  }
  const usual = stretches.map(paceOf).sort((x, y) => x - y)[stretches.length >> 1]
  const lessons = []
  let learned = 0
  for (const stretch of [...stretches].sort((x, y) => Math.abs(Math.log(paceOf(x) / usual)) - Math.abs(Math.log(paceOf(y) / usual)))) {
    if (learned >= LESSON || lessons.length > 3) break
    const { file, a, b } = stretch
    let end = b
    // A long one is cut where its pace says a sentence is near; the few words that are then wrong do no harm.
    if (b.seconds - a.seconds > LESSON) {
      let letters = 0
      let i = a.sentence
      while (letters < LESSON * paceOf(stretch)) letters += sentences[i++].text.length
      end = { sentence: i, seconds: a.seconds + letters / paceOf(stretch) }
    }
    lessons.push({ frames: await framesOf(file, a.seconds, end.seconds), sentences: sentences.slice(a.sentence, end.sentence) })
    learned += end.seconds - a.seconds
  }
  if (!lessons.length) return null
  tell?.(0.33, 'voice')
  let model = learnFromNothing(lessons)
  tell?.(0.4, 'voice')

  // ---- Every sentence
  const row = rowOf(sentences, model.known)
  const found = sentences.map(() => null)
  let heardSeconds = 0
  let after = 0
  const lengthOf = (i) => sentences[i].text.length
  for (let f = 0; f < files.length; f++) {
    const { seconds } = files[f]
    if (!places[f].length) {
      heardSeconds += seconds
      continue
    }
    /** A part of the file, and some more where it is short: what is loud and what is quiet has to be told from it. */
    async function partOf(from, to) {
      const more = Math.max(0, (LEAST - (to - from)) / 2)
      const base = Math.max(0, from - more)
      const frames = await framesOf(f, base, Math.min(seconds, Math.max(to + more, base + LEAST)))
      const count = frames.length / WIDE
      return { frames, base: base * FPS, frame: (s) => Math.max(0, Math.min(count, Math.round((s - base) * FPS))) }
    }
    const marks = places[f].map((p) => p.starts[0]).filter(Boolean)
    /** The sentences of a part, each with whether it is surely said, and till when. */
    const judge = (part, { frames, base }) => {
      const spans = spansOf(part).map(([i, from, to]) => {
        const { said, till } = sayingOf(model, frames, row, i, from, to)
        return { i, said, from: from + base, to: to + base, till: till + base }
      })
      for (const [k, s] of spans.entries()) {
        // A word or two says too little to judge by: it is there if what is around it is.
        s.isShort = lengthOf(s.i) < SHORT && s.to - s.from < 4 * FPS
        s.isKept = s.said || (s.isShort && (spans[k - 1]?.said || spans[k + 1]?.said))
      }
      return spans
    }
    const next = places.slice(f + 1).find((p) => p.length)?.[0].first ?? sentences.length
    /** From mark `a` to mark `b`, or to the end of the file. Where it gets lost, it listens again. */
    async function between(a, b, sound, times = AGAIN) {
      check()
      const { frames, base, frame } = sound
      const until = b ? b.sentence : Math.max(a.sentence + 1, next)
      const [t0, t1] = [frame(a.seconds), frame(b ? b.seconds : seconds)]
      if (until <= a.sentence || t1 - t0 < 10) return []
      const spans = judge(follow(model, frames, row, { t0, t1, from: [a.sentence], until, whole: !!b, skips: SKIPS, beam: 130 }), sound)
      let [from, worst] = [0, 0]
      let last = t0 + base
      for (const s of [...spans.filter((s) => s.said), { from: t1 + base, till: t1 + base }]) {
        if (s.from - last > worst) [from, worst] = [last, s.from - last]
        last = s.till
      }
      if (!times || worst < LOST * FPS) return spans
      for (const part of [0.5, 0.25, 0.75]) {
        const mark = (await sample(f, (from + worst * part) / FPS))?.starts[0]
        if (!mark || mark.sentence <= a.sentence || mark.sentence >= until || mark.seconds < a.seconds + 1 || mark.seconds > (t1 + base) / FPS - 1) continue
        return [...(await between(a, mark, sound, times - 1)), ...(await between(mark, b, sound, times - 1))]
      }
      return spans
    }
    const spans = []
    const first = marks[0] ?? { sentence: places[f][0].first, seconds: places[f][0].firstAt }
    // The beginning: some paragraph before the first place, if the file does not begin in the middle of one.
    if (first.seconds > 1) {
      const from = []
      for (let i = first.sentence, letters = 0; i >= after && letters < first.seconds * FASTEST + 200; i--) {
        if (row.blocks[i] || i === after) from.unshift(i)
        letters += i ? lengthOf(i - 1) : 0
      }
      const sound = await partOf(0, first.seconds)
      const got = follow(model, sound.frames, row, { t0: 0, t1: sound.frame(first.seconds), from: from.length ? from : [first.sentence], until: first.sentence + 1 })
      got.starts[first.sentence] = -1
      spans.push(...judge(got, sound))
    }
    for (let i = 0; i < marks.length; i++) {
      const [a, b] = [marks[i], marks[i + 1]]
      spans.push(...(await between(a, b, await partOf(a.seconds, b ? b.seconds : seconds))))
      tell?.(0.4 + (0.6 * (heardSeconds + (b ? b.seconds : seconds))) / total, 'sentences')
    }
    for (const { i, from, till, isKept } of spans) if (isKept) found[i] = { file: f, from: from / FPS, to: till / FPS }
    after = found.findLastIndex(Boolean) + 1
    heardSeconds += seconds
    tell?.(0.4 + (0.6 * heardSeconds) / total, 'sentences')
  }
  return { found, files: places.map((p) => p.length > 0), model }
}

/** A place that is before one in an earlier file, or after one in a later file, is a mistake: the longest row in order stays. */
function inOrder(places) {
  const all = places.flatMap((own, f) => own.map((p) => ({ f, p })))
  const best = all.map(() => 1)
  const before = all.map(() => -1)
  all.forEach((x, i) => {
    for (let j = 0; j < i; j++) if (all[j].p.last <= x.p.first && best[j] + 1 > best[i]) [best[i], before[i]] = [best[j] + 1, j]
  })
  const keep = new Set()
  for (let i = best.indexOf(Math.max(...best)); i >= 0; i = before[i]) keep.add(all[i].p)
  places.forEach((own, f) => (places[f] = own.filter((p) => keep.has(p))))
}

/** Whether a sentence is what is heard there, rather than something else, and the frame it is over by. */
function sayingOf(model, frames, row, i, from, to) {
  const { kinds, first, last } = row
  // What is said after it and is not in the text, such as the end of a chapter, is none of it.
  const path = trace(model, frames, row, from, to, first[i], last[i] + (kinds[last[i] + 1] === OTHER ? 2 : 1))
  if (!path) return { said: false, till: to }
  let end = path.states.length - 1
  while (end > 0 && kinds[path.states[end]] <= OTHER) end--
  const heard = new Float32Array(model.kinds)
  let sum = 0
  for (let t = 0; t <= end; t++) {
    const s = path.states[t]
    model.hear(frames, from + t, heard)
    sum += WEIGHT * (heard[kinds[s]] - heard[OTHER]) + (t && path.states[t - 1] === s ? STAY : GO)
  }
  return { said: sum / (end + 1) > Math.min(model.other, 0), till: Math.min(to, from + end + REST) }
}
/** Frames after the last letter that are still of it. */
const REST = 12

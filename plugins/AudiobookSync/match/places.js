// Where in the book some words are: those that were heard, which may be a little wrong.
import { soundsOf } from './letters.js'

const plain = (word) => word.join('')
/** So many letters in a row are looked up at once. Without spaces, as those are heard differently, and some languages have none. */
const GRAM = 7
/** A piece of text found more often than this says nothing. */
const COMMON = 12

/** `sentences` are [{ text }]. Gives back a way to look words up in them. */
export function placesIn(sentences) {
  const letters = []
  const of = []
  sentences.forEach(({ text }, i) => {
    for (const word of soundsOf(text)) for (const c of plain(word)) {
      letters.push(c)
      of.push(i)
    }
  })
  const all = letters.join('')
  const at = new Map()
  for (let i = 0; i + GRAM <= all.length; i++) {
    const key = all.slice(i, i + GRAM)
    const list = at.get(key)
    if (!list) at.set(key, [i])
    else if (list.length <= COMMON) list.push(i)
  }

  /**
   * `heard` are [{ text, start, end }] in seconds. Where most of them are, or null: { sentence, seconds, sure }, for the
   * first sentence that begins among them.
   */
  return (heard) => {
    const said = []
    for (const { text, start, end } of heard) {
      const own = soundsOf(text).map(plain).join('')
      for (let i = 0; i < own.length; i++) said.push({ c: own[i], t: start + ((end - start) * i) / own.length })
    }
    const words = said.map((s) => s.c).join('')
    // Pieces that are as far apart in the book as they were when heard lie on one line: the line with the most is it.
    const lines = new Map()
    const hits = []
    for (let i = 0; i + GRAM <= words.length; i++) {
      const found = at.get(words.slice(i, i + GRAM))
      if (!found || found.length > COMMON) continue
      for (const j of found) {
        hits.push([i, j])
        const line = (j - i) >> 5
        lines.set(line, (lines.get(line) ?? 0) + 1 / found.length)
      }
    }
    let [best, most] = [0, 0]
    for (const [line, n] of lines) {
      const near = n + (lines.get(line + 1) ?? 0)
      if (near > most) [best, most] = [line, near]
    }
    if (most < 12 || most < 0.12 * words.length) return null
    const on = hits.filter(([i, j]) => (j - i) >> 5 >= best - 1 && (j - i) >> 5 <= best + 2).sort((a, b) => a[0] - b[0])
    // Times of letters of the book, then those of the sentences that begin among them.
    const times = new Map(on.map(([i, j]) => [j, said[i].t]))
    const starts = []
    for (const [j, t] of times) {
      if (j > 0 && of[j] === of[j - 1]) continue
      starts.push({ sentence: of[j], seconds: t })
    }
    const from = on[0][1]
    const to = on.at(-1)[1]
    return { sure: most / words.length, first: of[from], last: of[to], firstAt: said[on[0][0]].t, lastAt: said[on.at(-1)[0]].t, starts: starts.sort((a, b) => a.seconds - b.seconds) }
  }
}

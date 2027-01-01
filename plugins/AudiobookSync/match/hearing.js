// Matches a recording with a book in a language that is written with very many characters, such as Chinese and Japanese. The
// sound of each cannot be learned from one voice, so all of it is listened to, and the characters are laid beside those of
// the book. That takes longer than what book.js does.
import { Stopped } from './stopped.js'

/** Seconds that are listened to at once. */
const PIECE = 28
/** So many characters in a row are looked up; those found more often than `COMMON` say nothing. */
const GRAM = 3
const COMMON = 6
/** How many characters away one that was heard still tells when a character is said. */
const NEAR = 4
/** The share of a sentence that has to be heard. */
const ENOUGH = 0.34

/** Whether a book is written in such a way. */
export function hasManyLetters(sentences) {
  const seen = new Set()
  for (const { text } of sentences) for (const c of text) if (/\p{L}/u.test(c)) seen.add(c.toLowerCase())
  return seen.size > 160
}

const lettersOf = (text) => [...text.normalize('NFKC').toLowerCase()].filter((c) => /[\p{L}\p{N}]/u.test(c))

/** As matchBook in book.js, and with the same answer. `lanes`: how many pieces can be listened to at the same time. */
export async function matchByHearing({ sentences, files, soundOf, hear, tell, stopped, lanes = 1 }) {
  // ---- What is heard: every character, and when
  const total = files.reduce((sum, f) => sum + f.seconds, 0)
  const pieces = files.flatMap(({ seconds }, file) => Array.from({ length: Math.ceil(seconds / PIECE) }, (_, i) => ({ file, at: i * PIECE, long: Math.min(PIECE, seconds - i * PIECE), said: [] })))
  let next = 0
  let done = 0
  async function listen() {
    while (next < pieces.length) {
      if (stopped?.()) throw new Stopped()
      const { file, at, long, said } = pieces[next++]
      for (const { text, start, end } of await hear(await soundOf(file, at, long))) {
        const own = lettersOf(text)
        own.forEach((c, i) => said.push({ c, file, from: at + start + ((end - start) * i) / own.length, to: at + start + ((end - start) * (i + 1)) / own.length }))
      }
      done += long
      tell?.((0.98 * done) / total, 'sentences')
    }
  }
  await Promise.all(Array.from({ length: lanes }, listen))
  const said = pieces.flatMap((p) => p.said)

  // ---- Where the same characters are in the book
  const book = []
  const first = sentences.map(({ text }) => {
    const start = book.length
    book.push(...lettersOf(text))
    return start
  })
  first.push(book.length)
  const at = new Map()
  for (let j = 0; j + GRAM <= book.length; j++) {
    const key = book.slice(j, j + GRAM).join('')
    const list = at.get(key)
    if (list) list.push(j)
    else at.set(key, [j])
  }
  const hits = []
  for (let i = 0; i + GRAM <= said.length; i++) {
    const found = at.get(said[i].c + said[i + 1].c + said[i + 2].c)
    if (found && found.length <= COMMON) for (let k = found.length - 1; k >= 0; k--) hits.push([i, found[k]])
  }
  /** For each character of the book, the one that was heard, or -1. */
  const heard = new Int32Array(book.length).fill(-1)
  for (const [i, j] of inOrder(hits)) for (let k = 0; k < GRAM; k++) heard[j + k] = i + k

  // ---- And so when each sentence is said
  const found = sentences.map((_, n) => {
    const [a, b] = [first[n], first[n + 1]]
    const known = []
    for (let j = a; j < b; j++) if (heard[j] >= 0) known.push(j)
    if (!known.length || known.length < ENOUGH * (b - a)) return null
    const { file } = said[heard[known[0]]]
    const own = known.filter((j) => said[heard[j]].file === file)
    const [start, end] = [own[0], own.at(-1)]
    const each = own.length > 1 ? (said[heard[end]].to - said[heard[start]].from) / (end - start + 1) : 0.2
    return {
      file,
      from: Math.max(0, said[heard[start]].from - Math.min(start - a, NEAR * 3) * each),
      to: Math.min(files[file].seconds, said[heard[end]].to + Math.min(b - 1 - end, NEAR * 3) * each),
    }
  })
  // None begins before the one before it is over.
  let before = null
  for (const s of found) {
    if (!s) continue
    if (before?.file === s.file && s.from < before.to) before.to = s.from = Math.max(before.from + 0.05, (s.from + before.to) / 2)
    if (s.to <= s.from) s.to = s.from + 0.1
    before = s
  }
  if (!before) return null
  const isIn = new Set(found.filter(Boolean).map((s) => s.file))
  return { found, files: files.map((_, f) => isIn.has(f)) }
}

/** The longest row of hits ([i, j], by i, and for the same i the last j first) that goes forward in both. */
function inOrder(hits) {
  const ends = []
  const before = new Int32Array(hits.length)
  hits.forEach(([, j], n) => {
    let [low, high] = [0, ends.length]
    while (low < high) {
      const mid = (low + high) >> 1
      if (hits[ends[mid]][1] < j) low = mid + 1
      else high = mid
    }
    before[n] = low ? ends[low - 1] : -1
    ends[low] = n
  })
  const row = []
  for (let n = ends.at(-1) ?? -1; n >= 0; n = before[n]) row.push(hits[n])
  return row.reverse()
}

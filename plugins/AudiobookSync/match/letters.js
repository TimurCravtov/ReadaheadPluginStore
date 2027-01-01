// The words as the matcher sees them: a row of letters, each of which is a sound of its own, with a place for a pause after
// every word.

/** What is not a letter: a pause, sound that is not in the text, and a letter too rare to know. */
export const PAUSE = 0
export const OTHER = 1
export const ANY = 2

const SAME = { ß: 'ss', æ: 'ae', œ: 'oe', ø: 'o', ł: 'l', đ: 'd', ð: 'd', þ: 'th', ı: 'i' }
/** Two letters that are one sound in most languages that have them. */
const PAIRS = /[cgkpstwz]h/y
/** What is put on a letter in Latin, Greek and Cyrillic, and the points that Hebrew and Arabic are mostly written without. */
const MARKS = /[\u0300-\u036f\u0591-\u05c7\u0610-\u061a\u064b-\u065f\u0670\u0640]+/g
/** A number is said in words, about so many letters for a digit. */
const DIGIT = 4

/** The sounds of a text, a list for each of its words. */
export function soundsOf(text) {
  const plain = text.toLowerCase().replace(/[ßæœøłđðþı]/g, (c) => SAME[c]).normalize('NFD').replace(MARKS, '')
  const words = []
  for (const [word] of plain.matchAll(/[\p{L}\p{N}\p{M}]+(?:['’][\p{L}\p{M}]+)*/gu)) {
    const sounds = []
    for (let i = 0; i < word.length; ) {
      PAIRS.lastIndex = i
      const pair = PAIRS.exec(word)?.[0]
      const sound = pair ?? String.fromCodePoint(word.codePointAt(i))
      i += sound.length
      if (/\p{N}/u.test(sound)) for (let n = 0; n < DIGIT; n++) sounds.push('#')
      else if (/[\p{L}\p{M}]/u.test(sound) && sounds.at(-1) !== sound) sounds.push(sound)
    }
    if (sounds.length) words.push(sounds)
  }
  return words
}

/**
 * The row of states for `sentences` ([{ text, block, opens }]; `block`: a paragraph begins with it; `opens`: a chapter does, so something
 * else may be said before). `known`: the sounds there is a model of, by their number. A state has the kind of sound that is heard in it, and
 * the cost of coming to it from each of the states before.
 */
export function rowOf(sentences, known) {
  const kinds = []
  /** What state each sentence begins with, and the one it can end with besides the last. */
  const first = new Int32Array(sentences.length)
  const last = new Int32Array(sentences.length)
  const of = []
  const blocks = Uint8Array.from(sentences, (s) => (s.block || s.opens ? 1 : 0))
  sentences.forEach(({ text, opens }, i) => {
    if (opens) {
      kinds.push(OTHER)
      of.push(i - 1)
    }
    first[i] = kinds.length
    for (const word of soundsOf(text)) {
      for (const sound of word) {
        kinds.push(known.get(sound) ?? ANY)
        of.push(i)
      }
      kinds.push(PAUSE)
      of.push(i)
    }
    last[i] = kinds.length - 1
  })
  return { kinds: Uint8Array.from(kinds), first, last, of: Int32Array.from(of), blocks }
}

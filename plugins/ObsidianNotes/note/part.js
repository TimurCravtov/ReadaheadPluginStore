// The part of a note that is the plugin's: between two marks, which Obsidian does not show when reading. All the rest of
// the note is the reader's, and is never changed. The mark at the end has a sum of what was written: when the reader has
// changed something between the marks, that is kept too, and only what is new is added.

/** A short name for anything: the same one each time. */
export function shortOf(text) {
  let [a, b] = [0xdeadbeef, 0x41c6ce57]
  for (let i = 0; i < text.length; i++) {
    const c = text.charCodeAt(i)
    a = Math.imul(a ^ c, 2654435761)
    b = Math.imul(b ^ c, 1597334677)
  }
  a = Math.imul(a ^ (a >>> 16), 2246822507) ^ Math.imul(b ^ (b >>> 13), 3266489909)
  b = Math.imul(b ^ (b >>> 16), 2246822507) ^ Math.imul(a ^ (a >>> 13), 3266489909)
  return (4294967296 * (2097151 & b) + (a >>> 0)).toString(36).padStart(8, '0').slice(-8)
}

const sumOf = (inside) => shortOf(inside.replace(/[ \t]+$/gm, '').trim())
const startOf = (book) => `%% readahead:start ${book} %%`
/** Nothing in a book may look like one of the marks. */
const harmless = (text) => text.replace(/%%(\s*readahead:)/g, '% %$1')
export const START = /%% readahead:start ([a-z0-9]+) %%/g

export function partOf(book, content) {
  const inside = harmless(content).trim()
  return `${startOf(book)}\n${inside}\n%% readahead:end ${sumOf(inside)} %%`
}

/** Where a book's part is in a note: null if nowhere, and `isBroken` if one of its marks is gone. */
export function findPart(text, book) {
  const from = text.indexOf(startOf(book))
  if (from < 0) return null
  const begin = from + startOf(book).length
  const end = /%% readahead:(end ([a-z0-9]+)|start [a-z0-9]+) %%/g
  end.lastIndex = begin
  const mark = end.exec(text)
  if (!mark?.[2]) return { isBroken: true }
  const inside = text.slice(begin, mark.index)
  return { from, to: mark.index + mark[0].length, endAt: mark.index, inside, isEdited: sumOf(inside) !== mark[2] }
}

const plain = (text) => text.replace(/[^\p{L}\p{N}]+/gu, ' ').trim().toLowerCase()

/**
 * `text` with the part of `book` as it should be now. `content` is all of it, `pieces` [{ id, text, written }] what it is
 * made of, and `sent` the ids that were written before: one the reader took out of the note does not come back.
 */
export function withPart(text, book, { content, pieces, sent = [] }) {
  const part = findPart(text, book)
  if (!part) return { text: `${text.trimEnd()}${text.trim() ? '\n\n' : ''}${partOf(book, content)}\n`, how: 'added' }
  if (part.isBroken) return { text, how: 'broken' }
  if (!part.isEdited) {
    const whole = partOf(book, content)
    return { text: text.slice(0, part.from) + whole + text.slice(part.to), how: 'whole' }
  }
  const old = new Set(sent)
  const there = plain(part.inside)
  const fresh = pieces.filter((p) => !old.has(p.id) && !part.inside.includes(p.id) && !(plain(p.text) && there.includes(plain(p.text))))
  if (!fresh.length) return { text, how: 'kept' }
  const more = fresh.map((p) => harmless(p.written).trim()).join('\n\n')
  return { text: `${text.slice(0, part.from)}${text.slice(part.from, part.endAt).trimEnd()}\n\n${more}\n${text.slice(part.endAt)}`, how: 'kept' }
}

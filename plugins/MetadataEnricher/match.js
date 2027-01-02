// Whether what Open Library has is the book in the library, and what of it the book lacks. Nothing here asks anyone.

/** What can be changed, as the reader sees it: a series and its number are one thing. */
export const ROWS = ['title', 'author', 'series', 'published', 'publisher', 'language', 'isbn', 'description']
/** What the whole library is looked through for. */
export const WANTED = ['author', 'series', 'published', 'description']
const fieldsOf = (row) => (row === 'series' ? ['series', 'seriesIndex'] : [row])

// ---- Words to compare

/** Small letters and digits only, without accents. */
export const plain = (text) =>
  String(text ?? '').normalize('NFD').replace(/\p{M}/gu, '').toLowerCase().replace(/&/g, ' and ').replace(/[^\p{L}\p{N}]+/gu, ' ').trim()

/** A title without what was put after it in brackets, and with the spaces a file's name has lost. */
export const cleanTitle = (title) => title.replace(/_/g, ' ').replace(/\s*[([{][^)\]}]*[)\]}]/g, ' ').replace(/\s+/g, ' ').trim() || title.trim()
/** What is before a subtitle. */
export const mainTitle = (title) => cleanTitle(title).split(/\s*:\s+|\s+[-–—]\s+/)[0]

/** The first of the authors: “A. Writer & B. Other”, “A. Writer, B. Other”, but “Writer, A.” is one. */
export function firstAuthor(author) {
  const [first] = author.split(/\s*(?:[;&]|\band\b)\s*/i)
  const parts = first.split(/\s*,\s*/).filter(Boolean)
  return (parts.length > 1 && parts[0].includes(' ') ? parts[0] : first).trim()
}

/** The same surname, and the first name begins with the same letter where both have one. */
export function isSameAuthor(author, other) {
  const names = (text) => {
    const one = firstAuthor(text)
    const [last, rest] = one.split(/\s*,\s*/)
    const words = plain(rest ? `${rest} ${last}` : one).split(' ').filter(Boolean)
    return { surname: words.at(-1), initial: words.length > 1 ? words[0][0] : '' }
  }
  const [a, b] = [names(author), names(other)]
  return !!a.surname && a.surname === b.surname && (!a.initial || !b.initial || a.initial === b.initial)
}

/** An ISBN with its dashes taken out, or '' if it is none: files often have some other number there. */
export function isbnOf(text) {
  const s = String(text ?? '').replace(/^urn:isbn:/i, '').replace(/[\s-]/g, '').toUpperCase()
  if (/^\d{13}$/.test(s)) return [...s].reduce((sum, d, i) => sum + d * (i % 2 ? 3 : 1), 0) % 10 ? '' : s
  if (/^\d{9}[\dX]$/.test(s)) return [...s].reduce((sum, d, i) => sum + (d === 'X' ? 10 : Number(d)) * (10 - i), 0) % 11 ? '' : s
  return ''
}
/** Both kinds of ISBN as the newer one, to compare them. */
export function longIsbn(isbn) {
  if (isbn.length !== 10) return isbn
  const body = `978${isbn.slice(0, 9)}`
  return body + ((10 - ([...body].reduce((sum, d, i) => sum + d * (i % 2 ? 3 : 1), 0) % 10)) % 10)
}

/**
 * The one of `found` that is surely this book, as { candidate, isExact }, or null. By its ISBN (`isExact`: the very
 * edition), or by the whole title and the author. A title without its subtitle is not enough: “The Lord of the Rings: The
 * Two Towers” is not all three books.
 */
export function sureMatch(book, found) {
  const isbn = longIsbn(isbnOf(book.isbn))
  const exact = isbn && found.find((c) => c.edition?.isbns.some((i) => longIsbn(i) === isbn))
  if (exact) return { candidate: exact, isExact: true }
  if (!book.author.trim()) return null
  const title = plain(cleanTitle(book.title))
  const same = found.filter((c) => [c.title, `${c.title} ${c.subtitle}`, c.edition?.title].some((t) => t && plain(cleanTitle(t)) === title) && c.authors.some((a) => isSameAuthor(book.author, a)))
  // The same book is there more than once at times: the one with the most editions is looked after best.
  const candidate = same.sort((a, b) => b.count - a.count)[0]
  return candidate ? { candidate, isExact: false } : null
}

// ---- What a book gets

/** The year, or the day where it is written out as one. */
export const dateOf = (text) => /^\d{4}-\d{2}-\d{2}$/.exec(String(text ?? '').trim())?.[0] ?? /\b(1[0-9]|20)\d{2}\b/.exec(String(text ?? ''))?.[0] ?? ''

/** A description as plain text, without Open Library's links to where it is from and its lists of other editions. */
export const cleanText = (text) =>
  String(text ?? '')
    .replace(/\r\n?/g, '\n')
    .split(/\n\s*(?:-{4,}|_{4,}|\*{4,})\s*(?:\n|$)|\n\s*(?:\*\*)?(?:also )?contain(?:ed|s) in:?/i)[0]
    .replace(/^\s*\[[^\]]+\]:\s*\S+.*$/gm, '')
    .replace(/\(?\[source\](?:\[\d+\]|\([^)]*\))?\)?/gi, '')
    .replace(/\[([^\]]+)\](?:\[[^\]]*\]|\([^)]*\))/g, '$1')
    .replace(/<[^>]+>/g, '')
    .replace(/(\*\*|__)(.+?)\1/g, '$2')
    .replace(/[ \t]+$/gm, '')
    .replace(/\n{3,}/g, '\n\n')
    .trim()
    .slice(0, 20_000)

/** What was found, as the fields of a book. `edition`: the one the reader has, where that is known. */
export function detailsOf(candidate, { description = '', edition = null } = {}) {
  return {
    title: edition?.title || candidate.title,
    author: candidate.authors.join(', '),
    series: candidate.series,
    seriesIndex: candidate.series ? candidate.seriesIndex : '',
    published: edition?.published || candidate.year,
    publisher: edition?.publisher ?? '',
    language: edition?.language ?? '',
    isbn: edition?.isbns.find((i) => i.length === 13) ?? edition?.isbns[0] ?? '',
    description: cleanText(description),
  }
}

const isSame = (field, a, b) => (field === 'isbn' ? longIsbn(isbnOf(a)) === longIsbn(isbnOf(b)) && !!isbnOf(a) : field === 'language' ? a.slice(0, 2).toLowerCase() === b.slice(0, 2) : a.trim() === b.trim())

/** What would change, as [{ row, was, now, isNew }]: `was` and `now` have the fields, and `isNew` is for one that is empty. */
export function changesFor(book, details) {
  return ROWS.flatMap((row) => {
    const [main, second] = fieldsOf(row)
    if (!details[main] || (isSame(main, book[main] ?? '', details[main]) && (!second || !details[second] || isSame(second, book[second] ?? '', details[second])))) return []
    const pick = (from) => Object.fromEntries(fieldsOf(row).map((f) => [f, from[f] ?? '']))
    return [{ row, was: pick(book), now: pick(details), isNew: !book[main]?.trim() || (main === 'series' && isSame(main, book.series, details.series) && !book.seriesIndex) }]
  })
}

/** Open Library's descriptions are nearly all in English, which is no help on a book in another language. */
export const wantsEnglish = (book) => (book.language ? /^en\b/i.test(book.language) : !/[^\p{Script=Latin}\P{L}]/u.test(book.title))

/** What the book lacks, of what the whole library is looked through for. */
export const lacks = (book) => WANTED.filter((row) => !book[row]?.trim() && (row !== 'description' || wantsEnglish(book)))

/** What to put back: only what is still as it was saved, so that nothing the reader wrote since is lost. */
export const undoFor = (book, { before, after }) => Object.fromEntries(Object.entries(before).filter(([field]) => (book[field] ?? '').trim() === after[field].trim()))

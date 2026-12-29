// The cover of a book, on Open Library. Discord shows a picture only from a website, so the reader's own cannot be used.

const LIBRARY = 'https://openlibrary.org'
const DAY_MS = 24 * 60 * 60_000
/** A book that was not there may be by now. */
const LOOK_AGAIN_MS = 30 * DAY_MS
/** After a problem, such as no network. */
const TRY_AGAIN_MS = 10 * 60_000
const MOST_KEPT = 500

const plain = (text) => text.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase().replace(/[^\p{L}\p{N}]+/gu, ' ').trim()
/** Without what is in brackets, and without a subtitle. */
const short = (title) => title.replace(/\s*[([].*?[)\]]/g, '').split(/:|;| [-–—] /)[0].trim() || title.trim()

/** The ISBN in what the file says, or '': many files have something else there. */
export function isbnIn(text) {
  const isbn = text.replace(/^(urn:)?isbn:?/i, '').replace(/[\s-]/g, '').toUpperCase()
  const sum = (weight) => [...isbn].reduce((all, c, i) => all + (c === 'X' ? 10 : Number(c)) * weight(i), 0)
  if (/^97[89]\d{10}$/.test(isbn)) return sum((i) => (i % 2 ? 3 : 1)) % 10 ? '' : isbn
  if (/^\d{9}[\dX]$/.test(isbn)) return sum((i) => 10 - i) % 11 ? '' : isbn
  return ''
}

/** Whether what was found is the book: the same title, and a name of the author's in common. */
export function isSame(book, found) {
  if (plain(short(found.title ?? '')) !== plain(short(book.title))) return false
  const names = new Set(plain(book.author).split(' ').filter((n) => n.length > 2))
  return (found.author_name ?? []).some((author) => plain(author).split(' ').some((n) => names.has(n)))
}

/** The number of its cover there, or null. */
async function find(api, book) {
  const isbn = isbnIn(book.isbn ?? '')
  if (isbn) {
    const answer = await api.fetch(`${LIBRARY}/isbn/${isbn}.json`)
    if (!answer.ok && answer.status !== 404) throw new Error(`Open Library answered ${answer.status}`)
    const cover = answer.ok && answer.json().covers?.find((id) => id > 0)
    if (cover) return cover
  }
  // A title alone finds any book at all, and may only be the name of a file.
  if (!plain(book.author)) return null
  const asked = new URLSearchParams({ title: short(book.title), author: book.author, fields: 'title,author_name,cover_i', limit: '10' })
  const answer = await api.fetch(`${LIBRARY}/search.json?${asked}`)
  if (!answer.ok) throw new Error(`Open Library answered ${answer.status}`)
  return answer.json().docs?.find((found) => found.cover_i > 0 && isSame(book, found))?.cover_i ?? null
}

/**
 * Gives a function for the address of a book's cover: '' if there is none, or if it is not known yet. Then it is looked
 * up, and `found` is called once it is. What was found is kept on this device.
 */
export function coversFrom(api, found) {
  /** By the book's id: what it was looked up by, the number of the cover or null, and when. */
  let kept = null
  const loaded = api.data.load().then((data) => (kept = data?.covers ?? {}), () => (kept = {}))
  api.data.onChange((data) => (kept = data?.covers ?? {}))
  /** What is being looked up, and what could not be, until it may be tried again. */
  const waiting = new Map()

  const look = async (book, by) => {
    await loaded
    if (kept[book.id]?.by === by && isFresh(kept[book.id])) return found()
    const cover = await find(api, book)
    const all = Object.entries({ ...kept, [book.id]: { by, cover, at: Date.now() } })
    kept = Object.fromEntries(all.sort(([, a], [, b]) => b.at - a.at).slice(0, MOST_KEPT))
    waiting.delete(by)
    if (cover) found()
    await api.data.save({ covers: kept })
  }
  const isFresh = ({ cover, at }) => cover || Date.now() - at < LOOK_AGAIN_MS

  return (book) => {
    const by = JSON.stringify([book.title, book.author, book.isbn])
    const known = kept?.[book.id]
    if (known?.by === by && isFresh(known)) return known.cover ? `https://covers.openlibrary.org/b/id/${known.cover}-L.jpg` : ''
    if (!(waiting.get(by) > Date.now())) {
      waiting.set(by, Date.now() + TRY_AGAIN_MS)
      look(book, by).catch((e) => console.warn('No cover', e))
    }
    return ''
  }
}

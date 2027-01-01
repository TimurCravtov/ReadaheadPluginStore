// The reader's books: which are shown, and in which order.

export const isRead = (b) => b.read ?? b.progress >= 0.99
const compare = (a, b) => a.localeCompare(b, undefined, { numeric: true, sensitivity: 'base' })
const byTitle = (a, b) => compare(a.title, b.title)
export const ORDERS = {
  recent: (a, b) => (b.lastReadAt ?? 0) - (a.lastReadAt ?? 0) || b.addedAt - a.addedAt,
  added: (a, b) => b.addedAt - a.addedAt,
  title: byTitle,
  author: (a, b) => !a.author - !b.author || compare(a.author, b.author) || byTitle(a, b),
  progress: (a, b) => b.progress - a.progress || byTitle(a, b),
}

/** What is in a folder, or beside all of them when it is null: { folders, books }. A search looks through everything. */
export function shelfOf(books, folders, folder, order, sought) {
  const sorted = (list) => list.sort(ORDERS[order] ?? ORDERS.recent)
  if (sought) return { folders: [], books: sorted(books.filter((b) => matches(b, sought))) }
  const known = new Set(folders.map((f) => f.id))
  const inside = (id) => books.filter((b) => (known.has(b.folder) ? b.folder : null) === id)
  /** With those in the folders in it. */
  const all = (id) => [...inside(id), ...folders.filter((f) => f.parent === id).flatMap((f) => all(f.id))]
  return {
    folders: folders.filter((f) => (known.has(f.parent) ? f.parent : null) === folder).sort((a, b) => compare(a.name, b.name)).map((f) => ({ ...f, books: sorted(all(f.id)) })),
    books: sorted(inside(folder)),
  }
}

function matches(book, words) {
  const text = `${book.title} ${book.author} ${book.series} ${book.tags.join(' ')}`.toLocaleLowerCase()
  return words.toLocaleLowerCase().split(/\s+/).every((w) => text.includes(w))
}

/** The one read last that is not finished. */
export const currentOf = (books) =>
  books.reduce((best, b) => (b.lastReadAt && b.progress > 0 && !isRead(b) && b.lastReadAt > (best?.lastReadAt ?? 0) ? b : best), null)

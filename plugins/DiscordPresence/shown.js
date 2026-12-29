/**
 * What the profile says of a book, or null for one that is kept private. `coverOf` gives the address of its cover, if
 * there is one: it is asked only for a book whose title may be seen.
 * `at`: how far it is (0 to 1) and since when. `chosen` gives the value of a setting.
 */
export function shownFor(book, at, chosen, coverOf) {
  const hidden = chosen('hidden').trim().toLowerCase()
  if (hidden && book.tags.some((tag) => tag.trim().toLowerCase() === hidden)) return null
  const title = chosen('title') && book.title.trim()
  // The author alone could give away what the title is hidden for.
  const author = title && chosen('author') && book.author.trim()
  const progress = chosen('progress') && `${Math.round(at.progress * 100)}%`
  return {
    details: title ? `Reading ${title}` : 'Reading a book',
    state: [author && `by ${author}`, progress].filter(Boolean).join(' · '),
    since: chosen('time') ? at.since : undefined,
    image: (title && chosen('cover') && coverOf(book)) || undefined,
  }
}

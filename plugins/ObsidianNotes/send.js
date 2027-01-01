// Writes the notes of a book into the vault.
import { chaptersOf } from './book/chapters.js'
import { newNote, withProperties } from './note/properties.js'
import { findPart, shortOf, START, withPart } from './note/part.js'
import { namesIn } from './note/template.js'
import { findNote, openNote, pathOf, Trouble } from './vault.js'
import { contentOf, valuesOf } from './values.js'

/** Larger books, such as those with sound in them, are not opened just for the names of their chapters. */
const LARGEST = 80e6
/** Looking for a note that is gone means reading the whole vault: not again for each highlight. */
const LOOK_AGAIN = 10 * 60_000
/** Not written now, but worth trying again once more has come from the reader's other devices. */
export const WAITS = 'waits'

export function sender(api, t, store) {
  const options = { language: api.app.language }

  const gone = new Map()
  /** Where a note went, or null. */
  async function moved(key, path, isByHand) {
    if (!isByHand && Date.now() - (gone.get(path) ?? -Infinity) < LOOK_AGAIN) return null
    const to = await findNote(api, key, path)
    if (to) gone.delete(path)
    else gone.set(path, Date.now())
    return to
  }

  /** All there is about a book that the templates ask for. */
  async function gather(book, templates) {
    const wanted = new Set(Object.values(templates).flatMap((x) => [...namesIn(x)]))
    const [highlights, bookmarks, characters, sessions, folders] = await Promise.all([
      api.highlights.list(book.id),
      api.bookmarks.list(book.id),
      api.characters.list(book.id),
      wanted.has('reading_time') ? api.stats.sessions({ bookId: book.id }) : [],
      wanted.has('folder') && book.folder ? api.library.folders() : [],
    ])
    let chapters = store.chapters(book.id)
    if (!chapters && wanted.has('chapter') && book.format === 'epub' && highlights.length + bookmarks.length) {
      try {
        const bytes = await api.library.file(book.id)
        chapters = bytes.length > LARGEST ? [] : await chaptersOf(bytes)
        await store.saveChapters(book.id, chapters)
      } catch (e) {
        console.warn(`Obsidian Notes: no chapters for “${book.title}”:`, e)
      }
    }
    const values = valuesOf(t, book, { highlights, bookmarks, characters }, { seconds: sessions.reduce((sum, s) => sum + s.seconds, 0), folder: folders.find((f) => f.id === book.folder)?.name })
    return { book, highlights, bookmarks, characters, chapters, values }
  }

  /** What a whole note would be, with the templates as they are or as given: for the preview, and where there is no vault. */
  async function wholeNote(book, templates = store.templates(), mode = 'each') {
    const all = await gather(book, templates)
    const { content } = contentOf(templates, mode === 'shared' ? 'contentShared' : 'content', all.values, all, options)
    return { all, content, path: pathOf(templates.name, all.values, options), text: newNote(templates.note, { ...all.values, content }, options) }
  }

  /** The note a book's part belongs in. */
  async function placeOf(book, all, templates, isByHand, here) {
    const { mode, file } = store.setup()
    const { own, path, mode: was } = store.book(book.id)
    if (own || mode === 'shared') {
      const to = own ?? file
      const other = Object.keys(here).find((id) => here[id].path === to)
      if (!other || (await api.folder.read(to)) != null) return { path: to, isShared: true }
      const now = await moved(shortOf(other), to, isByHand)
      if (!now) return isByHand ? { path: to, isShared: true } : null
      if (own) await store.saveBook(book.id, { ...store.book(book.id), own: now })
      else await store.saveSetup({ ...store.setup(), file: now })
      return { path: now, isShared: true, isMoved: path === to }
    }
    const key = shortOf(book.id)
    if (path && was === 'each') {
      if ((await api.folder.read(path)) != null) return { path }
      const now = await moved(key, path, isByHand)
      if (now) return { path: now, isMoved: true }
      // The reader deleted it: it only comes back when they ask for it.
      if (!isByHand && here[book.id]?.path === path) return null
    }
    // Another book with the same name has that note: this one gets a number.
    const first = pathOf(templates.name, all.values, options)
    for (let n = 1; ; n++) {
      const next = n === 1 ? first : first.replace(/\.md$/, ` (${n}).md`)
      const text = await api.folder.read(next)
      if (text == null || findPart(text, key) || ![...text.matchAll(START)].length) return { path: next }
    }
  }

  async function write(id, isByHand, isAsked) {
    const templates = store.templates()
    const book = await api.library.book(id)
    const all = await gather(book, templates)
    const vault = await api.folder.path()
    const here = store.here(vault)
    // Nothing to say about this book: no note is made for that.
    const inShared = store.book(id).own || store.setup().mode === 'shared'
    if (!isAsked && !here[id] && !contentOf(templates, inShared ? 'contentShared' : 'content', all.values, all, options).pieces.length) return null
    const place = await placeOf(book, all, templates, isByHand, here)
    if (!place) return null
    const { path, isShared, isMoved } = place
    const old = store.book(id)
    const key = shortOf(id)
    const { content, pieces } = contentOf(templates, isShared ? 'contentShared' : 'content', all.values, all, options)
    const note = await openNote(api, path)
    const isNew = !note
    const sent = !isNew && (old.path === path || isMoved) ? (old.sent ?? []) : []
    if (isNew) {
      // Made empty and then filled in like any other, so that the part has its marks.
      const SPOT = `readahead-${key}-goes-here`
      const whole = isShared ? SPOT : newNote(templates.note.includes('{{') && namesIn(templates.note).has('content') ? templates.note : `${templates.note}\n\n{{content}}`, { ...all.values, content: SPOT }, options)
      const [before, ...after] = whole.split(SPOT)
      const part = withPart('', key, { content, pieces }).text.trimEnd()
      await api.folder.write(path, `${before}${part}${after.join('') || '\n'}`)
    } else {
      // Taken out by the reader: it is only put back when they ask for it.
      if (!isByHand && (here[id]?.path === path || isMoved) && !findPart(note.text, key)) return null
      // Another device wrote highlights that have not got here yet. Without them, they would be taken out of its note.
      const known = new Set([...pieces.map((p) => p.id), ...(here[id]?.sent ?? [])])
      if (!isByHand && findPart(note.text, key) && sent.some((s) => !known.has(s))) return WAITS
      const { text, how } = withPart(note.text, key, { content, pieces, sent })
      if (how === 'broken') throw new Trouble('broken', path)
      await note.save(isShared ? text : withProperties(text, templates.note, all.values, options))
    }
    const before = new Set(sent)
    const now = pieces.map((p) => p.id)
    await store.wroteHere(vault, id, { path, sent: now })
    await store.saveBook(id, { ...old, path, mode: isShared ? 'shared' : 'each', sent: now })
    return { path, isNew, added: pieces.filter((p) => !before.has(p.id)).length, count: pieces.length }
  }

  // One at a time: several books may be in the same note.
  let last = Promise.resolve()
  /** `isByHand`: the reader asked for it. `isAsked`: and for this very book, so it gets a note even if it is empty. */
  function send(id, { isByHand = false, isAsked = isByHand } = {}) {
    const next = last.then(async () => {
      try {
        return await write(id, isByHand, isAsked)
      } catch (e) {
        if (e?.why !== 'busy') throw e
        await new Promise((r) => setTimeout(r, 1500))
        return write(id, isByHand, isAsked)
      }
    })
    last = next.catch(() => {})
    return next
  }
  return { send, wholeNote }
}

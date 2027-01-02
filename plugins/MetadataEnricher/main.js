// Finds what a book's file does not say, such as its series and a description, on Open Library. openlibrary.js asks,
// match.js says what fits, view.js has the dialog for one book and shelf.js the page for the whole library.
import { LOOK } from './look.js'
import { undoFor } from './match.js'
import { openLibrary } from './openlibrary.js'
import { shelfPage } from './shelf.js'
import { bookDialog } from './view.js'
import { wordsIn } from './words.js'

/** A book that was looked up is left alone for so long, as Open Library grows slowly. */
const REST = 90 * 86_400_000
let leave = () => {}

export default {
  async onload(api) {
    const t = wordsIn(api.app.language)
    document.head.append(api.el('style', {}, LOOK))
    const library = openLibrary(api)

    // What is kept, on this device: when each book was looked up, and what the last save changed.
    let kept = { looked: {}, last: [] }
    const take = (data) => (kept = { looked: {}, last: [], ...data })
    take(await api.data.load())
    const offs = [api.data.onChange(take)]
    const keep = (more) => {
      kept = { ...kept, ...more }
      return api.data.save(kept)
    }

    /** Save changes to books, [{ id, changes }], and remember what was there. Gives back how many were changed. */
    async function save(list) {
      const last = []
      try {
        for (const { id, changes } of list) {
          const book = await api.library.book(id).catch(() => null)
          if (!book) continue // removed meanwhile
          await api.library.edit(id, changes)
          last.push({ id, before: Object.fromEntries(Object.keys(changes).map((field) => [field, book[field] ?? ''])), after: changes })
        }
      } finally {
        if (last.length) await keep({ last })
      }
      return last.length
    }
    async function undo() {
      let count = 0
      for (const change of kept.last) {
        const book = await api.library.book(change.id).catch(() => null)
        const back = book && undoFor(book, change)
        if (!back || !Object.keys(back).length) continue
        await api.library.edit(change.id, back)
        count++
      }
      await keep({ last: [] })
      return count
    }

    const openBook = (book, onSaved) => bookDialog(api, t, library, book, { save, onSaved })
    const shelf = shelfPage(api, t, library, {
      save,
      undo,
      openBook,
      lastSaved: () => kept.last.length,
      looked: (id) => kept.looked[id] > Date.now() - REST,
      sawBook: (id) => keep({ looked: { ...kept.looked, [id]: Date.now() } }),
    })

    api.addBookAction({ id: 'find', name: t.find, icon: 'search', run: (book) => openBook(book) })
    api.addCommand({ id: 'find-open', name: t.find, icon: 'search', where: 'book', run: async () => openBook(await api.reader.book()) })
    api.addPage({ id: 'missing', name: t.missing, icon: 'info', where: 'library', open: shelf.open, close: shelf.close })
    offs.push(api.on('library', () => shelf.refresh().catch((e) => console.warn('Metadata Enricher:', e))))
    leave = () => offs.forEach((off) => off())
  },
  onunload: () => leave(),
}

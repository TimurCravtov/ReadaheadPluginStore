// The highlights, notes, bookmarks and characters of books, as notes in an Obsidian vault. send.js writes them, note/ has
// the templates and the part of a note that is the plugin's, and view.js is where it is set up.

import { sender } from './send.js'
import { openStore } from './store.js'
import { noteDialog, setupDialog } from './view.js'
import { wordsIn } from './words.js'

const SOON = 3000
const LATER = 20000
let leave = () => {}

export default {
  async onload(api) {
    const t = wordsIn(api.app.language)
    const store = await openStore(api, t)
    const { send, wholeNote } = sender(api, t, store)
    const timers = new Map()
    const wait = (key, ms, run) => {
      clearTimeout(timers.get(key))
      timers.set(key, setTimeout(() => (timers.delete(key), run()), ms))
    }
    leave = () => {
      timers.forEach(clearTimeout)
      store.close()
    }

    /** What went wrong, in words. */
    const told = (e) => t.trouble[e?.why]?.(e.path) ?? t.trouble.other(String(e?.message ?? e))

    async function sendNow(book) {
      // No folders here, as on a phone: the note is saved where the reader says.
      if (!api.app.folders) {
        const { path, text } = await wholeNote(book)
        return api.saveFile(path.split('/').at(-1), text)
      }
      if (!(await api.folder.path())) return setup(book)
      try {
        const { path, added, count } = await send(book.id, { isByHand: true })
        api.notice(count ? t.sent(path, added) : t.sentEmpty(path))
      } catch (e) {
        api.notice(told(e))
      }
    }
    async function sendAll() {
      const books = await api.library.books()
      let [done, failed] = [0, null]
      api.notice(t.sending)
      for (const book of books) {
        const lists = await Promise.all([api.highlights.list(book.id), api.bookmarks.list(book.id), api.characters.list(book.id)])
        if (!lists.some((l) => l.length)) continue
        try {
          await send(book.id, { isByHand: true })
          done++
        } catch (e) {
          failed ??= e
          console.warn(`Obsidian Notes: “${book.title}”:`, e)
        }
      }
      api.notice(failed ? told(failed) : t.sentAll(done))
    }
    const setup = (book) => setupDialog(api, t, { store, wholeNote, sendAll, onSaved: () => book && sendNow(book) })

    api.addBookAction({ id: 'send', name: api.app.folders ? t.sendBook : t.saveBook, icon: 'share', run: sendNow })
    api.addCommand({ id: 'send-open', name: api.app.folders ? t.sendBook : t.saveBook, icon: 'share', where: 'book', run: async () => sendNow(await api.reader.book()) })
    if (!api.app.folders) return

    const choose = async (book) =>
      (await api.folder.path()) ? noteDialog(api, t, book, { store, async onPick(own) {
        const { own: _, ...rest } = store.book(book.id)
        await store.saveBook(book.id, own ? { ...rest, own } : rest)
        await sendNow(book)
      } }) : setup(book)
    api.addBookAction({ id: 'note', name: t.chooseNote, icon: 'notes', run: choose })
    api.addCommand({ id: 'note-open', name: t.chooseNote, icon: 'notes', where: 'book', run: async () => choose(await api.reader.book()) })
    api.addCommand({ id: 'setup', name: t.setup, icon: 'gear', run: () => setup() })

    // ---- By itself
    let isTold = false
    async function quietly(id) {
      const { auto, since } = store.setup()
      if (!auto || !since || !(await api.folder.path())) return
      try {
        await send(id)
        isTold = false
      } catch (e) {
        console.warn('Obsidian Notes:', e)
        if (isTold) return
        isTold = true
        api.notice(told(e))
      }
    }
    for (const list of ['highlights', 'bookmarks', 'characters']) api.on(list, ({ bookId }) => wait(bookId, SOON, () => quietly(bookId)))
    // How far one is in a book is in its note too.
    api.on('book-close', (book) => store.book(book.id).path && wait(book.id, SOON, () => quietly(book.id)))

    // What came from another device: the books that were read since, once in all the windows.
    if (api.app.window !== 'library') return
    const was = new Map()
    async function lookAgain() {
      const { auto, since } = store.setup()
      if (!auto || !since || !(await api.folder.path())) return
      for (const book of await api.library.books()) {
        const isNew = (book.lastReadAt ?? 0) > since
        if (was.get(book.id) === book.lastReadAt || (!store.book(book.id).path && !isNew)) continue
        was.set(book.id, book.lastReadAt)
        await quietly(book.id)
      }
    }
    api.on('library', () => wait('library', LATER, lookAgain))
    wait('library', SOON, lookAgain)
  },
  onunload: () => leave(),
}

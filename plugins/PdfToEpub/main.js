// PDF to EPUB: a page where a PDF from the library is read, looked over, and made into a book of flowing text. What reads
// it is in read/ (text, columns, tables) and ocr/ (scans), what writes the book in book/, and the screens in view/.
import { LOOK } from './look.js'
import { storeOf } from './store.js'
import { openingOf } from './view/opening.js'
import { wordsIn } from './words.js'

export default {
  async onload(api) {
    const { el, app } = api
    const t = wordsIn(app.language)
    document.head.append(el('style', {}, LOOK))
    const store = await storeOf(api)

    /** The PDF being worked on. It goes on being read while the reader is elsewhere. */
    let session = null
    /** What is on the page, while it is open. */
    let view = null
    let element = null
    /** Counts what was opened: a slow PDF does not take the place of the one picked after it. */
    let turn = 0

    function clear() {
      view?.close?.()
      view = null
      element?.classList.remove('desk', 'start', 'opens')
      element?.replaceChildren()
    }

    async function shelf() {
      const mine = ++turn
      clear()
      const { openShelf } = await import('./view/shelf.js')
      const books = await api.library.books()
      if (mine === turn && element) view = openShelf(api, t, store, element, { books, session, onPick: work })
    }

    async function sessionFor(book, isWanted, opening) {
      if (session?.book.id === book.id) return session
      const { openSession } = await import('./session.js')
      const { askPassword } = await import('./view/finish.js')
      if (!isWanted()) return null
      await session?.close()
      session = null
      let left = 0
      const made = await openSession(api, store, book, {
        t,
        async password(wrong) {
          opening?.hold(true)
          return askPassword(api, t, wrong).finally(() => opening?.hold(false))
        },
        onChange(what) {
          if (what !== 'scan' || session !== made) return
          const now = session.scansLeft()
          // Nobody is watching: say when it is done.
          if (left && !now && !element && !session.making) api.notice(t.allRead(book.title))
          left = now
        },
      })
      if (!isWanted()) {
        await made.close()
        return null
      }
      session = made
      return made
    }

    async function work(book) {
      const mine = ++turn
      const isWanted = () => mine === turn && !!element
      clear()
      // One that is open already is there at once.
      const opening = session?.book.id === book.id ? null : openingOf(api, t, element, book)
      view = opening
      let ready
      try {
        ready = await sessionFor(book, isWanted, opening)
      } catch (e) {
        if (!isWanted()) return
        const isLocked = e?.name === 'PasswordException'
        if (!isLocked) console.warn('The PDF could not be opened:', e)
        clear()
        element.replaceChildren(el('div', { class: 'ra-empty' }, el('p', {}, isLocked ? t.stillLocked : t.notOpened), el('button', { class: 'ghost', onclick: shelf }, t.all)))
        return
      }
      if (!ready || !isWanted()) return
      const [{ openDesk }, { openFinish }] = await Promise.all([import('./view/desk.js'), import('./view/finish.js'), opening?.follow(ready)])
      if (!isWanted()) return
      clear()
      view = openDesk(api, t, ready, element, {
        onBack: shelf,
        onMake: () => openFinish(api, t, ready, { onOpen: (id) => api.library.open(id) }),
      })
    }

    const page = api.addPage({
      id: 'convert',
      name: t.name,
      icon: 'swap',
      where: 'library',
      async open(place, given) {
        element = place
        const book = given?.id ? await api.library.book(given.id).catch(() => null) : session?.book
        if (book) await work(book)
        else await shelf()
      },
      close() {
        turn++
        clear()
        element = null
        session?.save()
      },
    })
    api.addBookAction({ id: 'convert', name: t.convert, icon: 'swap', formats: ['pdf'], run: (book) => page.show({ id: book.id }) })
    api.settings.onChange(() => session?.settle())
  },
}

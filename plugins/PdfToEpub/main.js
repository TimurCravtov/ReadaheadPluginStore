// PDF to EPUB: a page where a PDF from the library is read, looked over, and made into a book of flowing text. What reads
// it is in read/ (text, columns, tables) and ocr/ (scans), what writes the book in book/, and the screens in view/. A
// paper book becomes such a PDF first: photo/ makes flat pages out of photos, and draft.js keeps them.
import { draftSize } from './draft.js'
import { LOOK } from './look.js'
import { startMaking } from './making.js'
import { storeOf } from './store.js'
import { openingOf } from './view/opening.js'
import { soFar } from './view/progress.js'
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
      element?.classList.remove('desk', 'start', 'opens', 'scan', 'covered')
      element?.replaceChildren()
    }

    async function shelf() {
      const mine = ++turn
      clear()
      const { openShelf } = await import('./view/shelf.js')
      const [books, scanned] = await Promise.all([api.library.books(), draft ? draft.all().length : draftSize(api)])
      if (mine === turn && element) view = openShelf(api, t, store, element, { books, session, scanned, onPick: work, onScan: scan })
    }

    /** The paper book being photographed. Its pages go on being made flat while the reader is elsewhere. */
    let draft = null
    async function scan() {
      const mine = ++turn
      clear()
      const [{ openScan }, { openDraft }] = await Promise.all([import('./view/scan.js'), import('./draft.js')])
      const opened = draft ?? (await openDraft(api))
      // Two that were asked for at once are the same one.
      draft ??= opened
      if (mine !== turn || !element) return
      view = openScan(api, t, draft, element, {
        onBack: shelf,
        async onMade(book, hasCover, drop) {
          // It is known what each page is: the cover is no text to be read, and without one the first page is not a cover.
          // The words that were read already are not read again.
          const read = await draft.scans()
          const pages = read.map((scan, i) => ({ mode: hasCover && !i ? 'picture' : 'auto', turn: 0, tilt: scan?.tilt ?? 0, ...(scan && { scan, sure: scan.sure }) }))
          await store.keepBook(book.id, { about: { title: book.title, author: '', language: '', cover: hasCover ? 1 : 0 }, pages }, { scans: { all: pages.length - (hasCover ? 1 : 0), read: read.filter(Boolean).length }, toMake: false })
          await drop()
          if (element && mine === turn) await work(book)
          else api.notice(t.isMade(book.title))
        },
      })
    }

    /** `isQuiet`: the reader has not asked for it now, and is not asked for a password. */
    async function sessionFor(book, isWanted, { opening, isQuiet } = {}) {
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
          if (isQuiet) return null
          opening?.hold(true)
          return askPassword(api, t, wrong).finally(() => opening?.hold(false))
        },
        onChange(what) {
          if (what !== 'scan' || session !== made) return
          const now = session.scansLeft()
          // Nobody is watching: say when it is done.
          if (left && !now && !element && !session.job) api.notice(t.allRead(book.title))
          left = now
        },
      })
      if (!isWanted()) {
        await made.close()
        return null
      }
      session = made
      if (store.toMake().includes(book.id)) startMaking(api, t, made, { format: store.toMakeFormat(book.id) })
      made.listen((what) => {
        drawWidget()
        if (what === 'job' || what === 'scan') goOn()
      })
      return made
    }

    async function work(book, isMaking) {
      const mine = ++turn
      const isWanted = () => mine === turn && !!element
      clear()
      // One that is open already is there at once.
      const opening = session?.book.id === book.id ? null : openingOf(api, t, element, book)
      view = opening
      let ready
      try {
        ready = await sessionFor(book, isWanted, { opening })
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
      const finish = (format = 'epub') => openFinish(api, t, ready, { format, onOpen: (id) => api.library.open(id) })
      view = openDesk(api, t, ready, element, {
        onBack: shelf,
        onMake: finish,
      })
      if (isMaking && ready.job) finish(ready.job.format)
    }

    const page = api.addPage({
      id: 'convert',
      name: t.name,
      icon: 'swap',
      where: 'library',
      async open(place, given) {
        element = place
        // By its own name it opens at the start, where what is being worked on comes first.
        const book = given?.id ? await api.library.book(given.id).catch(() => null) : null
        if (book) await work(book, given?.isMaking)
        else if (given?.isScan) await scan()
        else await shelf()
      },
      close() {
        turn++
        clear()
        element = null
        session?.save()
        goOn()
      },
      back: () => view?.back?.() ?? false,
    })
    api.addBookAction({ id: 'convert', name: t.convert, icon: 'swap', formats: ['pdf'], run: (book) => page.show({ id: book.id }) })
    api.addCommand({ id: 'scan', name: t.scanBook, icon: 'camera', where: 'library', run: () => page.show({ isScan: true }) })
    api.settings.onChange(() => session?.settle())

    // ---- In the library: the book that is being made
    // A window of one book has no library, and must not make the same book again.
    const widget =
      app.window === 'library' &&
      api.addWidget({
        id: 'making',
        name: t.name,
        icon: 'swap',
        render() {
          const { job, book } = session ?? {}
          if (!job) return null
          const { line, part } = job.state === 'waiting' ? soFar(t, app, session) : job
          return { book: book.id, label: job.format === 'pdf' ? t.makingPdf : t.making, title: job.title, text: line, progress: part, open: () => page.show({ id: book.id, isMaking: true }) }
        },
      })
    let isDrawn = false
    let timer = 0
    function drawWidget() {
      // It is there at once, goes at once, and moves once a second.
      if (!widget || (!session?.job && !isDrawn)) return
      const draw = () => {
        timer = 0
        isDrawn = !!session?.job
        widget.refresh()
      }
      if (isDrawn !== !!session?.job) {
        clearTimeout(timer)
        draw()
      } else timer ||= setTimeout(draw, 1000)
    }

    /** Go on with a book that was being made when the app was closed, or another PDF was opened. */
    let isGoing = false
    async function goOn() {
      // Not while the reader is at work, or something else is being read.
      if (app.window !== 'library' || isGoing || element || session?.job || session?.scansLeft()) return
      const [id] = store.toMake()
      if (!id) return
      isGoing = true
      const mine = turn
      try {
        await sessionFor(await api.library.book(id), () => mine === turn, { isQuiet: true })
        drawWidget()
      } catch (e) {
        console.warn('A book could not be gone on with:', e)
        await store.forgetMaking(id)
      } finally {
        isGoing = false
      }
    }
    goOn()
  },
}

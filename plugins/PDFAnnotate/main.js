// PDF Annotate: writing on the pages of the open PDF, and saving that in the PDF itself. What can be drawn is in shapes.js,
// the pages and the bar in view.js, and reading and writing the file in work/, on a thread of its own.
import { LOOK } from './look.js'
import { openView, USUAL } from './view.js'
import { wordsIn } from './words.js'

/** How long after a change what is not saved yet is put aside. */
const ASIDE = 1500
/** The app shows the changed PDF by itself. This is how long that is waited for, so that nothing blinks in between. */
const SHOWN = 5000

export default {
  async onload(api) {
    const { el } = api
    const t = wordsIn(api.app.language)
    document.head.append(el('style', {}, LOOK))
    const warn = (e) => console.warn('PDF Annotate:', e)

    // ---- The thread

    let worker = null
    function work() {
      worker ??= api.thread('work/thread.js').then((thread) => {
        const waiting = new Map()
        let last = 0
        thread.onmessage = ({ data: { id, value, error, kind } }) => {
          const one = waiting.get(id)
          waiting.delete(id)
          if (error === undefined) one?.done(value)
          else one?.fail(Object.assign(new Error(error), { kind }))
        }
        const ask = (name, args, move = []) =>
          new Promise((done, fail) => {
            waiting.set(++last, { done, fail })
            thread.postMessage({ id: last, name, args }, move)
          })
        return {
          font: () => ask('font', []),
          read: (bytes) => ask('read', [bytes], [bytes.buffer]),
          write: (bytes, items) => ask('write', [bytes, items], [bytes.buffer]),
        }
      })
      worker.catch(() => (worker = null))
      return worker
    }
    let isFontHere = null
    const withFont = () =>
      (isFontHere ??= work()
        .then(({ font }) => font())
        .then(async (bytes) => document.fonts.add(await new FontFace('PDF Annotate', bytes).load())))

    // ---- What is not saved yet: kept on this device until it is

    const keyOf = (bookId) => `draft-${String(bookId).replace(/[^\w-]/g, '_')}`
    const drafts = {
      async load(bookId) {
        const bytes = await api.cache.get(keyOf(bookId))
        return bytes ? JSON.parse(new TextDecoder().decode(bytes)) : null
      },
      save: (bookId, items) => api.cache.set(keyOf(bookId), new TextEncoder().encode(JSON.stringify(items))),
      remove: (bookId) => api.cache.remove(keyOf(bookId)),
    }

    // ---- The layer

    /** What is being written on: { book, view, saved (as JSON), canSave, timer, saving }. */
    let now = null
    let prefs = USUAL

    async function open(root, layer) {
      const book = await api.reader.book()
      if (book?.format !== 'pdf') {
        api.notice(t.notPdf)
        return sheet.hide()
      }
      prefs = { ...USUAL, ...(await api.data.load().catch(() => null)) }
      const mine = (now = { book, layer, view: null, saved: '[]', canSave: false, isChanged: false, timer: 0, saving: null })
      mine.view = openView(api, root, layer, {
        t,
        prefs,
        onPrefs(next) {
          prefs = next
          api.data.save(next).catch(warn)
        },
        onChange() {
          mine.isChanged = true
          if (!mine.canSave) return
          clearTimeout(mine.timer)
          mine.timer = setTimeout(() => drafts.save(book.id, mine.view.items()).catch(warn), ASIDE)
        },
        onSave: () => done(mine),
      })
      withFont().then(() => mine.view.redraw()).catch(warn)
      mine.reading = read(mine)
      await mine.reading
    }

    async function read(mine) {
      const { book, view, layer } = mine
      try {
        const [bytes, draft, { read }] = await Promise.all([api.library.file(book.id), drafts.load(book.id).catch(() => null), work()])
        const { items, ids, signed } = await read(bytes)
        mine.saved = JSON.stringify(items)
        mine.canSave = true
        // The pages have them drawn in already: from here on they are drawn here, where they can be changed.
        if (ids.length && now === mine) await layer.hideMarks(ids).catch(warn)
        view.begin(draft ?? items)
        if (draft) mine.isChanged = true
        if (now !== mine) return
        if (draft) api.notice(t.restored)
        else if (signed) api.notice(t.signed)
      } catch (e) {
        warn(e)
        api.notice(t[e.kind] ?? t.broken)
        if (now === mine) sheet.hide()
      }
    }

    /** Put what was written into the PDF. False if it is not there now. */
    async function save(mine) {
      await mine.reading
      if (!mine.canSave) return false
      clearTimeout(mine.timer)
      const { book } = mine
      const items = mine.view.items()
      if (!mine.isChanged || JSON.stringify(items) === mine.saved) {
        await drafts.remove(book.id)
        return true
      }
      try {
        // First aside, should the app be closed while it is written.
        await drafts.save(book.id, items)
        const { write } = await work()
        const bytes = await write(await api.library.file(book.id), items)
        if (!(await api.library.replace(book.id, bytes))) {
          api.notice(t.kept)
          return false
        }
        mine.saved = JSON.stringify(items)
        mine.isChanged = false
        await drafts.remove(book.id)
        return true
      } catch (e) {
        warn(e)
        api.notice(t.failed)
        return false
      }
    }

    /** The reader is done: save, and leave the page once it shows what was saved. */
    async function done(mine) {
      if (mine.saving) return
      mine.view.finish()
      const { opened } = mine.layer
      const wasChanged = mine.isChanged
      mine.view.setBusy(true)
      mine.saving = save(mine)
      const isSaved = await mine.saving
      if (now !== mine) return
      if (!isSaved) {
        mine.saving = null
        mine.view.setBusy(false)
        return
      }
      if (wasChanged) {
        const end = Date.now() + SHOWN
        while (now === mine && mine.layer.opened === opened && Date.now() < end) await new Promise((r) => setTimeout(r, 50))
        api.notice(t.saved)
      }
      if (now === mine) sheet.hide()
    }

    const sheet = api.addPageLayer({
      id: 'sheet',
      name: t.layer,
      icon: 'pencil',
      open,
      /** Turned off with its keys, with Esc, or by closing the book: what was written is saved all the same. */
      async close() {
        const mine = now
        now = null
        if (!mine) return
        mine.view.close()
        if (!mine.saving) mine.saving = save(mine)
        await mine.saving
      },
    })

    async function toggle() {
      if (now) return done(now)
      const book = await api.reader.book()
      if (book?.format === 'pdf') await sheet.show()
      else api.notice(t.notPdf)
    }
    api.addCommand({ id: 'toggle', name: t.toggle, icon: 'pencil', hotkey: 'Ctrl+Alt+A', where: 'book', run: toggle })

    /** The book to write on once it is open. */
    let wanted = null
    api.on('book-open', (book) => {
      if (book?.id !== wanted) return
      wanted = null
      sheet.show().catch(warn)
    })
    api.addBookAction({
      id: 'write',
      name: t.writeOn,
      icon: 'pencil',
      formats: ['pdf'],
      async run(book) {
        wanted = book.id
        await api.library.open(book.id)
      },
    })
  },
}

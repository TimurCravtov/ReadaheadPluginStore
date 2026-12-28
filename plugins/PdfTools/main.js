// PDF Tools: a page with every tool, and a desk where a PDF is worked on. What each tool asks for is in tools/list.js,
// what it does in work/ (on a thread of its own), and the screens in view/.
import { LOOK } from './look.js'
import { openHome } from './view/home.js'

export default {
  async onload(api) {
    const { el } = api
    document.head.append(el('style', {}, LOOK))

    /** What is kept on this device: { signature: { sign, initials }, lately: [ids of tools] }. */
    let kept = null
    const store = {
      load: async () => (kept ??= (await api.data.load()) ?? {}),
      async save(what) {
        kept = { ...(await store.load()), ...what }
        await api.data.save(kept)
      },
      used(id) {
        store.load().then(({ lately = [] }) => lately[0] !== id && store.save({ lately: [id, ...lately.filter((o) => o !== id)].slice(0, 6) })).catch((e) => console.warn('What was used could not be kept:', e))
      },
    }

    /**
     * What is worked on, by where it is: { key, root, tab, view, work, isDesk, turn }. The plugin shows one tab at a time, and
     * the app closes the page when it goes to another. The work is put aside then, and is there when the tab comes back.
     */
    const all = new Map()
    let shown = null
    /** As many PDFs as this stay open behind the one on show, besides those with changes that are not saved. */
    const ASIDE = 3
    const HOME = 'tools'

    function clear(s) {
      s.view?.close()
      s.view = null
      s.isDesk = false
      s.root.className = 'ra-page'
      s.root.replaceChildren()
    }
    function end(s) {
      s.turn++
      clear(s)
      s.work?.end()
      s.work = null
      if (all.get(s.key) === s) all.delete(s.key)
    }
    const called = (s, title) => s.tab && page.renameTab(s.tab, title).catch((e) => console.warn('The tab keeps its name:', e))

    async function home(s) {
      const mine = ++s.turn
      s.work?.close()
      const { lately } = await store.load().catch(() => ({}))
      if (mine !== s.turn) return
      clear(s)
      called(s, 'PDF Tools')
      s.view = openHome(api, s.root, { onStart: (what) => start(s, what), lately })
    }

    async function start(s, { tool, book, file, isBeside }) {
      const [{ openDesk }, { bytesOf, nameOf, pickPdf }, { worker }] = await Promise.all([import('./view/desk.js'), import('./view/books.js'), import('./work/open.js')])
      let given = book || file ? { book, file } : null
      if (!given && !tool?.makes) {
        given = await pickPdf(api, { title: tool ? `${tool.name}: which PDF?` : undefined })
        if (!given) return
      }
      // Counts what was opened: a slow PDF does not take the place of the one picked after it.
      const mine = ++s.turn
      const isWanted = () => mine === s.turn
      clear(s)
      s.root.replaceChildren(el('div', { class: 'waits' }, el('i', {}), el('p', {}, given ? `Opening ${nameOf(given)}` : 'One moment')))
      try {
        s.work ??= await worker(api)
        const { work } = s
        await work.close()
        let doc = null
        let lock = null
        if (given) {
          const bytes = await bytesOf(api, given)
          doc = await work.open(bytes)
          while (doc.needsPassword) {
            const password = await askPassword(doc.isWrong)
            if (password === null) return isWanted() ? home(s) : undefined
            lock = { password, forbid: [] }
            doc = await work.open(bytes, password)
          }
        }
        if (!isWanted()) return
        clear(s)
        called(s, given ? nameOf(given) : 'PDF Tools')
        s.view = openDesk(api, work, s.root, { doc, lock, book, isBeside, name: given ? nameOf(given) : '', tool, store, onBack: () => home(s) })
        s.isDesk = true
      } catch (e) {
        console.warn('The PDF could not be opened:', e)
        if (!isWanted()) return
        clear(s)
        s.root.replaceChildren(el('div', { class: 'ra-empty' }, el('p', {}, e?.isSaid ? e.message : 'This PDF could not be opened'), el('p', {}, el('button', { onclick: () => home(s) }, 'All tools'))))
      }
    }

    const askPassword = (isWrong) =>
      new Promise((done) => {
        let given = null
        api.openDialog({
          title: 'This PDF has a password', width: 380,
          open(place, close) {
            const input = el('input', { type: 'password', autofocus: true, 'aria-label': 'Password', autocomplete: 'off' })
            place.append(el('form', { onsubmit(e) {
              e.preventDefault()
              given = input.value
              close()
            } }, isWrong ? el('p', { class: 'trouble' }, 'That is not the password') : null, input, el('div', { class: 'ra-buttons' }, el('button', { type: 'button', onclick: close }, 'Cancel'), el('button', { class: 'ra-main', type: 'submit' }, 'Open'))))
          },
          close: () => done(given),
        })
      })

    const page = api.addPage({
      id: 'tools',
      name: 'PDF Tools',
      icon: 'pdfGear',
      where: 'library',
      async open(place, given, { tab } = {}) {
        // The button of the library opens the page over the window: with tabs, one of them is the better place.
        if (!tab && !given && !all.has('') && (await inTab(null))) return
        const key = tab ?? given?.id ?? ''
        let s = all.get(key)
        const isNew = !s
        if (!s) all.set(key, (s = { key, tab, root: el('div', { class: 'ra-page' }), view: null, work: null, isDesk: false, turn: 0 }))
        // The last one used is the last one to be put away.
        all.delete(key)
        all.set(key, s)
        shown = s
        place.classList.add('holds')
        place.append(s.root)
        if (!isNew) return
        const book = given?.id ? await api.library.book(given.id).catch(() => null) : null
        // A page of the website is about one tool: it is at hand from the start.
        const tool = given?.tool ? (await import('./tools/list.js')).TOOLS.find((t) => t.id === given.tool) : undefined
        if (book || tool?.makes) await start(s, { book, tool, isBeside: given.beside })
        else await home(s)
      },
      close() {
        const s = shown
        shown = null
        if (!s) return
        const isUnsaved = !!s.view?.isUnsaved?.()
        if (!s.view || (!s.tab && !isUnsaved)) return end(s)
        s.root.remove()
        if (!s.tab) api.notice('Your changes are kept until you close Readahead')
        const rest = [...all.values()].filter((o) => !o.view?.isUnsaved?.())
        for (const o of rest.slice(0, Math.max(0, rest.length - ASIDE))) end(o)
      },
    })
    /** Open a PDF, or all the tools, in a tab. False if the app has no tabs, or they are turned off. */
    async function inTab(book, beside = false) {
      if (!page.openTab) return false
      const s = book && all.get(book.id)
      // Its tab went back to all the tools: the PDF was asked for.
      if (s && !s.isDesk) {
        if (s === shown) start(s, { book })
        else end(s)
      }
      return page.openTab({ key: book?.id ?? HOME, title: book?.title ?? 'PDF Tools', given: book ? { id: book.id, beside } : null, beside }).catch((e) => (console.warn('There is no tab:', e), false))
    }
    const openFor = async (book, beside) => (await inTab(book, beside)) || (await page.show(book ? { id: book.id } : null))
    api.addBookAction({ id: 'tools', name: 'PDF Tools', icon: 'pdfGear', formats: ['pdf'], run: (book) => openFor(book) })
    api.addCommand({
      id: 'beside', name: 'PDF Tools beside this book', icon: 'pdfGear', where: 'book',
      async run() {
        const book = await api.reader.book()
        await openFor(book?.format === 'pdf' ? book : null, true)
      },
    })
  },
}

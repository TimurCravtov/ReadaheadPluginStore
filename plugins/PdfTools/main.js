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

    let element = null
    let view = null
    let work = null
    /** Counts what was opened: a slow PDF does not take the place of the one picked after it. */
    let turn = 0
    function clear() {
      view?.close()
      view = null
      element?.classList.remove('home', 'desk', 'has-tool')
      element?.replaceChildren()
    }
    async function home() {
      const mine = ++turn
      work?.close()
      const { lately } = await store.load().catch(() => ({}))
      if (mine !== turn || !element) return
      clear()
      view = openHome(api, element, { onStart: start, lately })
    }

    async function start({ tool, book, file }) {
      const [{ openDesk }, { bytesOf, nameOf, pickPdf }, { worker }] = await Promise.all([import('./view/desk.js'), import('./view/books.js'), import('./work/open.js')])
      let given = book || file ? { book, file } : null
      if (!given && !tool?.makes) {
        given = await pickPdf(api, { title: tool ? `${tool.name}: which PDF?` : undefined })
        if (!given) return
      }
      const mine = ++turn
      const isWanted = () => mine === turn && !!element
      if (!isWanted()) return
      clear()
      element.replaceChildren(el('div', { class: 'waits' }, el('i', {}), el('p', {}, given ? `Opening ${nameOf(given)}` : 'One moment')))
      try {
        work ??= await worker(api)
        await work.close()
        let doc = null
        let lock = null
        if (given) {
          const bytes = await bytesOf(api, given)
          doc = await work.open(bytes)
          while (doc.needsPassword) {
            const password = await askPassword(doc.isWrong)
            if (password === null) return isWanted() ? home() : undefined
            lock = { password, forbid: [] }
            doc = await work.open(bytes, password)
          }
        }
        if (!isWanted()) return
        clear()
        view = openDesk(api, work, element, { doc, lock, name: given ? nameOf(given) : '', tool, store, onBack: home })
      } catch (e) {
        console.warn('The PDF could not be opened:', e)
        if (!isWanted()) return
        clear()
        element.replaceChildren(el('div', { class: 'ra-empty' }, el('p', {}, e?.isSaid ? e.message : 'This PDF could not be opened'), el('p', {}, el('button', { onclick: home }, 'All tools'))))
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
      icon: 'sliders',
      where: 'library',
      async open(place, given) {
        element = place
        const book = given?.id ? await api.library.book(given.id).catch(() => null) : null
        if (book) await start({ book })
        else await home()
      },
      close() {
        turn++
        clear()
        element = null
        work?.end()
        work = null
      },
    })
    api.addBookAction({ id: 'tools', name: 'PDF Tools', icon: 'sliders', formats: ['pdf'], run: (book) => page.show({ id: book.id }) })
  },
}

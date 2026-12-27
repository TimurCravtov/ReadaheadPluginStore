// An endless canvas for each book: notes, shapes, lines, drawings and pictures, with the book's highlights and characters
// among them. It is a page over the open book; in the library the same page lists every canvas.
import { addBars } from './bars.js'
import { openCanvas } from './canvas.js'
import { fileName, fromFile, smaller, toFile, toMarkdown } from './files.js'
import { boundsOf } from './geometry.js'
import { icon, svg } from './icons.js'
import { LOOK } from './look.js'
import { menusIn } from './menu.js'
import { addShelf, quoteOf } from './shelf.js'
import { MOST, storeOf } from './store.js'
import { KINDS, newId, PAPERS, sane } from './things.js'
import { wordsIn } from './words.js'

export default {
  onload(api) {
    const { el, app } = api
    const t = wordsIn(app.language)
    document.head.append(el('style', {}, LOOK))
    const store = storeOf(api, { failed: () => api.notice(t.full) })
    /** Put away what is on the page now. */
    let leave = () => {}

    /** The canvas of a book that was open last, or its first one, made now if there is none. */
    const boardFor = (book) => {
      const all = store.boardsOf(book.id)
      return (all.find((b) => b.id === store.lastOf(book.id)) ?? all.at(-1))?.id ?? store.addBoard(book, t.first)
    }

    const page = api.addPage({
      id: 'canvas',
      name: t.name,
      icon: 'grid',
      where: 'library',
      async open(element, given) {
        await store.ready()
        const book = given?.book ?? null
        if (book) showCanvas(element, book, given.board)
        else showAll(element)
      },
      async close() {
        leave()
        leave = () => {}
        store.tidy()
        await store.flush()
      },
    })
    const openFor = (book, board) => page.show({ book: { id: book.id, title: book.title, author: book.author }, board })

    api.addCommand({
      id: 'open',
      name: t.name,
      icon: 'grid',
      hotkey: 'Ctrl+Shift+K',
      where: 'book',
      async run() {
        const book = await api.reader.book()
        if (book) await openFor(book)
      },
    })
    api.addBookAction({ id: 'open', name: t.name, icon: 'grid', run: (book) => openFor(book) })
    api.addSelectionAction({
      id: 'add',
      name: t.add,
      icon: 'grid',
      async run({ bookId, text, cfi, progress }) {
        await store.ready()
        const book = await api.library.book(bookId)
        const at = await api.reader.position().catch(() => null)
        const marked = (await api.highlights.list(bookId).catch(() => [])).find((h) => h.cfi === cfi)
        const board = boardFor(book)
        store.putThing(board, newId(), sane({ ...quoteOf(bookId, { text: text.trim(), cfi, progress, color: marked?.color, note: marked?.note }, at?.chapter), ...freeSpot(board) }))
        await store.flush()
        api.notice(t.added(store.boards().find((b) => b.id === board).name))
      },
    })

    /** Where something added from the book goes: below the last quote, or right of everything. How tall things are is only
     *  known once they are drawn, so there is some room to spare. */
    function freeSpot(board) {
      const all = [...store.thingsOf(board).values()]
      const z = Math.max(0, ...all.map((x) => x.z)) + 1
      const boxes = all.filter((x) => x.t !== 'line').map((x) => ({ ...x, h: KINDS[x.t].grows ? Math.max(x.h, 40 + ((x.s?.length ?? 0) * (x.f ?? 15) * 0.9 * (x.f ?? 15)) / x.w) : x.h }))
      const last = all.filter((x) => x.t === 'quote').sort((a, b) => b.z - a.z)[0]
      if (last) {
        const { h } = boxes.find((b) => b.z === last.z && b.x === last.x)
        if (h) return { x: last.x, y: last.y + h + 40, z }
      }
      const whole = boundsOf(boxes)
      return whole ? { x: whole.x + whole.w + 40, y: whole.y, z } : { x: -160, y: -60, z }
    }

    /** A name that no other canvas of the book has. */
    function newName(book, wanted) {
      const names = new Set(store.boardsOf(book.id).map((b) => b.name))
      if (wanted && !names.has(wanted)) return wanted
      let n = names.size + 1
      while (names.has(wanted ? `${wanted} (${n})` : t.another(n))) n++
      return wanted ? `${wanted} (${n})` : t.another(n)
    }

    // ---- One canvas
    function showCanvas(element, book, wanted) {
      leave()
      const known = store.boardsOf(book.id)
      const id = known.some((b) => b.id === wanted) ? wanted : boardFor(book)
      const boardNow = () => store.boards().find((b) => b.id === id) ?? { name: '', paper: 'dots' }
      const root = el('div', { class: 'canvas' })
      element.replaceChildren(root)
      const c = openCanvas({ api, t, store, id, root })
      const menus = menusIn(root, el)
      c.closeMenu = menus.close

      // ---- Pictures
      async function addPictures(blobs, at) {
        const made = []
        for (const blob of blobs) {
          let picture
          try {
            picture = await smaller(blob)
          } catch (e) {
            console.warn(e)
            api.notice(t.badPicture)
            continue
          }
          if (store.used() + picture.d.length > MOST - 50_000) {
            api.notice(t.full)
            break
          }
          const by = Math.min(1, 360 / Math.max(picture.w, picture.h))
          const [w, h] = [picture.w * by, picture.h * by]
          const p = at ? { x: at.x - w / 2 + made.length * 30, y: at.y - h / 2 + made.length * 30 } : c.spare(w, h)
          made.push(c.add({ t: 'image', img: store.addPicture(picture.d), w, h, ...p }))
        }
        if (!made.length) return
        c.board.commit()
        c.setTool('select')
        c.select(made)
        c.see(made)
      }
      c.addPictures = addPictures
      const chooser = el('input', { type: 'file', accept: 'image/*', multiple: true, hidden: true, onchange: (e) => (addPictures([...e.target.files]), (e.target.value = '')) })
      const copies = el('input', {
        type: 'file', accept: '.json,application/json', hidden: true,
        async onchange(e) {
          const [file] = e.target.files
          e.target.value = ''
          const copy = file && fromFile(await file.text())
          if (!file) return
          if (!copy) return api.notice(t.notFile)
          if (store.used() + file.size > MOST) return api.notice(t.full)
          const names = Object.fromEntries(Object.entries(copy.pictures).map(([old, d]) => [old, store.addPicture(d)]))
          const things = Object.fromEntries(Object.entries(copy.things).map(([key, x]) => [key, x.img ? { ...x, img: names[x.img] ?? x.img } : x]))
          const board = store.addBoard(book, newName(book, copy.name))
          for (const [key, x] of Object.entries(things)) store.putThing(board, key, x)
          showCanvas(element, book, board)
        },
      })
      root.append(chooser, copies)

      const { undo, redo, bar, button, rule } = addBars(c, menus, { pickPictures: () => chooser.click() })
      const shelf = addShelf(c, book, { addPictures })
      c.go = (key) => {
        const x = c.board.get(key)
        if (!x?.cfi) return
        api.library.open(x.book ?? book.id, x.cfi).then(() => page.hide(), () => api.notice(t.gone))
      }

      // ---- The canvases of this book
      const { item, line, title } = menus
      function rename() {
        const field = el('input', {
          type: 'text', value: boardNow().name, maxlength: 80, 'aria-label': t.rename,
          onkeydown(e) {
            if (e.key !== 'Enter') return
            if (field.value.trim()) store.changeBoard(id, { name: field.value.trim() })
            menus.close()
            c.paint()
          },
        })
        menus.show(name, title(t.rename), field)
      }
      let sure = false
      function boardsMenu(e) {
        sure = false
        const list = () => [
          title(t.boards),
          ...store.boardsOf(book.id).map((b) => item({ name: b.name, icon: 'frame', on: b.id === id, run: () => b.id !== id && showCanvas(element, book, b.id) })),
          item({ name: t.newBoard, icon: 'plus', run: () => showCanvas(element, book, store.addBoard(book, newName(book), boardNow().paper)) }),
          line(),
          item({ name: t.rename, icon: 'text', run: rename }),
          item({
            name: t.removeBoard, icon: 'trash', danger: true, stays: true,
            run(press) {
              if (!sure) {
                sure = true
                press.currentTarget.querySelector('span').textContent = t.sure
                return
              }
              menus.close()
              leave()
              leave = () => {}
              store.removeBoard(id)
              showCanvas(element, book)
            },
          }),
        ]
        menus.show(e.currentTarget, ...list())
      }
      const save = (name, content) => api.saveFile(name, content).catch((e) => (console.warn(e), api.notice(t.notSaved)))
      function moreMenu(e) {
        const mb = (bytes) => (bytes / 1024 / 1024).toLocaleString(app.language, { maximumFractionDigits: 1 })
        menus.show(
          e.currentTarget,
          title(t.paper),
          el('div', { class: 'choices' }, PAPERS.map((p) => el('button', { class: p === boardNow().paper ? 'on' : null, onclick: () => (menus.close(), store.changeBoard(id, { paper: p }), c.paint()) }, t.papers[p]))),
          line(),
          item({ name: t.toWords, icon: 'text', run: () => save(fileName(book.title, boardNow().name, 'md'), toMarkdown(book.title, boardNow().name, c.board.things, c.boxOf)) }),
          item({ name: t.toFile, icon: 'copy', run: () => save(fileName(book.title, boardNow().name, 'json'), toFile(boardNow().name, c.board.things, store.picture)) }),
          item({ name: t.fromFile, icon: 'go', run: () => copies.click() }),
          line(),
          el('div', { class: 'ra-quiet' }, t.used(mb(store.used()), mb(MOST))),
        )
      }
      const name = el('button', { title: t.boards, onclick: boardsMenu }, el('span', {}, ''), icon('down', 14))
      root.append(bar('boards', name, rule(), undo, redo), bar('extra', button('book', t.fromBook, shelf.toggle), button('more', t.more, moreMenu)))

      const first = el('div', { class: 'first' }, el('h2', {}, t.start), el('p', {}, t.startText))
      root.append(first)

      let paper = ''
      let remembering
      const onSync = store.onChange(() => c.paint())
      c.onPaint(() => {
        const now = boardNow()
        name.firstChild.textContent = now.name
        if (now.paper !== paper) {
          c.stage.classList.remove(...PAPERS)
          c.stage.classList.add((paper = PAPERS.includes(now.paper) ? now.paper : 'dots'))
        }
        first.hidden = c.board.things.size > 0 || c.tool !== 'select'
        clearTimeout(remembering)
        remembering = setTimeout(() => store.remember(book.id, id, { ...c.view }), 400)
      })

      const view = store.viewOf(id)
      if (view && Number.isFinite(view.k) && view.k > 0) c.look(view)
      else {
        c.look({ x: c.size().w / 2, y: c.size().h / 2, k: 1 })
        if (c.board.things.size) c.fit()
      }
      leave = () => {
        clearTimeout(remembering)
        c.close()
        menus.stop()
        onSync()
        store.remember(book.id, id, { ...c.view })
      }
    }

    // ---- Every canvas
    /** A canvas as a few blocks of color. */
    function small(id) {
      const boxes = [...store.thingsOf(id).values()].filter((x) => x.t !== 'line')
      const whole = boundsOf(boxes)
      if (!whole) return svg('svg', { viewBox: '0 0 100 60' })
      const pad = Math.max(whole.w, whole.h) * 0.06 + 10
      return svg(
        'svg',
        { viewBox: `${whole.x - pad} ${whole.y - pad} ${whole.w + pad * 2} ${whole.h + pad * 2}`, 'aria-hidden': 'true' },
        ...boxes
          .sort((a, b) => (a.t === 'frame' ? 0 : 1) - (b.t === 'frame' ? 0 : 1) || a.z - b.z)
          .slice(-400)
          .map((x) => svg('rect', { class: `c-${x.c ?? 'gray'}`, x: x.x, y: x.y, width: x.w, height: x.h, rx: pad / 6, 'fill-opacity': x.t === 'frame' ? 0.3 : 1, transform: x.r ? `rotate(${x.r} ${x.x + x.w / 2} ${x.y + x.h / 2})` : null })),
      )
    }
    function showAll(element) {
      const draw = () => {
        const all = store.boards().reverse()
        element.replaceChildren(
          all.length ? el('h1', {}, t.every) : el('p', { class: 'ra-empty' }, t.none),
          el(
            'div',
            { class: 'every' },
            all.map((b) => el('button', { class: 'one', onclick: () => showCanvas(element, b.book, b.id) }, small(b.id), el('span', {}, el('strong', {}, b.book.title), el('small', {}, `${b.name} · ${t.things(store.thingsOf(b.id).size)}`)))),
          ),
        )
      }
      draw()
      leave = store.onChange(draw)
    }
  },
}

// The page: the cards there are, going through them, and making them from highlights.
import { answered, ankiOf, contextOf, dayOf, daysFrom, GRADES, nameOf, nextOf, piecesOf, queueOf } from './cards.js'
import { cardDialog } from './edit.js'
import { pickerOf } from './picker.js'

const SHOWN = 100
/** An answer that was wrong comes back after so many others. */
const SOON = 4
const plain = (text) => text.toLowerCase().normalize('NFD').replace(/\p{M}/gu, '')

export function cardsPage(api, t, store) {
  const { el } = api
  let box = null
  let view = 'home'
  let search = ''
  let most = SHOWN
  const today = () => dayOf(Date.now())
  const newADay = () => api.settings.get('newADay')
  const waiting = () => queueOf(store.all(), today(), newADay())

  const go = (to) => {
    view = to
    draw()
    box.scrollTop = 0
  }
  const back = (title) => el('div', { class: 'head' }, el('button', { class: 'ghost', onclick: () => go('home') }, `‹ ${t.all}`), title && el('h2', {}, title))
  const edit = (card) => cardDialog(api, t, store, { card })

  // ---- All of them
  const dueOf = (card) => {
    if (!card.first) return t.isNew
    const days = daysFrom(today(), card.due)
    return days <= 0 ? t.due : t.inDays(days)
  }
  async function saveAll() {
    if (await api.saveFile(`${t.fileName}.txt`, ankiOf(store.all().reverse()))) api.notice(t.inAnki)
  }
  function home() {
    const cards = store.all()
    const make = el('div', { class: 'ways' }, el('button', { onclick: () => go('highlights') }, t.fromHighlights), el('button', { onclick: () => cardDialog(api, t, store, { card: { kind: 'basic' } }) }, t.newCard), cards.length > 0 && el('button', { onclick: saveAll }, t.forAnki))
    if (!cards.length) return [el('div', { class: 'ra-empty' }, el('p', {}, t.none), make)]
    const count = waiting().length
    const next = nextOf(cards, today(), newADay())
    const rows = el('div', { class: 'rows-of' })
    const list = () => {
      const wanted = plain(search).split(/\s+/)
      const some = cards.filter((c) => wanted.every((w) => plain([c.front, c.back, c.context, c.text, c.book?.title].join(' ')).includes(w)))
      rows.replaceChildren(
        ...some.slice(0, most).map((c) => el('button', { class: 'ra-row', onclick: () => edit(c) }, el('span', {}, el('span', { class: 'name' }, nameOf(c)), el('span', { class: 'by ra-quiet' }, [c.book?.title, dueOf(c)].filter(Boolean).join(' · '))))),
        ...(some.length > most ? [el('button', { class: 'link', onclick: () => ((most += SHOWN), list()) }, t.more(some.length - most))] : []),
        ...(some.length ? [] : [el('p', { class: 'ra-quiet' }, t.notFound)]),
      )
    }
    list()
    return [
      el('section', { class: 'card' },
        el('div', { class: 'says' }, el('strong', {}, count ? t.toReview(count) : t.done), !count && next && el('span', { class: 'ra-quiet' }, t.next(next.count, daysFrom(today(), next.day)))),
        count > 0 && el('button', { class: 'ra-main', onclick: () => begin() }, t.review),
      ),
      make,
      el('div', { class: 'head' }, el('h2', {}, t.count(cards.length))),
      cards.length > 8 && el('input', { type: 'search', value: search, placeholder: t.search, 'aria-label': t.search, oninput: (e) => ((search = e.target.value), (most = SHOWN), list()) }),
      rows,
    ]
  }

  // ---- Going through them
  let queue = []
  let isShown = false
  let before = null
  function begin() {
    queue = waiting().map((c) => c.id)
    isShown = false
    before = null
    go('review')
  }
  const marked = (pieces, draw = (p) => el('mark', {}, p.text)) => pieces.map((p) => (p.isMarked ? draw(p) : p.text))
  async function answer(card, grade) {
    const next = answered(card, grade, today())
    const was = { card, queue: [...queue] }
    queue.shift()
    if (grade === 'again') queue.splice(SOON, 0, card.id)
    isShown = false
    before = was
    draw()
    await store.save(next).catch((e) => api.notice(String(e?.message ?? e)))
  }
  async function takeBack() {
    const { card, queue: was } = before
    queue = was
    before = null
    isShown = true
    await store.save(card)
    draw()
  }
  function review() {
    while (queue.length && !store.get(queue[0])) queue.shift()
    const undo = before && el('button', { class: 'ghost', onclick: takeBack }, t.undo)
    if (!queue.length) {
      // New cards, or ones that were waiting for tomorrow, may have come meanwhile.
      const next = nextOf(store.all(), today(), newADay())
      return [
        el('div', { class: 'head' }, back(), undo),
        el('div', { class: 'ra-empty' }, el('h2', {}, t.done), next && el('p', {}, t.next(next.count, daysFrom(today(), next.day))), el('p', { class: 'ways' }, el('button', { class: 'ra-main', 'data-first': true, onclick: () => go('home') }, t.all))),
      ]
    }
    const card = store.get(queue[0])
    const isCloze = card.kind === 'cloze'
    const pieces = isCloze ? piecesOf(card.text, card.hide) : []
    const face = isCloze
      ? el('p', { class: 'passage' }, isShown ? marked(pieces) : marked(pieces, () => el('span', { class: 'gap', role: 'img', 'aria-label': t.gap }, '…')))
      : [el('p', { class: 'front' }, card.front), card.context && el('p', { class: 'passage' }, marked(contextOf(card)))]
    const inBook = card.book && card.cfi && el('button', { class: 'link', onclick: () => api.library.open(card.book.id, card.cfi).catch(() => api.notice(t.noBook)) }, t.inBook)
    return [
      el('div', { class: 'head' }, back(), undo, el('span', { class: 'ra-quiet' }, t.left(queue.length))),
      el('section', { class: 'card face' },
        face,
        isShown && card.back && el('div', { class: card.back.includes('\n') ? 'answer lines' : 'answer' }, card.back),
        isShown && el('div', { class: 'of' }, card.book && el('span', { class: 'ra-quiet' }, card.book.title), inBook, el('button', { class: 'link', onclick: () => edit(card) }, t.change)),
      ),
      isShown
        ? el('div', { class: 'grades' }, GRADES.map((g) => el('button', { class: g === 'good' ? 'ra-main' : '', 'data-first': g === 'good' || null, 'data-grade': g, onclick: () => answer(card, g) }, el('span', {}, t.grades[g]), el('small', {}, g === 'again' ? t.soon : t.wait(answered(card, g, today()).days)))))
        : el('div', { class: 'grades' }, el('button', { class: 'ra-main', 'data-first': true, onclick: () => ((isShown = true), draw()) }, t.show)),
    ]
  }
  /** 1 to 4 answer, as in Anki. Space and Enter press the button that has the focus. */
  const keys = (e) => {
    if (view !== 'review' || !isShown || e.ctrlKey || e.altKey || e.metaKey || !/^[1-4]$/.test(e.key)) return
    e.preventDefault()
    box.querySelector(`[data-grade='${GRADES[e.key - 1]}']`)?.click()
  }

  // ---- From highlights
  let book = null
  const passages = el('div', { class: 'rows-of' })
  async function list() {
    const mine = book
    if (!mine) return void passages.replaceChildren()
    const found = await api.highlights.list(mine.id).catch(() => [])
    if (mine !== book) return
    const made = new Set(store.all().filter((c) => c.book?.id === mine.id).map((c) => c.cfi))
    const about = { id: mine.id, title: mine.title, author: mine.author }
    found.sort((a, b) => (a.progress ?? 2) - (b.progress ?? 2) || a.createdAt - b.createdAt)
    passages.replaceChildren(
      ...(found.length
        ? found.map((h) => {
            const text = h.text.replace(/\u00ad/g, '').replace(/\s+/g, ' ').trim()
            const note = h.note?.trim() ?? ''
            // A note is taken for the question, or for what a single word means.
            const isWord = text.length <= 60 && text.split(' ').length <= 3
            const card = { kind: note || isWord ? 'basic' : 'cloze', front: isWord ? text : note, back: isWord ? note : text, text, note, book: about, cfi: h.cfi }
            return el('div', { class: 'ra-row' },
              el('span', {}, el('span', { class: 'quote' }, text), note && el('span', { class: 'by ra-quiet' }, note)),
              made.has(h.cfi) ? el('span', { class: 'ra-chip' }, `✓ ${t.made}`) : el('button', { onclick: () => cardDialog(api, t, store, { card, language: mine.language, isWord: isWord && !note }) }, t.make),
            )
          })
        : [el('p', { class: 'ra-quiet' }, t.noHighlights)]),
    )
  }
  function highlights() {
    const choose = el('div', {}, el('p', { class: 'ra-quiet' }, t.looking))
    api.library.books().then((all) => {
      const read = all.filter((b) => b.lastReadAt).sort((a, b) => b.lastReadAt - a.lastReadAt)
      if (!read.length) return choose.replaceChildren(el('p', { class: 'ra-quiet' }, t.noHighlights))
      const picker = pickerOf(api, { label: t.book, find: t.searchBooks, none: t.notFound, options: read.map((b) => ({ value: b.id, name: b.title, about: b.author })), onPick: (id) => ((book = read.find((b) => b.id === id)), list()) })
      book = read.find((b) => b.id === book?.id) ?? read[0]
      picker.set(book.id)
      choose.replaceChildren(picker.element)
      list()
    })
    return [back(t.fromHighlights), choose, passages]
  }

  function draw() {
    if (!box) return
    const top = box.scrollTop
    box.replaceChildren(...{ home, review, highlights }[view]().filter(Boolean))
    box.scrollTop = top
    box.querySelector('[data-first]')?.focus({ preventScroll: true })
  }
  return {
    open(element, given) {
      box = element
      box.classList.add('cards')
      box.addEventListener('keydown', keys)
      if (given === 'review' && waiting().length) return begin()
      view = 'home'
      draw()
    },
    close: () => (box = null),
    /** A card was saved, here or elsewhere. What is open stays as it is. */
    changed() {
      if (view === 'highlights') list()
      else draw()
    },
  }
}

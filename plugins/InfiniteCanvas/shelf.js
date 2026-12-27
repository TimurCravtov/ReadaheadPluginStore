// What is in the book, to put on the canvas: the highlights, the people, and the cover. Pressed, one goes where one looks;
// pulled, it goes where it is let go.
import { icon } from './icons.js'

/** The names of the app's highlight colors are colors here too. */
export const quoteOf = (book, h, chapter = '') => ({
  t: 'quote', s: h.text, c: h.color ?? 'yellow', cfi: h.cfi, book, note: h.note || undefined,
  where: [chapter, h.progress != null && `${Math.round(h.progress * 100)} %`].filter(Boolean).join(' · '),
})
const personOf = (book, p) => ({ t: 'person', s: p.name, note: p.about || undefined, cfi: p.cfi || undefined, book })

const COLUMN = 5

export function addShelf(c, book, { addPictures }) {
  const { api, el, t, root } = c
  let node = null
  let tab = 'quotes'
  let find = ''
  let highlights = []
  let people = []

  const quotes = () => highlights.map((h) => [h.cfi, quoteOf(book.id, h)])
  const persons = () => people.map((p) => [p.id, personOf(book.id, p)])
  /** What is on the canvas already, by its place in the book and its words. */
  const there = () => new Set([...c.board.things.values()].filter((x) => x.book).map((x) => `${x.t} ${x.cfi} ${x.s}`))
  const nameOf = (x) => `${x.t} ${x.cfi} ${x.s}`

  function put(thing, at) {
    const p = at ? { x: at.x - 160, y: at.y - 40 } : c.spare(320, 130)
    const key = c.add({ ...thing, ...p })
    c.board.commit()
    c.setTool('select')
    c.select([key])
    c.see([key])
  }

  /** All that are not there yet, side by side in columns, in the order of the book. */
  function putAll(things) {
    const here = there()
    const left = things.map(([, x]) => x).filter((x) => !here.has(nameOf(x)))
    if (!left.length) return
    const start = c.room(320, 200)
    const columns = Math.min(COLUMN, Math.ceil(Math.sqrt(left.length)))
    const down = Array(columns).fill(start.y)
    const made = left.map((x) => {
      const n = down.indexOf(Math.min(...down))
      const key = c.add({ ...x, x: start.x + n * 350, y: down[n] })
      down[n] += c.boxOf(key).h + 26
      return key
    })
    c.board.commit()
    c.setTool('select')
    c.select(made)
    c.fit(made)
  }

  function row([, thing], here) {
    const words = `${thing.s}${thing.t === 'person' && thing.note ? `: ${thing.note}` : ''}`
    let ghost = null
    let from = null
    const inside = (e) => {
      const r = c.stage.getBoundingClientRect()
      const s = node.getBoundingClientRect()
      const on = (b) => e.clientX >= b.left && e.clientX <= b.right && e.clientY >= b.top && e.clientY <= b.bottom
      return on(r) && !on(s) ? c.toWorld({ x: e.clientX - r.left, y: e.clientY - r.top }) : null
    }
    const drop = () => {
      ghost?.remove()
      ghost = from = null
    }
    return el(
      'button',
      {
        class: `from-book c-${thing.c ?? 'plain'}`,
        // With a finger the list scrolls: pulling out is for the mouse and a pen.
        onpointerdown(e) {
          if (e.pointerType === 'touch' || e.button) return
          from = { x: e.clientX, y: e.clientY }
          e.currentTarget.setPointerCapture(e.pointerId)
        },
        onpointermove(e) {
          if (!from || (!ghost && Math.hypot(e.clientX - from.x, e.clientY - from.y) < 6)) return
          if (!ghost) root.append((ghost = el('div', { class: 'ghost-card' }, words)))
          Object.assign(ghost.style, { left: `${e.clientX - 30}px`, top: `${e.clientY - 20}px` })
        },
        onpointerup(e) {
          const at = ghost && inside(e)
          const pulled = !!ghost
          drop()
          if (at) put(thing, { x: at.x + 130, y: at.y + 20 })
          // The click that comes after it is not a press.
          if (pulled) e.currentTarget.addEventListener('click', (x) => x.stopImmediatePropagation(), { once: true, capture: true })
        },
        onpointercancel: drop,
        onclick: () => put(thing),
      },
      el('span', {}, words),
      here.has(nameOf(thing)) && icon('check', 15),
    )
  }

  function draw() {
    if (!node) return
    const all = tab === 'quotes' ? quotes() : persons()
    const here = there()
    const wanted = find.trim().toLowerCase()
    const shown = all.filter(([, x]) => !wanted || `${x.s} ${x.note ?? ''}`.toLowerCase().includes(wanted))
    list.replaceChildren(...(shown.length ? shown.map((x) => row(x, here)) : [el('p', { class: 'ra-empty' }, wanted ? t.nothingFound : tab === 'quotes' ? t.noQuotes : t.noPeople)]))
    everything.disabled = !shown.some(([, x]) => !here.has(nameOf(x)))
    tabs.replaceChildren(
      ...[['quotes', t.quotes, highlights.length], ['people', t.people, people.length]].map(([name, words, n]) =>
        el('button', { class: name === tab ? 'on' : null, 'aria-pressed': String(name === tab), onclick: () => ((tab = name), draw()) }, `${words} ${n || ''}`.trim()),
      ),
    )
  }
  const list = el('div', { class: 'all' })
  const tabs = el('div', { class: 'tabs' })
  const everything = el('button', { onclick: () => (putAll((tab === 'quotes' ? quotes() : persons()).filter(([, x]) => !find.trim() || `${x.s} ${x.note ?? ''}`.toLowerCase().includes(find.trim().toLowerCase()))), draw()) }, t.addAll)

  async function load() {
    ;[highlights, people] = await Promise.all([api.highlights.list(book.id), api.characters.list(book.id)])
    highlights.sort((a, b) => (a.progress ?? 0) - (b.progress ?? 0))
    draw()
  }
  async function cover() {
    const blob = await api.library.cover(book.id)
    if (blob) addPictures([blob])
    else api.notice(t.noCover)
  }

  c.closeShelf = () => {
    if (!node) return false
    node.remove()
    node = null
    return true
  }
  let last = ''
  c.onPaint(() => {
    const now = String(c.board.things.size)
    if (node && now !== last) draw()
    last = now
  })
  return {
    toggle() {
      if (c.closeShelf()) return
      node = el(
        'aside',
        { class: 'shelf appear', 'aria-label': t.fromBook },
        el('header', {}, el('h2', {}, t.fromBook), el('button', { class: 'ghost nav', title: t.close, 'aria-label': t.close, onclick: c.closeShelf }, icon('close', 17))),
        tabs,
        el('div', { class: 'find' }, el('input', { type: 'search', placeholder: t.search, 'aria-label': t.search, value: find, oninput: (e) => ((find = e.target.value), draw()) })),
        list,
        el('footer', {}, everything, el('button', { onclick: cover }, t.cover)),
      )
      root.append(node)
      draw()
      load().catch((e) => (console.warn(e), api.notice(t.notRead)))
    },
  }
}

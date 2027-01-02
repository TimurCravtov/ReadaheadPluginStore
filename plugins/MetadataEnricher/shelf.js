// The page for the whole library: books that lack something are looked up one after another, and what was found for sure
// waits there until the reader saves it.
import { changesFor, detailsOf, lacks, sureMatch } from './match.js'
import { changeList } from './view.js'

export function shelfPage(api, t, library, { save, undo, lastSaved, openBook, looked, sawBook }) {
  const { el } = api
  let box = null
  let books = []
  /** { at, of, isOn }: how far the search is. */
  let run = { at: 0, of: 0, isOn: false }
  let problem = ''
  /** What was found: { book, boxes }, and the books that nothing sure was found for. */
  let found = []
  let unsure = []
  const parts = {}

  const todo = () => books.filter((b) => lacks(b).length && !looked(b.id))

  async function look(list) {
    run = { at: 0, of: list.length, isOn: true }
    problem = ''
    draw()
    for (const book of list) {
      if (!run.isOn) break
      try {
        const wants = lacks(book)
        const sure = sureMatch(book, await library.find(book, 5))
        const description = sure && wants.includes('description') ? await library.description(sure.candidate.key) : ''
        const details = sure && detailsOf(sure.candidate, { description, edition: sure.isExact ? sure.candidate.edition : null })
        // Only what is empty: what the reader has is theirs. Of an edition only when it is the very one.
        const changes = details ? changesFor(book, details).filter((c) => c.isNew && (c.row !== 'description' || wants.includes('description'))) : []
        if (changes.length) found.push({ book, boxes: changeList(api, t, changes, () => true, drawFoot) })
        else if (!sure) unsure.push(book)
        await sawBook(book.id)
      } catch (e) {
        // Without the network every book would fail the same way.
        console.warn('Metadata Enricher:', e)
        problem = t.failed
        break
      }
      run.at++
      draw()
    }
    run.isOn = false
    draw()
  }

  const taken = () => found.map(({ book, boxes }) => ({ id: book.id, changes: boxes.taken() })).filter(({ changes }) => Object.keys(changes).length)

  function drawFoot() {
    if (!box) return
    const count = taken().length
    parts.foot.hidden = !found.length
    parts.save.textContent = t.saveBooks(count)
    parts.save.disabled = !count || run.isOn
  }

  function draw() {
    if (!box) return
    const left = todo().length
    const again = !left && books.filter((b) => lacks(b).length).length
    const top = box.scrollTop
    parts.head.replaceChildren(
      el('p', {}, run.isOn ? t.looking(run.at, run.of) : found.length ? t.found(found.length) : left ? t.toLook(left) : again ? t.allLooked(again) : t.complete),
      ...[
        !run.isOn && lastSaved() > 0 && el('button', { class: 'ghost', onclick: takeBack }, t.undo(lastSaved())),
        run.isOn
          ? el('button', { onclick: () => ((run.isOn = false), draw()) }, t.stop)
          : (left > 0 || again > 0) && el('button', { class: found.length ? '' : 'ra-main', onclick: () => look(left ? todo() : books.filter((b) => lacks(b).length && !isListed(b))) }, left ? t.lookUp : t.lookAgain),
      ].filter(Boolean),
    )
    parts.bar.hidden = !run.isOn
    parts.bar.firstChild.style.width = `${run.of ? (run.at / run.of) * 100 : 0}%`
    parts.wrong.hidden = !problem
    parts.wrong.textContent = problem
    // A card that is there stays as it is, with what the reader took out of it.
    parts.found.replaceChildren(...found.map((f) => (f.card ??= el('section', { class: 'card' }, el('h3', {}, f.book.title), f.book.author && el('p', { class: 'ra-quiet' }, f.book.author), f.boxes.element))))
    parts.unsure.replaceChildren(...(unsure.length
      ? [el('h2', {}, t.unsure(unsure.length)), el('p', { class: 'ra-quiet' }, t.unsureAbout), el('div', { class: 'unsure' }, unsure.map((b) =>
          el('button', { class: 'ra-row', onclick: () => openBook(b, () => ((unsure = unsure.filter((u) => u !== b)), draw())) }, el('span', {}, b.title, b.author && el('span', { class: 'ra-quiet' }, ` · ${b.author}`)), el('span', { class: 'ra-quiet' }, t.search))))]
      : []))
    drawFoot()
    box.scrollTop = top
  }
  const isListed = (b) => found.some((f) => f.book.id === b.id)

  async function keep() {
    const list = taken()
    parts.save.disabled = true
    try {
      const count = await save(list)
      found = []
      api.notice(t.saved(count))
    } catch (e) {
      problem = t.notSaved(String(e?.message ?? e))
    }
    await reload()
  }
  async function takeBack() {
    try {
      api.notice(t.undone(await undo()))
    } catch (e) {
      problem = t.notSaved(String(e?.message ?? e))
    }
    await reload()
  }
  async function reload() {
    books = await api.library.books()
    draw()
  }

  return {
    open(element) {
      box = element
      parts.head = el('div', { class: 'head' })
      parts.bar = el('div', { class: 'bar', hidden: true }, el('i'))
      parts.wrong = el('p', { class: 'wrong', role: 'alert', hidden: true })
      parts.found = el('div', { style: { display: 'flex', flexDirection: 'column', gap: '0.7rem' } })
      parts.unsure = el('div', { style: { display: 'flex', flexDirection: 'column', gap: '0.5rem' } })
      parts.save = el('button', { class: 'ra-main', onclick: keep })
      parts.foot = el('div', { class: 'foot', hidden: true }, el('span', { class: 'first ra-quiet' }, t.source), parts.save)
      box.append(parts.head, parts.bar, parts.wrong, parts.found, parts.unsure, parts.foot)
      reload().catch((e) => console.warn('Metadata Enricher:', e))
    },
    close: () => (box = null),
    /** The library changed: a book that is gone is not saved. */
    async refresh() {
      if (!box || run.isOn) return
      books = await api.library.books()
      const ids = new Set(books.map((b) => b.id))
      found = found.filter((f) => ids.has(f.book.id))
      unsure = unsure.filter((b) => ids.has(b.id))
      draw()
    },
  }
}

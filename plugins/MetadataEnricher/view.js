// One book: a search, what was found, and what of it to take.
import { changesFor, detailsOf, plain, sureMatch } from './match.js'
import { pickerOf } from './picker.js'

/** The boxes to tick for what would change, and what was ticked. `isOn(change)`: ticked at first. */
export function changeList(api, t, changes, isOn, onChange = () => {}) {
  const { el } = api
  const boxes = changes.map((change) => ({ change, box: el('input', { type: 'checkbox', class: 'tick', checked: isOn(change), onchange: onChange }) }))
  const words = (row, values) => (row === 'series' ? t.series(values.series, values.seriesIndex) : row === 'language' ? t.language(values.language) : values[row])
  const element = el('div', { class: 'changes' }, boxes.map(({ change: { row, was, now }, box }) => {
    const before = words(row, was)
    const long = row === 'description' ? ' long' : ''
    return el('label', { class: 'change' }, box, el('span', {}, el('span', { class: 'what' }, t.rows[row]), before && el('span', { class: `was${long}` }, before), el('span', { class: `now${long}` }, words(row, now))))
  }))
  return {
    element,
    /** The fields to change, with their values. */
    taken: () => Object.assign({}, ...boxes.filter(({ box }) => box.checked).map(({ change }) => change.now)),
  }
}

export function bookDialog(api, t, library, book, { save, onSaved = () => {} }) {
  const { el } = api
  return api.openDialog({
    title: t.find,
    width: 600,
    open(box, close) {
      let round = 0 // what comes back late, after another search, is not shown
      let found = []
      const field = (label, input) => el('label', { class: 'ra-field' }, el('span', { class: 'ra-field-label' }, label), input)
      const title = el('input', { type: 'text', value: book.title })
      const author = el('input', { type: 'text', value: book.author })
      const form = el('form', { class: 'find', onsubmit(e) {
        e.preventDefault()
        search({ title: title.value, author: author.value, isbn: '' })
      } }, field(t.rows.title, title), field(t.rows.author, author), el('button', { type: 'submit' }, t.search))
      const rest = el('div')
      const show = (...what) => rest.replaceChildren(...what.filter(Boolean))
      const failed = (again) => (e) => {
        console.warn('Metadata Enricher:', e)
        show(el('div', { class: 'state' }, el('p', { role: 'alert' }, t.failed), el('button', { onclick: again }, t.again)))
      }

      async function search(about) {
        const mine = ++round
        show(el('div', { class: 'state', role: 'status' }, t.searching))
        try {
          const list = await library.find(about)
          if (mine !== round) return
          found = list
          const sure = sureMatch({ ...book, ...about }, found)
          if (sure) await pick(sure.candidate, sure.isExact)
          else results()
        } catch (e) {
          if (mine === round) failed(() => search(about))(e)
        }
      }

      function results() {
        round++
        if (!found.length) return show(el('div', { class: 'state' }, el('p', {}, t.nothing)))
        show(el('div', { class: 'found' }, found.map((c) =>
          el('button', { class: 'ra-row', onclick: () => pick(c, false) },
            el('span', {}, el('span', { class: 'name' }, c.title), el('span', { class: 'by ra-quiet' }, [c.authors.join(', '), c.year, c.series && t.series(c.series, c.seriesIndex)].filter(Boolean).join(' · ')))),
        )))
      }

      async function pick(candidate, isExact) {
        const mine = ++round
        show(el('div', { class: 'state', role: 'status' }, t.reading))
        // Without one of them the rest is still of use.
        const or = (what, otherwise) => what.catch((e) => (console.warn('Metadata Enricher:', e), otherwise))
        const [description, editions] = await Promise.all([or(library.description(candidate.key), ''), isExact ? [] : or(library.editions(candidate.key), [])])
        if (mine !== round) return
        const own = book.language.slice(0, 2).toLowerCase()
        // The likeliest first: in the book's language, then with its title, then the newest.
        const likely = (e) => 2 * (!!own && e.language === own) + (plain(e.title) === plain(book.title))
        editions.sort((a, b) => likely(b) - likely(a) || b.published.localeCompare(a.published))
        const byKey = new Map(editions.map((e) => [e.key, e]))
        const list = el('div')
        const wrong = el('p', { class: 'wrong', role: 'alert', hidden: true })
        let boxes
        const draw = (edition) => {
          const details = detailsOf(candidate, { description: description || edition?.description, edition })
          const changes = changesFor(book, details)
          boxes = changeList(api, t, changes, (c) => c.isNew, count)
          list.replaceChildren(changes.length ? boxes.element : el('p', { class: 'ra-quiet' }, t.same))
          count()
        }
        const button = el('button', { class: 'ra-main', async onclick() {
          button.disabled = true
          try {
            await save([{ id: book.id, changes: boxes.taken() }])
            close()
            api.notice(t.saved(1))
            onSaved()
          } catch (e) {
            button.disabled = false
            wrong.hidden = false
            wrong.textContent = t.notSaved(String(e?.message ?? e))
          }
        } }, t.save)
        const count = () => (button.disabled = !Object.keys(boxes.taken()).length)
        const picker = editions.length > 0 && pickerOf(api, {
          label: t.edition, empty: t.noEdition, find: t.findEdition, none: t.nothing,
          options: [{ value: '', name: t.noEdition }, ...editions.map((e) => ({ value: e.key, name: [e.published, e.publisher].filter(Boolean).join(' · ') || e.title, about: [e.title, t.language(e.language), e.isbns[0]].filter(Boolean).join(' · ') }))],
          onPick: (key) => draw(byKey.get(key) ?? null),
        })
        draw(isExact ? candidate.edition : null)
        show(
          el('div', { class: 'head' }, el('div', {}, el('h2', {}, candidate.title), el('p', { class: 'ra-quiet' }, [candidate.authors.join(', '), candidate.year].filter(Boolean).join(' · '))), el('button', { class: 'ghost', onclick: results }, t.others)),
          picker && el('div', { class: 'ra-field', style: { marginTop: '0.8rem' } }, el('span', { class: 'ra-field-label' }, t.edition), picker.element, el('p', { class: 'ra-quiet' }, t.editionAbout)),
          el('div', { style: { margin: '0.8rem 0' } }, list),
          wrong,
          el('div', { class: 'foot' }, el('span', { class: 'first ra-quiet' }, t.source), el('button', { onclick: close }, t.cancel), button),
        )
      }

      box.append(form, rest)
      search({ title: book.title, author: book.author, isbn: book.isbn })
    },
  })
}

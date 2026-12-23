// The PDFs in the library, to pick one.

export async function openShelf(api, t, store, element, onPick) {
  const { el } = api
  const plain = (s) => String(s ?? '').toLowerCase().normalize('NFD').replace(/\p{M}/gu, '')
  const books = (await api.library.books()).filter((b) => b.format === 'pdf')
  // Those that are begun come first.
  books.sort((a, b) => store.hasBook(b.id) - store.hasBook(a.id) || a.title.localeCompare(b.title))
  const rows = books.map((b) =>
    el('button', { class: 'ra-row', onclick: () => onPick(b) }, el('span', {}, b.title, b.author ? el('span', { class: 'ra-quiet by' }, b.author) : null), store.hasBook(b.id) ? el('span', { class: 'ra-chip' }, t.begun) : null),
  )
  const find = el('input', {
    type: 'search',
    placeholder: t.find,
    'aria-label': t.find,
    oninput() {
      const words = plain(find.value).split(/\s+/)
      books.forEach((b, i) => (rows[i].hidden = !words.every((w) => plain(`${b.title} ${b.author}`).includes(w))))
    },
  })
  element.replaceChildren(
    ...(books.length ? [el('p', { class: 'ra-quiet' }, t.pick), ...(books.length > 9 ? [find] : []), el('div', { class: 'shelf' }, rows)] : [el('p', { class: 'ra-empty' }, t.noPdfs)]),
  )
}

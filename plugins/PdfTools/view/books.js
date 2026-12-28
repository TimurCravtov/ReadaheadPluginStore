// The PDFs of the library, to pick one from.

import { icon } from '../icons.js'

const lately = (b) => b.lastReadAt ?? b.addedAt ?? 0
const plain = (s) => String(s ?? '').toLowerCase().normalize('NFD').replace(/\p{M}/gu, '')
export const pdfsIn = async (api) => (await api.library.books()).filter((b) => b.format === 'pdf').sort((a, b) => lately(b) - lately(a))

const kept = new Map()
/** The cover of a book, once it is there. */
export function coverOf(api, book) {
  const { el } = api
  const face = el('span', { class: 'face' }, icon('pdf', 22))
  ;(async () => {
    if (!kept.has(book.id)) {
      const picture = await api.library.cover(book.id)
      kept.set(book.id, picture && URL.createObjectURL(picture))
    }
    if (kept.get(book.id)) face.replaceChildren(el('img', { src: kept.get(book.id), alt: '' }))
  })().catch((e) => console.warn('A cover could not be shown:', e))
  return face
}

/** A dialog with the PDFs. Gives back { book } or { file } from the device, or null. */
export async function pickPdf(api, { title = 'Pick a PDF' } = {}) {
  const { el } = api
  const books = await pdfsIn(api)
  return new Promise((done) => {
    let given = null
    const dialog = api.openDialog({
      title, width: 560,
      open(element, close) {
        const end = (what) => {
          given = what
          close()
        }
        const input = el('input', { type: 'file', accept: '.pdf,application/pdf', hidden: true, onchange: () => input.files[0] && end({ file: input.files[0] }) })
        const rows = books.map((b) => ({ b, node: el('button', { class: 'ra-row pick', onclick: () => end({ book: b }) }, el('span', { class: 'who' }, el('b', {}, b.title), el('small', { class: 'ra-quiet' }, b.author || ' ')), coverOf(api, b)) }))
        const list = el('div', { class: 'picks' }, rows.map((r) => r.node))
        const find = el('input', { type: 'search', placeholder: 'Find a PDF', 'aria-label': 'Find a PDF', oninput() {
          const words = plain(find.value).split(/\s+/)
          for (const { b, node } of rows) node.hidden = !words.every((w) => plain(`${b.title} ${b.author}`).includes(w))
        } })
        element.append(el('div', { class: 'pick-top' }, books.length > 5 ? find : el('p', { class: 'ra-quiet' }, books.length ? 'From your library, or from this device' : 'There is no PDF in your library yet'), el('button', { onclick: () => input.click() }, icon('folder', 16), 'This device')), list, input)
      },
      close: () => done(given),
    })
    void dialog
  })
}
export const bytesOf = async (api, given) => (given.file ? new Uint8Array(await given.file.arrayBuffer()) : api.library.file(given.book.id))
export const nameOf = (given) => (given.file ? given.file.name.replace(/\.pdf$/i, '') : given.book.title)

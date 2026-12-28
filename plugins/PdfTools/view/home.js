// The first page, as the library is: a field to search in, the PDFs one may begin with, and every tool below them.

import { icon } from '../icons.js'
import { TOOLS } from '../tools/list.js'
import { coverOf, pdfsIn, pickPdf } from './books.js'
import { openIndex } from './index.js'

/** As many PDFs as this are at hand, and the others in a dialog. */
const MOST = 12

/** `onStart({ tool, book, file })`: any of them may be missing. */
export function openHome(api, element, { onStart, lately = [] }) {
  const { el } = api
  let isOpen = true
  const input = el('input', { type: 'file', accept: '.pdf,application/pdf', hidden: true, onchange: () => input.files[0] && onStart({ file: input.files[0] }) })

  const books = el('div', { class: 'shelf' })
  const all = el('button', { class: 'ghost every', hidden: true, async onclick() {
    const given = await pickPdf(api)
    if (given && isOpen) onStart(given)
  } }, 'All PDFs', icon('down', 14))
  pdfsIn(api).then((list) => {
    if (!isOpen) return
    all.hidden = list.length <= MOST
    books.replaceChildren(
      el('button', { class: 'one new', title: 'Open a PDF from this device', onclick: () => input.click() }, el('span', { class: 'face' }, icon('plus', 24)), el('b', {}, 'Open a PDF'), el('small', {}, 'From this device')),
      ...list.slice(0, MOST).map((b) => el('button', { class: 'one', title: b.title, onclick: () => onStart({ book: b }) }, coverOf(api, b), el('b', {}, b.title), el('small', {}, b.author || 'Unknown author'))),
    )
  }).catch((e) => console.warn('The library could not be read:', e))

  const index = openIndex(api, { tools: TOOLS, lately, press: (t) => onStart({ tool: t }) })
  element.classList.add('home')
  element.replaceChildren(el('header', { class: 'home-top' }, index.find, all), books, el('div', { class: 'index' }, index.nav, index.cards), input)
  const unwatch = index.watch(element)
  return {
    close() {
      isOpen = false
      unwatch()
      element.classList.remove('home')
    },
  }
}

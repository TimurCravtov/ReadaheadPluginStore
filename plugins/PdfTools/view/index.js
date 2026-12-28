// All tools, by group, as Readahead's settings are: the groups to go to at the side or along the top, and a card for each.

import { icon, iconOf } from '../icons.js'
import { found, GROUPS } from '../tools/list.js'

const ICONS = { lately: 'clock', pages: 'copy', parts: 'join', layout: 'crop', write: 'edit', mark: 'marker', sign: 'sign', scan: 'scan', turn: 'swap', file: 'pdf' }
const SHORT = { lately: 'Lately', pages: 'Pages', parts: 'Split', layout: 'Layout', write: 'Write', mark: 'Mark', sign: 'Sign', scan: 'Scans', turn: 'Convert', file: 'File' }

/**
 * `press(tool)`: one was chosen. `isShort`: there is little room, so the groups have short names. Gives back { find, nav,
 * cards }, to be put where they belong, `input`, and `watch(scroller)`: what the cards scroll in.
 */
export function openIndex(api, { tools, press, lately = [], isShort = false }) {
  const { el } = api
  const last = lately.map((id) => tools.find((t) => t.id === id)).filter(Boolean)
  const groups = [...(last.length ? [['lately', 'Used lately', last]] : []), ...Object.entries(GROUPS).map(([id, name]) => [id, name, tools.filter((t) => t.group === id)])]
  const cards = el('div', { class: 'cards' })
  const input = el('input', { type: 'search', placeholder: isShort ? 'Find a tool' : `Find one of ${tools.length} tools`, 'aria-label': 'Find a tool', oninput: draw, onkeydown(e) {
    if (e.key === 'Enter' && input.value.trim()) cards.querySelector('.tool')?.click()
  } })
  const lineOf = (t, isLong) => el('button', { class: `tool${isLong ? ' long' : ''}`, title: t.about, 'data-tool': t.id, onclick: () => press(t) }, iconOf(t.id, 18), el('span', {}, el('b', {}, t.name), isLong ? el('small', {}, t.about) : null))

  /** Where a press led to: a short group at the end does not reach the top, and is the one chosen all the same. */
  let pressed = null
  let scroller = null
  const tabs = groups.map(([id, name]) => el('button', { type: 'button', 'data-group': id, title: name, onclick() {
    if (input.value) {
      input.value = ''
      draw()
    }
    pressed = id
    mark()
    const isStill = document.documentElement.classList.contains('no-motion')
    cards.querySelector(`[data-of="${id}"]`)?.scrollIntoView({ block: 'start', behavior: isStill ? 'auto' : 'smooth' })
  } }, el('span', { class: 'ic' }, icon(ICONS[id], 18)), el('span', { class: 'n' }, isShort ? SHORT[id] : name)))
  const nav = el('nav', { class: 'groups', 'aria-label': 'Groups of tools' }, tabs)

  function mark() {
    const top = (scroller?.getBoundingClientRect().top ?? 0) + 90
    const seen = [...cards.children].filter((c) => c.dataset.of && c.getBoundingClientRect().top <= top).at(-1)
    const id = input.value.trim() ? null : pressed ?? seen?.dataset.of ?? groups[0][0]
    for (const t of tabs) {
      const isOn = t.dataset.group === id
      if (isOn && !t.classList.contains('active') && nav.scrollWidth > nav.clientWidth) nav.scrollTo({ left: t.offsetLeft - nav.clientWidth / 2 + t.offsetWidth / 2 })
      t.classList.toggle('active', isOn)
      if (isOn) t.setAttribute('aria-current', 'true')
      else t.removeAttribute('aria-current')
    }
  }
  function draw() {
    const words = input.value.trim()
    if (words) {
      const list = found(words, tools)
      cards.replaceChildren(el('section', {}, list.length ? el('div', { class: 'tools' }, list.map((t) => lineOf(t, true))) : el('p', { class: 'ra-quiet' }, 'No tool has these words')))
    } else cards.replaceChildren(...groups.map(([id, name, list]) => el('section', { 'data-of': id }, el('h2', {}, name), el('div', { class: 'tools' }, list.map((t) => lineOf(t))))))
    mark()
  }
  draw()
  const byHand = () => (pressed = null)
  return {
    cards, nav, input, mark,
    find: el('label', { class: 'find' }, icon('search', 15), input),
    /** Once it is on the page: the group that is seen is the one marked. */
    watch(it) {
      scroller = it
      it.addEventListener('scroll', mark, { passive: true })
      for (const kind of ['wheel', 'touchmove', 'keydown']) it.addEventListener(kind, byHand, { passive: true })
      mark()
      return () => {
        it.removeEventListener('scroll', mark)
        for (const kind of ['wheel', 'touchmove', 'keydown']) it.removeEventListener(kind, byHand)
      }
    },
  }
}

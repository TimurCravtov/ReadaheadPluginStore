// A field that opens a list to pick from, with a search where the list is long. It lies over the rest of the dialog, above or
// below the field, and is no larger than the room there: nothing can be shown beyond the dialog's edge.

const SEARCHED = 8
/** Pixels: the most a list takes, and what is left free around it. */
const TALLEST = 340
const GAP = 6
const plain = (text) => String(text ?? '').toLowerCase().normalize('NFD').replace(/\p{M}/gu, '')

/**
 * `options`: [{ value, name, about, face }], where `face` makes a picture for it once it is in sight. Gives back { element,
 * value, set(value), add(option), close() }; `onPick(value)` is told what the reader picks, and not what is set.
 */
export function pickerOf(api, { label, empty = '', find, none, options, onPick }) {
  const { el } = api
  let value = null
  const shown = el('span', { class: 'chosen' }, empty)
  const button = el('button', { type: 'button', class: 'picker', 'aria-haspopup': 'listbox', 'aria-expanded': 'false', 'aria-label': label, onclick: () => (list.hidden ? open() : close()) }, shown)
  const search = el('input', { type: 'search', placeholder: find, 'aria-label': find, oninput: filter })
  const rows = el('div', { class: 'rows', role: 'listbox', 'aria-label': label })
  const nothing = el('p', { class: 'ra-quiet', role: 'status', hidden: true }, none)
  const list = el('div', { class: 'list', hidden: true }, search, rows, nothing)
  const element = el('div', { class: 'picking', onkeydown: move, onfocusout: (e) => e.relatedTarget && !element.contains(e.relatedTarget) && close() }, button, list)
  const all = new Map()

  const watcher = new IntersectionObserver((seen) => {
    for (const { target, isIntersecting } of seen) {
      if (!isIntersecting) continue
      watcher.unobserve(target)
      all.get(target.dataset.value)?.option.face(target.querySelector('.face'))
    }
  }, { root: rows, rootMargin: '200px' })

  function add(option, isFirst) {
    const { name, about, face } = option
    all.get(option.value)?.row.remove()
    const row = el('button', { type: 'button', class: 'row', role: 'option', 'aria-selected': 'false', 'data-value': option.value, onclick() {
      set(option.value)
      close()
      button.focus()
      onPick(option.value)
    } }, face ? el('span', { class: 'face' }) : null, el('span', { class: 'of' }, el('span', { class: 'name' }, name), about ? el('span', { class: 'by' }, about) : null))
    all.set(option.value, { option, row, words: plain(`${name} ${about ?? ''}`) })
    if (isFirst) rows.prepend(row)
    else rows.append(row)
    if (face) watcher.observe(row)
    search.hidden = all.size < SEARCHED
  }
  function set(next) {
    all.get(value)?.row.setAttribute('aria-selected', 'false')
    value = next
    const now = all.get(value)
    now?.row.setAttribute('aria-selected', 'true')
    shown.textContent = now?.option.name ?? empty
    button.classList.toggle('is-empty', !now)
  }
  function filter() {
    const wanted = plain(search.value).split(/\s+/)
    let count = 0
    for (const { row, words } of all.values()) {
      row.hidden = !wanted.every((w) => words.includes(w))
      if (!row.hidden) count++
    }
    nothing.hidden = count > 0
  }
  const outside = (e) => element.contains(e.target) || close()
  function place() {
    const { top, bottom } = button.getBoundingClientRect()
    const box = element.closest('.ra-dialog')?.getBoundingClientRect()
    const above = top - Math.max(0, box?.top ?? 0) - GAP * 2
    const below = Math.min(innerHeight, box?.bottom ?? Infinity) - bottom - GAP * 2
    const isAbove = below < TALLEST && above > below
    list.classList.toggle('above', isAbove)
    list.style.maxHeight = `${Math.min(TALLEST, isAbove ? above : below)}px`
  }
  function open() {
    list.hidden = false
    place()
    addEventListener('pointerdown', outside, true)
    addEventListener('resize', place)
    button.setAttribute('aria-expanded', 'true')
    search.value = ''
    filter()
    const now = all.get(value)?.row
    now?.scrollIntoView({ block: 'nearest' })
    // On a phone the keyboard would cover the list at once.
    if (api.app.mobile) return
    if (search.hidden) (now ?? rows.firstElementChild)?.focus()
    else search.focus()
  }
  function close() {
    list.hidden = true
    removeEventListener('pointerdown', outside, true)
    removeEventListener('resize', place)
    button.setAttribute('aria-expanded', 'false')
  }
  function move(e) {
    if (list.hidden) return
    if (e.key === 'Escape') {
      // Only the list is closed, and not the dialog.
      e.preventDefault()
      e.stopPropagation()
      close()
      return button.focus()
    }
    const visible = [...rows.children].filter((r) => !r.hidden)
    if (e.key === 'Enter' && e.target === search) {
      e.preventDefault()
      return visible[0]?.click()
    }
    if (e.key !== 'ArrowDown' && e.key !== 'ArrowUp') return
    e.preventDefault()
    const at = visible.indexOf(document.activeElement)
    const next = at + (e.key === 'ArrowDown' ? 1 : -1)
    if (next < 0 && !search.hidden) search.focus()
    else visible[Math.max(0, Math.min(visible.length - 1, next))]?.focus()
  }

  for (const option of options) add(option)
  set(null)
  return { element, set, add: (option) => add(option, true), close, get value() { return value } }
}

/** A few ways side by side, one of which is chosen: { element, value, set(options, value) } with options [[value, name]]. */
export function choiceOf(api, label) {
  const { el } = api
  const element = el('div', { class: 'choice', role: 'radiogroup', 'aria-label': label })
  const choice = {
    element,
    value: null,
    set(options, value) {
      const buttons = options.map(([v, name]) => el('button', { type: 'button', role: 'radio', onclick: () => mark(v) }, name))
      const mark = (v) => {
        choice.value = v
        buttons.forEach((b, i) => b.setAttribute('aria-checked', String(options[i][0] === v)))
      }
      element.replaceChildren(...buttons)
      mark(value)
    },
  }
  return choice
}

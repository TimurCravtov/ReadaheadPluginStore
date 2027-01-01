// A field to type in, with the notes of the vault under it to pick from.

const MOST = 60
const plain = (text) => text.toLowerCase().normalize('NFD').replace(/\p{M}/gu, '')

/** `list()` gives what there is to pick, once it is needed. */
export function suggestOf(api, { label, value, list, onInput }) {
  const { el } = api
  let all = null
  const input = el('input', { type: 'text', 'aria-label': label, autocomplete: 'off', spellcheck: false, value, onclick: open, oninput() { onInput?.(); box.hidden = true; open() } })
  const rows = el('div', { class: 'rows', role: 'listbox', 'aria-label': label })
  const box = el('div', { class: 'list', hidden: true }, rows)
  const element = el('div', { class: 'picking', onkeydown: move, onfocusout: (e) => element.contains(e.relatedTarget) || (box.hidden = true) }, input, box)
  function show() {
    const wanted = plain(input.value).split(/\s+/)
    // What is there already is no search: then all of them are shown.
    const isOne = all?.includes(input.value)
    const some = (all ?? []).filter((p) => isOne || wanted.every((w) => plain(p).includes(w))).slice(0, MOST)
    rows.replaceChildren(...some.map((path) => el('button', { type: 'button', class: 'row', role: 'option', 'aria-selected': String(path === input.value), onclick() {
      input.value = path
      box.hidden = true
      onInput?.()
    } }, el('span', { class: 'of' }, el('span', { class: 'name' }, path.split('/').at(-1).replace(/\.md$/i, '')), path.includes('/') ? el('span', { class: 'by' }, path.split('/').slice(0, -1).join('/')) : null))))
    box.hidden = !some.length
    if (box.hidden) return
    const { top, bottom } = input.getBoundingClientRect()
    const around = element.closest('.ra-dialog').getBoundingClientRect()
    const below = Math.min(innerHeight, around.bottom) - bottom - 12
    const above = top - Math.max(0, around.top) - 12
    const isAbove = below < 200 && above > below
    box.classList.toggle('above', isAbove)
    box.style.maxHeight = `${Math.max(120, Math.min(300, isAbove ? above : below))}px`
  }
  async function open() {
    if (!box.hidden) return
    all ??= (await list().catch(() => [])).sort((a, b) => a.localeCompare(b))
    if (element.contains(document.activeElement)) show()
  }
  function move(e) {
    if (box.hidden) {
      if (e.key === 'ArrowDown') open()
      return
    }
    if (e.key === 'Escape') {
      e.preventDefault()
      e.stopPropagation()
      box.hidden = true
      return
    }
    if (e.key !== 'ArrowDown' && e.key !== 'ArrowUp') return
    e.preventDefault()
    const buttons = [...rows.children]
    const next = buttons.indexOf(document.activeElement) + (e.key === 'ArrowDown' ? 1 : -1)
    if (next < 0) input.focus()
    else buttons[Math.min(next, buttons.length - 1)].focus()
  }
  return { element, input, forget: () => (all = null) }
}

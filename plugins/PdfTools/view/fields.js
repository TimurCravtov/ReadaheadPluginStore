// The options of a tool, or of what is put on the page: drawn from what tools/list.js says of them.

import { icon } from '../icons.js'

/**
 * `values` is what they are now, and is changed in place: `onChange(key)` is told after. Gives back { element, draw() }:
 * `draw` shows the values anew when they were changed from elsewhere.
 */
export function openFields({ el }, fields, values, onChange) {
  const element = el('div', { class: 'fields' })
  const drawn = fields.map((f) => {
    const id = `f-${f.key}-${Math.random().toString(36).slice(2, 7)}`
    const set = (v) => {
      values[f.key] = v
      seen()
      onChange(f.key)
    }
    const input = DRAW[f.type]({ el, f, id, set, get: () => values[f.key], values, onChange })
    const about = f.about || f.says ? el('small', { class: 'ra-quiet' }, f.about ?? '') : null
    const node = f.type === 'toggle'
      ? el('label', { class: 'switch' }, el('span', {}, f.name), input.element)
      : el('div', { class: `ra-field${f.half ? ' half' : ''}${f.short ? ' short' : ''}` }, el('label', { class: 'ra-field-label', for: id }, f.name, input.beside ?? ''), input.element, about ?? '')
    return { f, node, about, show: input.show }
  })
  function seen() {
    for (const { f, node, about } of drawn) {
      node.hidden = !!f.when && !f.when(values)
      if (f.says) about.textContent = f.says[values[f.key]] ?? ''
    }
  }
  function draw() {
    for (const d of drawn) d.show()
    seen()
  }
  element.append(...drawn.map((d) => d.node))
  draw()
  return { element, draw }
}

const DRAW = {
  text({ el, f, id, set, get }) {
    const input = el('input', { id, type: f.isSecret ? 'password' : 'text', autocomplete: 'off', spellcheck: 'false', 'data-key': f.key, oninput: () => set(input.value) })
    return { element: withOffers({ el, f, set }, input), show: () => input.value !== String(get() ?? '') && (input.value = get() ?? '') }
  },
  area({ el, f, id, set, get }) {
    const input = el('textarea', { id, rows: f.rows ?? 2, 'data-key': f.key, spellcheck: 'false', oninput: () => set(input.value) })
    return { element: input, show: () => input.value !== String(get() ?? '') && (input.value = get() ?? '') }
  },
  number({ el, f, id, set, get }) {
    const show = () => document.activeElement !== input && (input.value = Math.round(get() * 100) / 100)
    const input = el('input', { id, type: 'number', min: f.min, max: f.max, step: f.step ?? 1, inputmode: 'decimal', 'data-key': f.key, oninput() {
      const v = Number(input.value)
      if (input.value !== '' && Number.isFinite(v)) set(Math.max(f.min ?? -Infinity, Math.min(f.max ?? Infinity, v)))
    }, onchange: () => (input.value = get()) })
    return { element: el('span', { class: 'with-unit' }, input, f.unit ? el('i', {}, f.unit) : ''), show }
  },
  range({ el, f, id, set, get }) {
    const said = el('output', {})
    const show = () => {
      input.value = get()
      said.textContent = `${get()}${f.unit}`
    }
    const input = el('input', { id, type: 'range', min: f.min, max: f.max, 'data-key': f.key, oninput() {
      set(Number(input.value))
      show()
    } })
    return { element: input, beside: said, show }
  },
  color({ el, f, id, set, get }) {
    const pick = (c) => {
      set(c)
      show()
    }
    const input = el('input', { id, type: 'color', 'data-key': f.key, oninput: () => pick(input.value) })
    const offers = (f.offers ?? []).map((c) => el('button', { class: 'dot', type: 'button', title: c, 'aria-label': c, style: { background: c }, onclick: () => pick(c) }))
    const hex = el('span', { class: 'hex' })
    const show = () => {
      input.value = get()
      hex.textContent = offers.length ? '' : get()
      for (const [i, o] of offers.entries()) o.setAttribute('aria-pressed', String(f.offers[i] === get()))
    }
    return { element: el('span', { class: 'colors' }, input, hex, offers), show }
  },
  toggle({ el, f, id, set, get }) {
    const input = el('input', { id, type: 'checkbox', role: 'switch', 'data-key': f.key, onchange: () => set(input.checked) })
    return { element: input, show: () => (input.checked = !!get()) }
  },
  /** Bold and italic. A press leaves the words picked that it is for. */
  looks({ el, f, id, values, onChange }) {
    const buttons = [['bold', 'Bold', 'Ctrl+B'], ['italic', 'Italic', 'Ctrl+I']].map(([key, name, keys]) => el('button', { type: 'button', class: `is-${key}`, title: `${name} (${keys})`, 'aria-label': name, 'data-look': key, onpointerdown: (e) => e.preventDefault(), onmousedown: (e) => e.preventDefault(), onclick() {
      values[key] = !values[key]
      show()
      onChange(key)
    } }, name[0]))
    const show = () => buttons.forEach((b) => b.setAttribute('aria-pressed', String(!!values[b.dataset.look])))
    return { element: el('div', { class: 'looks', id, role: 'group', 'aria-label': f.name }, buttons), show }
  },
  choice({ el, f, id, set, get }) {
    const list = Object.entries(f.options)
    const length = list.reduce((sum, [, name]) => sum + name.length + 3, 0)
    if (list.length <= 6 && length <= (f.half ? 16 : 38)) {
      const show = () => buttons.forEach((b, i) => b.setAttribute('aria-checked', String(list[i][0] === String(get()))))
      const buttons = list.map(([value, name]) => el('button', { type: 'button', role: 'radio', 'data-value': value, onclick() {
        set(value)
        show()
      } }, name))
      return { element: el('div', { class: 'choices', id, role: 'radiogroup', 'aria-label': f.name, 'data-key': f.key }, buttons), show }
    }
    const input = el('select', { id, 'data-key': f.key, onchange: () => set(input.value) }, list.map(([value, name]) => el('option', { value }, name)))
    return { element: input, show: () => (input.value = get()) }
  },
  several({ el, f, id, set, get }) {
    const boxes = Object.entries(f.options).map(([value, name]) => {
      const input = el('input', { type: 'checkbox', 'data-value': value, onchange: () => set(boxes.filter((b) => b.input.checked).map((b) => b.value)) })
      return { value, input, node: el('label', { class: 'tick' }, input, name) }
    })
    return { element: el('div', { class: 'ticks', id, 'data-key': f.key }, boxes.map((b) => b.node)), show: () => boxes.forEach((b) => (b.input.checked = get().includes(b.value))) }
  },
}

/** What is often written there, for a press. */
function withOffers({ el, f, set }, input) {
  if (!f.offers) return input
  const wordsOf = (o) => (o === 'today' ? new Date().toLocaleDateString() : o)
  return el('div', { class: 'offered' }, input, el('div', { class: 'offers' }, f.offers.map((o) => el('button', { type: 'button', class: 'ra-chip', onclick() {
    input.value = wordsOf(o)
    set(input.value)
  } }, o === 'today' ? 'Today' : o))))
}

/** Files a tool needs, from the library or from the device. `list` is changed in place. */
export function openFiles(api, about, list, onChange, pickBook) {
  const { el } = api
  const take = async (files) => {
    const read = await Promise.all([...files].map(async (f) => ({ name: f.name, type: f.type, bytes: new Uint8Array(await f.arrayBuffer()), keep: about.keep })))
    if (about.many) list.push(...read)
    else list.splice(0, list.length, ...read.slice(0, 1))
    draw()
    onChange()
  }
  const input = el('input', { type: 'file', accept: about.accept, multiple: !!about.many, hidden: true, async onchange() {
    if (input.files.length) await take(input.files)
    input.value = ''
  } })
  const names = el('ul', { class: 'files' })
  const change = (what) => () => {
    what()
    draw()
    onChange()
  }
  const buttons = el('div', { class: 'from' },
    about.accept === '.pdf' ? el('button', { type: 'button', async onclick() {
      const file = await pickBook()
      if (file) await take([file])
    } }, icon('book', 16), 'Library') : '',
    el('button', { type: 'button', onclick: () => input.click() }, icon('folder', 16), about.many ? 'Add files' : 'Pick a file'))
  function draw() {
    names.replaceChildren(...list.map((f, i) => el('li', {}, el('span', { title: f.name }, f.name),
      about.many && i ? el('button', { type: 'button', class: 'ghost nav', title: 'Further up', 'aria-label': `${f.name} further up`, onclick: change(() => list.splice(i - 1, 0, ...list.splice(i, 1))) }, icon('up', 14)) : '',
      el('button', { type: 'button', class: 'ghost nav', title: 'Take off', 'aria-label': `Take off ${f.name}`, onclick: change(() => list.splice(i, 1)) }, icon('close', 14)))))
  }
  draw()
  return { element: el('div', { class: 'ra-field', 'data-key': 'files' }, el('span', { class: 'ra-field-label' }, about.name), names, buttons, input), draw, take }
}

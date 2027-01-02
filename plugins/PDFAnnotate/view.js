// What is over the pages while they are written on: what was drawn, and the bar with the tools.

import { ASCENT, boundsOf, DESCENT, isOn, LEADING, linesOf, MARKER, moved, svgPath } from './shapes.js'
import { icon, svg } from './icons.js'

const INKS = ['#1d1d1b', '#d9383a', '#e8790c', '#2e9e5b', '#2f6fde', '#8a4fd3']
const MARKERS = ['#ffd400', '#ff9f43', '#7ed957', '#5ac8fa', '#ff7ac2', '#b794f6']
const WIDTHS = [1, 2, 3.5, 6]
const MARKER_WIDTHS = [8, 13, 20, 30]
const SIZES = [11, 14, 18, 26]
const SHAPES = ['arrow', 'line', 'rect', 'oval']
const TOOLS = [['select', 'V'], ['pen', 'P'], ['marker', 'M'], ['eraser', 'E'], ['text', 'T'], ['shape', 'S']]
/** What each tool draws with until the reader picks something else. */
export const USUAL = {
  tool: 'pen', shape: 'arrow',
  pen: { c: '#d9383a', w: 2 }, marker: { c: '#ffd400', w: 13 }, text: { c: '#2f6fde', f: 14 }, shapes: { c: '#d9383a', w: 2 },
}
const MOST_STEPS = 200
const TEXT_ROOM = 12
const round = (v) => Math.round(v * 100) / 100

/**
 * Write on the pages `layer` has. `prefs` is what was picked last; `onPrefs` is told of another choice, `onChange` of every
 * change to what is drawn, and `onSave` when the reader is done.
 */
export function openView(api, root, layer, { t, prefs, onPrefs, onChange, onSave }) {
  const { el } = api
  const isMobile = api.app.mobile
  let items = []
  let [past, future] = [[], []]
  let chosen = null
  let options = false
  let busy = false
  let now = { ...USUAL, ...prefs }

  const sheets = el('div', { class: 'sheets' })
  const bar = el('div', { class: 'tools', role: 'toolbar', 'aria-label': t.layer })
  const turns = [['before', 'left', () => api.reader.previous()], ['after', 'right', () => api.reader.next()]].map(([name, picture, run]) =>
    el('button', { class: `turn ${name}`, title: t[name], 'aria-label': t[name], onclick: () => (finish(), run()) }, icon(picture, 22)))
  root.tabIndex = -1
  root.append(sheets, ...turns, bar)

  // ---- The pages

  /** Of each page on screen: its elements, where it is, and the item each element is of. */
  const pages = new Map()
  const at = (index) => layer.pages.find((p) => p.index === index)

  function place() {
    for (const [index, page] of pages) if (!at(index)) (page.sheet.remove(), pages.delete(index))
    for (const p of layer.pages) {
      let page = pages.get(p.index)
      if (!page) {
        const paper = svg('svg', {})
        page = { sheet: el('div', { class: 'sheet' }, paper), paper, nodes: new Map() }
        pages.set(p.index, page)
        sheets.append(page.sheet)
        draw(p.index)
      }
      const { shown } = p
      Object.assign(page.sheet.style, { left: `${shown.x}px`, top: `${shown.y}px`, width: `${shown.width}px`, height: `${shown.height}px` })
      Object.assign(page.paper.style, { left: `${p.x - shown.x}px`, top: `${p.y - shown.y}px`, width: `${p.width}px`, height: `${p.height}px` })
      page.paper.setAttribute('viewBox', `0 0 ${round(p.width / p.scale)} ${round(p.height / p.scale)}`)
    }
    sheets.classList.toggle('inverted', layer.inverted)
    bar.classList.toggle('dark-pages', layer.inverted)
    for (const b of turns) b.hidden = layer.scrolls
    if (typing) putTyping()
  }

  function nodeOf(item) {
    const node = svg('g', { class: 'item', 'data-id': item.id })
    if (item.t === 'text') {
      const b = boundsOf(item)
      const down = item.f * ((LEADING - ASCENT - DESCENT) / 2 + ASCENT)
      node.append(
        svg('rect', { x: b.x0, y: b.y0, width: b.x1 - b.x0, height: b.y1 - b.y0 }),
        svg('text', { fill: item.c, 'font-size': item.f }, ...item.l.map((line, i) => svg('tspan', { x: item.x, y: round(item.y + i * item.f * LEADING + down) }, line || ' '))),
      )
    } else {
      const d = svgPath(item)
      node.append(svg('path', { d, stroke: item.c, 'stroke-width': item.w, 'stroke-opacity': item.m ? MARKER : null }), svg('path', { d, class: 'hit', 'stroke-width': item.w + 10 }))
    }
    return node
  }

  /** Draw a page: only what is new or different on it. */
  function draw(index) {
    const page = pages.get(index)
    if (!page) return
    const here = items.filter((i) => i.page === index && i.id !== typing?.item.id)
    if (drawing?.item.page === index && drawing.isShown) here.push(drawing.item)
    const left = new Map(page.nodes)
    for (const item of here) {
      const was = left.get(item.id)
      left.delete(item.id)
      if (was?.item === item) page.paper.append(was.node)
      else {
        const node = nodeOf(item)
        was?.node.remove()
        page.paper.append(node)
        page.nodes.set(item.id, { item, node })
      }
    }
    for (const [id, { node }] of left) (node.remove(), page.nodes.delete(id))
    page.paper.querySelector('.around')?.remove()
    const one = chosen && here.find((i) => i.id === chosen)
    if (one) {
      const b = boundsOf(one)
      page.paper.append(svg('rect', { class: 'around', x: b.x0 - 4, y: b.y0 - 4, width: b.x1 - b.x0 + 8, height: b.y1 - b.y0 + 8, rx: 3 }))
    }
  }
  const drawAll = () => pages.forEach((_, index) => draw(index))

  // ---- What is drawn, and going back

  function change(next, { isStep = true } = {}) {
    if (isStep) {
      past.push(items)
      if (past.length > MOST_STEPS) past.shift()
      future = []
    }
    items = next
    if (chosen && !items.some((i) => i.id === chosen)) chosen = null
    drawAll()
    showBar()
    onChange(items)
  }
  const put = (item) => change(items.some((i) => i.id === item.id) ? items.map((i) => (i.id === item.id ? item : i)) : [...items, item])
  const remove = (id) => change(items.filter((i) => i.id !== id))
  function step(from, to) {
    finish()
    if (!from.length) return
    to.push(items)
    const next = from.pop()
    change(next, { isStep: false })
  }
  const undo = () => step(past, future)
  const redo = () => step(future, past)
  const choose = (id) => {
    if (chosen === id) return
    chosen = id
    options = false
    drawAll()
    showBar()
  }

  // ---- The bar

  const chosenItem = () => items.find((i) => i.id === chosen)
  /** What the colours and sizes are for: the tool, or what is chosen. */
  function subject() {
    const one = now.tool === 'select' ? chosenItem() : null
    if (one) return { kind: one.t === 'text' ? 'text' : one.m ? 'marker' : 'pen', ...one }
    if (now.tool === 'shape') return { kind: 'pen', ...now.shapes }
    return now[now.tool] ? { kind: now.tool, ...now[now.tool] } : null
  }
  function set(what) {
    const one = now.tool === 'select' ? chosenItem() : null
    if (one) return put(fitted({ ...one, ...what }))
    const key = now.tool === 'shape' ? 'shapes' : now.tool
    now = { ...now, [key]: { ...now[key], ...what } }
    onPrefs(now)
    if (typing) (Object.assign(typing.item, what), putTyping())
    showBar()
  }
  function pick(tool) {
    const again = now.tool === tool
    finish()
    now = { ...now, tool }
    options = again ? !options : tool === 'shape'
    if (tool !== 'select') chosen = null
    onPrefs(now)
    drawAll()
    showBar()
  }

  /** A button. The keyboard stays where it is when one is pressed, so that words can change colour while they are typed. */
  const button = (name, title, run, inside = icon(name), more = {}) => el('button', { type: 'button', title, 'aria-label': title, onclick: run, ...more }, inside)
  function showBar() {
    const s = subject()
    const shape = now.tool === 'shape'
    const name = (tool, key) => (isMobile ? t[tool] : `${t[tool]} (${key})`)
    const pill = el(
      'div',
      { class: 'pill' },
      TOOLS.map(([tool, key]) => button(tool, name(tool, key), () => pick(tool), icon(tool === 'shape' ? now.shape : tool), { 'aria-pressed': String(now.tool === tool) })),
      el('hr'),
      chosenItem() ? button('trash', isMobile ? t.remove : `${t.remove} (Delete)`, () => remove(chosen)) : null,
      button('', t.color, () => ((options = !options), showBar()), el('span', { class: `dot${layer.inverted ? ' inverts' : ''}`, style: `--c: ${s?.c ?? 'transparent'}` }), { disabled: !s, 'aria-expanded': String(options && !!s) }),
      el('hr'),
      button('undo', isMobile ? t.undo : `${t.undo} (Ctrl+Z)`, undo, undefined, { disabled: !past.length }),
      button('redo', isMobile ? t.redo : `${t.redo} (Ctrl+Shift+Z)`, redo, undefined, { disabled: !future.length }),
      el('button', { type: 'button', class: 'main', title: isMobile ? t.save : `${t.save} (Ctrl+S)`, 'aria-label': busy ? t.saving : t.save, onclick: () => onSave() }, icon('check', 18), el('span', {}, busy ? t.saving : t.save)),
    )
    bar.replaceChildren(...(options && s ? [optionsFor(s, shape)] : []), pill)
    root.className = `ra-layer on-${now.tool}${busy ? ' busy' : ''}`
  }
  function optionsFor(s, shape) {
    const radio = (isOn) => ({ role: 'radio', 'aria-checked': String(isOn) })
    const isText = s.kind === 'text'
    const values = isText ? SIZES : s.kind === 'marker' ? MARKER_WIDTHS : WIDTHS
    const value = isText ? s.f : s.w
    const key = isText ? 'f' : 'w'
    const sample = (v) => (isText ? el('span', { style: `font-size: ${9 + v * 0.45}px; font-weight: 600; line-height: 1` }, 'A') : el('span', { class: 'wide', style: `height: ${s.kind === 'marker' ? v * 0.55 : v * 1.3}px` }))
    return el(
      'div',
      { class: 'options' },
      shape && el('div', { role: 'radiogroup', 'aria-label': t.shape }, SHAPES.map((name) => button(name, t[name], () => ((now = { ...now, shape: name }), onPrefs(now), showBar()), undefined, radio(now.shape === name)))),
      el('div', { class: `colors${layer.inverted ? ' inverts' : ''}`, role: 'radiogroup', 'aria-label': t.colors }, (s.kind === 'marker' ? MARKERS : INKS).map((c) => el('button', { type: 'button', class: 'color', style: `--c: ${c}`, 'aria-label': c, onclick: () => set({ c }), ...radio(s.c === c) }))),
      el('div', { role: 'radiogroup', 'aria-label': isText ? t.sizes : t.widths }, values.map((v) => button('', String(v), () => set({ [key]: v }), sample(v), radio(value === v)))),
    )
  }
  bar.addEventListener('pointerdown', (e) => {
    e.stopPropagation()
    e.preventDefault()
  })

  // ---- Typing

  /** { item, field, isNew } while words are typed. */
  let typing = null
  const pen = document.createElement('canvas').getContext('2d')
  const measure = (size) => {
    pen.font = `100px 'PDF Annotate', sans-serif`
    return (words) => (pen.measureText(words).width * size) / 100
  }
  /** Words with the lines they are on and how much room they take. They go no further than the edge of the page. */
  function fitted(item) {
    if (item.t !== 'text') return item
    const page = at(item.page)
    const room = page ? Math.max(40, page.width / page.scale - item.x - TEXT_ROOM) : Math.max(40, item.wide)
    const wide = measure(item.f)
    const l = linesOf(item.s, room, wide)
    return { ...item, l, wide: round(Math.max(...l.map(wide), 4)) }
  }
  function type(item, isNew) {
    finish()
    const field = el('textarea', { class: 'typing', rows: 1, placeholder: t.typeHere, 'aria-label': t.text, spellcheck: false, value: item.s ?? '', oninput: putTyping, onblur: () => document.hasFocus() && finish() })
    field.addEventListener('pointerdown', (e) => e.stopPropagation())
    typing = { item: { ...item }, field, isNew }
    chosen = null
    root.append(field)
    putTyping()
    drawAll()
    showBar()
    field.focus()
    field.setSelectionRange(field.value.length, field.value.length)
  }
  function putTyping() {
    const { item, field } = typing
    const p = at(item.page)
    field.hidden = !p
    if (!p) return
    const k = p.scale
    const room = Math.max(40, p.width / k - item.x - TEXT_ROOM) * k
    const needs = Math.max(...(field.value || t.typeHere).split('\n').map(measure(item.f))) * k + 2
    Object.assign(field.style, { left: `${p.x + item.x * k}px`, top: `${p.y + item.y * k}px`, width: `${Math.min(room + 1, needs)}px`, fontSize: `${item.f * k}px`, lineHeight: LEADING, color: item.c, filter: layer.inverted ? 'invert(0.93) hue-rotate(180deg)' : '', height: '0' })
    field.style.height = `${field.scrollHeight}px`
  }
  /** What is typed is on the page from here on. */
  function finish() {
    if (!typing) return
    const { item, field, isNew } = typing
    typing = null
    const s = field.value.replace(/\s+$/, '')
    field.remove()
    root.focus()
    if (!s) return isNew ? (drawAll(), showBar()) : remove(item.id)
    const next = fitted({ ...item, s })
    const was = items.find((i) => i.id === item.id)
    if (was && was.s === next.s && was.c === next.c && was.f === next.f) return drawAll()
    put(next)
  }

  // ---- The hand

  /** What is being drawn, or moved: { kind, id, item, … }. */
  let drawing = null
  let erased = null
  const fingers = new Map()
  let pinch = null
  /** A pen was used: then a finger moves the page, and a hand resting on it draws nothing. */
  let hasPen = false
  let isSpace = false

  const placeOf = (e, p) => ({ x: round((e.clientX - p.x) / p.scale), y: round((e.clientY - p.y) / p.scale) })
  const pageUnder = (e) => layer.pages.find(({ shown: s }) => e.clientX >= s.x && e.clientX <= s.x + s.width && e.clientY >= s.y && e.clientY <= s.y + s.height)
  const newId = () => crypto.randomUUID()
  /** How near something has to be to be touched, in points: a finger is not as exact as a mouse. */
  const near = (e, p) => (e.pointerType === 'mouse' ? 4 : 10) / p.scale
  const itemAt = (e, p) => {
    const { x, y } = placeOf(e, p)
    return items.findLast((i) => i.page === p.index && isOn(i, x, y, near(e, p)))
  }

  function down(e) {
    if (busy || e.target.closest('.tools, .turn, .typing')) return
    if (e.pointerType === 'pen') hasPen = true
    root.setPointerCapture(e.pointerId)
    if (e.pointerType === 'touch') {
      fingers.set(e.pointerId, { x: e.clientX, y: e.clientY })
      if (fingers.size > 1 || hasPen) return startPinch()
    }
    if (drawing || erased) return
    if (e.button === 1 || e.button === 2 || isSpace) {
      e.preventDefault()
      drawing = { kind: 'pan', id: e.pointerId, x: e.clientX, y: e.clientY }
      root.classList.add('pans')
      return
    }
    if (e.button !== 0) return
    const wasTyping = !!typing
    finish()
    if (options) {
      options = false
      showBar()
    }
    const p = pageUnder(e)
    if (!p) return choose(null)
    const { x, y } = placeOf(e, p)
    const { tool } = now
    if (tool === 'eraser') {
      erased = { id: e.pointerId, before: items, x: e.clientX, y: e.clientY }
      return erase(e)
    }
    if (tool === 'select') {
      const item = itemAt(e, p)
      choose(item?.id ?? null)
      if (item) drawing = { kind: 'move', id: e.pointerId, item, from: item, x, y, before: items }
      return
    }
    if (tool === 'text') {
      e.preventDefault()
      const item = itemAt(e, p)
      // A press beside what was typed only ends it.
      if (item?.t === 'text') return type(item, false)
      if (!wasTyping) type({ id: newId(), page: p.index, t: 'text', x, y: round(Math.max(0, y - now.text.f * 0.65)), s: '', ...now.text }, true)
      return
    }
    const base = { id: newId(), page: p.index }
    if (tool === 'shape') drawing = { kind: 'shape', id: e.pointerId, item: { ...base, ...({ arrow: { t: 'line', h: 1 }, line: { t: 'line' } }[now.shape] ?? { t: now.shape }), ...now.shapes, p: [x, y, x, y] } }
    else drawing = { kind: 'ink', id: e.pointerId, isShown: true, item: { ...base, t: 'ink', ...(tool === 'marker' && { m: 1 }), ...now[tool], p: [x, y] } }
    draw(p.index)
  }

  function move(e) {
    if (fingers.has(e.pointerId)) fingers.set(e.pointerId, { x: e.clientX, y: e.clientY })
    if (pinch) return movePinch()
    if (erased?.id === e.pointerId) return erase(e)
    if (drawing?.id !== e.pointerId) return
    const d = drawing
    if (d.kind === 'pan') {
      layer.scrollBy(d.x - e.clientX, d.y - e.clientY)
      return Object.assign(d, { x: e.clientX, y: e.clientY })
    }
    const p = at(d.item.page)
    if (!p) return
    const { x, y } = placeOf(e, p)
    if (d.kind === 'move') {
      if (!d.isMoved && Math.hypot(x - d.x, y - d.y) * p.scale < 3) return
      d.isMoved = true
      d.item = moved(d.from, x - d.x, y - d.y)
      items = d.before.map((i) => (i.id === d.item.id ? d.item : i))
    } else if (d.kind === 'shape') {
      const [fx, fy] = d.item.p
      d.isShown = Math.hypot(x - fx, y - fy) * p.scale > 4
      d.item = { ...d.item, p: [fx, fy, ...(e.shiftKey ? straight(d.item, fx, fy, x, y) : [x, y])] }
    } else {
      const places = d.item.p.slice()
      // Shift: one straight line, as along a ruler.
      if (e.shiftKey) places.splice(2, Infinity, ...straight({ t: 'line' }, places[0], places[1], x, y))
      else
        for (const c of e.getCoalescedEvents?.().length ? e.getCoalescedEvents() : [e]) {
          const { x, y } = placeOf(c, p)
          if (Math.hypot(x - places.at(-2), y - places.at(-1)) * p.scale >= 1.5) places.push(x, y)
        }
      d.item = { ...d.item, p: places }
    }
    later(d.item.page)
  }
  /** With Shift a line goes along or across, or right between, and a shape is as wide as it is high. */
  function straight(item, fx, fy, x, y) {
    const [dx, dy] = [x - fx, y - fy]
    if (item.t !== 'line') {
      const size = Math.max(Math.abs(dx), Math.abs(dy))
      return [round(fx + Math.sign(dx || 1) * size), round(fy + Math.sign(dy || 1) * size)]
    }
    const turn = (Math.round(Math.atan2(dy, dx) / (Math.PI / 4)) * Math.PI) / 4
    const long = dx * Math.cos(turn) + dy * Math.sin(turn)
    return [round(fx + Math.cos(turn) * long), round(fy + Math.sin(turn) * long)]
  }
  /** The mouse may move more often than the screen is drawn. */
  let due = 0
  function later(page) {
    due ||= requestAnimationFrame(() => {
      due = 0
      draw(page)
    })
  }

  function up(e) {
    fingers.delete(e.pointerId)
    if (pinch) {
      if (!fingers.size) endPinch()
      return
    }
    if (erased?.id === e.pointerId) {
      const { before } = erased
      erased = null
      if (before !== items) {
        const after = items
        items = before
        change(after)
      }
      return
    }
    if (drawing?.id !== e.pointerId) return
    const d = drawing
    drawing = null
    root.classList.remove('pans')
    if (d.kind === 'pan') return
    if (e.type === 'pointercancel') return drop(d)
    if (d.kind === 'move') {
      if (!d.isMoved) return
      items = d.before
      return put(d.item.t === 'text' ? fitted(d.item) : d.item)
    }
    if (d.kind === 'shape' && !d.isShown) return drop(d)
    put(d.item)
  }
  function drop(d) {
    if (d.before) items = d.before
    drawAll()
  }
  /** All that is on the way from where the eraser was: a quick hand skips more than a thin line. */
  function erase(e) {
    const { x, y } = erased
    const steps = Math.max(1, Math.ceil(Math.hypot(e.clientX - x, e.clientY - y) / 4))
    const gone = new Set()
    for (let i = 1; i <= steps; i++) {
      const on = { clientX: x + ((e.clientX - x) * i) / steps, clientY: y + ((e.clientY - y) * i) / steps, pointerType: e.pointerType }
      const p = pageUnder(on)
      const item = p && itemAt(on, p)
      if (!item) continue
      items = items.filter((o) => o !== item)
      gone.add(p.index)
    }
    Object.assign(erased, { x: e.clientX, y: e.clientY })
    gone.forEach(draw)
  }

  // Two fingers, or one beside a pen, move the pages and make them larger.
  const middle = () => {
    const all = [...fingers.values()]
    const x = all.reduce((s, f) => s + f.x, 0) / all.length
    const y = all.reduce((s, f) => s + f.y, 0) / all.length
    return { x, y, far: all.length > 1 ? Math.hypot(all[0].x - all[1].x, all[0].y - all[1].y) : 0, count: all.length }
  }
  function startPinch() {
    // The first finger had begun a line: it was not meant to be one.
    if (drawing) {
      const d = drawing
      drawing = null
      drop(d)
    }
    if (erased) {
      items = erased.before
      erased = null
      drawAll()
    }
    const m = middle()
    pinch = { ...m, fromX: pinch?.fromX ?? m.x, ratio: pinch?.ratio ?? 1 }
  }
  let pinchDue = 0
  function movePinch() {
    pinchDue ||= requestAnimationFrame(() => {
      pinchDue = 0
      if (!pinch || !fingers.size) return
      const m = middle()
      if (m.count === pinch.count) {
        layer.scrollBy(pinch.x - m.x, pinch.y - m.y)
        if (m.far && pinch.far && Math.abs(m.far / pinch.far - 1) > 0.002) {
          layer.zoomBy(m.far / pinch.far, m)
          pinch.ratio *= m.far / pinch.far
        }
        pinch.lastX = m.x
      }
      Object.assign(pinch, m)
    })
  }
  function endPinch() {
    const { fromX, lastX = fromX, ratio } = pinch
    pinch = null
    // A page that is all on screen cannot be scrolled: a push to the side turns it.
    const isWhole = layer.pages.every((p) => p.shown.width <= root.clientWidth + 2)
    if (layer.scrolls || !isWhole || Math.abs(ratio - 1) > 0.08 || Math.abs(lastX - fromX) < 60) return
    if (lastX < fromX) api.reader.next()
    else api.reader.previous()
  }

  root.addEventListener('pointerdown', down)
  root.addEventListener('pointermove', move)
  root.addEventListener('pointerup', up)
  root.addEventListener('pointercancel', up)
  root.addEventListener('contextmenu', (e) => e.preventDefault())
  root.addEventListener('dblclick', (e) => {
    const p = now.tool === 'select' && pageUnder(e)
    const item = p && itemAt(e, p)
    if (item?.t === 'text') type(item, false)
  })

  // ---- The keys

  function key(e) {
    const ctrl = e.ctrlKey || e.metaKey
    const letter = /^Key(.)$/.exec(e.code)?.[1]
    const did = () => e.preventDefault()
    if (typing) {
      if (e.key === 'Escape' || (ctrl && e.key === 'Enter')) return (did(), finish())
      if (ctrl && letter === 'S') return (did(), onSave())
      return
    }
    if (busy) return
    if (ctrl && !e.altKey) {
      if (letter === 'Z') return (did(), e.shiftKey ? redo() : undo())
      if (letter === 'Y') return (did(), redo())
      if (letter === 'S') return (did(), onSave())
      return
    }
    if (ctrl || e.altKey) return
    const tool = TOOLS.find(([, k]) => k === letter)?.[0]
    if (tool) return (did(), now.tool === tool || pick(tool))
    if (e.key === 'Escape' && (options || chosen)) {
      did()
      if (options) return ((options = false), showBar())
      return choose(null)
    }
    if ((e.key === 'Delete' || e.key === 'Backspace') && chosen) return (did(), remove(chosen))
    const arrow = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }[e.key]
    if (arrow && chosen) {
      const by = e.shiftKey ? 10 : 1
      return (did(), put(moved(chosenItem(), arrow[0] * by, arrow[1] * by)))
    }
    if (e.key === ' ') {
      if (e.target.closest('button')) return
      did()
      isSpace = true
      return
    }
    const high = root.clientHeight * 0.85
    if (e.key === 'ArrowLeft' || (e.key === 'PageUp' && !layer.scrolls)) return (did(), api.reader.previous())
    if (e.key === 'ArrowRight' || (e.key === 'PageDown' && !layer.scrolls)) return (did(), api.reader.next())
    const by = { ArrowUp: -60, ArrowDown: 60, PageUp: -high, PageDown: high }[e.key]
    if (by) (did(), layer.scrollBy(0, by))
  }
  const keyUp = (e) => e.key === ' ' && (isSpace = false)
  document.addEventListener('keydown', key)
  document.addEventListener('keyup', keyUp)

  const unfollow = layer.onMove(place)
  showBar()
  place()
  root.focus()

  return {
    items: () => items,
    /** What the PDF has in it, once that is known. What was drawn in the meantime stays, over it. */
    begin(found) {
      const add = (list) => [...found, ...list]
      items = add(items)
      past = past.map(add)
      future = future.map(add)
      if (drawing?.before) drawing.before = add(drawing.before)
      if (erased) erased.before = add(erased.before)
      drawAll()
      showBar()
    },
    /** The font of the words has come. */
    redraw() {
      pages.forEach((p) => p.nodes.forEach(({ node }) => node.remove()) || p.nodes.clear())
      drawAll()
    },
    finish,
    setBusy(on) {
      busy = on
      options = false
      showBar()
    },
    close() {
      finish()
      unfollow()
      document.removeEventListener('keydown', key)
      document.removeEventListener('keyup', keyUp)
    },
  }
}

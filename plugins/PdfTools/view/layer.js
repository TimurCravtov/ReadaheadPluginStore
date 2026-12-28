// What lies over the page while a tool puts things on it: they are drawn, moved, made larger and written in here.
//
// An item is { page, x0, y0, x1, y1, … } in points from the top left corner of the page as it is seen, with what its
// tool asks of it (`item` in tools/list.js). Words that were marked are { page, boxes }.

import { icon } from '../icons.js'
import { familyOf, lookOf } from './items.js'

/** How large each is when it is put down with a press, and how it is held. */
const SPOTS = { text: [0, 0], note: [20, 20], stamp: [150, 54], qr: [90, 90], picture: [180, 180], sign: [150, 60] }
const KEEPS = new Set(['picture', 'sign', 'qr'])
const HINTS = {
  text: 'Press the page where the words are to go',
  lines: 'Press a line to change it',
  note: 'Press the page where the note is to go',
  stamp: 'Press the page to stamp it',
  qr: 'Press the page where the code is to go',
  picture: 'Press the page where the picture is to go',
  sign: 'Press the page where you want to sign',
  box: 'Draw a box on the page',
  words: 'Draw over the words',
  ink: 'Draw on the page',
  crop: 'Draw a frame, or move its edges',
}
const MIN = 6
const clamp = (v, low, high) => Math.max(low, Math.min(Math.max(low, high), v))

/**
 * `desk`: { items, tool, mode, values (of the next item), changed(), selected(item), say(words), ready() (what the next
 * item needs, or null) }. Gives back what the desk calls.
 */
export function openLayer(api, work, desk) {
  const { el } = api
  const element = el('div', { class: 'layer' })
  const hint = el('p', { class: 'layer-hint' })
  let at = null
  let chosen = null
  let lines = null
  const nodes = new Map()

  const kindOf = () => (desk.mode === 'box' ? desk.tool.id : desk.mode)
  const itemsHere = () => desk.items.filter((i) => i.page === at.page)
  const place = (e) => {
    const r = element.getBoundingClientRect()
    return [clamp((e.clientX - r.left) / at.by, 0, at.width), clamp((e.clientY - r.top) / at.by, 0, at.height)]
  }
  const px = (v) => `${v * at.by}px`

  // ---- Holding on to the pointer until it is let go
  function hold(e, { move, up }) {
    const target = element
    try {
      target.setPointerCapture(e.pointerId)
    } catch {
      // One that a test made up, or that is gone already.
    }
    const off = () => {
      target.removeEventListener('pointermove', onMove)
      target.removeEventListener('pointerup', onUp)
      target.removeEventListener('pointercancel', onUp)
    }
    const onMove = (m) => m.pointerId === e.pointerId && move?.(m)
    const onUp = (u) => {
      if (u.pointerId !== e.pointerId) return
      off()
      up?.(u)
    }
    target.addEventListener('pointermove', onMove)
    target.addEventListener('pointerup', onUp)
    target.addEventListener('pointercancel', onUp)
  }

  // ---- The items
  function choose(item, { isWriting } = {}) {
    const was = chosen
    chosen = item
    if (was && was !== item) {
      leave(was)
      if (nodes.has(was)) drawOne(was)
    }
    if (item) drawOne(item)
    if (was !== item) desk.selected(item)
    if (isWriting) write(item)
  }
  /** An empty text, or a line that was not changed, is nothing. */
  function leave(item) {
    const isNothing = (desk.mode === 'text' && !item.text.trim()) || (desk.mode === 'lines' && item.text === item.was && !item.isRestyled)
    if (isNothing) remove(item)
  }
  function remove(item) {
    const i = desk.items.indexOf(item)
    if (i < 0) return
    desk.items.splice(i, 1)
    nodes.get(item)?.remove()
    nodes.delete(item)
    if (chosen === item) {
      chosen = null
      desk.selected(null)
    }
    desk.changed()
    mark()
  }
  function write(item) {
    const words = nodes.get(item)?.querySelector('.typed')
    if (!words) return
    words.focus()
    const range = document.createRange()
    range.selectNodeContents(words)
    if (desk.mode === 'text' || item.text !== item.was) range.collapse(false)
    const selection = getSelection()
    selection.removeAllRanges()
    selection.addRange(range)
  }

  function drawOne(item) {
    const kind = kindOf()
    const isWritten = kind === 'text' || kind === 'lines'
    const old = nodes.get(item)
    // One that is being written in is only given its new looks.
    if (old && isWritten) return dress(old, item)
    let node
    if (item.boxes) {
      node = el('div', { class: `marked as-${desk.tool.id}`, style: `--of: ${colorOf(item)}` }, item.boxes.map((b) => el('i', { style: { left: px(b.x0), top: px(b.y0), width: px(b.x1 - b.x0), height: px(b.y1 - b.y0) } })))
    } else if (isWritten) {
      const words = el('div', { class: 'typed', contenteditable: 'plaintext-only', spellcheck: 'false', oninput() {
        item.text = words.innerText.replace(/\n$/, '').replace(/\u00a0/g, ' ')
        if (kind === 'lines') item.text = item.text.replace(/\s*\n\s*/g, ' ')
        desk.changed(item)
        measure(node, item)
      }, onfocus: () => chosen !== item && choose(item), onkeydown(e) {
        if (e.key === 'Escape' || (e.key === 'Enter' && kind === 'lines')) {
          e.preventDefault()
          words.blur()
          choose(null)
        }
        e.stopPropagation()
      } })
      words.textContent = item.text
      node = el('div', { class: `item is-${kind}` }, words)
    } else {
      node = el('div', { class: `item is-${kind}`, tabindex: 0, 'aria-label': desk.tool.name }, lookOf(api, kind, item, { by: at.by, urlOf: desk.urlOf }))
    }
    if (old) old.replaceWith(node)
    else element.append(node)
    nodes.set(item, node)
    dress(node, item)
  }
  const colorOf = (item) => (desk.tool.id === 'redact' ? desk.params.color : item.color)
  function dress(node, item) {
    const isChosen = item === chosen
    node.classList.toggle('chosen', isChosen)
    if (!item.boxes) {
      const kind = kindOf()
      Object.assign(node.style, { left: px(item.x0), top: px(item.y0) })
      if (kind === 'text' || kind === 'lines') {
        const words = node.querySelector('.typed')
        if (words.innerText.replace(/\n$/, '') !== item.text && document.activeElement !== words) words.textContent = item.text
        Object.assign(words.style, { fontFamily: `"${familyOf(item.font)}", sans-serif`, fontSize: px(item.size), color: item.color })
        if (kind === 'lines') {
          Object.assign(node.style, { top: px(item.y - item.size * 0.98), background: item.paper, minWidth: px(item.x1 - item.x0) })
        }
        measure(node, item)
      } else Object.assign(node.style, { width: px(item.x1 - item.x0), height: px(item.y1 - item.y0) })
      if (kind === 'cover') node.style.background = desk.params.match ? '#fff' : desk.params.color
      if (kind === 'redact') node.style.background = desk.params.color
    }
    node.querySelectorAll('.grip, .away').forEach((n) => n.remove())
    if (!isChosen) return
    const first = item.boxes?.[0]
    const away = el('button', { class: 'away', type: 'button', title: 'Take off', 'aria-label': 'Take off', onpointerdown: (e) => e.stopPropagation(), onclick: () => remove(item), style: first ? { left: px(first.x1), top: px(first.y0) } : {} }, icon('close', 13))
    node.append(away)
    if (item.boxes || kindOf() === 'note' || kindOf() === 'ink' || kindOf() === 'lines') return
    if (kindOf() === 'text') node.append(el('i', { class: 'grip moves', title: 'Move', onpointerdown: (e) => drag(e, item) }))
    else for (const side of ['nw', 'ne', 'sw', 'se']) node.append(el('i', { class: 'grip', 'data-side': side, onpointerdown: (e) => stretch(e, item, side) }))
  }
  function measure(node, item) {
    if (kindOf() !== 'text') return
    const { width, height } = node.getBoundingClientRect()
    item.x1 = item.x0 + width / at.by
    item.y1 = item.y0 + height / at.by
  }

  function drag(e, item) {
    e.preventDefault()
    e.stopPropagation()
    const [sx, sy] = place(e)
    const was = { ...item }
    const strokes = item.strokes
    let isMoved = false
    hold(e, {
      move(m) {
        const [x, y] = place(m)
        if (!isMoved && Math.hypot(x - sx, y - sy) * at.by < 4) return
        isMoved = true
        const [w, h] = [was.x1 - was.x0, was.y1 - was.y0]
        const dx = clamp(was.x0 + x - sx, 0, at.width - w) - was.x0
        const dy = clamp(was.y0 + y - sy, 0, at.height - h) - was.y0
        Object.assign(item, { x0: was.x0 + dx, y0: was.y0 + dy, x1: was.x1 + dx, y1: was.y1 + dy })
        if (strokes && !item.box) item.strokes = strokes.map((s) => s.map(([a, b]) => [a + dx, b + dy]))
        dress(nodes.get(item), item)
      },
      up() {
        if (isMoved) desk.changed()
        else if (kindOf() === 'text') write(item)
      },
    })
    if (chosen !== item) choose(item)
  }
  function stretch(e, item, side) {
    e.preventDefault()
    e.stopPropagation()
    const was = { ...item }
    const ratio = (was.x1 - was.x0) / (was.y1 - was.y0)
    hold(e, {
      move(m) {
        let [x, y] = place(m)
        const [fx, fy] = [side.includes('w') ? was.x1 : was.x0, side.includes('n') ? was.y1 : was.y0]
        if (KEEPS.has(kindOf())) {
          const w = Math.max(MIN, Math.abs(x - fx), Math.abs(y - fy) * ratio)
          x = fx + (side.includes('w') ? -w : w)
          y = fy + (side.includes('n') ? -w : w) / ratio
        }
        Object.assign(item, side.includes('w') ? { x0: Math.min(x, fx - MIN), x1: fx } : { x0: fx, x1: Math.max(x, fx + MIN) }, side.includes('n') ? { y0: Math.min(y, fy - MIN), y1: fy } : { y0: fy, y1: Math.max(y, fy + MIN) })
        drawOne(item)
      },
      up: () => desk.changed(),
    })
  }

  // ---- What is under a press
  element.addEventListener('pointerdown', async (e) => {
    if (e.button || !at || !desk.mode) return
    const { mode } = desk
    const hit = e.target.closest?.('.item, .marked')
    const item = hit && [...nodes].find(([, n]) => n === hit)?.[0]
    if (item) {
      if (item.boxes || mode === 'lines') return choose(item)
      if (mode === 'text' && e.target.closest('.typed') === document.activeElement) return
      return drag(e, item)
    }
    if (mode === 'crop') return beginCrop?.(e)
    const [x, y] = place(e)
    if (mode === 'words') return overWords(e, x, y)
    if (mode === 'ink') return ink(e, x, y)
    if (mode === 'box') return newBox(e, x, y)
    e.preventDefault()
    if (mode === 'lines') {
      const line = e.target.closest('.line')
      if (line) await editLine(lines[line.dataset.i])
      else choose(null)
      return
    }
    // A press beside a text that is being written ends it, and does not begin another.
    if (mode === 'text' && chosen) {
      document.activeElement?.blur()
      return choose(null)
    }
    const given = await desk.ready()
    if (!given || !at) return
    let [w, h] = SPOTS[mode]
    if (given.ratio) {
      ;[w, h] = given.ratio > w / h ? [w, w / given.ratio] : [h * given.ratio, h]
      const by = Math.min(1, (at.width * 0.8) / w, (at.height * 0.8) / h)
      ;[w, h] = [w * by, h * by]
    }
    const [x0, y0] = mode === 'text' ? [x, Math.max(0, y - desk.values.size * 0.7)] : mode === 'note' ? [clamp(x, 0, at.width - w), clamp(y, 0, at.height - h)] : [clamp(x - w / 2, 0, at.width - w), clamp(y - h / 2, 0, at.height - h)]
    const made = { ...desk.values, ...given, page: at.page, x0, y0, x1: x0 + w, y1: y0 + h }
    if (mode === 'text' || mode === 'note') made.text = ''
    desk.items.push(made)
    choose(made, { isWriting: mode === 'text' })
    desk.changed()
    mark()
  })
  element.addEventListener('keydown', (e) => {
    if (!chosen || (e.key !== 'Delete' && e.key !== 'Backspace')) return
    e.preventDefault()
    remove(chosen)
  })

  function newBox(e, sx, sy) {
    e.preventDefault()
    const made = { ...desk.values, page: at.page, x0: sx, y0: sy, x1: sx, y1: sy }
    let isThere = false
    hold(e, {
      move(m) {
        const [x, y] = place(m)
        if (!isThere) {
          if (Math.hypot(x - sx, y - sy) * at.by < 5) return
          isThere = true
          desk.items.push(made)
        }
        Object.assign(made, { x0: Math.min(x, sx), x1: Math.max(x, sx), y0: Math.min(y, sy), y1: Math.max(y, sy), fromRight: x < sx, fromBottom: y < sy })
        drawOne(made)
      },
      up() {
        if (!isThere) return choose(null)
        const isLine = ['line', 'arrow'].includes(made.shape)
        if (!isLine) Object.assign(made, { x1: Math.max(made.x1, made.x0 + MIN), y1: Math.max(made.y1, made.y0 + MIN) })
        choose(made)
        desk.changed()
        mark()
      },
    })
  }

  function ink(e, sx, sy) {
    e.preventDefault()
    const points = [[sx, sy]]
    const { color, marker } = desk.values
    const wide = marker ? desk.values.wide * 4 : desk.values.wide
    const made = { page: at.page, strokes: [points], color, wide, marker, alpha: 1 }
    const fit = () => {
      const [xs, ys] = [points.map((p) => p[0]), points.map((p) => p[1])]
      Object.assign(made, { x0: Math.min(...xs), y0: Math.min(...ys), x1: Math.max(...xs) + 0.01, y1: Math.max(...ys) + 0.01 })
    }
    fit()
    desk.items.push(made)
    drawOne(made)
    nodes.get(made).classList.toggle('marker', !!marker)
    hold(e, {
      move(m) {
        for (const c of m.getCoalescedEvents?.().length ? m.getCoalescedEvents() : [m]) {
          const [x, y] = place(c)
          const last = points.at(-1)
          if (Math.hypot(x - last[0], y - last[1]) * at.by > 1.5) points.push([x, y])
        }
        fit()
        drawOne(made)
        nodes.get(made).classList.toggle('marker', !!marker)
      },
      up() {
        desk.changed()
        mark()
      },
    })
  }

  // ---- Words
  function overWords(e, sx, sy) {
    e.preventDefault()
    if (!lines?.length) return desk.say('There is no text on this page to pick. “Make a scan searchable” gives it some')
    const near = (x, y) => {
      let best = null
      for (const [l, line] of lines.entries()) {
        const down = y < line.y0 ? line.y0 - y : y > line.y1 ? y - line.y1 : 0
        const side = x < line.x0 ? line.x0 - x : x > line.x1 ? x - line.x1 : 0
        const far = down * 3 + side
        if (!best || far < best.far) best = { far, l, line }
      }
      const w = best.line.words.reduce((b, word, i) => {
        const far = x < word.x0 ? word.x0 - x : x > word.x1 ? x - word.x1 : 0
        return far < b.far ? { far, i } : b
      }, { far: Infinity, i: 0 }).i
      return { l: best.l, w, far: best.far }
    }
    const from = near(sx, sy)
    if (from.far > 40) return choose(null)
    let made = null
    const span = (to) => {
      const [a, b] = from.l < to.l || (from.l === to.l && from.w <= to.w) ? [from, to] : [to, from]
      return lines.slice(a.l, b.l + 1).flatMap((line, k) => {
        const words = line.words.slice(k === 0 ? a.w : 0, a.l + k === b.l ? b.w + 1 : undefined)
        return words.length ? [{ x0: words[0].x0, x1: words.at(-1).x1, y0: line.y0, y1: line.y1 }] : []
      })
    }
    const show = (to) => {
      if (!made) {
        made = { ...desk.values, page: at.page }
        desk.items.push(made)
      }
      made.boxes = span(to)
      drawOne(made)
    }
    show(from)
    hold(e, {
      move: (m) => show(near(...place(m))),
      up() {
        choose(made)
        desk.changed()
        mark()
      },
    })
  }

  // ---- Lines that are there already
  async function editLine(line) {
    const { page } = at
    const colors = await work.colors(page + 1, line)
    if (at?.page !== page) return
    const item = { page, x0: line.x0, y0: line.y0, x1: line.x1, y1: line.y1, y: line.y, size: line.size, was: line.text, text: line.text, font: line.mono ? 'mono' : line.bold ? 'bold' : line.serif ? 'serif' : 'sans', color: colors.ink, paper: colors.paper }
    desk.items.push(item)
    await desk.withFont(item.font)
    choose(item, { isWriting: true })
  }

  // ---- Cropping
  /** The frames that were moved by hand: until then, and beside one, a drag draws another. */
  const framed = new WeakSet()
  let beginCrop = null
  function crop() {
    const box = (desk.items[0] ??= { x0: 0.06, y0: 0.06, x1: 0.94, y1: 0.94 })
    const node = el('div', { class: 'cut' }, ['nw', 'n', 'ne', 'e', 'se', 's', 'sw', 'w'].map((side) => el('i', { 'data-side': side })))
    const draw = () => Object.assign(node.style, { left: `${box.x0 * 100}%`, top: `${box.y0 * 100}%`, width: `${(box.x1 - box.x0) * 100}%`, height: `${(box.y1 - box.y0) * 100}%` })
    draw()
    const begin = (e) => {
      if (e.button) return
      e.preventDefault()
      e.stopPropagation()
      const side = e.target.dataset.side ?? ''
      const isNew = !side && (!framed.has(box) || e.target !== node)
      const was = { ...box }
      const [sx, sy] = place(e)
      hold(e, {
        move(m) {
          const [x, y] = place(m)
          const [dx, dy] = [(x - sx) / at.width, (y - sy) / at.height]
          if (isNew) {
            if (!framed.has(box) && Math.hypot(x - sx, y - sy) < 6) return
            const [a, b, c, d] = [sx / at.width, sy / at.height, x / at.width, y / at.height].map((v) => clamp(v, 0, 1))
            Object.assign(box, { x0: Math.min(a, c), x1: Math.max(a, c), y0: Math.min(b, d), y1: Math.max(b, d) })
            // Too narrow a frame could not be taken hold of again.
            if (box.x1 - box.x0 < 0.05) box.x1 = (box.x0 = Math.min(box.x0, 0.95)) + 0.05
            if (box.y1 - box.y0 < 0.05) box.y1 = (box.y0 = Math.min(box.y0, 0.95)) + 0.05
          } else if (!side) {
            const [w, h] = [was.x1 - was.x0, was.y1 - was.y0]
            box.x0 = clamp(was.x0 + dx, 0, 1 - w)
            box.y0 = clamp(was.y0 + dy, 0, 1 - h)
            Object.assign(box, { x1: box.x0 + w, y1: box.y0 + h })
          }
          framed.add(box)
          if (side.includes('w')) box.x0 = clamp(was.x0 + dx, 0, was.x1 - 0.05)
          if (side.includes('e')) box.x1 = clamp(was.x1 + dx, was.x0 + 0.05, 1)
          if (side.includes('n')) box.y0 = clamp(was.y0 + dy, 0, was.y1 - 0.05)
          if (side.includes('s')) box.y1 = clamp(was.y1 + dy, was.y0 + 0.05, 1)
          draw()
        },
        up: () => desk.changed(),
      })
    }
    node.addEventListener('pointerdown', begin)
    element.append(node)
    beginCrop = begin
  }

  // ---- The page
  function mark() {
    const words = HINTS[desk.mode]
    hint.hidden = !words || (desk.mode !== 'crop' && at && itemsHere().length > 0)
    hint.textContent = words ?? ''
  }
  /** Counts the drawings: one that waited for something gives way to a later one. */
  let turn = 0
  async function draw() {
    const mine = ++turn
    element.replaceChildren()
    nodes.clear()
    if (chosen && (!at || chosen.page !== at.page || !desk.items.includes(chosen))) {
      chosen = null
      desk.selected(null)
    }
    element.dataset.mode = desk.mode ?? ''
    mark()
    if (!at || !desk.mode) return
    if (desk.mode === 'crop') return crop()
    const { page } = at
    const { mode } = desk
    if (['text', 'lines', 'stamp', 'sign'].includes(mode)) await Promise.all([...new Set([mode === 'stamp' ? 'bold' : desk.values.font, ...itemsHere().map((i) => i.font)].filter(Boolean))].map(desk.withFont))
    if (mine !== turn) return
    element.replaceChildren()
    nodes.clear()
    for (const item of itemsHere()) drawOne(item)
    if (mode !== 'words' && mode !== 'lines') return
    if (lines?.page !== page) {
      lines = null
      const got = await work.lines(page + 1)
      if (mine !== turn) return
      lines = Object.assign(got, { page })
    }
    if (mode === 'lines') {
      element.prepend(...lines.map((l, i) => el('button', { type: 'button', class: 'line', 'data-i': i, title: 'Change this line', 'aria-label': l.text, style: { left: px(l.x0 - 2), top: px(l.y0), width: px(l.x1 - l.x0 + 4), height: px(l.y1 - l.y0) }, async onkeydown(e) {
        if (e.key === 'Enter') await editLine(l)
      } })))
      if (!lines.length) desk.say('There is no text on this page to change')
    }
  }

  return {
    element,
    hint,
    /** `now`: { page, width, height, by }, or null while there is none to draw on. */
    show(now, isOther) {
      if (isOther) lines = null
      at = now
      return draw()
    },
    draw,
    /** What was picked has other options now. */
    async refresh(key) {
      if (key === 'font' && (chosen ?? desk.values).font) await desk.withFont((chosen ?? desk.values).font)
      if (!at) return
      if (chosen && nodes.has(chosen)) {
        if (desk.mode === 'lines' && key !== 'text') chosen.isRestyled = true
        const typed = nodes.get(chosen).querySelector('.typed')
        if (key === 'text' && typed && document.activeElement !== typed) typed.textContent = chosen.text
        drawOne(chosen)
      } else for (const item of itemsHere()) drawOne(item)
    },
    remove,
    done() {
      document.activeElement?.closest?.('.layer') && document.activeElement.blur()
      choose(null)
    },
    get chosen() {
      return chosen
    },
  }
}

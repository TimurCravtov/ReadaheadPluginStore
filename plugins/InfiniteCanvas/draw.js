// Draws the things of a canvas, each as an element in `world`, which is moved and scaled as a whole.
import { around, inkPath, middle, routeOf, shapePath, turned } from './geometry.js'
import { icon, svg } from './icons.js'
import { KINDS } from './things.js'

/** Turn an element into one that is typed in: only words, no formatting that comes with what is pasted. */
export function typable(node, on) {
  if (!on) return node.removeAttribute('contenteditable')
  try {
    node.contentEditable = 'plaintext-only'
  } catch {
    node.contentEditable = 'true' // an older browser
  }
}
/** What was typed. The last empty line is the browser's own. */
export const typed = (node) => node.innerText.replace(/\r/g, '').replace(/\n$/, '')

const HEAD = 11

/** `editing()` gives the id of the thing that is typed in, whose words are left alone. */
export function drawerOf({ el, t, world, board, picture, editing, rich }) {
  /** Of each thing: its element, how it was drawn last, and how tall it is. */
  const nodes = new Map()

  const words = (thing, hint = '') => rich(thing.s, { class: 'words', 'data-hint': hint })
  const lineOf = (s, hint = '') => rich(s, { class: 'words', 'data-hint': hint, line: true })
  /** What the book says is shown as it says it. */
  const asWritten = (thing) => el('div', { class: 'words' }, thing.s)
  const aside = (thing) => thing.note && rich(thing.note, { class: 'aside' })
  const goButton = () => el('button', { class: 'go', title: t.go, 'aria-label': t.go }, icon('go', 15))

  const inside = {
    note: (x) => [words(x, t.typeHere)],
    text: (x) => [words(x, t.typeHere)],
    shape: (x) => [svg('svg', {}, svg('path', {})), words(x)],
    frame: (x) => [el('div', { class: 'field' }), svg('svg', {}, svg('path', {})), lineOf(x.s, t.frame)],
    list: (x) => [
      lineOf(x.s, t.listName),
      x.lines.map((l, i) =>
        el(
          'div',
          { class: `task${l.d ? ' done' : ''}`, 'data-line': i },
          el('button', { class: 'tick', role: 'checkbox', 'aria-checked': String(!!l.d), 'aria-label': l.s || t.task }, icon('check', 12)),
          lineOf(l.s, t.task),
        ),
      ),
      el('button', { class: 'add-task' }, `+ ${t.addTask}`),
    ],
    quote: (x) => [asWritten(x), aside(x), el('div', { class: 'from' }, el('span', {}, x.where || t.fromBook), x.cfi && goButton())],
    person: (x) => [
      el('div', { class: 'top' }, el('div', { class: 'face' }, [...(x.s || '?')][0].toUpperCase()), words(x, t.nameHere), x.cfi && goButton()),
      aside(x),
    ],
    image(x) {
      const from = picture(x.img)
      return [from ? el('img', { src: from, alt: '', draggable: 'false' }) : el('div', { class: 'gone' }, icon('image', 28))]
    },
    ink: () => [svg('svg', {}, svg('path', { class: 'hit' }), svg('path', {}))],
    line: (x) => [svg('svg', {}, svg('path', { class: 'hit' }), svg('path', { class: 'way' }), svg('path', { class: 'heads' })), lineOf(x.s)],
  }

  /** The box of a thing as it is on show: as tall as its words need. */
  function boxOf(id) {
    const x = board().get(id)
    if (!x) return null
    if (x.t !== 'line') return { x: x.x, y: x.y, w: x.w, h: nodes.get(id)?.h ?? x.h, r: x.r ?? 0, shape: x.t === 'shape' ? x.shape : '' }
    const { from, to, middle: m } = wayOf(x)
    return { ...around([from, to, m]), r: 0, shape: '' }
  }
  const endOf = (end) => (end.id ? (boxOf(end.id) ?? { x: 0, y: 0 }) : end)
  const wayOf = (x) => routeOf(x.way, endOf(x.a), endOf(x.e))

  function drawLine(node, x) {
    const way = wayOf(x)
    const [hit, path, heads] = node.querySelectorAll('path')
    hit.setAttribute('d', way.d)
    hit.setAttribute('stroke-width', x.thick + 16)
    path.setAttribute('d', way.d)
    path.setAttribute('stroke-width', x.thick)
    path.classList.toggle('dash', !!x.dash)
    const size = HEAD + x.thick * 1.5
    const head = (p, turn) =>
      [-1, 1].map((side) => turned({ x: p.x - size * 0.86, y: p.y + side * size * 0.5 }, p, turn)).reduce((d, q, i) => d + (i ? `L${p.x} ${p.y}L${q.x} ${q.y}` : `M${q.x} ${q.y}`), '')
    heads.setAttribute('d', (x.heads > 0 ? head(way.to, way.turnTo) : '') + (x.heads > 1 ? head(way.from, way.turnFrom) : ''))
    heads.setAttribute('stroke-width', x.thick)
    const label = node.querySelector('.words')
    label.style.left = `${way.middle.x}px`
    label.style.top = `${way.middle.y}px`
  }

  const still = ['x', 'y', 'z', 'r', 'g', 'k']
  /** Whether only its place changed: then nothing in it has to be drawn or measured. */
  const onlyMoved = (a, b) => [...new Set([...Object.keys(a), ...Object.keys(b)])].every((k) => still.includes(k) || a[k] === b[k])

  function draw(id) {
    const x = board().get(id)
    let it = nodes.get(id)
    if (!x) {
      it?.node.remove()
      nodes.delete(id)
      return
    }
    if (!it) {
      it = { node: el('div', { 'data-id': id }), x: null, h: 0 }
      nodes.set(id, it)
      world.append(it.node)
    }
    const { node } = it
    if (it.x !== x && !(it.x && onlyMoved(it.x, x) && x.t !== 'line')) {
      const typing = editing() === id
      node.className = ['thing', x.t, `c-${x.c ?? 'plain'}`, x.shape, x.fill, x.marker && 'marker', typing && 'editing'].filter(Boolean).join(' ')
      if (!typing) node.replaceChildren(...inside[x.t](x).flat(Infinity).filter(Boolean))
      const { style } = node
      if (x.f) style.fontSize = `${x.f}px`
      style.fontWeight = x.b ? '700' : ''
      style.fontStyle = x.i ? 'italic' : ''
      style.textAlign = x.al ?? ''
      node.dataset.side = x.al ?? ''
      if (x.t !== 'line') {
        style.width = `${x.w}px`
        const grows = KINDS[x.t].grows
        style.minHeight = grows && x.t !== 'text' ? `${x.h}px` : ''
        style.height = grows ? '' : `${x.h}px`
        it.h = grows ? node.offsetHeight : x.h
      }
      if (x.t === 'shape' || x.t === 'frame') node.querySelector('path').setAttribute('d', shapePath(x.t === 'frame' ? 'rect' : x.shape, x.w, it.h))
      if (x.t === 'ink') {
        const d = inkPath(x.p, x.w / x.pw, x.h / x.ph)
        const [hit, path] = node.querySelectorAll('path')
        for (const p of [hit, path]) p.setAttribute('d', d)
        hit.setAttribute('stroke-width', x.thick + 14)
        path.setAttribute('stroke-width', x.thick)
      }
    }
    if (x.t === 'line') drawLine(node, x)
    else node.style.transform = `translate(${x.x}px, ${x.y}px)${x.r ? ` rotate(${x.r}deg)` : ''}`
    it.x = x
  }

  return {
    boxOf,
    wayOf,
    middleOf: (id) => middle(boxOf(id)),
    nodeOf: (id) => nodes.get(id)?.node,
    /** Draw these again, and the lines that hang on them. */
    draw(ids) {
      const lines = new Set()
      for (const id of ids) if (board().get(id)?.t !== 'line') draw(id)
      for (const [id, x] of board().things) if (x.t === 'line' && (ids.has(id) || ids.has(x.a.id) || ids.has(x.e.id))) lines.add(id)
      for (const id of [...ids, ...lines]) if (lines.has(id) || !board().get(id)) draw(id)
    },
    /** Draw one from nothing, such as after it was typed in. */
    fresh(id) {
      const it = nodes.get(id)
      if (it) it.x = null
      this.draw(new Set([id]))
    },
    /** What is in front of what. Frames are behind everything else. */
    order() {
      const all = [...board().things].sort(([, a], [, b]) => (a.t === 'frame' ? 0 : 1) - (b.t === 'frame' ? 0 : 1) || a.z - b.z)
      all.forEach(([id], i) => nodes.get(id) && (nodes.get(id).node.style.zIndex = i + 1))
    },
    clear() {
      world.replaceChildren()
      nodes.clear()
    },
  }
}

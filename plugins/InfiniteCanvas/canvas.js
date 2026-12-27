// An open canvas: what the mouse, the fingers and the keys do on it. The bars and menus around it are in bars.js, and what
// is in the book in shelf.js; both work through what `openCanvas` gives back.
import { drawerOf, typable, typed } from './draw.js'
import { around, boundsOf, clamp, distance, holds, middle, resized, simplified, snapped, touches, turned } from './geometry.js'
import { icon } from './icons.js'
import { richIn } from './rich.js'
import { boardOf } from './store.js'
import { KINDS, newId, sane, wordsOf } from './things.js'

const [LEAST, MOST] = [0.05, 5]
const MINE = 'application/x-readahead-canvas'
const PLACED = ['note', 'text', 'shape', 'list', 'frame']
const DRAWN = ['pen', 'marker', 'eraser', 'line']

export function openCanvas({ api, t, store, id, root }) {
  const { el } = api
  const world = el('div', { class: 'world' })
  const over = el('div', { class: 'over' })
  const stage = el('div', { class: 'stage', tabindex: 0, autofocus: true, 'data-tool': 'select', 'aria-label': t.name }, world, over)
  root.append(stage)

  const listeners = new Set()
  const view = { x: 0, y: 0, k: 1 }
  let tool = 'select'
  let selected = new Set()
  /** What is typed in: { id, line }. */
  let editing = null
  let gesture = null
  let space = false
  let closed = false
  /** How the next thing of each kind looks: as the last one was made to. */
  const next = { note: {}, text: {}, shape: { shape: 'rect' }, list: {}, frame: {}, line: { way: 'curve' }, pen: { thick: 3 }, marker: { thick: 18, c: 'yellow' }, eraser: {} }

  const board = boardOf(store, id, (keys) => {
    drawer.draw(keys)
    if ([...keys].some((k) => !board.get(k)) && [...selected].some((k) => !board.get(k))) selected = new Set([...selected].filter((k) => board.get(k)))
    if (editing && !board.get(editing.id)) editing = null
    drawer.order()
    paint()
  })
  /** Draw the cards again: what reads their Markdown is here now, or the fonts of their math are. */
  const again = () => {
    if (closed) return
    for (const key of board.things.keys()) if (key !== editing?.id) drawer.fresh(key)
    paint()
  }
  const fontsCame = () => world.querySelector('.katex') && again()
  document.fonts.addEventListener('loadingdone', fontsCame)
  const drawer = drawerOf({ el, t, world, board: () => board, picture: store.picture, editing: () => editing?.id, rich: richIn(api, again) })
  const { boxOf } = drawer

  // ---- Where one looks: a place on the screen is a place on the canvas times k, plus x and y
  const size = () => ({ w: stage.clientWidth, h: stage.clientHeight })
  const pointOf = (e) => {
    const r = stage.getBoundingClientRect()
    return { x: e.clientX - r.left, y: e.clientY - r.top }
  }
  const toWorld = (p) => ({ x: (p.x - view.x) / view.k, y: (p.y - view.y) / view.k })
  const toScreen = (p) => ({ x: p.x * view.k + view.x, y: p.y * view.k + view.y })
  const center = () => toWorld({ x: size().w / 2, y: size().h / 2 })

  function look(to) {
    Object.assign(view, to)
    world.style.transform = `translate(${view.x}px, ${view.y}px) scale(${view.k})`
    // The pattern stays readable: far away, only every 4th line of it is there.
    let step = 24 * view.k
    while (step < 12) step *= 4
    stage.style.backgroundSize = `${step}px ${step}px`
    stage.style.backgroundPosition = `${view.x - step / 2}px ${view.y - step / 2}px`
    paint()
  }
  let flight = 0
  /** Go there, gliding unless the reader turned animations off. */
  function glide(to) {
    cancelAnimationFrame(flight)
    if (document.documentElement.classList.contains('no-motion')) return look(to)
    const from = { ...view }
    const start = performance.now()
    const step = (now) => {
      const part = clamp((now - start) / 260, 0, 1)
      const eased = 1 - (1 - part) ** 3
      look({ x: from.x + (to.x - from.x) * eased, y: from.y + (to.y - from.y) * eased, k: from.k + (to.k - from.k) * eased })
      if (part < 1) flight = requestAnimationFrame(step)
    }
    flight = requestAnimationFrame(step)
  }
  const zoomed = (k, at) => {
    const to = clamp(k, LEAST, MOST)
    return { k: to, x: at.x - ((at.x - view.x) / view.k) * to, y: at.y - ((at.y - view.y) / view.k) * to }
  }
  const zoomBy = (by) => glide(zoomed(view.k * by, { x: size().w / 2, y: size().h / 2 }))
  const boxes = (ids) => [...ids].map(boxOf).filter(Boolean)
  function show(box, most = 1.2) {
    const { w, h } = size()
    const pad = { x: Math.min(70, w * 0.08), top: 70, bottom: 84 }
    const k = clamp(Math.min((w - pad.x * 2) / Math.max(box.w, 1), (h - pad.top - pad.bottom) / Math.max(box.h, 1)), LEAST, most)
    const m = middle(box)
    glide({ k, x: w / 2 - m.x * k, y: (h + pad.top - pad.bottom) / 2 - m.y * k })
  }
  function fit(ids = board.things.keys()) {
    const all = boundsOf(boxes(ids))
    if (all) show(all)
    else glide({ x: size().w / 2, y: size().h / 2, k: 1 })
  }

  // ---- What is chosen
  const groupOf = (key) => {
    const g = board.get(key)?.g
    return g ? [...board.things].filter(([, x]) => x.g === g).map(([k]) => k) : [key]
  }
  function select(ids, { alone = false } = {}) {
    selected = new Set(alone ? ids : [...ids].flatMap(groupOf))
    paint()
  }
  const chosen = () => [...selected].map((key) => [key, board.get(key)]).filter(([, x]) => x)
  const free = () => chosen().filter(([, x]) => !x.k)

  /** What moves with these: their groups, what lies on a frame, and lines between two that move. */
  function moving(ids) {
    const all = new Set([...ids].filter((key) => !board.get(key)?.k))
    for (const key of [...all]) {
      if (board.get(key).t !== 'frame') continue
      const frame = boxOf(key)
      for (const [other, x] of board.things) if (!x.k && other !== key && x.t !== 'line' && holds(frame, boundsOf([boxOf(other)]))) all.add(other)
    }
    for (const [key, x] of board.things) if (x.t === 'line' && x.a.id && x.e.id && all.has(x.a.id) && all.has(x.e.id)) all.add(key)
    return all
  }

  // ---- Changing things
  const change = (make) => {
    board.set(Object.fromEntries(free().map(([key, x]) => [key, make(x, key)]).filter(([, c]) => c)))
    board.commit()
  }
  /** Take things away. A line that hung on one stays, with its end where it was. */
  function remove(ids) {
    const gone = new Set(ids)
    const changes = {}
    for (const [key, x] of board.things) {
      if (x.t !== 'line' || gone.has(key) || !(gone.has(x.a.id) || gone.has(x.e.id))) continue
      if (gone.has(x.a.id) && gone.has(x.e.id)) gone.add(key)
      else {
        const { from, to } = drawer.wayOf(x)
        changes[key] = gone.has(x.a.id) ? { a: { x: from.x, y: from.y } } : { e: { x: to.x, y: to.y } }
      }
    }
    for (const key of gone) changes[key] = null
    board.set(changes)
    board.commit()
  }
  /** Put a new thing on the canvas; gives back its id. Whoever adds it commits. */
  function add(thing) {
    const key = newId()
    const whole = sane({ ...thing, z: thing.z ?? board.highest() + 1 })
    if (whole) board.set({ [key]: whole })
    return whole && key
  }
  /** Add several, with new ids: what hung together still does. `by`: how far from where they were. */
  function addAll(all, by = { x: 0, y: 0 }) {
    const names = new Map(Object.keys(all).map((key) => [key, newId()]))
    const groups = new Map()
    let z = board.highest()
    const changes = {}
    for (const [key, raw] of Object.entries(all).sort((a, b) => (a[1]?.z ?? 0) - (b[1]?.z ?? 0))) {
      const x = sane(raw)
      if (!x) continue
      const end = (e) => (e.id ? (names.has(e.id) ? { id: names.get(e.id) } : { x: 0, y: 0 }) : { x: e.x + by.x, y: e.y + by.y })
      if (x.g) x.g = groups.get(x.g) ?? groups.set(x.g, newId()).get(x.g)
      changes[names.get(key)] = { ...x, z: ++z, ...(x.t === 'line' ? { a: end(x.a), e: end(x.e) } : { x: x.x + by.x, y: x.y + by.y }) }
    }
    board.set(changes)
    board.commit()
    return Object.keys(changes)
  }
  /** These as they can stand alone: an end that hangs on something left behind is let go where it is. */
  function taken(ids) {
    const out = {}
    for (const key of ids) {
      const x = board.get(key)
      if (!x) continue
      out[key] = x
      if (x.t !== 'line') continue
      const { from, to } = drawer.wayOf(x)
      out[key] = { ...x, a: x.a.id && !ids.has(x.a.id) ? from : x.a, e: x.e.id && !ids.has(x.e.id) ? to : x.e }
    }
    return out
  }
  const duplicate = (by = { x: 24, y: 24 }) => select(addAll(taken(moving(selected)), by))

  /** A place for something new beside what is there: under the last one of its kind, or right of everything. */
  function room(w, h) {
    const all = boxes(board.things.keys()).filter(Boolean)
    if (!all.length) return { x: -w / 2, y: -h / 2 }
    const whole = boundsOf(all)
    const last = [...board.things].filter(([, x]) => x.t === 'quote').sort(([, a], [, b]) => b.z - a.z)[0]
    if (last) {
      const b = boxOf(last[0])
      const under = { x: b.x, y: b.y + b.h + 24, w, h }
      if (!all.some((o) => touches(o, under))) return under
    }
    return { x: whole.x + whole.w + 40, y: whole.y }
  }

  /** The free place that is nearest to the middle of what one looks at. */
  function spare(w, h) {
    const all = boxes(board.things.keys())
    const m = center()
    const start = { x: m.x - w / 2, y: m.y - h / 2, w, h }
    for (let ring = 0; ring < 60; ring++) {
      const places = []
      for (let i = -ring; i <= ring; i++) for (let j = -ring; j <= ring; j++) if (Math.max(Math.abs(i), Math.abs(j)) === ring) places.push({ ...start, x: start.x + i * 40, y: start.y + j * 40 })
      places.sort((a, b) => distance(a, start) - distance(b, start))
      const at = places.find((p) => !all.some((o) => touches(o, { x: p.x - 16, y: p.y - 16, w: w + 32, h: h + 32 })))
      if (at) return { x: at.x, y: at.y }
    }
    return room(w, h)
  }
  /** Go to these if they are not in sight. */
  function see(ids) {
    const box = boundsOf(boxes(ids))
    const [a, b] = [toWorld({ x: 0, y: 60 }), toWorld({ x: size().w, y: size().h - 70 })]
    if (box && !(box.x >= a.x && box.y >= a.y && box.x + box.w <= b.x && box.y + box.h <= b.y)) show(boundsOf([box, { x: a.x, y: a.y, w: b.x - a.x, h: b.y - a.y }]), view.k)
  }

  // ---- Typing
  function edit(key, { line = null, all = false } = {}) {
    const x = board.get(key)
    if (!x || x.k || !KINDS[x.t].words || KINDS[x.t].fixed) return
    if (editing) stopEditing(true)
    if (selected.size !== 1 || !selected.has(key)) select([key], { alone: true })
    editing = { id: key, line }
    const node = drawer.nodeOf(key)
    node.classList.add('editing')
    const field = line === null ? node.querySelector('.words') : node.querySelector(`[data-line='${line}'] .words`)
    // What is typed in is the Markdown itself.
    field.classList.remove('md')
    field.textContent = line === null ? x.s : x.lines[line].s
    typable(field, true)
    editing.field = field
    drawer.fresh(key)
    field.focus({ preventScroll: true })
    const range = document.createRange()
    range.selectNodeContents(field)
    if (!all) range.collapse(false)
    getSelection().removeAllRanges()
    getSelection().addRange(range)
    paint()
  }
  function take() {
    const { id: key, line, field } = editing
    const x = board.get(key)
    const words = typed(field)
    if (line === null) return words !== x.s && board.set({ [key]: { s: words } })
    if (words !== x.lines[line].s) board.set({ [key]: { lines: x.lines.map((l, i) => (i === line ? { ...l, s: words } : l)) } })
  }
  /** `on`: another line of it, or something else, is written in next. */
  function stopEditing(on = false) {
    if (!editing) return
    take()
    const { id: key, field } = editing
    editing = null
    typable(field, false)
    getSelection().removeAllRanges()
    const x = board.get(key)
    // Words without any are nothing.
    if (x?.t === 'text' && !x.s.trim()) board.set({ [key]: null })
    else if (!on && x?.t === 'list' && x.lines.some((l) => !l.s.trim())) board.set({ [key]: { lines: x.lines.filter((l) => l.s.trim()) } })
    else drawer.fresh(key)
    board.commit()
    if (!closed) stage.focus({ preventScroll: true })
    paint()
  }
  world.addEventListener('input', () => editing && take())
  world.addEventListener('focusout', (e) => editing?.field === e.target && !e.relatedTarget?.closest?.('.chosen, .menu') && document.hasFocus() && stopEditing())
  /** The lines of a checklist: Enter adds one, and Backspace in an empty one takes it away. */
  function listKeys(e) {
    const { id: key, line } = editing
    const { lines } = board.get(key)
    if (e.key === 'Enter' && !e.shiftKey) {
      // One more, after a line that was left empty, is the end of the list.
      if (line !== null && !typed(editing.field).trim()) return stopEditing(), true
      const to = line === null ? 0 : line + 1
      stopEditing()
      board.set({ [key]: { lines: lines.toSpliced(to, 0, { s: '' }) } })
      return edit(key, { line: to }), true
    }
    if (e.key === 'Backspace' && line !== null && !typed(editing.field)) {
      stopEditing()
      board.set({ [key]: { lines: lines.toSpliced(line, 1) } })
      return edit(key, { line: line ? line - 1 : null }), true
    }
    const to = e.key === 'ArrowDown' ? (line ?? -1) + 1 : e.key === 'ArrowUp' && line !== null ? line - 1 : null
    if (to === null || to >= lines.length) return false
    edit(key, { line: to < 0 ? null : to })
    return true
  }

  // ---- What is under a finger or the mouse
  const hit = (target) => target.closest?.('.thing')?.dataset.id ?? null
  const under = (e, not) => {
    for (const node of document.elementsFromPoint(e.clientX, e.clientY)) {
      const key = hit(node)
      if (key && key !== not && board.get(key)?.t !== 'line' && board.get(key)?.t !== 'frame') return key
    }
    return null
  }

  // ---- Gestures: each has `move`, `end` and, if what it did can be taken back, `cancel`
  const pointers = new Map()
  let stylus = false

  const panning = (e) => {
    let last = pointOf(e)
    stage.classList.add('panning')
    return {
      move(at) {
        look({ x: view.x + at.x - last.x, y: view.y + at.y - last.y })
        last = at
      },
      end: () => stage.classList.remove('panning'),
      cancel: () => stage.classList.remove('panning'),
    }
  }

  const pinching = () => {
    const [a, b] = [...pointers.values()]
    let was = { far: distance(a, b), at: middle(around([a, b])) }
    return {
      move() {
        const [p, q] = [...pointers.values()]
        if (!q) return
        const now = { far: distance(p, q), at: middle(around([p, q])) }
        const to = zoomed(view.k * (now.far / Math.max(was.far, 1)), now.at)
        look({ k: to.k, x: to.x + now.at.x - was.at.x, y: to.y + now.at.y - was.at.y })
        was = now
      },
      end() {},
    }
  }

  let guides = []
  const reach = () => 7 / view.k
  const snaps = (e) => api.settings.get('snap') && !e.ctrlKey && !e.metaKey
  /** Things on the screen that others can be lined up with. */
  function near(not) {
    const seen = { ...toWorld({ x: 0, y: 0 }), w: size().w / view.k, h: size().h / view.k }
    return [...board.things].filter(([key, x]) => !not.has(key) && x.t !== 'line' && x.t !== 'ink').map(([key]) => boundsOf([boxOf(key)])).filter((b) => touches(b, seen))
  }

  function moveThings(e, start) {
    if (e.altKey) duplicate({ x: 0, y: 0 })
    const all = moving(selected)
    const was = new Map([...all].map((key) => [key, board.get(key)]))
    const whole = boundsOf(boxes([...all].filter((key) => was.get(key).t !== 'line'))) ?? boundsOf(boxes(all))
    const others = near(all)
    return {
      move(at, ev) {
        const p = toWorld(at)
        let [dx, dy] = [p.x - start.x, p.y - start.y]
        if (ev.shiftKey) Math.abs(dx) > Math.abs(dy) ? (dy = 0) : (dx = 0)
        guides = []
        if (whole && snaps(ev)) {
          const by = snapped({ ...whole, x: whole.x + dx, y: whole.y + dy }, others, reach())
          guides = by.lines
          dx += by.x
          dy += by.y
        }
        const end = (q) => (q.id ? q : { x: q.x + dx, y: q.y + dy })
        board.set(Object.fromEntries([...was].map(([key, x]) => [key, x.t === 'line' ? { a: end(x.a), e: end(x.e) } : { x: x.x + dx, y: x.y + dy }])))
      },
      end: () => ((guides = []), board.commit()),
      cancel: () => ((guides = []), board.cancel()),
    }
  }

  const marquee = (e, start) => {
    const before = e.shiftKey ? new Set(selected) : new Set()
    return {
      move(at) {
        const box = around([start, toWorld(at)])
        gesture.pick = box
        const inside = [...board.things].filter(([key, x]) => !x.k && (x.t === 'frame' ? holds(box, boxOf(key)) : touches(box, boundsOf([boxOf(key)])))).map(([key]) => key)
        select([...before, ...inside])
      },
      end: paint,
      cancel: paint,
    }
  }

  function resizing(hx, hy) {
    const things = free()
    if (things.length === 1) {
      const [key, x] = things[0]
      const box = boxOf(key)
      const others = near(new Set([key]))
      return {
        move(at, e) {
          let p = toWorld(at)
          guides = []
          const keeps = (hx && hy && (e.shiftKey || KINDS[x.t].ratio)) || (x.t === 'text' && hy)
          if (snaps(e) && !x.r && !keeps) {
            const by = snapped({ ...p, w: 0, h: 0 }, others, reach(), [[hx ? 1 : 0, 0, 0], [hy ? 1 : 0, 0, 0]])
            guides = by.lines
            p = { x: p.x + by.x, y: p.y + by.y }
          }
          const to = resized(box, hx, hy, p, { ratio: keeps, least: x.t === 'ink' ? 6 : 30 })
          // Words are made larger by a corner, and get more room by a side.
          board.set({ [key]: { ...to, ...(x.t === 'text' && hy ? { f: (x.f * to.w) / box.w } : {}) } })
          const now = boxOf(key)
          if (hy < 0 && now.h > to.h + 0.5 && !x.r) board.set({ [key]: { y: box.y + box.h - now.h } })
        },
        end: () => ((guides = []), board.commit()),
        cancel: () => ((guides = []), board.cancel()),
      }
    }
    const was = things.map(([key, x]) => [key, x, boxOf(key)])
    const whole = boundsOf(was.map(([, , b]) => b))
    return {
      move(at) {
        const to = resized(whole, hx, hy, toWorld(at), { ratio: true, least: 20 })
        const by = to.w / whole.w
        const put = (p) => ({ x: to.x + (p.x - whole.x) * by, y: to.y + (p.y - whole.y) * by })
        const end = (q) => (q.id ? q : put(q))
        board.set(Object.fromEntries(was.map(([key, x, b]) => [key, x.t === 'line' ? { a: end(x.a), e: end(x.e) } : { ...put(x), w: x.w * by, h: b.h * by, ...(x.f ? { f: x.f * by } : {}), ...(x.t === 'ink' ? { thick: x.thick * by } : {}) }])))
      },
      end: () => board.commit(),
      cancel: () => board.cancel(),
    }
  }

  function turning() {
    const [[key]] = free()
    const c = middle(boxOf(key))
    return {
      move(at, e) {
        const p = toWorld(at)
        // The handle is at the top right corner: how far that is turned when the thing is not.
        const box = boxOf(key)
        const own = (Math.atan2(-box.h / 2, box.w / 2) * 180) / Math.PI
        let r = (Math.atan2(p.y - c.y, p.x - c.x) * 180) / Math.PI - own
        r = ((((r + 180) % 360) + 360) % 360) - 180
        if (e.shiftKey) r = Math.round(r / 15) * 15
        else if (Math.abs(r - Math.round(r / 90) * 90) < 4) r = Math.round(r / 90) * 90
        board.set({ [key]: { r } })
      },
      end: () => board.commit(),
      cancel: () => board.cancel(),
    }
  }

  /** Pull one end of a line: it attaches to what it is let go on. */
  function pulling(key, which) {
    const other = () => board.get(key)[which === 'a' ? 'e' : 'a'].id
    return {
      move(at, e) {
        const on = under(e)
        gesture.target = on && on !== other() ? on : null
        board.set({ [key]: { [which]: gesture.target ? { id: gesture.target } : toWorld(at) } })
      },
      end() {
        board.commit()
        select([key], { alone: true })
      },
      cancel: () => board.cancel(),
    }
  }
  function lineFrom(start, e) {
    const on = under(e)
    const key = add({ t: 'line', ...next.line, a: on ? { id: on } : start, e: start })
    const pull = pulling(key, 'e')
    return {
      ...pull,
      end() {
        const { from, to } = drawer.wayOf(board.get(key))
        if (distance(from, to) < 8) return board.cancel()
        pull.end()
        setTool('select')
      },
    }
  }

  const SIDES = { right: [1, 0], left: [-1, 0], bottom: [0, 1], top: [0, -1] }
  /** The dots around a thing: pulled, a line comes out; pressed, another like it, with a line to it. */
  function linking(from, side) {
    let pull = null
    let key = null
    return {
      move(at, e) {
        if (!pull) {
          key = add({ t: 'line', ...next.line, a: { id: from }, e: toWorld(at) })
          pull = pulling(key, 'e')
        }
        pull.move(at, e)
      },
      end() {
        if (pull) return pull.end()
        const x = board.get(from)
        const box = boundsOf([boxOf(from)])
        const [dx, dy] = SIDES[side]
        const like = ['note', 'shape', 'text'].includes(x.t) ? x : { t: 'note', w: 200, h: 200 }
        const spot = { x: box.x + dx * (box.w + 80), y: box.y + dy * (box.h + 80), w: like.w, h: like.h }
        // Beside one that is there already, not on it.
        const step = dx ? { x: 0, y: like.h + 24 } : { x: like.w + 24, y: 0 }
        const all = boxes(board.things.keys())
        for (let i = 0; i < 50 && all.some((o) => o.w && o.h && touches(o, spot)); i++) Object.assign(spot, { x: spot.x + step.x, y: spot.y + step.y })
        const made = add({ ...like, ...spot, s: '', r: 0, g: undefined, z: undefined })
        add({ t: 'line', ...next.line, a: { id: from }, e: { id: made } })
        board.commit()
        select([made], { alone: true })
        edit(made)
      },
      cancel: () => pull?.cancel(),
    }
  }

  function placing(start) {
    const kind = KINDS[tool]
    let box = null
    return {
      move(at) {
        box = around([start, toWorld(at)])
        gesture.pick = box
        paint()
      },
      end() {
        const sized = box && box.w > 20 && (box.h > 20 || tool === 'text')
        const place = sized ? box : { x: start.x - kind.w / 2, y: start.y - (tool === 'text' ? 16 : kind.h / 2), w: kind.w, h: kind.h }
        const made = add({ t: tool, ...next[tool], ...place, ...(tool === 'frame' ? { z: board.lowest() - 1 } : {}), ...(tool === 'list' ? { lines: [{ s: '' }] } : {}) })
        const was = tool
        setTool('select')
        select([made], { alone: true })
        // Without a commit in between: the thing and what is typed at first are one step.
        edit(made, { line: null })
        if (was === 'frame') board.commit()
      },
      cancel: paint,
    }
  }

  function inking(start, marker) {
    const points = [start]
    const { thick, c } = next[tool]
    const wide = thick / Math.min(view.k, 1.5)
    const line = document.createElementNS('http://www.w3.org/2000/svg', 'svg')
    const path = document.createElementNS('http://www.w3.org/2000/svg', 'path')
    line.append(path)
    const node = el('div', { class: `thing ink c-${c ?? 'plain'}${marker ? ' marker' : ''}`, style: { zIndex: '99999' } }, line)
    path.setAttribute('stroke-width', wide)
    world.append(node)
    let d = `M${start.x} ${start.y}`
    return {
      move(_, e) {
        for (const one of e.getCoalescedEvents?.() ?? [e]) {
          const p = toWorld(pointOf(one))
          if (distance(p, points.at(-1)) < 1 / view.k) continue
          points.push(p)
          d += `L${p.x} ${p.y}`
        }
        path.setAttribute('d', d)
      },
      end() {
        node.remove()
        const way = simplified(points, 0.7 / view.k)
        if (way.length < 2) way.push({ x: start.x + 0.5, y: start.y })
        const box = around(way)
        const [w, h] = [Math.max(box.w, 1), Math.max(box.h, 1)]
        add({ t: 'ink', c, thick: wide, marker, x: box.x, y: box.y, w, h, pw: w, ph: h, p: way.flatMap((p) => [p.x - box.x, p.y - box.y]) })
        board.commit()
      },
      cancel: () => node.remove(),
    }
  }

  /** Takes away what was drawn by hand and lines, as they are gone over: the rest is too easily lost. */
  function erasing() {
    const gone = new Set()
    return {
      move(_, e) {
        for (const node of document.elementsFromPoint(e.clientX, e.clientY)) {
          const key = hit(node)
          const x = key && board.get(key)
          if (!x || x.k || (x.t !== 'ink' && x.t !== 'line') || gone.has(key)) continue
          gone.add(key)
          board.set({ [key]: null })
        }
      },
      end: () => board.commit(),
      cancel: () => board.cancel(),
    }
  }

  /** Waits for whether it is a press or a drag. */
  function maybe(first, far, drag, press) {
    let going = null
    return {
      move(at, e) {
        if (!going) {
          if (distance(at, first) < far) return
          going = drag()
          if (!going) return
        }
        going.move(at, e)
      },
      end(e) {
        if (going) going.end(e)
        else press?.(e)
      },
      cancel: () => going?.cancel?.(),
      get going() {
        return going
      },
    }
  }

  let lastPress = { at: 0, x: 0, y: 0 }
  function pressed(e, key, at) {
    const twice = e.timeStamp - lastPress.at < 380 && distance(at, lastPress) < 24
    lastPress = { at: twice ? 0 : e.timeStamp, ...at }
    const target = e.pressedOn
    if (!key) {
      if (twice) {
        const p = toWorld(at)
        const made = add({ t: 'text', ...next.text, x: p.x - 4, y: p.y - 16 })
        select([made], { alone: true })
        return edit(made)
      }
      if (!e.shiftKey) select([])
      return
    }
    const x = board.get(key)
    if (target.closest('.go')) return out.go(key)
    // The app asks before it opens one.
    if (target.closest('a[href]') && !e.shiftKey) return target.closest('a[href]').click()
    const line = target.closest('[data-line]')
    if (target.closest('.tick') && !x.k) {
      const n = Number(line.dataset.line)
      board.set({ [key]: { lines: x.lines.map((l, i) => (i === n ? { s: l.s, ...(l.d ? {} : { d: 1 }) } : l)) } })
      return board.commit()
    }
    if (target.closest('.add-task') && !x.k) {
      board.set({ [key]: { lines: [...x.lines, { s: '' }] } })
      return edit(key, { line: x.lines.length })
    }
    if (e.shiftKey) return selected.has(key) ? select([...selected].filter((k) => !groupOf(key).includes(k))) : select([...selected, key])
    if (twice) return edit(key, { line: line ? Number(line.dataset.line) : null })
    select([key])
  }

  stage.addEventListener('pointerdown', (e) => {
    if (editing) {
      if (editing.field.contains(e.target)) return
      stopEditing()
    }
    out.closeMenu()
    cancelAnimationFrame(flight)
    if (e.target.closest('button')) e.preventDefault()
    stage.focus({ preventScroll: true })
    const at = pointOf(e)
    if (e.pointerType === 'pen') stylus = true
    pointers.set(e.pointerId, at)
    try {
      stage.setPointerCapture(e.pointerId)
    } catch {
      // It is gone already.
    }
    right = false
    if (pointers.size > 2) return
    if (pointers.size === 2) {
      gesture?.cancel?.()
      gesture = pinching()
      return paint()
    }
    const start = toWorld(at)
    const touch = e.pointerType === 'touch'
    const target = e.target
    const far = touch ? 9 : 4
    const key = hit(target)
    e.pressedOn = target
    if (e.button === 1 || space || tool === 'hand' || (touch && stylus && DRAWN.includes(tool))) {
      e.preventDefault()
      gesture = panning(e)
    } else if (e.button === 2 && !editing?.field.contains(target)) {
      // Pulled, it moves the canvas; let go where it was pressed, it is the menu.
      right = true
      gesture = maybe(at, far, () => panning(e), (up) => openMenu(up, target))
    } else if (e.button !== 0) return void pointers.delete(e.pointerId)
    else if (target.closest('[data-do]')) {
      const { do: what, x, y } = target.closest('[data-do]').dataset
      const [only] = selected
      if (what === 'size') gesture = resizing(Number(x), Number(y))
      else if (what === 'turn') gesture = turning()
      else if (what === 'a' || what === 'e') gesture = pulling(only, what)
      else {
        const link = linking(only, what)
        gesture = maybe(at, far, () => link, () => link.end())
      }
    } else if (PLACED.includes(tool)) gesture = placing(start)
    else if (tool === 'line') gesture = lineFrom(start, e)
    else if (tool === 'eraser') (gesture = erasing()).move(at, e)
    else if (tool === 'pen' || tool === 'marker') gesture = inking(start, tool === 'marker')
    else {
      // With a finger, only what is chosen moves: the rest of the canvas is for getting around.
      const grabbed = key && !board.get(key).k && (!touch || selected.has(key))
      const drag = () => {
        if (!grabbed) return touch ? panning(e) : marquee(e, start)
        if (!selected.has(key)) select(e.shiftKey ? [...selected, key] : [key])
        return moveThings(e, start)
      }
      gesture = maybe(at, far, drag, (up) => pressed(Object.assign(up, { pressedOn: target }), key, at))
    }
    paint()
  })
  /** The last press was with the right button. */
  let right = false
  stage.addEventListener('pointermove', (e) => {
    if (!pointers.has(e.pointerId)) return
    const at = pointOf(e)
    pointers.set(e.pointerId, at)
    gesture?.move(at, e)
    paint()
  })
  const release = (e, how) => {
    if (!pointers.delete(e.pointerId)) return
    const was = gesture
    // After a pinch the other finger goes on, moving nothing.
    if (pointers.size) return void (gesture = { move() {}, end() {} })
    was?.[how]?.(e)
    gesture = null
    paint()
  }
  stage.addEventListener('pointerup', (e) => release(e, 'end'))
  stage.addEventListener('pointercancel', (e) => release(e, 'cancel'))
  // A button on a thing, pressed with a key: with the mouse and fingers it is `pressed` already.
  stage.addEventListener('click', (e) => {
    // A link that was pressed has been opened by `pressed`, unless it was pulled.
    if (e.detail && e.target.closest('a[href]')) e.preventDefault()
    const key = e.detail === 0 && e.target.closest('button') && hit(e.target)
    if (key) pressed(Object.assign(e, { pressedOn: e.target }), key, { x: -999, y: -999 })
  })
  function openMenu(e, target) {
    if (editing) stopEditing()
    const key = hit(target)
    if (key && !selected.has(key)) select([key])
    if (!key) select([])
    out.menuAt(pointOf(e), toWorld(pointOf(e)))
  }
  // From the right button it comes as that is pressed, or as it is let go, by the system: `right` is for that one. This is
  // for the menu key and a finger held down.
  stage.addEventListener('contextmenu', (e) => {
    if (right) return e.preventDefault()
    if (editing) return
    e.preventDefault()
    if (e.pointerType === 'touch' && gesture?.going) return
    openMenu(e, e.target)
  })
  stage.addEventListener(
    'wheel',
    (e) => {
      if (editing?.field.contains(e.target) && !e.ctrlKey) return
      e.preventDefault()
      cancelAnimationFrame(flight)
      const unit = e.deltaMode === 1 ? 18 : 1
      const [dx, dy] = [e.deltaX * unit, e.deltaY * unit]
      // A pinch on a touchpad comes as the wheel with Ctrl.
      if (e.ctrlKey || e.metaKey || (api.settings.get('wheel') === 'zoom' && !e.shiftKey && !dx)) look(zoomed(view.k * Math.exp(-clamp(dy, -120, 120) * (e.ctrlKey && Math.abs(dy) < 40 ? 0.01 : 0.0022)), pointOf(e)))
      else look(e.shiftKey && !dx ? { x: view.x - dy } : { x: view.x - dx, y: view.y - dy })
    },
    { passive: false },
  )

  // ---- Keys
  const KEYS = { v: 'select', h: 'hand', n: 'note', t: 'text', s: 'shape', l: 'line', p: 'pen', m: 'marker', e: 'eraser', c: 'list', f: 'frame' }
  const NUDGE = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }
  /** Gives back whether the key did something here; the app gets the others. */
  function key(e) {
    const ctrl = e.ctrlKey || e.metaKey
    // By where the key is, so that they work with other alphabets too.
    const name = /^Key/.test(e.code) ? e.code.slice(3).toLowerCase() : e.key
    if (editing) {
      if (e.key === 'Escape') return stopEditing(), true
      if (e.key === 'Enter' && ctrl) return stopEditing(), true
      if (e.isComposing) return false
      const kind = board.get(editing.id).t
      if (kind === 'list') return listKeys(e)
      if (e.key === 'Enter' && !e.shiftKey && (kind === 'frame' || kind === 'line')) return stopEditing(), true
      return false
    }
    if (e.key !== 'Escape' && e.target.closest?.('input, textarea, select')) return false
    if (e.key === 'Escape') {
      if (out.closeMenu()) return true
      if (gesture) return gesture.cancel?.(), (gesture = null), pointers.clear(), paint(), true
      if (tool !== 'select') return setTool('select'), true
      if (selected.size) return select([]), true
      return out.closeShelf()
    }
    if (ctrl) {
      if (name === 'z') return (e.shiftKey ? redo() : undo()), true
      if (name === 'y') return redo(), true
      if (name === 'a') return select([...board.things].filter(([, x]) => !x.k).map(([k]) => k)), true
      if (name === 'd') return selected.size > 0 && duplicate(), true
      if (name === 'g') return (e.shiftKey ? ungroup() : group()), true
      if (e.key === '0') return glide(zoomed(1, { x: size().w / 2, y: size().h / 2 })), true
      if (e.key === '=' || e.key === '+') return zoomBy(1.25), true
      if (e.key === '-') return zoomBy(0.8), true
      return false
    }
    if (e.altKey) return false
    if (e.key === ' ') return e.target.closest?.('button') ? false : ((space = true), stage.classList.add('space'), true)
    if (e.key === 'Delete' || e.key === 'Backspace') return remove(free().map(([k]) => k)), true
    if (e.key === 'Enter' && selected.size === 1 && !e.target.closest?.('button')) return edit([...selected][0]), true
    if (NUDGE[e.key] && selected.size) {
      const by = e.shiftKey ? 20 : 2
      const [dx, dy] = NUDGE[e.key].map((n) => n * by)
      const end = (q) => (q.id ? q : { x: q.x + dx, y: q.y + dy })
      board.set(Object.fromEntries([...moving(selected)].map((k) => [k, board.get(k)]).map(([k, x]) => [k, x.t === 'line' ? { a: end(x.a), e: end(x.e) } : { x: x.x + dx, y: x.y + dy }])))
      board.commit()
      return true
    }
    if (e.key === ']') return toFront(), true
    if (e.key === '[') return toBack(), true
    if (e.shiftKey && e.code === 'Digit1') return fit(), true
    if (e.shiftKey && e.code === 'Digit2') return selected.size > 0 && fit(selected), true
    if (KEYS[name] && !e.shiftKey) return setTool(KEYS[name]), true
    return false
  }
  const onKey = (e) => {
    if (e.target.closest?.('.shelf') && e.key !== 'Escape') return
    if (key(e)) (e.preventDefault(), e.stopPropagation())
  }
  const onKeyUp = (e) => e.key === ' ' && ((space = false), stage.classList.remove('space'))
  document.addEventListener('keydown', onKey)
  document.addEventListener('keyup', onKeyUp)

  // ---- The clipboard
  /** What was copied here: a browser may not hand back a kind of its own. */
  let clip = null
  const typingElsewhere = (e) => editing || e.target.closest?.('input, textarea')
  function copy(e) {
    if (typingElsewhere(e) || !selected.size) return false
    const all = taken(moving(selected))
    clip = { words: Object.values(all).map(wordsOf).filter(Boolean).join('\n\n'), all: JSON.stringify(all) }
    e.clipboardData.setData('text/plain', clip.words)
    e.clipboardData.setData(MINE, clip.all)
    e.preventDefault()
    return true
  }
  const onCopy = (e) => copy(e)
  const onCut = (e) => copy(e) && remove(free().map(([k]) => k))
  function onPaste(e) {
    if (typingElsewhere(e)) return
    e.preventDefault()
    const data = e.clipboardData
    const pictures = [...data.files].filter((f) => f.type.startsWith('image/'))
    const words = data.getData('text/plain')
    const mine = data.getData(MINE) || (clip && words.replace(/\r/g, '') === clip.words ? clip.all : '')
    if (mine) pasteThings(mine)
    else if (pictures.length) out.addPictures(pictures)
    else if (words.trim()) pasteWords(words)
  }
  function pasteThings(json) {
    let all
    try {
      all = JSON.parse(json)
    } catch {
      return
    }
    const made = addAll(all)
    const box = boundsOf(boxes(made))
    if (!box) return
    const to = center()
    const m = middle(box)
    // Where one looks, unless that is where they came from: then a little aside.
    const near = distance(to, m) < Math.max(size().w, size().h) / view.k / 2
    const by = near ? { x: 28, y: 28 } : { x: to.x - m.x, y: to.y - m.y }
    const end = (q) => (q.id ? q : { x: q.x + by.x, y: q.y + by.y })
    board.set(Object.fromEntries(made.map((k) => [k, board.get(k)]).map(([k, x]) => [k, x.t === 'line' ? { a: end(x.a), e: end(x.e) } : { x: x.x + by.x, y: x.y + by.y }])))
    board.commit()
    select(made)
  }
  function pasteWords(words) {
    const c = center()
    const made = add({ t: 'text', s: words.trim(), f: 17, w: Math.min(460, 60 + words.length * 9), x: c.x - 160, y: c.y - 40 })
    board.commit()
    select([made])
  }
  document.addEventListener('copy', onCopy)
  document.addEventListener('cut', onCut)
  document.addEventListener('paste', onPaste)
  stage.addEventListener('dragover', (e) => e.preventDefault())
  stage.addEventListener('drop', (e) => {
    e.preventDefault()
    out.addPictures([...e.dataTransfer.files].filter((f) => f.type.startsWith('image/')), toWorld(pointOf(e)))
  })

  // ---- What the bars do
  const undo = () => select(board.undo().filter((k) => board.get(k)), { alone: true })
  const redo = () => select(board.redo().filter((k) => board.get(k)), { alone: true })
  const toFront = () => {
    let z = board.highest()
    const order = new Map(free().sort(([, a], [, b]) => a.z - b.z).map(([k]) => [k, ++z]))
    change((_, k) => ({ z: order.get(k) }))
  }
  const toBack = () => {
    let z = board.lowest()
    const order = new Map(free().sort(([, a], [, b]) => b.z - a.z).map(([k]) => [k, --z]))
    change((_, k) => ({ z: order.get(k) }))
  }
  const group = () => {
    const g = newId()
    if (selected.size > 1) change(() => ({ g }))
  }
  const ungroup = () => change(() => ({ g: undefined }))
  /** Line up what is chosen: `at` is 'x' or 'y', `part` 0 for the first edge, 0.5 for the middle, 1 for the last. */
  function align(at, part) {
    const long = at === 'x' ? 'w' : 'h'
    const all = free().filter(([, x]) => x.t !== 'line').map(([k]) => [k, boundsOf([boxOf(k)])])
    const whole = boundsOf(all.map(([, b]) => b))
    board.set(Object.fromEntries(all.map(([k, b]) => [k, { [at]: board.get(k)[at] + whole[at] + whole[long] * part - b[at] - b[long] * part }])))
    board.commit()
  }
  function spread(at) {
    const long = at === 'x' ? 'w' : 'h'
    const all = free().filter(([, x]) => x.t !== 'line').map(([k]) => [k, boundsOf([boxOf(k)])]).sort(([, a], [, b]) => a[at] - b[at])
    if (all.length < 3) return
    const whole = boundsOf(all.map(([, b]) => b))
    const gap = (whole[long] - all.reduce((sum, [, b]) => sum + b[long], 0)) / (all.length - 1)
    let to = whole[at]
    const changes = {}
    for (const [k, b] of all) {
      changes[k] = { [at]: board.get(k)[at] + to - b[at] }
      to += b[long] + gap
    }
    board.set(changes)
    board.commit()
  }
  function setTool(name) {
    if (editing) stopEditing()
    tool = name
    stage.dataset.tool = name
    if (name !== 'select' && name !== 'hand') select([])
    paint()
  }

  // ---- Over the things: what is chosen, its handles, the lines things stick to
  const place = (node, p) => Object.assign(node.style, { left: `${p.x}px`, top: `${p.y}px` })
  const outline = (box, more = '') => {
    const p = toScreen(box)
    return el('div', { class: `box ${more}`, style: { width: `${box.w * view.k}px`, height: `${box.h * view.k}px`, transform: `translate(${p.x}px, ${p.y}px) rotate(${box.r ?? 0}deg)` } })
  }
  const CURSORS = ['ew-resize', 'nwse-resize', 'ns-resize', 'nesw-resize']
  function handles(box, { sides, corners = true, turn, links }) {
    const c = toScreen(middle(box))
    const [w, h] = [box.w * view.k, box.h * view.k]
    const on = (x, y) => turned({ x: c.x + x, y: c.y + y }, c, box.r)
    const out = []
    const grip = (x, y) => {
      const node = el('div', { class: `grip${x && y ? '' : ' side'}`, 'data-do': 'size', 'data-x': x, 'data-y': y })
      const way = Math.round((((Math.atan2(y, x) * 180) / Math.PI + (box.r || 0)) % 180 + 180) % 180 / 45) % 4
      node.style.cursor = CURSORS[way]
      if (!(x && y)) Object.assign(node.style, x ? { height: `${Math.max(h - 16, 4)}px`, marginTop: `${-Math.max(h - 16, 4) / 2}px` } : { width: `${Math.max(w - 16, 4)}px`, marginLeft: `${-Math.max(w - 16, 4) / 2}px` }, { transform: `rotate(${box.r || 0}deg)` })
      place(node, on((x * w) / 2, (y * h) / 2))
      out.push(node)
    }
    for (const [x, y] of sides ?? []) grip(x, y)
    if (corners) for (const [x, y] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) grip(x, y)
    if (turn) {
      const node = el('div', { class: 'turn', 'data-do': 'turn', title: t.turn }, icon('turn', 14))
      place(node, on(w / 2 + 20, -h / 2 - 20))
      out.push(node)
    }
    if (links)
      for (const [side, [x, y]] of Object.entries(SIDES)) {
        const node = el('div', { class: 'link', 'data-do': side, title: t.connect }, icon('plus', 14))
        const b = boundsOf([box])
        place(node, { x: c.x + x * ((b.w * view.k) / 2 + 24), y: c.y + y * ((b.h * view.k) / 2 + 24) })
        out.push(node)
      }
    return out
  }
  let painting = 0
  /** Soon, and once however often it is asked for. */
  function paint() {
    if (!painting && !closed) painting = requestAnimationFrame(paintNow)
  }
  function paintNow() {
    painting = 0
    if (closed) return
    const things = chosen()
    const nodes = []
    const busy = gesture && (gesture.going !== null || !('going' in gesture))
    if (things.length === 1) {
      const [key, x] = things[0]
      const box = boxOf(key)
      if (x.t === 'line') {
        const { from, to } = drawer.wayOf(x)
        if (!x.k) for (const [which, p] of [['a', from], ['e', to]]) nodes.push(gripEnd(which, p))
      } else {
        nodes.push(outline(box, x.k ? 'locked' : ''))
        if (!x.k && !editing) {
          const kind = KINDS[x.t]
          const sides = x.t === 'text' ? [[-1, 0], [1, 0]] : kind.ratio ? [] : [[-1, 0], [1, 0], [0, -1], [0, 1]]
          nodes.push(...handles(box, { sides, turn: kind.turns && !(busy && !gesture.going), links: !busy && x.t !== 'ink' && x.t !== 'frame' && tool === 'select' }))
        }
      }
    } else if (things.length) {
      for (const [key, x] of things) if (x.t !== 'line') nodes.push(outline(boxOf(key), 'each'))
      const box = { ...boundsOf(things.map(([key]) => boxOf(key))), r: 0 }
      nodes.push(outline(box), ...handles(box, { corners: things.some(([, x]) => !x.k) }))
    }
    if (gesture?.target) nodes.push(outline(boxOf(gesture.target), 'target'))
    const pick = gesture?.pick ?? gesture?.going?.pick
    if (pick) {
      const p = toScreen(pick)
      nodes.push(el('div', { class: 'pick', style: { left: `${p.x}px`, top: `${p.y}px`, width: `${pick.w * view.k}px`, height: `${pick.h * view.k}px` } }))
    }
    for (const g of guides) {
      const upright = 'x' in g
      const p = toScreen(upright ? { x: g.x, y: g.from } : { x: g.from, y: g.y })
      const long = `${(g.until - g.from) * view.k}px`
      nodes.push(el('div', { class: 'guide', style: { left: `${p.x}px`, top: `${p.y}px`, width: upright ? '1px' : long, height: upright ? long : '1px' } }))
    }
    over.replaceChildren(...nodes)
    for (const f of listeners) f({ busy: !!busy })
  }
  function gripEnd(which, p) {
    const node = el('div', { class: 'grip end', 'data-do': which })
    place(node, toScreen(p))
    return node
  }

  // ---- The start and the end
  const stop = store.onChange((changed) => board.refresh(changed))
  const resize = new ResizeObserver(paint)
  resize.observe(stage)
  drawer.draw(new Set(board.things.keys()))
  drawer.order()

  const out = {
    api, t, el, store, board, stage, root, view, next, boxOf, size, center, toWorld, toScreen,
    drawer,
    get tool() {
      return tool
    },
    get editing() {
      return editing
    },
    get selected() {
      return selected
    },
    chosen, free, select, setTool, edit, stopEditing, change, remove, add, addAll, duplicate, room, spare, see, undo, redo, toFront, toBack, group, ungroup, align, spread,
    look, glide, fit, show, zoomBy, taken, moving, paint,
    onPaint: (f) => (listeners.add(f), paint()),
    // Filled in by the bars and the shelf.
    closeMenu: () => false,
    closeShelf: () => false,
    menuAt() {},
    go() {},
    addPictures() {},
    close() {
      stopEditing()
      closed = true
      document.fonts.removeEventListener('loadingdone', fontsCame)
      gesture?.cancel?.()
      cancelAnimationFrame(flight)
      cancelAnimationFrame(painting)
      stop()
      resize.disconnect()
      for (const [name, f] of [['keydown', onKey], ['keyup', onKeyUp], ['copy', onCopy], ['cut', onCut], ['paste', onPaste]]) document.removeEventListener(name, f)
    },
  }
  return out
}

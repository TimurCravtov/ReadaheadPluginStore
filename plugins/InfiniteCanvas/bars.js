// The bars around a canvas: the tools, what can be done with what is chosen, and the zoom.
import { boundsOf, shapePath } from './geometry.js'
import { drawn, icon } from './icons.js'
import { COLORS, FILLS, KINDS, SHAPES, WAYS } from './things.js'

const TOOLS = [['select', 'V'], ['hand', 'H'], null, ['note', 'N'], ['text', 'T'], ['shape', 'S'], ['line', 'L'], ['list', 'C'], ['frame', 'F'], null, ['pen', 'P'], ['marker', 'M'], ['eraser', 'E'], null]
const SIZES = [12, 15, 17, 22, 30, 44, 64, 96]
const THICK = { line: [1.5, 2, 4, 7], pen: [2, 3, 6, 12], marker: [10, 18, 30, 46] }

export function addBars(c, menus, { pickPictures }) {
  const { el, t, root } = c
  const mobile = c.api.app.mobile
  const button = (name, title, run, inside = icon(name)) => el('button', { title, 'aria-label': title, onclick: run }, inside)
  /** Pressing a bar leaves the keyboard where it is, so that words can be made bold while they are typed. */
  const bar = (kind, ...inside) => el('div', { class: `bar ${kind}`, role: 'toolbar', onpointerdown: (e) => e.target.closest('input') || e.preventDefault() }, ...inside)
  const rule = () => el('hr')

  // ---- The tools
  const tools = new Map()
  const toolBar = bar(
    'tools',
    TOOLS.map((tool) => {
      if (!tool) return rule()
      const [name, key] = tool
      const node = button(name, mobile ? t.tools[name] : `${t.tools[name]} (${key})`, () => c.setTool(c.tool === name && name !== 'select' ? 'select' : name))
      tools.set(name, node)
      return node
    }),
    button('image', t.picture, pickPictures),
  )

  // ---- The zoom, and what was done
  const undo = button('undo', `${t.undo} (Ctrl+Z)`, c.undo)
  const redo = button('redo', `${t.redo} (Ctrl+Shift+Z)`, c.redo)
  const level = el('button', { class: 'level', title: t.actual, onclick: () => c.zoomBy(1 / c.view.k) })
  const fit = button('fit', `${t.fit} (Shift+1)`, () => c.fit())
  fit.classList.add('fit')
  const zoom = bar('zoom', button('minus', t.zoomOut, () => c.zoomBy(0.8)), level, button('plus', t.zoomIn, () => c.zoomBy(1.25)), fit)

  // ---- Choices, for what is chosen or for what a tool makes next
  const picture = (kind) => drawn([shapePath(kind, 20, 20, 1).replace(/-?\d+(\.\d+)?/g, (n) => n)], 20, 1.4)
  /** A menu of pictures or words to pick one from. */
  const choose = (from, options, now, pick) =>
    menus.show(from, el('div', { class: 'choices' }, options.map(([value, inside, title]) => el('button', { class: value === now ? 'on' : null, title, 'aria-label': title, onclick: () => (menus.close(), pick(value)) }, inside))))
  const dot = (color) => el('span', { class: `dot c-${color}` })

  function choices(kinds, first, set) {
    const all = (...names) => kinds.every((k) => names.includes(k))
    const has = (what) => kinds.every((k) => KINDS[k][what])
    const out = []
    const add = (name, title, run, inside) => out.push(button(name, title, (e) => run(e.currentTarget), inside))
    if (has('c') || all('ink')) add('', t.color, (b) => choose(b, COLORS.map((x) => [x, dot(x), t.colors[x]]), first.c, (x) => set({ c: x })), dot(first.c ?? 'plain'))
    if (all('shape')) {
      add('', t.tools.shape, (b) => choose(b, SHAPES.map((x) => [x, picture(x), t.shapes[x]]), first.shape, (x) => set({ shape: x })), picture(first.shape ?? 'rect'))
      add('', t.fill, (b) => choose(b, FILLS.map((x) => [x, icon(x), t.fills[x]]), first.fill ?? 'soft', (x) => set({ fill: x })), icon(first.fill ?? 'soft'))
    }
    if (all('line')) {
      add('', t.way, (b) => choose(b, WAYS.map((x) => [x, icon(x), t.ways[x]]), first.way, (x) => set({ way: x })), icon(first.way ?? 'curve'))
      add('', t.arrows, (b) => choose(b, [0, 1, 2].map((x) => [x, icon(`heads${x}`), t.heads[x]]), first.heads ?? 1, (x) => set({ heads: x })), icon(`heads${first.heads ?? 1}`))
      add('dash', t.dashed, () => set({ dash: first.dash ? undefined : 1 }))
      if (first.dash) out.at(-1).classList.add('on')
    }
    if (all('line') || all('ink')) {
      const widths = THICK[all('line') ? 'line' : first.marker ? 'marker' : 'pen']
      const wide = (x) => el('span', { style: { width: '20px', height: `${Math.min(18, x / (first.marker ? 3 : 1))}px`, borderRadius: '9px', background: 'currentColor' } })
      const nearest = widths.reduce((a, b) => (Math.abs(b - first.thick) < Math.abs(a - first.thick) ? b : a))
      add('', t.thickness, (b) => choose(b, widths.map((x) => [x, wide(x), String(x)]), nearest, (x) => set({ thick: x })), wide(nearest))
    }
    return out
  }

  // ---- What is chosen
  const chosenBar = bar('chosen')
  let shown = ''
  const setAll = (what) => {
    for (const [, x] of c.free()) if (c.next[x.t]) Object.assign(c.next[x.t], what)
    c.change(() => what)
  }

  function chosenButtons(things) {
    const [first] = things.map(([, x]) => x)
    const more = button('more', t.more, (e) => menus.show(e.currentTarget, ...actions()))
    if (things.every(([, x]) => x.k)) return [button('unlock', t.unlock, unlock), more]
    const kinds = [...new Set(things.map(([, x]) => x.t))]
    const out = choices(kinds, first, setAll)
    if (kinds.every((k) => KINDS[k].words) && kinds.join() !== 'line') {
      out.push(rule())
      out.push(button('size', t.size, (e) => choose(e.currentTarget, SIZES.map((x) => [x, String(x), `${x}`]), Math.round(first.f), (f) => setAll({ f }))))
      if (!kinds.includes('frame')) {
        for (const [name, key] of [['bold', 'b'], ['italic', 'i']]) {
          const node = button(name, t[name], () => setAll({ [key]: first[key] ? undefined : 1 }))
          node.classList.toggle('on', !!first[key])
          out.push(node)
        }
        const usual = kinds[0] === 'note' || kinds[0] === 'shape' ? 'center' : 'left'
        out.push(button(first.al ?? usual, t.side, (e) => choose(e.currentTarget, ['left', 'center', 'right'].map((x) => [x, icon(x), t.sides[x]]), first.al ?? usual, (al) => setAll({ al }))))
      }
    }
    if (out.length) out.push(rule())
    if (things.length === 1 && first.cfi) out.push(button('go', t.go, () => c.go(things[0][0])))
    out.push(button('copy', `${t.duplicate} (Ctrl+D)`, () => c.duplicate()), button('trash', `${t.remove} (Del)`, () => c.remove(c.free().map(([k]) => k))), more)
    return out
  }
  const unlock = () => {
    c.board.set(Object.fromEntries(c.chosen().map(([k]) => [k, { k: undefined }])))
    c.board.commit()
  }

  /** Everything that can be done with what is chosen, as lines of a menu. */
  function actions(at) {
    const things = c.chosen()
    const { item, line, title } = menus
    if (!things.length)
      return [
        item({ name: t.all, icon: 'frame', keys: 'Ctrl+A', run: () => c.select([...c.board.things].filter(([, x]) => !x.k).map(([k]) => k)) }),
        item({ name: t.fit, icon: 'fit', keys: 'Shift+1', run: () => c.fit() }),
        line(),
        ...['note', 'text', 'list'].map((kind) =>
          item({
            name: t.tools[kind], icon: kind,
            run() {
              const p = at ?? c.center()
              const made = c.add({ t: kind, ...c.next[kind], x: p.x - KINDS[kind].w / 2, y: p.y - 30, ...(kind === 'list' ? { lines: [{ s: '' }] } : {}) })
              c.edit(made)
            },
          }),
        ),
      ]
    if (things.every(([, x]) => x.k)) return [item({ name: t.unlock, icon: 'unlock', run: unlock })]
    const out = []
    const [[key, first]] = things
    if (things.length === 1 && KINDS[first.t].words && !KINDS[first.t].fixed) out.push(item({ name: t.edit, icon: 'text', keys: 'Enter', run: () => c.edit(key) }))
    out.push(item({ name: t.duplicate, icon: 'copy', keys: 'Ctrl+D', run: () => c.duplicate() }))
    if (things.length > 1) {
      if (things.some(([, x]) => x.g)) out.push(item({ name: t.ungroup, icon: 'unlock', keys: 'Ctrl+Shift+G', run: c.ungroup }))
      else out.push(item({ name: t.group, icon: 'frame', keys: 'Ctrl+G', run: c.group }))
      const line1 = [['x', 0], ['x', 0.5], ['x', 1], ['y', 0], ['y', 0.5], ['y', 1]]
      out.push(title(t.lineUp), el('div', { class: 'choices' }, line1.map(([side, part], i) => button('', t.lines[i], () => (menus.close(), c.align(side, part)), alignIcon(side, part)))))
      if (things.length > 2) out.push(item({ name: t.spreadX, icon: 'elbow', run: () => c.spread('x') }), item({ name: t.spreadY, icon: 'elbow', run: () => c.spread('y') }))
    }
    out.push(line(), item({ name: t.front, keys: ']', icon: 'plus', run: c.toFront }), item({ name: t.back, keys: '[', icon: 'minus', run: c.toBack }))
    out.push(item({ name: t.lock, icon: 'lock', run: () => (c.change(() => ({ k: 1 })), c.select([])) }))
    out.push(line(), item({ name: t.remove, icon: 'trash', keys: 'Del', danger: true, run: () => c.remove(c.free().map(([k]) => k)) }))
    return out
  }
  const alignIcon = (side, part) => {
    const at = 5 + part * 14
    const [a, b] = [at - part * 12, at - part * 7]
    return drawn(side === 'x' ? [`M${at} 4v16`, `M${a} 8.5h12`, `M${b} 15.5h7`] : [`M4 ${at}h16`, `M8.5 ${a}v12`, `M15.5 ${b}v7`])
  }

  root.append(toolBar, zoom, chosenBar)
  c.menuAt = (p, at) => menus.show(p, ...actions(at))

  // ---- Keeping up
  c.onPaint(({ busy }) => {
    for (const [name, node] of tools) node.classList.toggle('on', c.tool === name)
    level.textContent = `${Math.round(c.view.k * 100)} %`
    undo.disabled = !c.board.canUndo()
    redo.disabled = !c.board.canRedo()

    const things = c.chosen()
    // Without anything chosen, the bar is for what the tool makes next.
    const kind = { pen: 'ink', marker: 'ink' }[c.tool] ?? c.tool
    const making = !things.length && KINDS[kind] && kind !== 'list'
    chosenBar.hidden = !(things.length || making) || busy
    if (chosenBar.hidden) return void (shown = '')
    const look = JSON.stringify(things.length ? things.map(([k, { x, y, w, h, s, p, a, e, lines, note, ...how }]) => [k, how]) : [c.tool, c.next[c.tool]])
    if (look !== shown) {
      shown = look
      const first = { c: KINDS[kind]?.c, ...c.next[c.tool], ...(c.tool === 'marker' ? { marker: 1 } : {}) }
      chosenBar.replaceChildren(...(things.length ? chosenButtons(things) : choices([kind], first, (what) => (Object.assign(c.next[c.tool], what), c.paint()))))
    }
    const { w, h } = c.size()
    const [wide, tall] = [chosenBar.offsetWidth, chosenBar.offsetHeight]
    const box = things.length && !mobile ? boundsOf(things.map(([k]) => c.boxOf(k))) : null
    if (!box) return void Object.assign(chosenBar.style, { left: `${Math.max(10, (w - wide) / 2)}px`, top: `${h - tall - 74 - (mobile ? 8 : 0)}px` })
    // Over it, clear of its handles; under it if there is no room there; over the tools when neither is on the screen.
    const from = c.toScreen(box)
    const until = c.toScreen({ x: box.x + box.w, y: box.y + box.h })
    let top = from.y - tall - 42
    if (top < 62) top = until.y + 42
    if (top > h - tall - 70) top = Math.max(62, Math.min(h - tall - 70, from.y + 10))
    Object.assign(chosenBar.style, { left: `${Math.min(Math.max(10, (from.x + until.x - wide) / 2), Math.max(10, w - wide - 10))}px`, top: `${top}px` })
  })
  return { undo, redo, bar, button, rule }
}

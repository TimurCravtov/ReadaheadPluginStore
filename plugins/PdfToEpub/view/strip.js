// All pages, small, one under the other. Each is drawn when it comes into view.

import { icon } from '../icons.js'

const WIDE = 92
/** So many stay drawn. */
const MOST = 90

export function stripOf(api, t, session, onPick) {
  const { el } = api
  const drawn = new Map()
  const visible = new Set()
  let closed = false
  let busy = false

  const cells = new Map(
    session.pages.map((p) => {
      const paper = el('span', { class: 'paper' })
      const mark = el('span', { class: 'mark' })
      const cell = el('button', { class: 'leaf', 'aria-label': t.page(p.number), onclick: () => onPick(p) }, paper, el('span', { class: 'under' }, String(p.number), mark))
      cell.page = p
      return [p, { cell, paper, mark }]
    }),
  )
  const box = el('nav', { class: 'strip', 'aria-label': t.pages }, [...cells.values()].map((c) => c.cell))

  const keyOf = (p) => `${p.turn} ${session.held(p).tilt}`
  async function draw() {
    if (busy) return
    busy = true
    while (!closed) {
      const p = [...visible].find((q) => q.raw && drawn.get(q) !== keyOf(q))
      if (!p) break
      const key = keyOf(p)
      drawn.delete(p)
      drawn.set(p, key)
      try {
        const { width } = await session.sizeOf(p)
        const canvas = await session.pdf.draw(p.number, { ...session.held(p), scale: (WIDE * Math.min(devicePixelRatio, 2)) / width })
        if (!closed) cells.get(p).paper.replaceChildren(canvas)
      } catch (e) {
        if (!closed) console.warn(`Page ${p.number} could not be drawn:`, e)
      }
      for (const old of [...drawn.keys()].slice(0, Math.max(0, drawn.size - MOST)))
        if (!visible.has(old)) {
          drawn.delete(old)
          cells.get(old).paper.replaceChildren()
        }
    }
    busy = false
  }
  const watcher = new IntersectionObserver(
    (entries) => {
      for (const e of entries) visible[e.isIntersecting ? 'add' : 'delete'](e.target.page)
      draw()
    },
    { root: box, rootMargin: '200px' },
  )
  for (const { cell } of cells.values()) watcher.observe(cell)

  let current = null
  return {
    box,
    /** Show how far each page is. */
    update() {
      for (const [p, { cell, mark, paper }] of cells) {
        const how = p.raw ? session.howOf(p) : null
        const state = p.state === 'failed' ? 'failed' : how === 'skip' ? 'skip' : p.state === 'reading' ? 'reading' : p.state === 'queued' ? 'queued' : p.scan && p.sure < 0.8 && how === 'scan' ? 'unsure' : p.touched ? 'touched' : ''
        const text = state === 'reading' ? `${Math.round(p.part * 100)}%` : { failed: '!', unsure: '?', queued: '…', touched: '✎' }[state] ?? ''
        if (cell.dataset.state !== state) {
          cell.dataset.state = state
          cell.title = t.states[state] ?? ''
        }
        if (mark.textContent !== text) mark.textContent = text
        const ratio = p.raw ? `${p.raw.width} / ${p.raw.height}` : ''
        if (ratio && paper.dataset.ratio !== ratio) {
          paper.dataset.ratio = ratio
          paper.style.aspectRatio = ratio
        }
      }
      draw()
    },
    show(p) {
      cells.get(current)?.cell.removeAttribute('aria-current')
      current = p
      const { cell } = cells.get(p)
      cell.setAttribute('aria-current', 'page')
      // Only the strip moves, and not the page around it.
      const [top, foot] = [cell.offsetTop - 40, cell.offsetTop + cell.offsetHeight + 40]
      if (top < box.scrollTop) box.scrollTop = top
      else if (foot > box.scrollTop + box.clientHeight) box.scrollTop = foot - box.clientHeight
    },
    close() {
      closed = true
      watcher.disconnect()
    },
  }
}
export const stepIcons = (el, t, go) => [
  el('button', { class: 'ghost nav', title: t.before, 'aria-label': t.before, onclick: () => go(-1) }, icon('before')),
  el('button', { class: 'ghost nav', title: t.after, 'aria-label': t.after, onclick: () => go(1) }, icon('after')),
]

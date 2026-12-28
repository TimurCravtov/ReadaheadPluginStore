// The middle of the desk: one page large enough to work on, or all of them small, to pick and to move.

import { icon } from '../icons.js'

const SHARP = () => Math.min(2, devicePixelRatio || 1)

/** One page. `layer` lies over it. `onPage(page)` is told when the reader goes to another. */
export function openSheet(api, work, layer, { onPage }) {
  const { el } = api
  let doc = null
  let page = 0
  let zoom = 'fit'
  let turn = 0
  let last = null
  const picture = el('div', { class: 'picture' })
  const holder = el('div', { class: 'holder' }, picture, layer.element)
  const badge = el('span', { class: 'badge', hidden: true }, 'Preview')
  const room = el('div', { class: 'room', tabindex: 0 }, holder)
  const number = el('input', { type: 'text', inputmode: 'numeric', class: 'number', 'aria-label': 'Page', onchange() {
    const n = Math.round(Number(number.value))
    if (n >= 1 && n <= doc.pages) go(n - 1)
    else number.value = page + 1
  } })
  const total = el('span', {})
  const button = (name, title, onclick) => el('button', { class: 'ghost nav', title, 'aria-label': title, onclick }, icon(name, 18))
  const slider = el('input', { type: 'range', class: 'through', min: 1, max: 1, 'aria-label': 'Go through the pages', oninput: () => go(Number(slider.value) - 1) })
  const percent = el('button', { class: 'ghost percent', title: 'The whole page', onclick: () => larger('fit') })
  /** As in the reader: how large it is, for the top, and where in the PDF one is, for the foot. */
  const zoomBar = el('div', { class: 'zoom' }, badge, button('less', 'Smaller', () => larger(1 / 1.25)), percent, button('plus', 'Larger', () => larger(1.25)))
  const pageBar = el('div', { class: 'where' }, slider, el('label', { class: 'of' }, number, total))
  const element = el('div', { class: 'sheet' }, room, layer.hint)

  const go = (to) => {
    if (!doc || to < 0 || to >= doc.pages || to === page) return
    page = to
    room.scrollTop = 0
    draw(true)
    onPage(page)
  }
  room.addEventListener('keydown', (e) => {
    if (e.target !== room) return
    if (e.key === 'ArrowRight' || e.key === 'PageDown') go(page + 1)
    else if (e.key === 'ArrowLeft' || e.key === 'PageUp') go(page - 1)
    else return
    e.preventDefault()
  })
  function larger(by) {
    if (!last) return
    zoom = by === 'fit' ? 'fit' : Math.max(0.1, Math.min(6, last.by * by))
    draw()
  }
  room.addEventListener('wheel', (e) => {
    if (!e.ctrlKey) return
    e.preventDefault()
    larger(e.deltaY < 0 ? 1.12 : 1 / 1.12)
  }, { passive: false })

  /** `isOther`: it is not the page that is there now. */
  async function draw(isOther) {
    const mine = ++turn
    if (!doc) {
      last = null
      picture.replaceChildren()
      return layer.show(null)
    }
    number.value = page + 1
    total.textContent = `/ ${doc.pages}`
    slider.max = doc.pages
    slider.value = page + 1
    slider.hidden = doc.pages < 2
    try {
      const size = isOther || !last ? await work.view(page + 1) : last
      if (mine !== turn) return
      const [wide, high] = [room.clientWidth - 32, room.clientHeight - 32]
      if (wide < 10) return
      const by = zoom === 'fit' ? Math.max(0.05, Math.min(wide / size.width, api.app.mobile ? Infinity : high / size.height)) : zoom
      last = { page, width: size.width, height: size.height, by }
      Object.assign(holder.style, { width: `${size.width * by}px`, height: `${size.height * by}px` })
      percent.textContent = `${Math.round(by * 75)}%`
      if (isOther) badge.hidden = true
      layer.show(last, isOther)
      // A very large page would need more memory than a phone has.
      const scale = Math.min(by * SHARP(), Math.sqrt(16e6 / (size.width * size.height)))
      const canvas = await work.draw(page + 1, { scale })
      if (mine !== turn) return
      badge.hidden = true
      picture.replaceChildren(canvas)
    } catch (e) {
      console.warn('A page could not be drawn:', e)
      if (mine === turn) picture.replaceChildren(el('p', { class: 'ra-empty' }, 'This page could not be drawn'))
    }
  }
  const watcher = new ResizeObserver(() => doc && draw())
  watcher.observe(room)

  return {
    element, zoomBar, pageBar,
    /** Another PDF, or the same one changed. */
    async show(what, to = page) {
      const isOther = true
      doc = what
      page = Math.max(0, Math.min(to, (doc?.pages ?? 1) - 1))
      await draw(isOther)
    },
    go,
    draw,
    get page() {
      return page
    },
    /** How the page will be, while a tool is being set up. */
    async preview(id, given) {
      if (!last) return
      const mine = ++turn
      const now = last
      try {
        const made = await work.preview(id, given, page + 1, { wide: Math.min(2400, now.width * now.by * SHARP()) })
        if (mine !== turn) return
        // It may have another shape: it is shown as large as there is room for.
        const by = zoom === 'fit' ? Math.min((room.clientWidth - 32) / made.width, api.app.mobile ? Infinity : (room.clientHeight - 32) / made.height) : now.by
        Object.assign(holder.style, { width: `${made.width * by}px`, height: `${made.height * by}px` })
        picture.replaceChildren(made.canvas)
        badge.hidden = false
      } catch (e) {
        if (mine === turn) console.warn('There is no preview:', e)
        return e
      }
    },
    close: () => watcher.disconnect(),
  }
}

/** All pages, small. `picked`: a Set of those that are picked, changed in place. `onOrder(order)`: they were moved. */
export function openGrid(api, work, { onPick, onOpen, onOrder }) {
  const { el } = api
  const element = el('div', { class: 'grid', role: 'listbox', 'aria-multiselectable': 'true', 'aria-label': 'Pages' })
  let how = { picked: null, order: null }
  let leaves = []
  let from = 0
  let turn = 0
  const watcher = new IntersectionObserver((seen) => {
    for (const { target, isIntersecting } of seen) if (isIntersecting) picture(target)
  }, { root: element, rootMargin: '300px' })
  async function picture(leaf) {
    watcher.unobserve(leaf)
    const mine = turn
    const n = Number(leaf.dataset.page)
    try {
      const { width, height } = await work.view(n + 1)
      if (mine !== turn) return
      const canvas = await work.draw(n + 1, { scale: (130 * SHARP()) / Math.max(width, height * 0.72) })
      if (mine === turn) leaf.firstChild.replaceChildren(canvas)
    } catch (e) {
      console.warn('A small page could not be drawn:', e)
    }
  }
  function mark() {
    for (const [i, leaf] of leaves.entries()) {
      const n = Number(leaf.dataset.page)
      leaf.setAttribute('aria-selected', String(!!how.picked?.has(n)))
      if (how.order) leaf.lastChild.textContent = i === n ? `${n + 1}` : `${i + 1} (was ${n + 1})`
    }
  }
  function press(e, leaf) {
    const n = Number(leaf.dataset.page)
    if (!how.picked) return onOpen(n)
    if (e.shiftKey) for (let i = Math.min(from, n); i <= Math.max(from, n); i++) how.picked.add(i)
    else if (how.picked.has(n)) how.picked.delete(n)
    else how.picked.add(n)
    from = n
    mark()
    onPick()
  }

  // ---- Moving them
  element.addEventListener('pointerdown', (e) => {
    const leaf = e.target.closest('.leaf')
    if (!how.order || !leaf || e.button) return
    const [sx, sy] = [e.clientX, e.clientY]
    let isMoving = false
    // A finger scrolls, unless it stays for a moment first.
    let isHeld = e.pointerType !== 'touch'
    const timer = isHeld ? 0 : setTimeout(() => {
      isHeld = true
      leaf.classList.add('moving')
    }, 260)
    const stop = (t) => isHeld && t.preventDefault()
    const move = (m) => {
      if (m.pointerId !== e.pointerId) return
      if (!isHeld) return Math.hypot(m.clientX - sx, m.clientY - sy) > 8 ? up() : undefined
      if (!isMoving && Math.hypot(m.clientX - sx, m.clientY - sy) < 6) return
      isMoving = true
      leaf.classList.add('moving')
      const r = element.getBoundingClientRect()
      if (m.clientY < r.top + 40) element.scrollTop -= 14
      else if (m.clientY > r.bottom - 40) element.scrollTop += 14
      const over = document.elementsFromPoint(m.clientX, m.clientY).map((n) => n.closest?.('.leaf')).find((n) => n && n !== leaf && n.parentElement === element)
      if (!over) return
      const o = over.getBoundingClientRect()
      const [a, b] = [leaves.indexOf(leaf), leaves.indexOf(over)]
      const isPast = m.clientX > o.left + o.width / 2
      const to = b + (isPast ? 1 : 0) - (a < b + (isPast ? 1 : 0) ? 1 : 0)
      if (to === a) return
      leaves.splice(a, 1)
      leaves.splice(to, 0, leaf)
      element.insertBefore(leaf, leaves[to + 1] ?? null)
    }
    const up = () => {
      clearTimeout(timer)
      removeEventListener('pointermove', move)
      removeEventListener('pointerup', up)
      removeEventListener('pointercancel', up)
      element.removeEventListener('touchmove', stop)
      leaf.classList.remove('moving')
      if (!isMoving) return
      how.order.splice(0, how.order.length, ...leaves.map((l) => Number(l.dataset.page)))
      mark()
      onOrder()
    }
    element.addEventListener('touchmove', stop, { passive: false })
    addEventListener('pointermove', move)
    addEventListener('pointerup', up)
    addEventListener('pointercancel', up)
  })
  element.addEventListener('keydown', (e) => {
    const leaf = e.target.closest('.leaf')
    if (!leaf || !how.order || !e.altKey || !['ArrowLeft', 'ArrowRight'].includes(e.key)) return
    e.preventDefault()
    const a = leaves.indexOf(leaf)
    const to = a + (e.key === 'ArrowLeft' ? -1 : 1)
    if (to < 0 || to >= leaves.length) return
    leaves.splice(a, 1)
    leaves.splice(to, 0, leaf)
    element.insertBefore(leaf, leaves[to + 1] ?? null)
    leaf.focus()
    how.order.splice(0, how.order.length, ...leaves.map((l) => Number(l.dataset.page)))
    mark()
    onOrder()
  })

  return {
    element,
    /** `picked` is null where pages are not picked, and `order` where they are not moved. */
    show(doc, { picked = null, order = null } = {}) {
      turn++
      watcher.disconnect()
      how = { picked, order }
      element.classList.toggle('sorts', !!order)
      leaves = (order ?? Array.from({ length: doc?.pages ?? 0 }, (_, i) => i)).map((n) => {
        const leaf = el('button', { class: 'leaf', role: 'option', 'data-page': n, 'aria-label': `Page ${n + 1}`, onclick: (e) => !how.order && press(e, leaf), ondblclick: () => !how.order && onOpen(n) }, el('span', { class: 'small' }), el('span', { class: 'n' }, String(n + 1)))
        return leaf
      })
      element.replaceChildren(...leaves)
      for (const l of leaves) watcher.observe(l)
      mark()
    },
    mark,
    close: () => watcher.disconnect(),
  }
}

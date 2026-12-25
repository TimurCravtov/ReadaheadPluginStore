// One photographed page: the photo with the four corners of the page in it, to be moved, and what it becomes.

import { icon } from '../icons.js'
import { copyOf } from '../photo/find.js'

/** The photo is shown at most this high or wide. */
const SHOWN = 1400

/** The corners after the photo is turned by a quarter, clockwise, the upper left one first again. */
const quarter = (corners) => {
  const [a, b, c, d] = corners.map(([x, y]) => [1 - y, x])
  return [d, a, b, c]
}

export function cutOf(api, t, draft, page, { onBack, onGo, onAgain }) {
  const { el } = api
  const isCover = page === draft.cover
  let closed = false
  let photo = null
  let corners = page.corners?.map((c) => [...c])
  let turn = page.turn ?? 0
  let drag = null

  const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg')
  svg.setAttribute('viewBox', '0 0 1 1')
  svg.setAttribute('preserveAspectRatio', 'none')
  const shade = svg.appendChild(document.createElementNS(svg.namespaceURI, 'path'))
  const edge = svg.appendChild(document.createElementNS(svg.namespaceURI, 'polygon'))
  shade.setAttribute('class', 'shade')
  edge.setAttribute('class', 'edge')
  const dots = [0, 1, 2, 3].map((i) => el('button', { class: 'dot', 'aria-label': t.corners[i], 'data-at': String(i) }))
  const holder = el('div', { class: 'photo-of' })
  const result = el('div', { class: 'result' })
  const line = el('span', { class: 'hint' })

  function drawCorners() {
    if (!corners) return
    const points = corners.map((c) => c.join(','))
    edge.setAttribute('points', points.join(' '))
    shade.setAttribute('d', `M0,0H1V1H0Z M${points.join('L')}Z`)
    dots.forEach((dot, i) => Object.assign(dot.style, { left: `${corners[i][0] * 100}%`, top: `${corners[i][1] * 100}%` }))
  }
  function drawPhoto() {
    const canvas = copyOf(photo, SHOWN, turn)
    holder.style.setProperty('--ratio', String(canvas.width / canvas.height))
    holder.replaceChildren(canvas, svg, ...dots)
    drawCorners()
  }
  async function drawResult() {
    if (page.state !== 'ready') return
    const address = await draft.picture(page)
    if (!closed) result.replaceChildren(el('img', { src: address, alt: '' }))
  }

  /** Cut it out anew. While that goes on another change may come, and then only the last one counts. */
  let isCutting = false
  let isStale = false
  async function cut() {
    isStale = true
    if (isCutting) return
    isCutting = true
    result.classList.add('busy')
    try {
      while (isStale && !closed) {
        isStale = false
        await draft.recut(page, { corners: corners.map((c) => [...c]), turn })
      }
      if (!closed) await drawResult()
    } catch (e) {
      if (closed) return
      console.warn('The page could not be cut out:', e)
      api.notice(t.shotFailed)
    } finally {
      isCutting = false
      result.classList.remove('busy')
    }
  }

  // ---- Moving a corner
  const within = (v) => Math.min(1, Math.max(0, v))
  /** Whether they still go around the page, one after the other. */
  const isRound = (four) => four.every(([x0, y0], i) => {
    const [x1, y1] = four[(i + 1) % 4]
    const [x2, y2] = four[(i + 2) % 4]
    return (x1 - x0) * (y2 - y1) - (y1 - y0) * (x2 - x1) > 0.002
  })
  function move(i, x, y) {
    const next = corners.map((c, j) => (j === i ? [within(x), within(y)] : c))
    if (!isRound(next)) return
    corners = next
    drawCorners()
  }
  holder.addEventListener('pointerdown', (e) => {
    if (!corners || e.button || drag) return
    const r = holder.getBoundingClientRect()
    const at = [(e.clientX - r.left) / r.width, (e.clientY - r.top) / r.height]
    // The nearest one: a finger does not have to be right on it.
    const far = (c) => Math.hypot((c[0] - at[0]) * r.width, (c[1] - at[1]) * r.height)
    const i = corners.reduce((best, c, j) => (far(c) < far(corners[best]) ? j : best), 0)
    if (far(corners[i]) > 70) return
    e.preventDefault()
    holder.setPointerCapture(e.pointerId)
    drag = { id: e.pointerId, i, by: [corners[i][0] - at[0], corners[i][1] - at[1]], was: corners }
    dots[i].focus({ preventScroll: true })
    dots[i].classList.add('held')
  })
  holder.addEventListener('pointermove', (e) => {
    if (e.pointerId !== drag?.id) return
    const r = holder.getBoundingClientRect()
    move(drag.i, (e.clientX - r.left) / r.width + drag.by[0], (e.clientY - r.top) / r.height + drag.by[1])
  })
  const end = (e) => {
    if (e.pointerId !== drag?.id) return
    const { was, i } = drag
    dots[i].classList.remove('held')
    drag = null
    if (e.type === 'pointercancel') {
      corners = was
      drawCorners()
    } else if (corners !== was) cut()
  }
  holder.addEventListener('pointerup', end)
  holder.addEventListener('pointercancel', end)
  holder.addEventListener('keydown', (e) => {
    const [dx, dy] = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }[e.key] ?? []
    const i = dots.indexOf(e.target)
    if (dx === undefined || i < 0) return
    e.preventDefault()
    e.stopPropagation()
    const by = e.shiftKey ? 0.02 : 0.004
    move(i, corners[i][0] + dx * by, corners[i][1] + dy * by)
  })
  holder.addEventListener('keyup', (e) => /^Arrow/.test(e.key) && dots.includes(e.target) && cut())

  // ---- What can be done with it
  const button = (name, label, onclick) => el('button', { class: 'ghost nav', title: label, 'aria-label': label, onclick }, icon(name))
  const before = button('before', t.before, () => step(-1))
  const after = button('after', t.after, () => step(1))
  const earlier = button('up', t.earlier, () => draft.move(page, -1))
  const later = button('down', t.later, () => draft.move(page, 1))
  const again = el('button', { class: 'ghost', onclick: onAgain }, icon('camera'), el('span', {}, t.shootAgain))
  const turner = button('turn', t.turn, () => {
    if (!photo) return
    corners = quarter(corners)
    turn = (turn + 90) % 360
    drawPhoto()
    cut()
  })
  const order = () => draft.all()
  function step(by) {
    const next = order()[order().indexOf(page) + by]
    if (next && next.state !== 'waiting') onGo(next)
  }
  function draw() {
    const at = order().indexOf(page)
    const isIn = (i) => order()[i] && order()[i].state !== 'waiting'
    before.disabled = !isIn(at - 1)
    after.disabled = !isIn(at + 1)
    const n = draft.pages.indexOf(page)
    line.textContent = isCover ? t.cover : `${n + 1} / ${draft.pages.length}`
    earlier.hidden = later.hidden = isCover
    earlier.disabled = n <= 0
    later.disabled = n >= draft.pages.length - 1
  }
  const box = el(
    'section',
    { class: 'cut-page', tabindex: '-1', 'aria-label': isCover ? t.cover : t.pages },
    el('div', { class: 'tools' }, before, line, after, el('span', { class: 'gap' }), again, turner, earlier, later, button('trash', t.remove, () => draft.remove(page)), el('button', { class: 'ra-main', onclick: onBack }, t.done)),
    el('p', { class: 'ra-quiet help' }, t.cornersHelp),
    el('div', { class: 'both' }, holder, result),
  )
  const onKey = (e) => {
    if (closed || e.defaultPrevented) return
    if (e.key === 'Escape') onBack()
    else if (e.key === 'PageDown') step(1)
    else if (e.key === 'PageUp') step(-1)
    else return
    e.preventDefault()
  }
  document.addEventListener('keydown', onKey, true)

  draw()
  drawResult().catch((e) => console.warn(e))
  draft
    .photoOf(page)
    .then(async (bytes) => {
      const picture = await createImageBitmap(new Blob([bytes]), { imageOrientation: 'from-image' })
      if (closed) return picture.close()
      photo = copyOf(picture, SHOWN)
      picture.close()
      corners ??= [[0, 0], [1, 0], [1, 1], [0, 1]]
      drawPhoto()
    })
    .catch((e) => console.warn('The photo could not be shown:', e))

  return {
    box,
    page,
    draw,
    close() {
      closed = true
      document.removeEventListener('keydown', onKey, true)
    },
  }
}

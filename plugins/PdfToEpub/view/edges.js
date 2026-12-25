// The photo a page is in, with the four corners of the page to be moved.

import { copyOf } from '../photo/find.js'

/** The photo is shown at most this high or wide. */
const SHOWN = 1400
/** The glass over the corner that is held: how wide it is, and how much larger things are in it. */
const GLASS = 112
const LARGER = 2.4

/** A place in a photo, { corners, turn }, after the photo is turned by a quarter, clockwise: the upper left corner is first again. */
export function quarter({ corners, turn }) {
  const [a, b, c, d] = corners.map(([x, y]) => [1 - y, x])
  return { corners: [d, a, b, c], turn: (turn + 90) % 360 }
}

/** Gives back { box, turn, close }. */
export function edgesOf(api, t, draft, page) {
  const { el } = api
  let closed = false
  let photo = null
  let shown = null
  let place = { corners: (page.corners ?? page.hint?.corners ?? [[0, 0], [1, 0], [1, 1], [0, 1]]).map((c) => [...c]), turn: page.turn ?? page.hint?.turn ?? 0 }
  let drag = null

  const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg')
  svg.setAttribute('viewBox', '0 0 1 1')
  svg.setAttribute('preserveAspectRatio', 'none')
  const shade = svg.appendChild(document.createElementNS(svg.namespaceURI, 'path'))
  const edge = svg.appendChild(document.createElementNS(svg.namespaceURI, 'polygon'))
  shade.setAttribute('class', 'shade')
  edge.setAttribute('class', 'edge')
  const dots = [0, 1, 2, 3].map((i) => el('button', { class: 'dot', 'aria-label': t.corners[i] }))
  const holder = el('div', { class: 'photo-of' })
  const glass = el('canvas', { class: 'glass', hidden: true, 'aria-hidden': 'true' })
  const box = el('div', { class: 'crop' }, holder, glass)

  function drawCorners() {
    const points = place.corners.map((c) => c.join(','))
    edge.setAttribute('points', points.join(' '))
    shade.setAttribute('d', `M0,0H1V1H0Z M${points.join('L')}Z`)
    dots.forEach((dot, i) => Object.assign(dot.style, { left: `${place.corners[i][0] * 100}%`, top: `${place.corners[i][1] * 100}%` }))
  }
  function drawPhoto() {
    shown = copyOf(photo, SHOWN, place.turn)
    holder.style.setProperty('--ratio', String(shown.width / shown.height))
    holder.replaceChildren(shown, svg, ...dots)
    drawCorners()
  }
  /** What is under the finger, larger, in the upper corner that is further from it. */
  function drawGlass(i) {
    const size = Math.round(GLASS * devicePixelRatio)
    if (glass.width !== size) glass.width = glass.height = size
    const by = (holder.getBoundingClientRect().width / shown.width) * LARGER * devicePixelRatio
    const [x, y] = [place.corners[i][0] * shown.width, place.corners[i][1] * shown.height]
    const g = glass.getContext('2d')
    g.setTransform(1, 0, 0, 1, 0, 0)
    g.fillStyle = '#000'
    g.fillRect(0, 0, size, size)
    g.setTransform(by, 0, 0, by, size / 2 - x * by, size / 2 - y * by)
    g.drawImage(shown, 0, 0)
    g.lineWidth = (2 * devicePixelRatio) / by
    g.strokeStyle = getComputedStyle(holder).getPropertyValue('--accent') || '#e5484d'
    g.beginPath()
    place.corners.forEach(([px, py], j) => g[j ? 'lineTo' : 'moveTo'](px * shown.width, py * shown.height))
    g.closePath()
    g.stroke()
    glass.classList.toggle('right', place.corners[i][0] < 0.5)
    glass.hidden = false
  }

  /** Cut it out anew. While that goes on another change may come, and then only the last one counts. */
  let isCutting = false
  let isStale = false
  async function cut() {
    isStale = true
    if (isCutting) return
    isCutting = true
    try {
      while (isStale) {
        isStale = false
        await draft.recut(page, { corners: place.corners.map((c) => [...c]), turn: place.turn })
      }
    } catch (e) {
      if (closed) return
      console.warn('The page could not be cut out:', e)
      api.notice(t.shotFailed)
    } finally {
      isCutting = false
    }
  }

  const within = (v) => Math.min(1, Math.max(0, v))
  /** Whether they still go around the page, one after the other. */
  const isRound = (four) => four.every(([x0, y0], i) => {
    const [x1, y1] = four[(i + 1) % 4]
    const [x2, y2] = four[(i + 2) % 4]
    return (x1 - x0) * (y2 - y1) - (y1 - y0) * (x2 - x1) > 0.002
  })
  function move(i, x, y) {
    const next = place.corners.map((c, j) => (j === i ? [within(x), within(y)] : c))
    if (!isRound(next)) return
    place = { ...place, corners: next }
    drawCorners()
  }
  holder.addEventListener('pointerdown', (e) => {
    if (!shown || e.button || drag) return
    const r = holder.getBoundingClientRect()
    const at = [(e.clientX - r.left) / r.width, (e.clientY - r.top) / r.height]
    // The nearest one: a finger does not have to be right on it.
    const { corners } = place
    const far = (c) => Math.hypot((c[0] - at[0]) * r.width, (c[1] - at[1]) * r.height)
    const i = corners.reduce((best, c, j) => (far(c) < far(corners[best]) ? j : best), 0)
    if (far(corners[i]) > 70) return
    e.preventDefault()
    holder.setPointerCapture(e.pointerId)
    drag = { id: e.pointerId, i, by: [corners[i][0] - at[0], corners[i][1] - at[1]], was: corners }
    dots[i].focus({ preventScroll: true })
    dots[i].classList.add('held')
    drawGlass(i)
  })
  holder.addEventListener('pointermove', (e) => {
    if (e.pointerId !== drag?.id) return
    const r = holder.getBoundingClientRect()
    move(drag.i, (e.clientX - r.left) / r.width + drag.by[0], (e.clientY - r.top) / r.height + drag.by[1])
    drawGlass(drag.i)
  })
  const end = (e) => {
    if (e.pointerId !== drag?.id) return
    const { was, i } = drag
    dots[i].classList.remove('held')
    glass.hidden = true
    drag = null
    if (e.type === 'pointercancel') {
      place = { ...place, corners: was }
      drawCorners()
    } else if (place.corners !== was) cut()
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
    move(i, place.corners[i][0] + dx * by, place.corners[i][1] + dy * by)
  })
  holder.addEventListener('keyup', (e) => /^Arrow/.test(e.key) && dots.includes(e.target) && cut())

  draft
    .photoOf(page)
    .then(async (bytes) => {
      const picture = await createImageBitmap(new Blob([bytes]), { imageOrientation: 'from-image' })
      if (closed) return picture.close()
      photo = copyOf(picture, SHOWN)
      picture.close()
      drawPhoto()
    })
    .catch((e) => console.warn('The photo could not be shown:', e))

  return {
    box,
    turn() {
      if (!photo) return
      place = quarter(place)
      drawPhoto()
      cut()
    },
    close() {
      closed = true
      box.remove()
    },
  }
}

// The scanner: what the camera sees, with a line around the page that was found in it, and under it the pages that were
// taken. What the camera sees is behind this page (api.camera), which draws only what is over it. A photo is a page in the
// queue at once, and the next can be taken: all that takes long is done later (draft.js).

import { icon } from '../icons.js'
import { unturned } from '../photo/find.js'
import { glimpseOf } from '../photo/glimpse.js'
import { openPhotos } from '../photo/open.js'
import { cardsOf } from './cards.js'

/** How large the picture is in which pages are looked for, and when that takes too long. */
const LOOK_AT = 960
const LOOK_AT_LESS = 840
const SLOW_MS = 450
/** What was seen longer ago than this says nothing about where the page is now. */
const FRESH_MS = 1600
/** The line follows the page this fast: a third of the way is left after so long. */
const FOLLOW_MS = 90
/** So many photos can be on their way at a time. */
const MOST = 6
/** By itself: the page is held still for so many looks, each corner within this part of the picture. */
const STILL = 3
const STEADY = 0.014
/** The page has been turned since the last one: this much is different in what is seen, out of 255. */
const MOVED = 13

/** Kept when it takes photos by itself. */
const AUTO = 'camera-auto'

const svgOf = (tag, attributes = {}) => {
  const node = document.createElementNS('http://www.w3.org/2000/svg', tag)
  for (const [name, value] of Object.entries(attributes)) node.setAttribute(name, value)
  return node
}

/**
 * `at`: 'cover' to begin with that, and `instead`: the page to take anew. `onOpen` gets a page of the queue that was
 * pressed, `onPick` is for photos the reader has already, `onTaken` gets the page that was taken instead of another, and
 * `onClose` is called when the camera is closed. Fails with a `reason` when there is none.
 */
export async function openScanner(api, t, draft, root, { at, instead, onOpen, onPick, onTaken, onClose }) {
  const { el } = api
  const cam = await api.camera.open()
  let closed = false
  let resting = false
  let isCover = at === 'cover'
  /** The size of what the camera sees. */
  let film = { width: cam.width, height: cam.height }

  // ---- What is on screen
  const lines = svgOf('svg', { viewBox: '0 0 1 1', preserveAspectRatio: 'none', class: 'lines' })
  const flash = el('div', { class: 'flash' })
  const finder = el('div', { class: 'finder' })
  const over = el('div', { class: 'film' }, lines, flash)
  finder.append(over)
  const hint = el('div', { class: 'aim', role: 'status' })
  const round = (name, label, onclick, extra) => el('button', { class: 'round', title: label, 'aria-label': label, onclick, ...extra }, icon(name, 22))
  const light = round('light', t.light, toggleLight, { 'aria-pressed': 'false' })
  light.hidden = !cam.hasLight
  const other = round('swap', t.otherCamera, changeCamera)
  other.hidden = !cam.others
  const auto = el('button', { class: 'auto', title: t.autoHelp, 'aria-pressed': 'false', onclick: toggleAuto }, t.auto)
  const queue = el('div', { class: 'queue', 'data-empty': t.queueEmpty })
  const ring = svgOf('circle', { cx: 40, cy: 40, r: 37, pathLength: 1 })
  const rings = svgOf('svg', { viewBox: '0 0 80 80', class: 'ring' })
  rings.append(ring)
  const shutter = el('button', { class: 'shutter', title: t.shoot, 'aria-label': t.shoot, onclick: () => shoot() }, rings)
  const cover = el('button', { class: 'side-of', onclick: () => ((isCover = !isCover), (instead = null), draw()) }, icon('book', 22), el('span', {}, t.cover))
  const pick = el('button', { class: 'side-of', onclick: () => onPick(isCover) }, icon('picture', 22), el('span', {}, t.gallery))
  const count = el('span', { class: 'n' })
  const done = el('button', { class: 'end', onclick: () => cam.close() }, el('span', {}, t.done), count)
  const box = el(
    'section',
    { class: 'whole-window cam', 'aria-label': t.scanBook, tabindex: '-1' },
    el('header', {}, round('close', t.close, () => cam.close()), hint, auto, light, other),
    finder,
    queue,
    el('footer', {}, el('div', { class: 'left' }, pick, cover), shutter, el('div', { class: 'right' }, done)),
  )
  for (const [side, size] of Object.entries(cam.edges)) root.style.setProperty(`--edge-${side}`, `${size}px`)
  root.classList.add('covered')
  root.append(box)

  /** What the camera sees goes where there is room for it, as large as it can be. */
  function lay() {
    const room = finder.getBoundingClientRect()
    if (closed || !room.width || !room.height) return
    const by = Math.min(room.width / film.width, room.height / film.height)
    const [width, height] = [film.width * by, film.height * by]
    const [left, top] = [room.left + (room.width - width) / 2, room.top + (room.height - height) / 2]
    Object.assign(over.style, { left: `${left - room.left}px`, top: `${top - room.top}px`, width: `${width}px`, height: `${height}px` })
    cam.place({ left, top, width, height }).catch(() => {})
  }
  const sizes = new ResizeObserver(lay)
  sizes.observe(finder)

  // ---- The queue
  const cards = cardsOf(api, t, draft, { within: queue, onOpen })
  let before = 0
  function draw(page) {
    if (closed) return
    if (page) return cards.draw(page)
    const { pages } = draft
    cards.fill(queue, [draft.cover && cards.of(draft.cover, t.cover), ...pages.map((p, i) => cards.of(p, String(i + 1)))].filter(Boolean))
    count.textContent = pages.length || ''
    count.hidden = !pages.length
    done.classList.toggle('some', draft.all().length > 0)
    cover.hidden = !!draft.cover || !!instead
    cover.setAttribute('aria-pressed', String(isCover))
    // The last one is what the reader wants to see.
    if (draft.all().length > before) queue.scrollTo({ left: queue.scrollWidth, behavior: before ? 'smooth' : 'auto' })
    before = draft.all().length
    say()
  }
  const unlisten = draft.listen(draw)

  // ---- What is seen
  let photos = null
  let seen = { pages: [], light: 1, at: 0 }
  /** So many looks have said the same. */
  let still = 0
  let wasThere = null
  /** The page was turned since the last photo, so another can be taken by itself. */
  let isNew = true
  let taken = null
  let isAuto = false
  try {
    isAuto = !!(await api.cache.get(AUTO))
  } catch {
    // It starts without.
  }

  const inFilm = (p) => p.outline.map((point) => unturned(point, p.turn))
  const areaOf = (points) => Math.abs(points.reduce((sum, [x, y], i) => sum + x * points[(i + 1) % points.length][1] - points[(i + 1) % points.length][0] * y, 0)) / 2
  const isFresh = () => performance.now() - seen.at < FRESH_MS
  async function watch() {
    photos = await openPhotos(api)
    let most = LOOK_AT
    while (!closed) {
      if (resting || document.hidden) {
        await new Promise((done) => setTimeout(done, 200))
        continue
      }
      const began = performance.now()
      try {
        const picture = await cam.glance(most)
        if (picture) {
          // The phone was turned.
          const shape = picture.width / picture.height
          if (Math.abs(shape - film.width / film.height) > 0.02) {
            film = { width: picture.width, height: picture.height }
            lay()
          }
          const found = await photos.glance(picture, { isCover, aside: draft.aside })
          if (closed) return
          look({ ...found, at: performance.now(), pages: found.pages.map((p) => ({ ...p, points: inFilm(p) })) })
        }
      } catch (e) {
        if (closed) return
        console.warn('What the camera sees could not be looked at:', e)
        await new Promise((done) => setTimeout(done, 1000))
      }
      const took = performance.now() - began
      if (took > SLOW_MS) most = LOOK_AT_LESS
      // Some of the time is for the rest of the phone.
      await new Promise((done) => setTimeout(done, Math.max(30, took * 0.25)))
    }
  }
  function look(next) {
    const at = next.pages.flatMap((p) => p.corners.flat())
    const isStill = at.length > 0 && wasThere?.length === at.length && at.every((v, i) => Math.abs(v - wasThere[i]) < STEADY)
    still = isStill ? still + 1 : 0
    wasThere = at
    // A page that was lost for one look is most likely still there.
    if (!next.pages.length && seen.pages.length && performance.now() - seen.at < 500) return
    seen = next
    if (taken && next.tiny.reduce((sum, v, i) => sum + Math.abs(v - taken[i]), 0) / next.tiny.length > MOVED) {
      isNew = true
      taken = null
    }
    say()
    ring.style.strokeDashoffset = String(isAuto && isNew ? 1 - Math.min(1, still / STILL) : 1)
    if (isAuto && isNew && still >= STILL) shoot()
  }
  /** What the reader could do better, in a few words. */
  function say() {
    const { pages } = seen
    const isFound = pages.length > 0 && isFresh()
    const size = pages.reduce((sum, p) => sum + areaOf(p.points), 0)
    const words = instead
      ? t.takeAgain(instead === draft.cover ? t.cover : t.page(draft.pages.indexOf(instead) + 1))
      : seen.light < 0.13
        ? t.tooDark
        : !isFound
          ? isCover ? t.aimAtCover : t.aim
          : size < 0.2
            ? t.comeCloser
            : isAuto && !isNew
              ? t.turnOver
              : isCover ? t.coverFound : pages.length > 1 ? t.bothFound : t.pageFound
    if (hint.textContent !== words) hint.textContent = words
    hint.classList.toggle('good', isFound && !instead && size >= 0.2)
    light.classList.toggle('wanted', seen.light < 0.13)
  }

  // ---- The line around the page: between two looks it glides to where the page is
  const shapes = []
  let last = performance.now()
  let frame = requestAnimationFrame(function move(now) {
    frame = requestAnimationFrame(move)
    const by = 1 - Math.exp(-(now - last) / FOLLOW_MS)
    last = now
    if (resting) return
    const wanted = isFresh() ? seen.pages : []
    for (let i = 0; i < Math.max(shapes.length, wanted.length); i++) {
      const shape = (shapes[i] ??= { path: lines.appendChild(svgOf('path')), points: null, alpha: 0, drawn: '' })
      const to = wanted[i]?.points
      if (to) shape.points = !shape.points || shape.alpha < 0.05 ? to.map((p) => [...p]) : shape.points.map(([x, y], k) => [x + (to[k][0] - x) * by, y + (to[k][1] - y) * by])
      shape.alpha += ((to ? 1 : 0) - shape.alpha) * by
      if (!shape.points) continue
      const d = `M${shape.points.map(([x, y]) => `${x.toFixed(4)},${y.toFixed(4)}`).join('L')}Z ${shape.alpha.toFixed(2)}`
      if (d === shape.drawn) continue
      shape.drawn = d
      shape.path.setAttribute('d', d.slice(0, d.indexOf('Z') + 1))
      shape.path.style.opacity = shape.alpha.toFixed(2)
    }
  })

  // ---- Taking a photo
  let coming = 0
  function shoot() {
    if (closed || resting || coming >= MOST) return
    coming++
    shutter.classList.toggle('busy', coming >= MOST)
    // First what is there at once: it is what the reader sees of it until the page is ready.
    const now = cam.glance(700).catch(() => null)
    const photo = cam.photo()
    navigator.vibrate?.(12)
    const places = isFresh() && seen.pages.length ? seen.pages.slice(0, isCover ? 1 : 2) : [null]
    const asCover = isCover
    const old = instead
    const { pages, kept } = draft.take(photo.then((p) => p.bytes), { places: places.map((p) => p && { corners: p.corners, turn: p.turn }), at: asCover ? 'cover' : undefined, instead: old })
    draft.first = pages[0]
    taken = seen.tiny ?? null
    isNew = !taken
    still = 0
    flash.animate([{ opacity: 0.7 }, { opacity: 0 }], { duration: 180, easing: 'ease-out' })
    pages.forEach((page, i) => fly(page, places[i], now, asCover))
    isCover = false
    instead = null
    draw()
    kept
      .catch(async (e) => {
        console.warn('A photo could not be kept:', e)
        api.notice((await photo.then(() => true, () => false)) ? t.noRoom : t.notTaken)
      })
      .finally(() => {
        coming--
        shutter.classList.toggle('busy', coming >= MOST)
      })
    if (old) onTaken(pages[0])
  }
  /** The page leaves the picture and goes to its place in the queue. */
  async function fly(page, place, now, asCover) {
    const picture = await now
    if (closed) return
    if (picture) {
      // Two pages are cut out of the same one.
      draft.glimpse(page, glimpseOf(picture, place, asCover))
    }
    const card = queue.querySelectorAll('.shot')[draft.all().indexOf(page)]?.querySelector('.sheet-of')
    if (!card || !page.glimpse || !box.isConnected || document.documentElement.classList.contains('no-motion')) return
    const film = over.getBoundingClientRect()
    const points = place?.points ?? [[0.1, 0.1], [0.9, 0.9]]
    const [xs, ys] = [points.map((p) => p[0]), points.map((p) => p[1])]
    const from = { left: film.left + Math.min(...xs) * film.width, top: film.top + Math.min(...ys) * film.height, width: (Math.max(...xs) - Math.min(...xs)) * film.width, height: (Math.max(...ys) - Math.min(...ys)) * film.height }
    // The queue may still be scrolling to it: it will be at its end.
    const to = card.getBoundingClientRect()
    const left = Math.min(to.left, queue.getBoundingClientRect().right - to.width - 12)
    const copy = document.createElement('canvas')
    copy.width = page.glimpse.width
    copy.height = page.glimpse.height
    copy.getContext('2d').drawImage(page.glimpse, 0, 0)
    copy.className = 'flying'
    Object.assign(copy.style, { left: `${left}px`, top: `${to.top}px`, width: `${to.width}px`, height: `${to.height}px` })
    box.append(copy)
    card.style.visibility = 'hidden'
    const start = `translate(${from.left - left}px, ${from.top - to.top}px) scale(${from.width / to.width}, ${from.height / to.height})`
    await copy.animate([{ transform: start, opacity: 0.4 }, { transform: start, opacity: 1, offset: 0.25 }, { transform: 'none' }], { duration: 420, easing: 'cubic-bezier(0.3, 0.7, 0.2, 1)' }).finished.catch(() => {})
    copy.remove()
    card.style.visibility = ''
  }

  // ---- The rest
  async function toggleLight() {
    const on = light.getAttribute('aria-pressed') !== 'true'
    await cam.light(on).then(() => light.setAttribute('aria-pressed', String(on)), (e) => console.warn('The light could not be changed:', e))
  }
  async function changeCamera() {
    try {
      const about = await cam.other()
      film = { width: about.width, height: about.height }
      light.hidden = !about.hasLight
      light.setAttribute('aria-pressed', 'false')
      seen = { pages: [], light: 1, at: 0 }
      lay()
    } catch (e) {
      console.warn('The other camera could not be opened:', e)
    }
  }
  function toggleAuto() {
    isAuto = !isAuto
    isNew = true
    still = 0
    showAuto()
    say()
    ;(isAuto ? api.cache.set(AUTO, new Uint8Array([1])) : api.cache.remove(AUTO)).catch((e) => console.warn(e))
  }
  function showAuto() {
    auto.setAttribute('aria-pressed', String(isAuto))
    box.classList.toggle('by-itself', isAuto)
  }
  box.addEventListener('keydown', (e) => {
    if (resting || e.target.closest('button') || (e.key !== ' ' && e.key !== 'Enter')) return
    e.preventDefault()
    shoot()
  })

  const scanner = {
    /** While something is over it, it does not look. */
    rest(yes) {
      resting = yes
      box.inert = yes
      if (!yes) shutter.focus({ preventScroll: true })
    },
    /** Take a page anew: the next photo is that. */
    aim(page) {
      instead = page
      isCover = page === draft.cover
      draw()
    },
    close: () => cam.close(),
    onBack: null,
  }
  cam.onBack(() => scanner.onBack?.())
  cam.onClose(() => {
    closed = true
    cancelAnimationFrame(frame)
    sizes.disconnect()
    unlisten()
    cards.close()
    photos?.close()
    box.remove()
    root.classList.remove('covered')
    for (const side of Object.keys(cam.edges)) root.style.removeProperty(`--edge-${side}`)
    onClose()
  })
  showAuto()
  draw()
  lay()
  shutter.focus({ preventScroll: true })
  watch().catch((e) => closed || console.warn('Pages cannot be looked for:', e))
  return scanner
}

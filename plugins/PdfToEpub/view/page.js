// One photographed page after the other, as large as there is room for: the page as it will be in the book, the words that
// were read on it, in the same places, or the photo it was cut out of.

import { icon } from '../icons.js'
import { UNDO_MS } from '../draft.js'
import { isWeak } from '../photo/sure.js'
import { edgesOf, quarter } from './edges.js'
import { toast } from './toast.js'

const MOST = 6
/** Two taps this soon after each other, and this near, make it larger. */
const TWICE_MS = 300
const TWICE_NEAR = 30
const TAPPED = 2.5
/** Where the letters stand in a line as high as they are. */
const BASE = 0.85

/** `onAgain` gets the page to be taken anew. */
export function openPages(api, t, draft, root, first, { onClose, onAgain }) {
  const { el } = api
  let closed = false
  let page = first
  /** 'page', 'text' or 'crop'. */
  let mode = 'page'
  let crop = null

  // ---- The pages, beside each other: from one to the next as a finger pushes them
  const track = el('div', { class: 'track-of', tabindex: '-1' })
  const leaves = new Map()

  function leafOf(p) {
    if (leaves.has(p.id)) return leaves.get(p.id)
    const picture = el('div', { class: 'pic' })
    const paper = el('div', { class: 'white-of' })
    const marks = el('div', { class: 'marks' })
    const words = el('div', { class: 'words-of' })
    const ring = el('span', { class: 'waits' })
    const sheet = el('div', { class: 'leaf-of' }, picture, paper, marks, words)
    const slide = el('div', { class: 'slide' }, sheet, ring)
    const leaf = { slide, sheet, zoom: { k: 1, x: 0, y: 0 } }
    let shows = ''
    let has = ''
    let drawn = null
    leaf.draw = () => {
      const isNear = Math.abs(draft.all().indexOf(p) - draft.all().indexOf(page)) < 2
      ring.hidden = p.state === 'ready' || p.state === 'failed'
      sheet.style.setProperty('--ratio', String(p.width ? p.width / p.height : p.glimpse ? p.glimpse.width / p.glimpse.height : 0.7))
      if (!isNear) {
        // Large pictures take a lot of memory.
        if (shows || has) (picture.replaceChildren(), words.replaceChildren(), (shows = has = ''))
        return
      }
      const cut = p.state === 'ready' ? `${p.turn} ${p.corners.join()}` : p.glimpse ? 'glimpse' : ''
      if (cut && shows !== cut) {
        shows = cut
        if (cut === 'glimpse') {
          const copy = el('canvas', { width: p.glimpse.width, height: p.glimpse.height })
          copy.getContext('2d').drawImage(p.glimpse, 0, 0)
          picture.replaceChildren(copy)
        } else show(cut).catch((e) => console.warn('The page could not be shown:', e))
      }
      // What is read just now, line by line.
      const isReading = p.part > 0 && !p.text
      marks.classList.toggle('on', isReading)
      if (drawn !== p.marks || !isReading) (marks.replaceChildren(), (drawn = p.marks))
      if (isReading)
        for (const m of p.marks.slice(marks.children.length)) marks.append(el('i', { class: m.weak && 'weak', style: { left: `${m.x0 * 100}%`, top: `${m.y0 * 100}%`, width: `${(m.x1 - m.x0) * 100}%`, height: `${(m.y1 - m.y0) * 100}%` } }))
      const wanted = p.text === 'read' ? cut : ''
      if (has !== wanted) {
        has = wanted
        words.replaceChildren()
        if (wanted) write(wanted).catch((e) => console.warn('The words could not be shown:', e))
      }
    }
    async function show(cut) {
      const img = el('img', { src: await draft.picture(p), alt: '', draggable: 'false' })
      await img.decode().catch(() => {})
      if (!closed && shows === cut) picture.replaceChildren(img)
    }
    /** The words, where they are on the page. A line is one piece, so that it can be selected and copied as it is read. */
    async function write(cut) {
      const scan = await draft.words(p)
      if (closed || has !== cut || !scan) return
      const lines = []
      for (const r of scan.runs) {
        const last = lines.at(-1)?.at(-1)
        if (last && Math.abs(last.y - r.y) < last.size * 0.6 && r.x0 > last.x0 && r.x0 - last.x1 < last.size * 2.5) lines.at(-1).push(r)
        else lines.push([r])
      }
      const boxes = lines.map((line) => {
        const [{ x0, y, size }, { x1 }] = [line[0], line.at(-1)]
        const box = el('div', { style: { left: `${(x0 / scan.width) * 100}%`, top: `${((y - size * BASE) / scan.height) * 100}%`, fontSize: `${(size / scan.width) * 100}cqw`, fontWeight: line[0].bold ? '700' : '' } })
        line.forEach((r, i) => box.append(i && r.spaced !== false ? ' ' : '', isWeak(r) ? el('u', {}, r.text) : r.text))
        return { box, wide: (x1 - x0) / scan.width }
      })
      words.style.rotate = scan.tilt ? `${scan.tilt}deg` : ''
      words.replaceChildren(...boxes.map((b) => b.box))
      // As wide as on the page, whatever letters this device has. All are measured first: each change costs a layout.
      const whole = words.offsetWidth
      const scales = boxes.map(({ box, wide }) => (box.offsetWidth ? (wide * whole) / box.offsetWidth : 1))
      boxes.forEach(({ box }, i) => (box.style.transform = `scaleX(${Math.max(0.5, Math.min(2, scales[i])).toFixed(4)})`))
    }
    leaves.set(p.id, leaf)
    return leaf
  }

  // ---- Larger and smaller
  const leaf = () => leaves.get(page.id)
  function place(one, { k, x, y }) {
    const [w, h] = [one.sheet.offsetWidth, one.sheet.offsetHeight]
    const [W, H] = [one.slide.clientWidth, one.slide.clientHeight]
    k = Math.max(1, Math.min(MOST, k))
    // Its edges do not come further in than those of the screen.
    const [mx, my] = [Math.max(0, (w * k - W) / 2), Math.max(0, (h * k - H) / 2)]
    one.zoom = { k, x: Math.max(-mx, Math.min(mx, x)), y: Math.max(-my, Math.min(my, y)) }
    one.sheet.style.transform = k > 1 ? `translate(${one.zoom.x}px, ${one.zoom.y}px) scale(${k})` : ''
    track.classList.toggle('near', !!leaf() && leaf().zoom.k > 1)
  }
  /** Larger by `by`, with what is at this point of the screen staying there. */
  function zoomAt(cx, cy, by, from = leaf().zoom) {
    const r = leaf().slide.getBoundingClientRect()
    const [px, py] = [cx - r.left - r.width / 2, cy - r.top - r.height / 2]
    const k = Math.max(1, Math.min(MOST, from.k * by))
    place(leaf(), { k, x: px - ((px - from.x) * k) / from.k, y: py - ((py - from.y) * k) / from.k })
  }
  function glide() {
    leaf().sheet.classList.add('glides')
    setTimeout(() => leaf()?.sheet.classList.remove('glides'), 260)
  }
  const fingers = new Map()
  let held = null
  let tapped = null
  const middle = () => {
    const all = [...fingers.values()]
    const [x, y] = [all.reduce((s, f) => s + f.x, 0) / all.length, all.reduce((s, f) => s + f.y, 0) / all.length]
    return { x, y, wide: all.length > 1 ? Math.hypot(all[0].x - all[1].x, all[0].y - all[1].y) : 0 }
  }
  const grab = () => (held = fingers.size ? { ...middle(), zoom: { ...leaf().zoom } } : null)
  /** With a mouse, words are selected. */
  const isSelecting = (e) => e.pointerType === 'mouse' && !!e.target.closest('.words-of > div')
  track.addEventListener('pointerdown', (e) => {
    if (e.button || !leaf() || isSelecting(e)) return
    fingers.set(e.pointerId, { x: e.clientX, y: e.clientY, x0: e.clientX, y0: e.clientY })
    grab()
  })
  track.addEventListener('pointermove', (e) => {
    const finger = fingers.get(e.pointerId)
    if (!finger || !held) return
    Object.assign(finger, { x: e.clientX, y: e.clientY })
    const now = middle()
    if (fingers.size > 1) {
      zoomAt(held.x, held.y, now.wide / Math.max(1, held.wide), held.zoom)
      place(leaf(), { ...leaf().zoom, x: leaf().zoom.x + now.x - held.x, y: leaf().zoom.y + now.y - held.y })
    } else if (held.zoom.k > 1) place(leaf(), { k: held.zoom.k, x: held.zoom.x + now.x - held.x, y: held.zoom.y + now.y - held.y })
  })
  const letGo = (e) => {
    const finger = fingers.get(e.pointerId)
    if (!finger) return
    const wasOne = fingers.size === 1
    fingers.delete(e.pointerId)
    grab()
    if (e.type !== 'pointerup' || !wasOne || Math.hypot(e.clientX - finger.x0, e.clientY - finger.y0) > 10) return
    const now = performance.now()
    if (tapped && now - tapped.at < TWICE_MS && Math.hypot(e.clientX - tapped.x, e.clientY - tapped.y) < TWICE_NEAR) {
      tapped = null
      glide()
      if (leaf().zoom.k > 1) place(leaf(), { k: 1, x: 0, y: 0 })
      else zoomAt(e.clientX, e.clientY, TAPPED)
    } else tapped = { at: now, x: e.clientX, y: e.clientY }
  }
  track.addEventListener('pointerup', letGo)
  track.addEventListener('pointercancel', letGo)
  track.addEventListener(
    'wheel',
    (e) => {
      if (!leaf() || (!e.ctrlKey && leaf().zoom.k === 1)) return
      e.preventDefault()
      if (e.ctrlKey) zoomAt(e.clientX, e.clientY, Math.exp(-e.deltaY / 300))
      else place(leaf(), { ...leaf().zoom, x: leaf().zoom.x - e.deltaX, y: leaf().zoom.y - e.deltaY })
    },
    { passive: false },
  )

  // ---- From page to page
  const at = () => draft.all().indexOf(page)
  /** Where it is scrolled to by itself is not where the reader has gone. */
  let isPlaced = false
  function hold() {
    isPlaced = true
    track.scrollLeft = at() * track.clientWidth
    requestAnimationFrame(() => (isPlaced = false))
  }
  track.addEventListener('scroll', () => {
    if (isPlaced || !track.clientWidth) return
    const next = draft.all()[Math.round(track.scrollLeft / track.clientWidth)]
    if (!next || next === page) return
    place(leaf(), { k: 1, x: 0, y: 0 })
    page = next
    draw()
  })
  const sizes = new ResizeObserver(() => {
    if (closed) return
    if (leaf()) place(leaf(), leaf().zoom)
    hold()
  })
  sizes.observe(track)
  function step(by) {
    const next = draft.all()[at() + by]
    if (!next) return
    if (mode === 'crop' || document.documentElement.classList.contains('no-motion')) {
      page = next
      if (mode === 'crop') show('crop')
      draw()
      hold()
    } else track.scrollTo({ left: (at() + by) * track.clientWidth, behavior: 'smooth' })
  }

  // ---- What is on screen
  const number = el('span', { class: 'number' })
  const tabs = ['page', 'text', 'crop'].map((m) => el('button', { role: 'tab', onclick: () => show(m) }, { page: t.asPage, text: t.asText, crop: t.crop }[m]))
  const note = el('span', {})
  const copy = el('button', { class: 'copy', onclick: copyText }, icon('copy', 16), t.copyText)
  const tool = (name, label, onclick) => el('button', { class: 'tool', onclick }, icon(name, 21), el('span', {}, label))
  const turn = tool('turn', t.turnIt, () => {
    if (crop) return crop.turn()
    if (page.state === 'ready') draft.recut(page, quarter(page)).catch((e) => (console.warn('The page could not be turned:', e), api.notice(t.shotFailed)))
  })
  const earlier = tool('before', t.earlier, () => draft.move(page, -1))
  const later = tool('after', t.later, () => draft.move(page, 1))
  const again = tool('camera', t.shootAgain, () => onAgain(page))
  const bin = tool('trash', t.remove, remove)
  const side = (name, label, by) => el('button', { class: `turn-to ${name}`, title: label, 'aria-label': label, onclick: () => step(by) }, icon(name, 26))
  const [left, right] = [side('before', t.before, -1), side('after', t.after, 1)]
  const stage = el('div', { class: 'stage' }, track, left, right)
  const box = el(
    'section',
    { class: 'whole-window pages-of', tabindex: '-1', role: 'dialog', 'aria-label': t.pages },
    el('header', {}, el('button', { class: 'round', title: t.close, 'aria-label': t.close, onclick: () => pages.close() }, icon('before', 22)), number, el('div', { class: 'ways', role: 'tablist' }, tabs)),
    stage,
    el('div', { class: 'note', role: 'status' }, note, copy),
    el('footer', {}, again, turn, earlier, later, bin),
  )

  function show(next) {
    mode = next
    crop?.close()
    crop = null
    if (mode === 'crop' && page.state !== 'taking') {
      crop = edgesOf(api, t, draft, page)
      stage.append(crop.box)
    }
    draw()
  }
  function say() {
    const { state, text, part, sure } = page
    if (state === 'failed') return t.shotFailed
    if (mode === 'crop') return t.cornersHelp
    if (state !== 'ready') return t.flattening(1)
    if (page === draft.cover) return mode === 'text' ? t.coverIsPicture : ''
    if (text === 'failed') return t.pageNotRead
    if (!text) return part > 0 ? t.readingPart(Math.round(part * 100)) : t.toBeRead
    if (sure === undefined) return t.pageEmpty
    return draft.isUnsure(page) ? t.hardToRead : mode === 'text' ? t.checkWords : ''
  }
  function draw(only) {
    if (closed) return
    const all = draft.all()
    if (!all.length) return pages.close()
    // It was thrown away, or taken anew: what is in its place now.
    if (!all.includes(page)) {
      page = all[Math.min(was, all.length - 1)]
      if (crop) return show('crop')
    }
    if (only) leaves.get(only.id)?.draw()
    else {
      const slides = all.map((p) => leafOf(p).slide)
      const isOther = slides.length !== track.children.length || slides.some((s, i) => track.children[i] !== s)
      if (isOther) {
        track.replaceChildren(...slides)
        for (const id of leaves.keys()) if (!all.some((p) => p.id === id)) leaves.delete(id)
        hold()
      }
      for (const p of all) leafOf(p).draw()
    }
    if (only && only !== page) return
    was = at()
    // It goes before the others.
    draft.first = page
    const n = draft.pages.indexOf(page)
    number.textContent = n < 0 ? t.cover : `${n + 1} / ${draft.pages.length}`
    box.dataset.mode = mode
    tabs.forEach((tab, i) => tab.setAttribute('aria-selected', String(['page', 'text', 'crop'][i] === mode)))
    left.hidden = was < 1
    right.hidden = was >= all.length - 1
    earlier.hidden = later.hidden = n < 0
    earlier.disabled = n <= 0
    later.disabled = n >= draft.pages.length - 1
    turn.disabled = page.state !== 'ready' && !crop
    const says = say()
    if (note.textContent !== says) note.textContent = says
    note.classList.toggle('bad', page.state === 'failed' || draft.isUnsure(page))
    copy.hidden = mode !== 'text' || page.text !== 'read' || page.sure === undefined
  }
  let was = at()
  async function remove() {
    const name = page === draft.cover ? t.cover : t.page(draft.pages.indexOf(page) + 1)
    const gone = page
    const undo = await draft.remove(gone)
    const back = async () => {
      await undo()
      if (closed || !draft.all().includes(gone)) return
      page = gone
      draw()
      hold()
    }
    toast(api, root, t.removed(name), t.undoIt, back, UNDO_MS)
  }
  async function copyText() {
    const layer = leaf()?.sheet.querySelector('.words-of')
    if (!layer) return
    // A plugin's page has no way to the clipboard but this one.
    const selection = getSelection()
    selection.removeAllRanges()
    const range = document.createRange()
    range.selectNodeContents(layer)
    selection.addRange(range)
    if (document.execCommand('copy')) api.notice(t.copied)
    selection.removeAllRanges()
  }

  const onKey = (e) => {
    if (closed || e.defaultPrevented || e.ctrlKey || e.metaKey || e.altKey || box.inert) return
    if (e.key === 'Escape') pages.close()
    else if (e.key === 'PageDown' || (e.key === 'ArrowRight' && !e.target.closest('.dot'))) step(1)
    else if (e.key === 'PageUp' || (e.key === 'ArrowLeft' && !e.target.closest('.dot'))) step(-1)
    else return
    e.preventDefault()
  }
  document.addEventListener('keydown', onKey, true)
  const unlisten = draft.listen(draw)

  const pages = {
    close() {
      if (closed) return
      closed = true
      document.removeEventListener('keydown', onKey, true)
      unlisten()
      sizes.disconnect()
      crop?.close()
      box.remove()
      draft.first = null
      onClose()
    },
  }
  root.append(box)
  draw()
  hold()
  box.focus({ preventScroll: true })
  return pages
}

// A paper book becomes a PDF here: its cover and its pages, each photographed and made flat (photo/). Made into a PDF,
// they are read as any other scan.

import { icon } from '../icons.js'
import { cutOf } from './corners.js'

/** `draft` is from draft.js. `onMade` gets the book that the PDF has become, and whether its first page is a cover. */
export function openScan(api, t, draft, element, { onBack, onMade }) {
  const { el } = api
  let closed = false
  let made = false
  /** The page that is looked at closely, if there is one. */
  let open = null

  // ---- Taking photos
  /** `where` is as for draft.add. */
  async function shoot(where, most) {
    const isCover = where?.at === 'cover' || (where?.instead && where.instead === draft.cover)
    let unfollow = () => {}
    try {
      await api.camera.take({ title: isCover ? t.scanCover : t.scanPages, hint: isCover ? t.coverHint : t.pagesHint, most, preview: true }, async ({ bytes, number }) => {
        const page = await keep(bytes, where)
        unfollow()
        if (page) unfollow = draft.follow(page, showing(number))
      })
    } catch (e) {
      console.warn('No photos were taken:', e)
      api.notice(e?.reason === 'denied' ? t.cameraDenied : t.noCamera)
    } finally {
      unfollow()
    }
  }
  /** Shows over the camera what becomes of a photo: the page in it, and its words as they are read. */
  function showing(number) {
    const pictures = []
    /** Marks that were not shown yet: not every line is worth a message. */
    const more = []
    let last = 0
    const show = (view) => api.camera.show({ number, ...view }).catch((e) => console.warn('It could not be shown:', e))
    return ({ at, picture, marks = [], part, again, isDone, sure, hasFailed }) => {
      if (hasFailed) return show({ at, note: t.shotFailed })
      if (picture) pictures[at] = picture
      // What was marked in the wrong language goes.
      if (again) more[at] = []
      if (picture || again) return show({ at, picture: pictures[at], ...(isDone && { part: 1 }) })
      ;(more[at] ??= []).push(...marks)
      if (!isDone && performance.now() - last < 120) return
      last = performance.now()
      show({ at, marks: more[at].splice(0), part, ...(isDone && sure < 0.8 && { note: t.hardToRead }) })
    }
  }
  async function keep(bytes, where) {
    try {
      return await draft.add(bytes, where)
    } catch (e) {
      console.warn('A photo could not be kept:', e)
      api.notice(t.noRoom)
    }
  }
  let place = null
  const files = el('input', { type: 'file', accept: 'image/*', hidden: true, async onchange() {
    const given = [...files.files].sort((a, b) => a.name.localeCompare(b.name, undefined, { numeric: true }))
    const where = place
    files.value = ''
    for (const file of given) if (!(await keep(new Uint8Array(await file.arrayBuffer()), where))) return
  } })
  /** Photos that are there already. The first pages of a book come first, by the names a camera gives them. */
  function pick(where) {
    place = where
    files.multiple = !where
    files.click()
  }

  // ---- All pages
  const faces = new Map()
  const watcher = new IntersectionObserver(
    (seen) => {
      for (const { target, isIntersecting } of seen)
        if (isIntersecting) {
          watcher.unobserve(target)
          show(target.page, target).catch((e) => console.warn('A page could not be shown:', e))
        }
    },
    { root: element, rootMargin: '400px' },
  )
  async function show(page, holder) {
    const address = await draft.picture(page)
    if (!closed) holder.replaceChildren(el('img', { src: address, alt: '' }))
  }
  /** A page in the list. It stays the same one while others come and go, or all pictures would be loaded again. */
  function faceOf(page, name) {
    const key = `${page.state} ${page.turn} ${page.corners?.join()} ${draft.isUnsure(page)}`
    let face = faces.get(page.id)
    if (face?.key !== key) {
      const holder = el('span', { class: 'sheet-of' })
      holder.page = page
      if (page.state === 'ready') watcher.observe(holder)
      else holder.append(page.state === 'failed' ? el('span', { class: 'mark' }, '!') : el('span', { class: 'waits' }))
      if (draft.isUnsure(page)) holder.dataset.warns = '?'
      const label = el('span', { class: 'under' })
      face = { key, label, box: el('button', { class: 'shot', 'data-state': page.state, onclick: () => page.state !== 'waiting' && look(page) }, holder, label) }
      faces.set(page.id, face)
    }
    face.label.textContent = page.state === 'failed' ? t.shotFailed : name
    face.box.title = draft.isUnsure(page) ? `${name}: ${t.hardToRead}` : name
    return face.box
  }

  const title = el('input', { class: 'title', value: draft.title, placeholder: t.scanTitle, 'aria-label': t.title, maxlength: '150', oninput() {
    draft.title = title.value
  }, onchange: () => draft.save() })
  const status = el('div', { class: 'status', role: 'status' })
  const make = el('button', { class: 'ra-main', onclick: finish }, t.scanDone)
  const over = el('button', { class: 'ghost nav', title: t.scanDrop, 'aria-label': t.scanDrop, onclick: askDrop }, icon('trash'))
  const head = el('header', { class: 'top' }, el('button', { class: 'ghost all', title: t.all, 'aria-label': t.all, onclick: onBack }, icon('before'), el('span', {}, t.all)), el('div', { class: 'about' }, title, status), el('div', { class: 'actions' }, over, make))
  const coverSlot = el(
    'div',
    { class: 'shot slot' },
    el('button', { class: 'sheet-of new', onclick: () => shoot({ at: 'cover' }, 1) }, icon('camera', 26), el('span', {}, t.scanCover)),
    el('button', { class: 'ghost small', onclick: () => pick({ at: 'cover' }) }, t.fromPhoto),
  )
  const more = el(
    'div',
    { class: 'shot slot' },
    el('button', { class: 'sheet-of new', onclick: () => shoot() }, icon('camera', 26), el('span', {}, t.scanPages)),
    el('button', { class: 'ghost small', onclick: () => pick() }, t.fromPhotos),
  )
  const help = el('p', { class: 'ra-quiet help' }, t.scanHelp)
  const grid = el('section', { class: 'shots' })

  let line = ''
  function draw() {
    if (closed) return
    const waiting = draft.waiting()
    const { pages, cover } = draft
    status.textContent = line || (waiting ? t.flattening(waiting) : t.count(pages.length))
    make.disabled = made || !pages.length
    over.hidden = !pages.length && !cover
    help.hidden = pages.length > 0
    const boxes = [cover ? faceOf(cover, t.cover) : coverSlot, ...pages.map((p, i) => faceOf(p, String(i + 1))), more]
    // Only what is different moves: the list stays where the reader has it.
    boxes.forEach((box, i) => grid.children[i] !== box && grid.insertBefore(box, grid.children[i] ?? null))
    while (grid.children.length > boxes.length) grid.lastChild.remove()
    const here = new Set(draft.all().map((p) => p.id))
    for (const id of faces.keys()) if (!here.has(id)) faces.delete(id)
    if (open && !here.has(open.page.id)) back()
    else open?.draw()
  }

  // ---- One page
  function look(page) {
    open?.close()
    open = cutOf(api, t, draft, page, {
      onBack: back,
      onGo: look,
      async onAgain() {
        const at = page === draft.cover ? { at: 'cover' } : { instead: page }
        back()
        await shoot(at, 1)
      },
    })
    element.classList.add('looks')
    element.append(open.box)
    open.box.focus({ preventScroll: true })
  }
  function back() {
    open?.close()
    open?.box.remove()
    open = null
    element.classList.remove('looks')
  }

  // ---- The end
  async function finish() {
    if (made) return
    made = true
    make.classList.add('busy')
    const name = title.value.trim() || t.scanName(new Date().toLocaleDateString(api.app.language, { day: 'numeric', month: 'long', year: 'numeric' }))
    const unlisten = draft.listen(draw)
    try {
      const bytes = await draft.pdf(name, (part) => {
        line = t.scanMaking(Math.round(part * 100))
        status.textContent = line
      })
      const hasCover = draft.cover?.state === 'ready'
      const { book } = await api.library.add(`${name.replace(/[\\/:*?"<>|\u0000-\u001f]+/g, ' ')}.pdf`, bytes)
      // It is in the library now, and the photos are not needed any more.
      await onMade(book, hasCover, async () => draft.clear())
    } catch (e) {
      console.warn('The PDF could not be made:', e)
      if (!closed) api.notice(t.scanNotMade)
    } finally {
      unlisten()
      made = false
      line = ''
      make.classList.remove('busy')
      draw()
    }
  }
  function askDrop() {
    api.openDialog({
      title: t.scanDrop,
      width: 380,
      open(box, close) {
        box.append(
          el('p', {}, t.scanDropAsk(draft.all().length)),
          el('div', { class: 'ra-buttons' }, el('button', { class: 'ghost', autofocus: true, onclick: close }, t.cancel), el('button', { class: 'ra-danger', onclick: async () => {
            close()
            await draft.clear()
            title.value = ''
          } }, t.remove)),
        )
      },
    })
  }

  element.classList.add('scan')
  element.replaceChildren(head, el('div', { class: 'scan-room' }, help, grid), files)
  const stop = draft.listen(draw)
  draw()
  draft.start()

  return {
    close() {
      closed = true
      stop()
      back()
      watcher.disconnect()
      element.classList.remove('scan')
      if (draft.all().length) draft.save()
    },
  }
}

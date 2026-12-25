// A paper book becomes a PDF here: its cover and its pages, each photographed and made flat (photo/). Made into a PDF,
// they are read as any other scan.

import { icon } from '../icons.js'
import { openScanner } from './camera.js'
import { cardsOf } from './cards.js'
import { openPages } from './page.js'

/** `draft` is from draft.js. `onMade` gets the book that the PDF has become, and whether its first page is a cover. */
export function openScan(api, t, draft, element, { onBack, onMade }) {
  const { el } = api
  let closed = false
  let made = false
  /** The camera, and a page looked at closely, while they are open. The page is over the camera. */
  let scanner = null
  let pages = null
  let isOpening = false

  // ---- Taking photos
  /** `how`: { at: 'cover' } to begin with that, or { instead } to take one page anew. */
  async function shoot(how = {}) {
    if (scanner) {
      if (how.instead) scanner.aim(how.instead)
      return
    }
    if (isOpening) return
    isOpening = true
    try {
      const opened = await openScanner(api, t, draft, element, {
        ...how,
        onOpen: look,
        onPick: (isCover) => pick(isCover ? { at: 'cover' } : undefined),
        // It was opened for this one page: here it is.
        onTaken(page) {
          if (!how.instead) return
          scanner?.close()
          look(page)
        },
        onClose() {
          scanner = null
          if (closed) return
          draw()
          // Nothing was taken, so there is nothing to see here.
          if (!draft.all().length && !pages) onBack()
        },
      })
      if (closed) return opened.close()
      scanner = opened
      scanner.onBack = () => {
        if (!pages) return false
        pages.close()
        return true
      }
    } catch (e) {
      console.warn('The camera could not be opened:', e)
      if (!closed) api.notice(e?.reason === 'denied' ? t.cameraDenied : t.noCamera)
    } finally {
      isOpening = false
    }
  }
  let place
  const files = el('input', { type: 'file', accept: 'image/*', hidden: true, async onchange() {
    const given = [...files.files].sort((a, b) => a.name.localeCompare(b.name, undefined, { numeric: true }))
    const where = place
    files.value = ''
    // One after the other: a hundred photos do not fit into memory at once.
    for (const file of given) {
      try {
        await draft.take(file.arrayBuffer().then((b) => new Uint8Array(b)), where).kept
      } catch (e) {
        console.warn('A photo could not be kept:', e)
        return api.notice(t.noRoom)
      }
    }
  } })
  /** Photos that are there already. The first pages of a book come first, by the names a camera gives them. */
  function pick(where) {
    place = where
    files.multiple = !where
    files.click()
  }

  // ---- One page
  function look(page) {
    pages?.close()
    scanner?.rest(true)
    pages = openPages(api, t, draft, element, page, {
      onClose() {
        pages = null
        scanner?.rest(false)
      },
      onAgain(one) {
        pages.close()
        shoot({ instead: one })
      },
    })
  }

  // ---- All pages
  const title = el('input', { class: 'title', value: draft.title, placeholder: t.scanTitle, 'aria-label': t.title, maxlength: '150', oninput() {
    draft.title = title.value
  }, onchange: () => draft.save() })
  const status = el('div', { class: 'status', role: 'status' })
  const makes = ['', 'wide'].map((name) => el('button', { class: `ra-main make ${name}`, onclick: finish }, t.scanDone))
  const over = el('button', { class: 'ghost nav', title: t.scanDrop, 'aria-label': t.scanDrop, onclick: askDrop }, icon('trash'))
  const head = el('header', { class: 'top' }, el('button', { class: 'ghost all', title: t.all, 'aria-label': t.all, onclick: onBack }, icon('before'), el('span', {}, t.all)), el('div', { class: 'about' }, title, status), el('div', { class: 'actions' }, over, makes[0]))
  // On a phone: where a thumb is.
  const bar = el('footer', { class: 'scan-bar' }, el('button', { class: 'add', onclick: () => shoot() }, icon('camera', 20), t.addPages), makes[1])
  const coverSlot = el(
    'div',
    { class: 'shot slot' },
    el('button', { class: 'sheet-of new', onclick: () => shoot({ at: 'cover' }) }, icon('camera', 26), el('span', {}, t.scanCover)),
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
  const room = el('div', { class: 'scan-room' }, help, grid)
  const cards = cardsOf(api, t, draft, { within: room, onOpen: look })

  let line = ''
  /** `page`: only that one is different. */
  function draw(page) {
    if (closed) return
    if (page) return cards.draw(page)
    const waiting = draft.waiting()
    const { cover } = draft
    status.textContent = line || (waiting ? t.flattening(waiting) : t.count(draft.pages.length))
    for (const make of makes) make.disabled = made || !draft.pages.length
    bar.hidden = !draft.all().length
    over.hidden = !draft.all().length
    help.hidden = draft.pages.length > 0
    cards.fill(grid, [cover ? cards.of(cover, t.cover) : coverSlot, ...draft.pages.map((p, i) => cards.of(p, String(i + 1))), more])
  }

  // ---- The end
  async function finish() {
    if (made) return
    made = true
    for (const make of makes) make.classList.add('busy')
    const name = title.value.trim() || t.scanName(new Date().toLocaleDateString(api.app.language, { day: 'numeric', month: 'long', year: 'numeric' }))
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
      made = false
      line = ''
      for (const make of makes) make.classList.remove('busy')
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
  element.replaceChildren(head, room, bar, files)
  const stop = draft.listen(draw)
  draw()
  draft.start()
  // Who comes here for the first time wants to scan.
  if (!draft.all().length) shoot()

  return {
    /** Gives back whether there was something over the list. */
    back() {
      if (!pages) return false
      pages.close()
      return true
    },
    close() {
      closed = true
      stop()
      pages?.close()
      scanner?.close()
      cards.close()
      element.classList.remove('scan', 'covered')
      if (draft.all().length) draft.save()
    },
  }
}

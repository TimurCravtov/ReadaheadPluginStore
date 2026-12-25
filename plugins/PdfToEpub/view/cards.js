// The photographed pages as cards: in the queue under the camera, and in the list. A card is there as soon as the photo is
// taken, and shows how far its page is.

/** `onOpen` gets the page that was pressed. `within`: what scrolls, so that only what is near is loaded. */
export function cardsOf(api, t, draft, { within, onOpen }) {
  const { el } = api
  let closed = false
  const cards = new Map()
  const near = new IntersectionObserver(
    (seen) => {
      for (const { target, isIntersecting } of seen)
        if (isIntersecting) {
          target.card.isNear = true
          target.card.draw()
        }
    },
    { root: within, rootMargin: '300px' },
  )

  function made(page) {
    const face = el('span', { class: 'face-of' })
    const ring = el('span', { class: 'waits' })
    const bar = el('span', { class: 'so-much' })
    const mark = el('span', { class: 'mark' })
    const label = el('span', { class: 'under' })
    const box = el('button', { class: 'shot', onclick: () => onOpen(page) }, el('span', { class: 'sheet-of' }, face, ring, bar, mark), label)
    /** What the face shows: 'glimpse', or what the page was cut like. */
    let shows = ''
    const card = {
      box,
      isNear: false,
      draw(name = card.name) {
        card.name = name
        label.textContent = name
        const isReady = page.state === 'ready'
        const isUnsure = draft.isUnsure(page)
        box.dataset.state = page.state
        ring.hidden = isReady || page.state === 'failed'
        const isRead = page.part > 0 && page.part < 1
        bar.hidden = !isRead
        bar.style.width = `${(page.part ?? 0) * 100}%`
        mark.hidden = !(isUnsure || page.state === 'failed')
        mark.textContent = page.state === 'failed' ? '!' : '?'
        box.title = page.state === 'failed' ? t.shotFailed : isUnsure ? `${name}: ${t.hardToRead}` : name
        box.setAttribute('aria-label', box.title)
        if (isReady && card.isNear) {
          const cut = `${page.turn} ${page.corners.join()}`
          if (shows !== cut) {
            shows = cut
            show(cut).catch((e) => console.warn('A page could not be shown:', e))
          }
        } else if (!isReady && page.glimpse && shows !== 'glimpse') {
          shows = 'glimpse'
          // Its own copy: the same page is a card in the queue and in the list.
          // About as large as it is shown, or its letters flicker.
          const width = Math.round(box.offsetWidth * devicePixelRatio) || 100
          const copy = el('canvas', { width, height: Math.round((width * page.glimpse.height) / page.glimpse.width) })
          const g = copy.getContext('2d')
          g.imageSmoothingQuality = 'high'
          g.drawImage(page.glimpse, 0, 0, copy.width, copy.height)
          face.replaceChildren(copy)
        }
      },
    }
    async function show(cut) {
      const img = el('img', { src: await draft.thumb(page), alt: '' })
      // It takes the place of the glimpse only when it is there: no blink.
      await img.decode().catch(() => {})
      if (closed || shows !== cut) return
      face.replaceChildren(img)
      page.glimpse = undefined
    }
    box.card = card
    near.observe(box)
    return card
  }

  return {
    /** The card of a page: always the same one, or its picture would be loaded again. */
    of(page, name) {
      if (!cards.has(page.id)) cards.set(page.id, made(page))
      const card = cards.get(page.id)
      card.draw(name)
      return card.box
    },
    /** Something about one page is different. */
    draw: (page) => cards.get(page.id)?.draw(),
    /** Put `boxes` into `grid`: only what is different moves, so it stays where it was scrolled to. */
    fill(grid, boxes) {
      boxes.forEach((box, i) => grid.children[i] !== box && grid.insertBefore(box, grid.children[i] ?? null))
      while (grid.children.length > boxes.length) grid.lastChild.remove()
      const here = new Set(draft.all().map((p) => p.id))
      for (const [id, { box }] of cards)
        if (!here.has(id)) {
          near.unobserve(box)
          cards.delete(id)
        }
    },
    close() {
      closed = true
      near.disconnect()
    },
  }
}

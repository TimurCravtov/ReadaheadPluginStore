// The library as the app shows it, out of pixels, with a hero who is worth what the reader has read.
import { drawFlame, drawHero, drawRibbon, drawStar, pixelCover, sign, tome } from './art.js'
import { ORDERS, currentOf, isRead, shelfOf } from './books.js'
import { levelOf, streakOf, weekOf } from './level.js'
import { LOOK } from './look.js'
import { TALL, drawPattern, drawScene } from './scene.js'
import { wordsIn } from './words.js'

/** So many pixels of the page are one of a cover. */
const DOT = 3

export default {
  async onload(api) {
    const words = wordsIn(api.app.language)
    document.head.append(api.el('style', {}, LOOK))
    const font = new FontFace('Pixelify', `url(${api.asset('PixelifySans.ttf')})`, { weight: '400 700' })
    document.fonts.add(font)
    await font.load().catch(() => {})
    /** Where the reader was, for when they come back from a book, and the covers seen so far. */
    const kept = { scroll: 0, folder: null, covers: new Map() }
    let page = null
    api.addLibraryView({
      id: 'pixels',
      name: 'Pixel RPG',
      icon: 'star',
      open: (element) => (page = createPage(api, words, kept, element)),
      close: () => {
        page?.close()
        page = null
      },
    })
  },
}

function createPage(api, words, kept, element) {
  const { el, settings, library } = api
  const { language } = api.app
  let books = []
  let folders = []
  let days = []
  let sought = ''
  let closed = false

  const widgets = el('div', { class: 'widgets' })
  const search = el('input', { type: 'search', placeholder: words.search, 'aria-label': words.search, oninput: () => seek(), onkeydown: (e) => e.key === 'Escape' && search.value && ((search.value = ''), seek()) })
  const sort = el('select', { class: 'sort', 'aria-label': words.sort, title: words.sort, onchange: () => void settings.set('order', sort.value) },
    Object.keys(ORDERS).map((key) => el('option', { value: key }, words[key])))
  const path = el('div')
  const grid = el('div', { class: 'books' })
  const scene = el('div', { class: 'scene', 'aria-hidden': 'true' })
  const root = el('div', { class: 'pix' }, scene, widgets, el('div', { class: 'controls' }, el('label', { class: 'find' }, sign('search'), search), sort), path, grid)
  element.append(root)
  root.addEventListener('scroll', () => {
    kept.scroll = root.scrollTop
    shut()
  }, { passive: true })

  const wrong = (e) => console.error('Pixel RPG:', e)
  const tell = (e) => api.notice(String(e?.message ?? e))
  const open = (book) => void library.open(book.id).catch(tell)
  const show = (book) => void library.show(book.id).catch(tell)

  // ---- The land behind it

  /** A colour of the theme, as [red, green, blue], however it is written. */
  function colourOf(name) {
    const pen = el('canvas', { width: 1, height: 1 }).getContext('2d')
    pen.fillStyle = getComputedStyle(root)[name]
    pen.fillRect(0, 0, 1, 1)
    return [...pen.getImageData(0, 0, 1, 1).data.slice(0, 3)]
  }
  let painted = ''
  function paint() {
    const on = settings.get('scene')
    const [page, ink] = [colourOf('backgroundColor'), colourOf('color')]
    const w = Math.ceil(root.clientWidth / DOT)
    const now = [on, page, ink, w].join()
    if (now === painted || !w) return
    painted = now
    root.classList.toggle('plain', !on)
    root.style.backgroundImage = on ? `url(${drawPattern(ink)})` : ''
    const night = page[0] * 0.3 + page[1] * 0.59 + page[2] * 0.11 < 110
    scene.replaceChildren(...(on ? [drawScene(w, night ? 'night' : 'day', page)] : []))
  }
  const size = new ResizeObserver(paint)
  size.observe(root)
  const theme = new MutationObserver(paint)
  theme.observe(document.documentElement, { attributes: true, attributeFilter: ['style', 'class', 'data-theme'] })

  // ---- The covers

  /** The places that wait for a cover, each with its book: it is made when they are about to be seen. */
  const waiting = new Map()
  const near = new IntersectionObserver((seen) => {
    for (const { target, isIntersecting } of seen) {
      if (!isIntersecting) continue
      near.unobserve(target)
      void fillIn(target, waiting.get(target)).catch(wrong)
      waiting.delete(target)
    }
  }, { root, rootMargin: '400px' })
  const coverOf = (book, attributes = {}) => {
    const place = el('span', attributes)
    waiting.set(place, book)
    near.observe(place)
    return place
  }
  async function fillIn(place, book) {
    const w = Math.max(14, Math.round(place.clientWidth / DOT))
    const h = Math.round(w * 1.5)
    const pixels = settings.get('pixels')
    const key = `${book.id} ${pixels ? w : 'plain'}`
    if (!kept.covers.has(key)) {
      const blob = await library.cover(book.id)
      let made = null
      if (blob && !pixels) made = { link: URL.createObjectURL(blob) }
      else if (blob) {
        // Made smaller where it is read, which does not hold up the page.
        const image = await createImageBitmap(blob, { resizeHeight: h * 4, resizeQuality: 'high' }).catch(() => null)
        if (image) made = { art: pixelCover(image, w, h) }
        image?.close()
      }
      kept.covers.set(key, made ?? { art: tome(book.id, w, h), bare: true })
    }
    if (closed) return
    const { art, link, bare } = kept.covers.get(key)
    let picture
    if (link) picture = el('img', { src: link, alt: '' })
    else {
      // One canvas can only be in one place.
      picture = el('canvas', { width: art.width, height: art.height })
      picture.getContext('2d').drawImage(art, 0, 0)
    }
    place.replaceWith(picture)
    if (bare && picture.parentElement?.matches('.cover:not(.folder .cover)')) picture.after(el('span', { class: 'name' }, book.title))
  }

  // ---- The page

  const percent = (book) => Math.max(1, Math.round(book.progress * 100))
  const blocks = (part) => el('span', { class: 'blocks', style: `--part: ${Math.max(2, Math.round(part * 100))}%` })
  const portrait = el('canvas', { width: 16, height: 23 })
  function pose(up) {
    const pen = portrait.getContext('2d')
    pen.clearRect(0, 0, 16, 23)
    pen.drawImage(drawHero(settings.get('hero'), up), 0, 0)
  }
  function long(minutes) {
    const unit = (n, name) => new Intl.NumberFormat(language, { style: 'unit', unit: name, unitDisplay: 'short' }).format(n)
    const [h, m] = [Math.floor(minutes / 60), Math.round(minutes % 60)]
    return [h && unit(h, 'hour'), (m || !h) && unit(m, 'minute')].filter(Boolean).join(' ')
  }

  function drawWidgets() {
    const now = currentOf(books)
    const week = weekOf(days)
    const most = Math.max(...week, 1)
    const streak = streakOf(days)
    const { level, xp, next } = levelOf(days.reduce((sum, d) => sum + d.seconds, 0) / 60, books.filter(isRead).length)
    const rank = words.ranks[Math.min(words.ranks.length - 1, Math.floor(level / 3))]
    widgets.replaceChildren(...[
      now && el('button', { class: 'widget', onclick: () => open(now) },
        el('span', { class: 'mini' }, coverOf(now, { style: 'display: block' })),
        el('span', { class: 'what' }, el('small', {}, words.continue), el('strong', {}, now.title),
          el('span', { class: 'line' }, blocks(now.progress), el('small', {}, `${percent(now)}%`))),
        el('span', { class: 'go' }, sign('play'))),
      el('div', { class: 'widget hero' },
        el('span', { class: 'portrait' }, portrait),
        el('span', { class: 'what' },
          el('small', {}, `${words.level} ${level} · ${rank}`),
          api.stats && el('span', { class: 'line' }, el('strong', {}, words.today.replace('{n}', Math.round(week[6]))),
            streak > 1 && el('span', { class: 'streak', title: words.streak.replace('{n}', streak), role: 'img', 'aria-label': words.streak.replace('{n}', streak) }, drawFlame(), streak)),
          el('span', { class: 'line', title: `${words.xp}: ${xp} / ${next}`, role: 'img', 'aria-label': `${words.xp}: ${xp} / ${next}` }, blocks(xp / next))),
        api.stats && el('span', { class: 'week', role: 'img', title: words.week.replace('{n}', long(week.reduce((a, b) => a + b))), 'aria-label': words.week.replace('{n}', long(week.reduce((a, b) => a + b))) },
          week.map((m) => el('i', { style: `--n: ${Math.max(m ? 1 : 0.5, Math.round((m / most) * 8))}` })))),
    ].filter(Boolean))
  }

  function card(book, now) {
    const done = isRead(book)
    const begun = !done && (book.progress > 0 || book.lastReadAt)
    return el('article', { class: 'card', oncontextmenu: (e) => { e.preventDefault(); menu(book, e.clientX, e.clientY) } },
      el('button', { class: 'cover', 'aria-label': book.title, onclick: () => show(book) }, coverOf(book, { style: 'display: block; width: 100%; height: 100%' }), begun && [el('span', { class: 'back' }), blocks(book.progress)], done && drawStar(), book === now && drawRibbon()),
      el('button', { class: 'title', title: book.title, onclick: () => show(book) }, book.title),
      el('div', { class: 'author' }, book.author || words.unknown),
      el('div', { class: 'row' },
        el('span', { class: `status ${done ? 'done' : begun ? '' : 'new'}` }, done && sign('check'), done ? words.finished : begun ? `${Math.round(book.progress * 100)}%` : words.fresh),
        el('span', { class: 'format' }, book.format.toUpperCase()),
        el('button', { class: 'more', 'aria-label': words.more, 'aria-haspopup': 'menu', onclick: (e) => { const at = e.currentTarget.getBoundingClientRect(); menu(book, at.right, at.bottom, e.currentTarget) } }, sign('more'))))
  }
  const folderCard = (folder) =>
    el('article', { class: 'card folder' },
      el('button', { class: 'cover', 'aria-label': folder.name, onclick: () => goInto(folder.id) },
        el('span', { class: 'inside' }, folder.books.slice(0, 4).map((b) => coverOf(b, { style: 'display: block; aspect-ratio: 2 / 3' })))),
      el('button', { class: 'title', title: folder.name, onclick: () => goInto(folder.id) }, folder.name),
      el('div', { class: 'row' }, sign('folder'), el('span', {}, folder.books.length)))

  function drawBooks() {
    shut()
    for (const place of waiting.keys()) if (grid.contains(place)) {
      near.unobserve(place)
      waiting.delete(place)
    }
    const folder = folders.find((f) => f.id === kept.folder)
    if (!folder) kept.folder = null
    sort.value = settings.get('order')
    const above = folder && folders.find((f) => f.id === folder.parent)
    path.replaceChildren(...(folder && !sought ? [el('button', { class: 'path', title: `${words.back} ${above?.name ?? words.library}`, onclick: () => goInto(above?.id ?? null) }, sign('back'), el('span', {}, folder.name))] : []))
    const shelf = shelfOf(books, folders, kept.folder, settings.get('order'), sought)
    const now = currentOf(books)
    grid.replaceChildren(...shelf.folders.map(folderCard), ...shelf.books.map((b) => card(b, now)))
    if (!grid.children.length) grid.append(el('p', { class: 'nothing' }, words.nothing))
  }
  function goInto(id) {
    kept.folder = id
    drawBooks()
    root.scrollTop = 0
  }
  let typing = 0
  function seek() {
    clearTimeout(typing)
    typing = setTimeout(() => {
      sought = search.value.trim()
      drawBooks()
    }, 150)
  }

  // ---- The menu of a book

  let shown = null
  function shut() {
    if (!shown) return
    const { box, from } = shown
    shown = null
    const inside = box.contains(document.activeElement)
    box.remove()
    if (inside) from?.focus({ preventScroll: true })
  }
  function menu(book, x, y, from) {
    const again = shown?.from && shown.from === from
    shut()
    if (again) return
    const item = (name, run) => el('button', { role: 'menuitem', onclick: () => { shut(); run() } }, name)
    const box = el('div', { class: 'pix-menu', role: 'menu', 'aria-label': book.title }, el('div', {},
      item(words.read, () => open(book)),
      item(words.details, () => show(book)),
      library.remove && item(`${words.remove}…`, () => void library.remove(book.id).catch(tell))))
    element.append(box)
    box.style.left = `${Math.max(8, Math.min(innerWidth - box.offsetWidth - 8, from ? x - box.offsetWidth : x))}px`
    box.style.top = `${Math.max(8, Math.min(innerHeight - box.offsetHeight - 8, y))}px`
    shown = { box, from }
    box.querySelector('button').focus({ preventScroll: true })
  }
  const onpress = (e) => shown && !shown.box.contains(e.target) && !shown.from?.contains(e.target) && shut()
  function onkey(e) {
    if (!shown) return
    const step = { ArrowDown: 1, ArrowUp: -1 }[e.key]
    if (e.key === 'Escape' || e.key === 'Tab') shut()
    else if (step) {
      const all = [...shown.box.querySelectorAll('button')]
      all[(all.indexOf(document.activeElement) + step + all.length) % all.length].focus()
    } else return
    if (e.key !== 'Tab') e.preventDefault()
  }
  document.addEventListener('pointerdown', onpress)
  document.addEventListener('keydown', onkey)

  // ---- What is known

  async function readBooks() {
    const [all, own] = await Promise.all([library.books(), library.folders()])
    if (closed) return
    books = all
    folders = own
    // One without a cover may have got one since: it is not there yet when a book has only just come in.
    for (const [key, { bare }] of kept.covers) if (bare) kept.covers.delete(key)
    const at = kept.scroll
    drawWidgets()
    drawBooks()
    root.scrollTop = at
  }
  async function readStats() {
    if (!api.stats) return
    const all = await api.stats.days()
    if (closed) return
    days = all
    if (books.length) drawWidgets()
  }
  const off = [
    settings.onChange(() => {
      paint()
      pose(0)
      drawWidgets()
      drawBooks()
    }),
    api.on('library', () => void readBooks().catch(wrong)),
    api.on('stats', () => void readStats().catch(wrong)),
  ]
  // The hero breathes, unless the reader wants things to keep still.
  let up = 0
  const breath = setInterval(() => {
    if (!document.hidden && !document.documentElement.classList.contains('no-motion')) pose((up = 1 - up))
  }, 700)
  pose(0)
  paint()
  void readStats().catch(wrong).then(readBooks).catch(wrong)

  return {
    close() {
      closed = true
      for (const end of off) end?.()
      clearInterval(breath)
      clearTimeout(typing)
      near.disconnect()
      size.disconnect()
      theme.disconnect()
      document.removeEventListener('pointerdown', onpress)
      document.removeEventListener('keydown', onkey)
      root.remove()
      shut()
    },
  }
}

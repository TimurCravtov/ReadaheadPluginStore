// Where a PDF is worked on: the page in the middle, the tools beside it, and each step kept so that it can be taken back.

import { icon } from '../icons.js'
import { itemFor, TOOLS, valuesOf } from '../tools/list.js'
import { pagesIn, wordsFor } from '../tools/pages.js'
import { bytesOf, nameOf, pickPdf } from './books.js'
import { openFields, openFiles } from './fields.js'
import { openIndex } from './index.js'
import { facesOf, familyOf } from './items.js'
import { openLayer } from './layer.js'
import { askSave, showResults } from './results.js'
import { askSignature } from './signature.js'
import { openGrid, openSheet } from './stage.js'

/** As many steps back as this, and as much memory. */
const [STEPS, ROOM] = [40, 400e6]
const said = (e) => (e?.isSaid || e?.constructor === Error ? e.message : 'Something went wrong with this PDF')

/** `doc`: what `work.open` gave, or null when a tool is to make one. `lock`: its password, set again when it is saved. */
export function openDesk(api, work, element, { doc, name, lock, book, isBeside = false, tool: first, store, onBack }) {
  const { el } = api
  let isOpen = true
  /** Every step: { doc, name, lock, note }, and which one is shown. */
  const steps = doc ? [{ doc, name, lock, note: '' }] : []
  let step = steps.length - 1
  /** The PDF as it was opened: none for one that is made here. */
  const begun = steps[0] ?? null
  let savedStep = begun
  let tool = null
  let isBusy = false
  let view = 'page'
  const now = () => steps[step] ?? null
  /** What each tool was set to, for when it is taken up again. */
  const kept = new Map()
  let params = {}
  let files = []
  let picked = new Set()
  let order = null

  // ---- Fonts, as they will be in the PDF
  const fonts = new Map()
  const withFont = (font) => {
    if (!fonts.has(font)) {
      fonts.set(font, (async () => {
        await Promise.all(facesOf(font).map(async ([name, about]) => document.fonts.add(await new FontFace(familyOf(font), await work.font(name), about).load())))
      })().catch((e) => console.warn('A font could not be shown:', e)))
    }
    return fonts.get(font)
  }

  // ---- The page
  const place = {
    items: [], tool: null, mode: null, values: {}, params: {}, withFont,
    say: (words) => api.notice(words),
    /** `item`: its words were changed on the page. */
    changed(item) {
      if (item) itemFields?.draw()
      drawFoot()
    },
    selected: (item) => drawItem(item),
    async ready() {
      if (place.mode === 'picture') {
        if (!files.length) {
          api.notice('Pick the picture first')
          return null
        }
        const [f] = files
        f.url ??= URL.createObjectURL(new Blob([f.bytes]))
        const img = el('img', { src: f.url })
        await img.decode().catch(() => {})
        return { file: 0, url: f.url, ratio: (img.naturalWidth || 1) / (img.naturalHeight || 1) }
      }
      if (place.mode !== 'sign') return {}
      const mark = params.signature ?? (await newSignature())
      return mark && { ...mark }
    },
  }
  const layer = openLayer(api, work, place)
  const sheet = openSheet(api, work, layer, { onPage: () => (tool?.pages === 'this' && !kept.get(tool.id)?.isPicked ? pickPages(new Set([sheet.page])) : null, preview()) })
  const grid = openGrid(api, work, {
    onPick() {
      pagesInput.value = wordsFor([...picked].sort((a, b) => a - b)) || ''
      notePicked()
    },
    onOpen(n) {
      show('page')
      sheet.show(now().doc, n).then(preview)
    },
    onOrder: () => drawFoot(),
  })

  // ---- The top
  const title = el('h1', {})
  const about = el('p', { class: 'ra-quiet' })
  const button = (n, t, onclick) => el('button', { class: 'ghost nav', title: t, 'aria-label': t, onclick }, icon(n, 18))
  const [undo, redo] = [button('undo', 'Take back the last step', () => goTo(step - 1)), button('redo', 'Do it again', () => goTo(step + 1))]
  const save = el('button', { class: 'ra-main save', onclick: keep }, 'Save')
  const views = el('button', { class: 'ghost nav views', title: 'All pages', 'aria-label': 'All pages', onclick: () => show(view === 'grid' ? 'page' : 'grid') }, icon('grid', 18))
  // ---- The book in the library, kept as the PDF is here: what is read beside this shows each step
  const canFollow = !!book && !!api.library.replace
  let isLive = false
  /** The step the library has, and the one it is being given. */
  let inLibrary = begun
  let isGiving = false
  const live = el('button', { class: 'live', hidden: !canFollow, 'aria-pressed': 'false', title: 'Update the book in your library with each step', onclick() {
    setLive(!isLive)
    store.save({ live: isLive }).catch((e) => console.warn('What was chosen could not be kept:', e))
  } }, el('i', {}), 'Live')
  async function follow() {
    if (isGiving) return
    isGiving = true
    try {
      while (isOpen && isLive && now() && now() !== inLibrary) {
        const s = now()
        const isDone = s === begun ? (await api.library.restore(book.id), true) : await api.library.replace(book.id, await work.finish({ title: book.title, lock: s.lock }))
        if (!isDone) {
          setLive(false)
          break
        }
        inLibrary = s
        if (s === now()) savedStep = s
      }
    } catch (e) {
      console.warn('The book could not be updated:', e)
      api.notice('The book in your library could not be updated')
      setLive(false)
    }
    isGiving = false
  }
  function setLive(on) {
    isLive = on
    live.setAttribute('aria-pressed', String(on))
    if (on) follow()
  }

  // Beside the book it is what one is there for. The app asks before the first change.
  if (canFollow) store.load().then(({ live: was }) => isOpen && (was ?? isBeside) && setLive(true)).catch(() => {})

  const top = el('header', { class: 'top' }, el('button', { class: 'ghost all', title: 'All tools and PDFs', onclick: leave }, icon('before', 18), el('span', {}, 'PDFs')), views, el('i', { class: 'gap' }), sheet.zoomBar, live, save)
  const low = el('footer', { class: 'low' }, undo, redo, el('div', { class: 'who' }, title, about), sheet.pageBar)
  function drawTop() {
    const s = now()
    title.textContent = s?.name ?? tool?.name ?? 'New PDF'
    about.textContent = s ? [`${s.doc.pages} ${s.doc.pages === 1 ? 'page' : 'pages'}`, s.lock ? 'has a password' : '', s.note].filter(Boolean).join(' · ') : ''
    undo.disabled = step < 1
    redo.disabled = step >= steps.length - 1
    undo.title = step > 0 ? `Take back: ${s.did}` : 'Nothing to take back'
    save.disabled = !s
    views.setAttribute('aria-pressed', String(view === 'grid'))
    views.hidden = !s
    sheet.zoomBar.hidden = sheet.pageBar.hidden = !s || view !== 'page'
  }

  // ---- The panel at the side
  const panel = el('aside', { class: 'panel' })
  const index = openIndex(api, { tools: TOOLS.filter((t) => !t.makes), press: (t) => take(t), isShort: true })
  const unwatch = index.watch(index.cards)
  const listPanel = [index.nav, el('div', { class: 'panel-find' }, index.find), index.cards]

  const pagesInput = el('input', { type: 'text', id: 'pages', placeholder: 'All', 'data-key': 'pages', autocomplete: 'off', oninput() {
    readPages()
    grid.mark()
    preview()
  } })
  const pagesNote = el('small', { class: 'ra-quiet' })
  const chips = [['All', () => 'all'], ['This one', () => String(sheet.page + 1)], ['Odd', () => 'odd'], ['Even', () => 'even']].map(([n, words]) => el('button', { type: 'button', class: 'ra-chip', onclick() {
    pagesInput.value = words()
    readPages()
    grid.mark()
    preview()
  } }, n))
  const pagesField = el('div', { class: 'ra-field' }, el('label', { class: 'ra-field-label', for: 'pages' }, 'Pages'), pagesInput, el('div', { class: 'offers' }, chips), pagesNote)
  function readPages() {
    const total = now()?.doc.pages ?? 0
    try {
      const found = pagesIn(pagesInput.value.trim() || 'all', total)
      picked.clear()
      for (const p of found) picked.add(p)
      pagesInput.removeAttribute('aria-invalid')
    } catch (e) {
      picked.clear()
      pagesInput.setAttribute('aria-invalid', 'true')
      pagesNote.textContent = said(e)
      return drawFoot()
    }
    if (tool) kept.set(tool.id, { ...kept.get(tool.id), isPicked: true })
    notePicked()
  }
  function notePicked() {
    const total = now()?.doc.pages ?? 0
    pagesNote.textContent = picked.size === total ? `All ${total} of them. Such as 1-3, 8, 12-` : `${picked.size} of ${total}`
    drawFoot()
  }
  function pickPages(set) {
    picked.clear()
    for (const p of set) picked.add(p)
    pagesInput.value = picked.size === now()?.doc.pages ? 'all' : wordsFor([...picked].sort((a, b) => a - b))
    grid.mark()
    notePicked()
  }

  const itemSlot = el('div', { class: 'item-slot' })
  let itemFields = null
  function drawItem(item) {
    const fields = tool?.item
    if (!fields) return
    itemFields = openFields(api, fields.filter((f) => !f.isTyped || (item && place.mode !== 'text')), item ?? place.values, (key) => {
      // What it was given is what the next one begins with.
      if (item && key !== 'text' && key !== 'to' && key !== 'name' && place.mode !== 'lines') place.values[key] = item[key]
      layer.refresh(key)
      drawFoot()
    })
    itemSlot.replaceChildren(itemFields.element)
    // What has to be written in the panel is ready to be written.
    if (item && ['note', 'link', 'addFields', 'qr'].includes(place.mode === 'box' ? tool.id : place.mode)) itemSlot.querySelector('input[type=text], textarea')?.focus({ preventScroll: true })
  }

  const signSlot = el('div', { class: 'sign-slot' })
  async function newSignature() {
    const last = (await store.load()).signature
    const made = await askSignature(api, { withFont, isInitials: tool.id === 'initials', name: '' })
    if (!made) return null
    let mark = made
    if (made.bytes) {
      files.splice(0, files.length, { name: made.name, bytes: made.bytes, url: URL.createObjectURL(new Blob([made.bytes])) })
      const img = el('img', { src: files[0].url })
      await img.decode().catch(() => {})
      mark = { file: 0, url: files[0].url, ratio: (img.naturalWidth || 1) / (img.naturalHeight || 1) }
    } else {
      files.length = 0
      const { isKept, ...rest } = made
      mark = rest
      if (isKept) await store.save({ signature: { ...last, [tool.id]: rest } })
    }
    params.signature = mark
    drawSigns()
    preview()
    drawFoot()
    return mark
  }
  async function drawSigns() {
    const mark = params.signature
    if (mark?.font) await withFont(mark.font)
    signSlot.replaceChildren(
      ...(mark ? [el('div', { class: 'my-sign' }, mark.url ? el('img', { src: mark.url, alt: 'Your signature' }) : mark.strokes ? strokesOf(mark) : el('span', { style: { fontFamily: `"${familyOf(mark.font)}"`, color: mark.color } }, mark.text))] : []),
      el('button', { onclick: newSignature }, icon('sign', 16), mark ? 'Another one' : tool.id === 'initials' ? 'Make your initials' : 'Make your signature'),
      ...(mark && !mark.url ? [el('button', { class: 'ghost', async onclick() {
        params.signature = null
        const { signature } = await store.load()
        await store.save({ signature: { ...signature, [tool.id]: null } })
        drawSigns()
        drawFoot()
      } }, 'Forget it')] : []),
    )
  }
  function strokesOf({ strokes, box, color }) {
    const canvas = el('canvas', { width: box.w, height: box.h })
    const c = canvas.getContext('2d')
    Object.assign(c, { strokeStyle: color, lineWidth: box.wide, lineCap: 'round', lineJoin: 'round' })
    for (const s of strokes) {
      c.beginPath()
      c.moveTo(...s[0])
      for (const p of s) c.lineTo(p[0] + 0.01, p[1])
      c.stroke()
    }
    return canvas
  }

  // ---- The foot of the panel
  const apply = el('button', { class: 'ra-main apply', onclick: () => run() })
  const stop = el('button', { hidden: true, onclick() {
    isStopped = true
    stop.disabled = true
  } }, 'Stop')
  const bar = el('b', {})
  const progress = el('div', { class: 'progress', hidden: true }, el('i', { class: 'bar-of' }, bar), el('span', { class: 'ra-quiet' }))
  const lastOne = el('button', { class: 'ghost', onclick: () => layer.remove(layer.chosen ?? place.items.at(-1)) }, icon('undo', 16), 'Take off the last')
  const trouble = el('p', { class: 'trouble', role: 'alert', hidden: true })
  const foot = el('div', { class: 'panel-foot' }, trouble, progress, el('div', { class: 'acts' }, lastOne, stop, apply))
  let isStopped = false
  /** What is still missing before the tool can be used, or ''. */
  function missing() {
    if (tool.files && !tool.files.free && !files.length && tool.id !== 'sign') return ' '
    if (tool.pages && now() && !picked.size) return ' '
    if (tool.place && tool.place !== 'order' && tool.place !== 'crop' && !place.items.length) return ' '
    if (tool.place === 'order' && order?.every((n, i) => n === i)) return ' '
    if (tool.needs?.some((k) => !params[k]?.length && !params[k]?.ratio)) return ' '
    if (tool.id === 'protect' && !params.password && !params.owner) return ' '
    if (tool.id === 'redactWords' && !params.find.trim() && !params.kinds.length) return ' '
    if (tool.id === 'fromText' && !files.length && !params.text.trim()) return ' '
    if (tool.id === 'fill' && !fillFields.length) return ' '
    return ''
  }
  function drawFoot() {
    if (!tool) return
    trouble.hidden = true
    const count = place.items.length
    apply.textContent = tool.place && tool.place !== 'order' && tool.place !== 'crop' && count > 1 ? `Put all ${count} on` : tool.makes ? 'Make the PDF' : MAKES[tool.id] ?? (tool.place ? 'Put it on' : 'Apply')
    apply.disabled = isBusy || !!missing()
    apply.hidden = isBusy
    stop.hidden = !isBusy
    lastOne.hidden = !count || tool.place === 'crop' || isBusy
  }
  function tell(e) {
    trouble.textContent = said(e)
    trouble.hidden = false
  }

  // ---- Taking up a tool
  const fillSlot = el('div', { class: 'fill-slot' })
  let fillFields = []
  /** How far the list of tools was scrolled, for when it is there again. */
  let listAt = 0
  async function take(next) {
    if (isBusy) return
    layer.done()
    if (!tool) listAt = index.cards.scrollTop
    if (tool) kept.set(tool.id, { ...kept.get(tool.id), params, values: place.values })
    tool = next
    element.classList.toggle('has-tool', !!tool)
    order = null
    fillFields = []
    files = []
    place.items.length = 0
    place.tool = tool
    place.mode = null
    if (!tool) {
      panel.replaceChildren(...listPanel)
      index.cards.scrollTop = listAt
      index.mark()
      grid.show(now()?.doc)
      drawTop()
      if (!api.app.mobile) index.input.focus({ preventScroll: true })
      sheet.draw()
      return
    }
    const was = kept.get(tool.id)
    params = was?.params ?? valuesOf(tool.fields)
    place.values = was?.values ?? valuesOf(tool.item ?? [])
    place.params = params
    // Its files are asked for anew, and what was made of them went with them.
    if (params.signature?.url) params.signature = null
    if (tool.id === 'sign' || tool.id === 'initials') params.signature ??= (await store.load()).signature?.[tool.id] ?? null
    if (tool.begins && now()) await begin()
    store.used(tool.id)

    const body = el('div', { class: 'panel-body' })
    if (tool.files) {
      body.append(openFiles(api, tool.files, files, () => {
        if (place.mode === 'picture') place.items.length = 0
        layer.draw()
        drawFoot()
        preview()
      }, async () => {
        const given = await pickPdf(api, { title: tool.files.name })
        return given && (given.file ?? new File([await bytesOf(api, given)], `${nameOf(given)}.pdf`))
      }).element)
    }
    if (tool.signs || tool.place === 'sign') {
      body.append(signSlot)
      drawSigns()
    }
    if (tool.pages && now()) body.append(pagesField)
    if (tool.item) {
      itemSlot.replaceChildren()
      body.append(itemSlot)
    }
    if (tool.id === 'fill') body.append(fillSlot)
    if (tool.fields.length) body.append(openFields(api, tool.fields, params, () => {
      setMode()
      if (tool.place) layer.refresh()
      drawFoot()
      preview()
    }).element)
    if (tool.about2) body.append(el('p', { class: 'ra-quiet' }, tool.about2))
    panel.replaceChildren(el('div', { class: 'panel-in' }, el('header', { class: 'panel-top' }, now() || !tool.makes ? el('button', { class: 'ghost nav', title: 'Other tools', 'aria-label': 'Other tools', onclick: () => take(null) }, icon('before', 18)) : null, el('div', {}, el('h2', {}, tool.name), el('p', { class: 'ra-quiet' }, tool.about))), body), foot)

    if (tool.pages && now()) {
      if (was?.isPicked && picked.size) readPages()
      else pickPages(new Set(tool.pages === 'this' ? [sheet.page] : Array.from({ length: now().doc.pages }, (_, i) => i)))
    }
    if (tool.place === 'order' && now()) order = Array.from({ length: now().doc.pages }, (_, i) => i)
    setMode()
    if (tool.item) drawItem(null)
    drawTop()
    drawFoot()
    // Pages are picked and moved where all of them are seen.
    show(order || PICKS.has(tool.id) ? 'grid' : 'page')
    layer.draw()
    preview()
  }
  function setMode() {
    const mode = typeof tool.place === 'function' ? tool.place(params) : tool.place === 'order' ? null : tool.place ?? null
    if (mode === place.mode) return
    place.mode = mode
    place.items.length = 0
    layer.draw()
  }
  async function begin() {
    const known = await work.known(tool.begins).catch(() => null)
    if (tool.begins === 'about') Object.assign(params, known)
    if (tool.begins === 'outline') params.lines = (known ?? []).map((e) => `${'  '.repeat(e.level - 1)}${e.title} ${e.page + 1}`).join('\n')
    if (tool.begins !== 'fields') return
    fillFields = known ?? []
    params.values = Object.fromEntries(fillFields.map((f) => [f.name, f.value ?? '']))
    const fields = fillFields.map((f) => {
      const text = f.name.replace(/[_.]+/g, ' ').replace(/([a-z])([A-Z])/g, '$1 $2')
      if (f.kind === 'check') return { type: 'toggle', key: f.name, name: text }
      if (f.kind === 'choice' || f.kind === 'radio') return { type: 'choice', key: f.name, name: text, options: { '': '–', ...Object.fromEntries((f.options ?? []).map((o) => [o, o])) }, value: '' }
      return { type: f.many ? 'area' : 'text', key: f.name, name: text, rows: 3 }
    })
    fillSlot.replaceChildren(fields.length ? openFields(api, fields, params.values, () => {
      drawFoot()
      preview()
    }).element : el('p', { class: 'ra-quiet' }, 'This PDF has no fields to fill in. “Write on the page” puts words anywhere on it.'))
  }

  // ---- The page as it will be
  let timer = 0
  function preview() {
    clearTimeout(timer)
    if (!tool || view !== 'page' || !now() || isBusy) return
    if (!tool.live && tool.id !== 'fill') return
    if (missing() || (tool.id === 'fill' && !fillFields.length)) return void sheet.draw()
    const mine = tool
    timer = setTimeout(async () => {
      if (mine !== tool || isBusy) return
      const e = await sheet.preview(tool.id, { ...given(), items: [] })
      if (e && mine === tool && e.isSaid) tell(e)
    }, 260)
  }
  const given = () => ({
    params: { ...params, ...(order && { order }) },
    pages: tool.pages && now() ? [...picked].sort((a, b) => a - b) : undefined,
    items: place.items.map(({ url, paper, ...i }) => itemFor(i)),
    files: files.map(({ url, ...f }) => f),
    name: now()?.name,
  })

  // ---- Using it
  async function run() {
    if (isBusy || missing()) return
    layer.done()
    if (tool.item && !place.items.length) return drawFoot()
    // One that is still to come would be of the page as it is after this, with the tool used on it twice.
    clearTimeout(timer)
    const mine = tool
    isBusy = true
    isStopped = false
    stop.disabled = false
    drawFoot()
    bar.style.width = '0'
    const begun = performance.now()
    const slowly = setTimeout(() => (progress.hidden = false), 350)
    try {
      const done = await work.run(tool.id, given(), {
        stopped: () => isStopped,
        progress(part) {
          bar.style.width = `${part * 100}%`
          const left = ((performance.now() - begun) * (1 - part)) / Math.max(part, 0.02) / 1000
          progress.lastChild.textContent = part > 0.04 && left > 4 ? `about ${left > 90 ? `${Math.round(left / 60)} min` : `${Math.ceil(left / 5) * 5} s`} left` : `${Math.round(part * 100)}%`
        },
      })
      if (!isOpen) return
      if (!done) return void api.notice('Stopped. Nothing was changed')
      if (done.files) return void showResults(api, done)
      if (mine.id === 'unlock') {
        if (!now().lock) return void api.notice('This PDF has no password')
        return await add({ ...now(), lock: null, note: 'The password is off' }, mine)
      }
      if (done.locked) return await add({ ...now(), lock: { ...params }, note: done.note }, mine)
      if (done.same) return void api.notice(done.note ?? 'Nothing had to be changed')
      await add({ doc: done, name: now()?.name ?? done.name ?? 'New PDF', lock: now()?.lock ?? null, note: done.note ?? '' }, mine)
    } catch (e) {
      console.warn('A tool did not work:', mine.id, e)
      if (isOpen) tell(e)
    } finally {
      clearTimeout(slowly)
      isBusy = false
      progress.hidden = true
      const words = trouble.hidden ? '' : trouble.textContent
      drawFoot()
      if (words) tell(new Error(words))
    }
  }

  /** The PDF after a step. The tool stays at hand, for the next page or place. */
  async function add(made, did) {
    steps.splice(step + 1)
    steps.push({ ...made, did: did.name })
    let size = 0
    for (let i = steps.length - 1; i >= 0; i--) {
      size += steps[i].doc.bytes.length
      if (i < steps.length - 1 && (size > ROOM || steps.length - i > STEPS)) {
        steps.splice(0, i + 1)
        break
      }
    }
    step = steps.length - 1
    place.items.length = 0
    isBusy = false
    api.notice(made.note ? `${did.name}: ${made.note}` : `${did.name}: done`)
    // What it was made with is not made twice.
    // Its frame would lie over the page it has just cropped.
    if (did.place === 'crop') await take(null)
    if (did.makes) {
      await take(null)
      show('page')
    }
    await seen(did)
  }
  async function goTo(to) {
    if (isBusy || !steps[to]) return
    isBusy = true
    try {
      await work.open(steps[to].doc.bytes)
      step = to
    } catch (e) {
      api.notice(said(e))
    }
    isBusy = false
    place.items.length = 0
    await seen()
  }
  async function seen() {
    drawTop()
    if (isLive) follow()
    const { doc } = now()
    if (order) order = Array.from({ length: doc.pages }, (_, i) => i)
    if (tool?.begins) {
      const mine = tool
      // Its fields are those of the PDF as it is now.
      kept.delete(mine.id)
      tool = null
      await take(mine)
    }
    if (tool?.pages) pickPages(new Set([...picked].filter((p) => p < doc.pages && (tool.pages === 'this' || picked.size < doc.pages)).concat(tool.pages === 'all' && !PICKS.has(tool.id) ? Array.from({ length: doc.pages }, (_, i) => i) : [])))
    if (tool?.pages === 'this' && !picked.size) pickPages(new Set([Math.min(sheet.page, doc.pages - 1)]))
    drawGrid()
    drawFoot()
    // The page is shown as it is now, and not with the tool used on it a second time.
    await sheet.show(doc, sheet.page)
  }
  const drawGrid = () => view === 'grid' && grid.show(now()?.doc, { picked: tool?.pages ? picked : null, order })
  function show(which) {
    view = which
    sheet.element.hidden = view !== 'page' || !now()
    grid.element.hidden = view !== 'grid' || !now()
    empty.hidden = !!now()
    low.hidden = !now()
    drawTop()
    drawGrid()
    if (view === 'page') sheet.draw(!sheet.element.dataset.isShown)
    sheet.element.dataset.isShown = '1'
  }

  async function keep() {
    if (isBusy || !now()) return
    layer.done()
    if (place.items.length && tool.place !== 'crop') await run()
    if (!trouble.hidden && place.items.length) return
    const s = now()
    const book = await askSave(api, { name: s.name === name && step > 0 ? `${s.name} (changed)` : s.name, pages: s.doc.pages, size: s.doc.bytes.length, isLocked: !!s.lock, make: (title) => work.finish({ title, lock: s.lock }) })
    if (book) savedStep = s
  }
  const isUnsaved = () => !!now() && now() !== savedStep && now() !== begun
  function leave() {
    if (!isUnsaved()) return onBack()
    api.openDialog({
      title: 'Leave without saving?', width: 420,
      open(place, close) {
        place.append(el('p', {}, 'What you changed in this PDF is not in your library yet.'), el('div', { class: 'ra-buttons' }, el('button', { class: 'ra-danger', onclick: () => (close(), onBack()) }, 'Leave'), el('button', { class: 'ra-main', onclick: () => (close(), keep()) }, 'Save it')))
      },
    })
  }

  const onKey = (e) => {
    // Put aside: the keys are for the PDF on show.
    if (!element.isConnected) return
    const isTyping = e.target.closest?.('input, textarea, [contenteditable]')
    if (!(e.ctrlKey || e.metaKey) || isTyping) return
    const key = e.key.toLowerCase()
    if (key === 'z' && !e.shiftKey) place.items.length && tool.place !== 'crop' ? layer.remove(place.items.at(-1)) : goTo(step - 1)
    else if (key === 'y' || (key === 'z' && e.shiftKey)) goTo(step + 1)
    else if (key === 's') keep()
    else return
    e.preventDefault()
  }
  addEventListener('keydown', onKey)

  const empty = el('div', { class: 'empty', hidden: true }, icon('pdf', 40), el('p', {}, 'The PDF will be shown here'))
  element.classList.add('desk')
  element.replaceChildren(top, el('main', { class: 'stage' }, sheet.element, grid.element, empty), low, panel)
  show('page')
  if (doc) sheet.show(doc, 0)
  take(first ?? null)

  return {
    isUnsaved,
    close() {
      isOpen = false
      isStopped = true
      clearTimeout(timer)
      removeEventListener('keydown', onKey)
      unwatch()
      sheet.close()
      layer.close()
      grid.close()
      element.classList.remove('desk', 'has-tool')
    },
  }
}
/** Those whose pages are picked by looking at all of them. */
const PICKS = new Set(['remove', 'extract', 'duplicate', 'rotate', 'replace'])
const MAKES = {
  crop: 'Crop', order: 'Put in this order', editText: 'Change it', replaceWords: 'Replace all', cover: 'Erase', redact: 'Black out', redactWords: 'Black out', addFields: 'Make the fields',
  split: 'Split', splitAt: 'Split', splitChapters: 'Split', splitSize: 'Split', splitBlank: 'Split', merge: 'Join', remove: 'Take out', extract: 'Keep these', compare: 'Compare', ocr: 'Read the pages', ocrText: 'Read the pages', protect: 'Set the password', unlock: 'Take it off',
  toText: 'Make the text', toMarkdown: 'Make the text', tables: 'Find the tables', toPictures: 'Make the pictures', pullPictures: 'Take them out', linksList: 'Make the list', marksList: 'Make the list', report: 'Look it over', formData: 'Make the table', fill: 'Fill in', note: 'Put it on', link: 'Make the link',
}

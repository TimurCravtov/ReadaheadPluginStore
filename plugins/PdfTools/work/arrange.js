// Tools for whole pages: putting PDFs together and taking them apart, and the order and the size of the pages.

import { PageSizes } from '../lib/pdf-lib.js'
import { greyOf } from '../ocr/ink.js'
import { groupsIn, pagesIn } from '../tools/pages.js'
import { annotationsOf, matrixOf, moved, multiplied, N, newDoc, numbersIn, openDoc, saved, setBox, viewOf } from './doc.js'
import { bake } from './bake.js'
import { bring, readOutline, writeOutline } from './outline.js'
import { Pen } from './pen.js'

const mm = (v) => (v * 72) / 25.4
/** The size of a paper in points, upright. */
export const paperOf = (name) => ({ A3: PageSizes.A3, A4: PageSizes.A4, A5: PageSizes.A5, A6: PageSizes.A6, B5: PageSizes.B5, Letter: PageSizes.Letter, Legal: PageSizes.Legal, Tabloid: PageSizes.Tabloid, reader: [mm(90), mm(122)], square: [mm(210), mm(210)] })[name] ?? PageSizes.A4

// ---- Order

/** What a page may have from the branch of the tree that it is on. */
const INHERITED = ['Resources', 'MediaBox', 'CropBox', 'Rotate']

/** Put the pages of `doc` in the order of `numbers`: those that are not in it go. */
export function reorder(doc, numbers) {
  const pages = doc.getPages()
  const entries = readOutline(doc)
  const { context } = doc
  // The pages become one list, whatever branches they were on.
  const root = doc.catalog.get(N('Pages'))
  for (const { node } of pages) {
    for (const name of INHERITED) {
      const v = node.getInheritableAttribute(N(name))
      if (v) node.set(N(name), v)
    }
    node.set(N('Parent'), root)
  }
  const tree = doc.catalog.Pages()
  for (const name of INHERITED) tree.delete(N(name))
  tree.set(N('Kids'), context.obj(numbers.map((n) => pages[n].ref)))
  tree.set(N('Count'), context.obj(numbers.length))
  doc.pageCount = numbers.length
  doc.pageCache.invalidate()
  if (entries.length) writeOutline(doc, entries.map((e) => ({ ...e, page: numbers.indexOf(e.page) })).filter((e) => e.page >= 0))
}
const all = (doc) => doc.getPageIndices()
const without = (doc, gone) => all(doc).filter((i) => !gone.has(i))

/** The name of a file, without its ending. */
export const stem = (name) => String(name ?? '').replace(/\.[a-z0-9]{2,5}$/i, '')

async function part(from, numbers, title) {
  const doc = await newDoc()
  await bring(doc, from, numbers)
  const entries = readOutline(from).map((e) => ({ ...e, page: numbers.indexOf(e.page) })).filter((e) => e.page >= 0)
  if (entries.length) writeOutline(doc, entries)
  doc.setTitle(title)
  return saved(doc)
}
/** Each group of pages as a PDF of its own. */
async function parts({ doc, name, progress }, groups) {
  const files = []
  for (const [i, { numbers, title }] of groups.entries()) {
    const called = title ? `${name} - ${String(i + 1).padStart(2, '0')} ${title}` : `${name} - part ${i + 1}`
    files.push({ name: `${called.slice(0, 150)}.pdf`, bytes: await part(doc, numbers, called), pages: numbers.length })
    progress((i + 1) / groups.length)
  }
  if (files.length < 2) throw new Error('This would make only one part, the same as the whole')
  return { files }
}
const chunks = (list, size) => Array.from({ length: Math.ceil(list.length / size) }, (_, i) => list.slice(i * size, i * size + size))

/** A page without anything on it but its paper. */
async function isBlank(pdf, number, least = 0.0004) {
  const canvas = await pdf.draw(number, { scale: 0.6, marks: true })
  const { data } = greyOf(canvas)
  let dark = 0
  for (const v of data) if (v < 200) dark++
  return dark / data.length < least
}

const nameFromPath = (f) => stem(f.name)

export const TOOLS = {
  async merge({ doc, files, params }) {
    const entries = readOutline(doc)
    let at = params.place === 'start' ? 0 : params.place === 'after' ? pagesIn(params.after || '1', doc.getPageCount()).at(-1) + 1 : doc.getPageCount()
    let added = 0
    for (const f of files) {
      const other = await openDoc(f.bytes)
      const count = other.getPageCount()
      const theirs = readOutline(other)
      await bring(doc, other, all(other), at)
      for (const e of entries) if (e.page >= at) e.page += count
      if (params.contents) entries.push({ title: nameFromPath(f), level: 1, page: at }, ...theirs.map((e) => ({ ...e, level: e.level + 1, page: e.page + at })))
      else entries.push(...theirs.map((e) => ({ ...e, page: e.page + at })))
      at += count
      added += count
    }
    writeOutline(doc, entries.map((e, i) => ({ e, i })).sort((a, b) => a.e.page - b.e.page || a.i - b.i).map(({ e }) => e))
    return { note: `${added} ${added === 1 ? 'page' : 'pages'} added` }
  },
  async insertFrom({ doc, files, params }) {
    const other = await openDoc(files[0].bytes)
    const numbers = pagesIn(params.which, other.getPageCount())
    await bring(doc, other, numbers, slot(doc, params.at))
    return { note: `${numbers.length} ${numbers.length === 1 ? 'page' : 'pages'} put in` }
  },
  async replace({ doc, pages, files, params }) {
    const other = await openDoc(files[0].bytes)
    const numbers = pagesIn(params.which, other.getPageCount())
    if (!numbers.length) throw new Error('No pages were picked in the other PDF')
    const at = Math.min(...pages)
    await bring(doc, other, numbers, at)
    const gone = new Set(pages.map((p) => p + numbers.length))
    reorder(doc, without(doc, gone))
    return { note: `${pages.length} replaced by ${numbers.length}` }
  },
  async interleave({ doc, files, params }) {
    const count = doc.getPageCount()
    const other = await openDoc(files[0].bytes)
    const theirs = all(other)
    if (params.reversed) theirs.reverse()
    await bring(doc, other, theirs)
    const order = []
    for (let i = 0; i < Math.max(count, theirs.length); i++) {
      if (i < count) order.push(i)
      if (i < theirs.length) order.push(count + i)
    }
    reorder(doc, order)
  },
  async split(ctx) {
    const { doc, params } = ctx
    return parts(ctx, chunks(all(doc), Math.max(1, params.every)).map((numbers) => ({ numbers })))
  },
  async splitAt(ctx) {
    return parts(ctx, groupsIn(ctx.params.groups, ctx.doc.getPageCount()).map((numbers) => ({ numbers })))
  },
  async splitChapters(ctx) {
    const { doc, params } = ctx
    const starts = readOutline(doc).filter((e) => e.level <= params.level)
    if (!starts.length) throw new Error('This PDF has no contents to split by. “Contents from headings” can make them')
    const count = doc.getPageCount()
    const first = [...new Map(starts.map((e) => [e.page, e])).values()].sort((a, b) => a.page - b.page)
    if (first.length < 2 && first[0].page === 0) throw new Error('There is only one chapter to split by at this level. A lower one, under “Down to”, may have more')
    if (first[0].page > 0) first.unshift({ page: 0, title: 'Front' })
    return parts(ctx, first.map((e, i) => ({ title: e.title.replace(/[\\/:*?"<>|]/g, ' '), numbers: all(doc).slice(e.page, first[i + 1]?.page ?? count) })))
  },
  async splitSize(ctx) {
    const { doc, params, stopped } = ctx
    const most = params.size * 1024 * 1024
    const groups = []
    let left = all(doc)
    while (left.length && !stopped()) {
      // Half as many until it fits, then as many more as still do.
      let [fits, tooMany] = [0, left.length + 1]
      for (let n = left.length; ; ) {
        const { length } = await part(doc, left.slice(0, n), 'part')
        if (length <= most) fits = n
        else tooMany = n
        if (tooMany - fits <= 1) break
        n = Math.max(1, Math.floor((fits + tooMany) / 2))
      }
      const n = Math.max(1, fits)
      groups.push({ numbers: left.slice(0, n) })
      left = left.slice(n)
    }
    return parts(ctx, groups)
  },
  async splitBlank(ctx) {
    const { doc, pdf, progress } = ctx
    const groups = [[]]
    for (const i of all(doc)) {
      if (await isBlank(pdf, i + 1)) groups.push([])
      else groups.at(-1).push(i)
      progress((i / doc.getPageCount()) * 0.7)
    }
    return parts(ctx, groups.filter((g) => g.length).map((numbers) => ({ numbers })))
  },
  async extract(ctx) {
    const { doc, pages, params, name } = ctx
    if (params.how === 'files') return parts(ctx, pages.map((p) => ({ numbers: [p] })))
    if (params.how === 'new') return { files: [{ name: `${name} - pages.pdf`, bytes: await part(doc, pages, `${name} - pages`), pages: pages.length }] }
    reorder(doc, pages)
  },
  remove({ doc, pages }) {
    if (pages.length >= doc.getPageCount()) throw new Error('These are all the pages. A PDF has to have one')
    reorder(doc, without(doc, new Set(pages)))
    return { note: `${pages.length} ${pages.length === 1 ? 'page' : 'pages'} deleted` }
  },
  order({ doc, params }) {
    reorder(doc, params.order)
  },
  rotate({ doc, pages, params }) {
    for (const p of pages) {
      const page = doc.getPage(p)
      page.node.set(N('Rotate'), doc.context.obj((viewOf(page).turn + Number(params.turn)) % 360))
    }
  },
  reverse({ doc, pages }) {
    const order = all(doc)
    const places = [...pages].sort((a, b) => a - b)
    places.forEach((p, i) => (order[p] = places[places.length - 1 - i]))
    reorder(doc, order)
  },
  async duplicate({ doc, pages, params }) {
    const { copies, place } = params
    const order = all(doc)
    const from = await openDoc(await doc.save({ addDefaultPage: false, updateFieldAppearances: false }))
    for (let c = 0; c < copies; c++) await bring(doc, from, pages)
    const count = order.length
    const made = pages.map((_, i) => Array.from({ length: copies }, (_, c) => count + c * pages.length + i))
    if (place === 'end') return
    reorder(doc, order.flatMap((p) => [p, ...(pages.includes(p) ? made[pages.indexOf(p)] : [])]))
  },
  blank({ doc, params }) {
    const at = slot(doc, params.at)
    const near = viewOf(doc.getPage(Math.min(at, doc.getPageCount() - 1)))
    for (let i = 0; i < params.count; i++) doc.insertPage(at, [near.width, near.height])
  },
  blankBetween({ doc, pages }) {
    for (const p of [...pages].sort((a, b) => b - a)) {
      const { width, height } = viewOf(doc.getPage(p))
      doc.insertPage(p + 1, [width, height])
    }
  },
  async removeBlank({ doc, pdf, pages, params, progress }) {
    const gone = new Set()
    const least = { strict: 0.00005, usual: 0.0004, scans: 0.004 }[params.how]
    for (const [i, p] of pages.entries()) {
      if (await isBlank(pdf, p + 1, least)) gone.add(p)
      progress((i + 1) / pages.length)
    }
    if (!gone.size) return { note: 'No empty pages were found', same: true }
    if (gone.size === doc.getPageCount()) throw new Error('Every page is empty')
    reorder(doc, without(doc, gone))
    return { note: `${gone.size} empty ${gone.size === 1 ? 'page' : 'pages'} taken out` }
  },
  oddEven({ doc, params }) {
    reorder(doc, all(doc).filter((i) => i % 2 === (params.which === 'odd' ? 0 : 1)))
  },

  // ---- Size and layout
  crop({ doc, pages, items }) {
    const box = items[0]
    if (!box) throw new Error('Draw a box around what is to stay')
    for (const p of pages) {
      const page = doc.getPage(p)
      const view = viewOf(page)
      // The same part of every page, whatever its size.
      cropTo(page, { x0: box.x0 * view.width, y0: box.y0 * view.height, x1: box.x1 * view.width, y1: box.y1 * view.height })
    }
  },
  async trim({ doc, pdf, pages, params, progress }) {
    const found = []
    for (const [i, p] of pages.entries()) {
      found.push(await inkBox(pdf, p + 1))
      progress((i + 1) / pages.length)
    }
    const seen = found.filter(Boolean)
    if (!seen.length) throw new Error('These pages are empty')
    const same = { x0: Math.min(...seen.map((b) => b.x0)), y0: Math.min(...seen.map((b) => b.y0)), x1: Math.max(...seen.map((b) => b.x1)), y1: Math.max(...seen.map((b) => b.y1)) }
    pages.forEach((p, i) => {
      const box = params.same ? same : found[i]
      if (!box) return
      const page = doc.getPage(p)
      const { width, height } = viewOf(page)
      const by = mm(params.margin)
      cropTo(page, { x0: Math.max(0, box.x0 - by), y0: Math.max(0, box.y0 - by), x1: Math.min(width, box.x1 + by), y1: Math.min(height, box.y1 + by) })
    })
  },
  uncrop({ doc, pages }) {
    let count = 0
    for (const p of pages) {
      const { node } = doc.getPage(p)
      const [media, crop] = [numbersIn(node, 'MediaBox'), numbersIn(node, 'CropBox')]
      if (crop && media?.join() !== crop.join()) count++
      node.delete(N('CropBox'))
    }
    return count ? { note: `${count} ${count === 1 ? 'page shows' : 'pages show'} what was cut off again` } : { note: 'Nothing was cut off these pages', same: true }
  },
  margins({ doc, pages, params }) {
    for (const p of pages) {
      const page = doc.getPage(p)
      const isRight = params.mirror && p % 2 === 1
      const [left, right] = isRight ? [params.right, params.left] : [params.left, params.right]
      grow(page, { left: mm(left), right: mm(right), top: mm(params.top), bottom: mm(params.bottom) })
    }
  },
  resize({ doc, pages, params }) {
    for (const p of pages) {
      const page = doc.getPage(p)
      const view = viewOf(page)
      let [w, h] = params.paper === 'own' ? [mm(params.width), mm(params.height)] : paperOf(params.paper)
      if (params.paper !== 'own' && (params.lie === 'wide' || (params.lie === 'same' && view.width > view.height))) [w, h] = [h, w]
      fitOn(page, w, h, params.fit === 'fit' ? Math.min(w / view.width, h / view.height) : params.fit === 'fill' ? Math.max(w / view.width, h / view.height) : 1)
    }
  },
  scale({ doc, pages, params }) {
    for (const p of pages) {
      const page = doc.getPage(p)
      const { width, height } = viewOf(page)
      const by = params.by / 100
      if (params.what === 'page') fitOn(page, width * by, height * by, by)
      else fitOn(page, width, height, by)
    }
  },
  async sheets(ctx) {
    const { params } = ctx
    const [columns, rows] = { 2: [2, 1], 4: [2, 2], 6: [3, 2], 8: [4, 2], 9: [3, 3], 16: [4, 4] }[params.count]
    return onSheets(ctx, chunks(ctx.pages, columns * rows), { columns, rows, ...params })
  },
  async booklet(ctx) {
    const { doc, params } = ctx
    const count = doc.getPageCount()
    const total = Math.ceil(count / 4) * 4
    const groups = []
    for (let i = 0; i < total / 2; i++) groups.push(i % 2 ? [i, total - 1 - i] : [total - 1 - i, i])
    return onSheets(ctx, groups.map((g) => g.map((p) => (p < count ? p : null))), { columns: 2, rows: 1, paper: params.paper, gap: 0, margin: 0 })
  },
  async halves({ doc, pages, params }) {
    const from = await openDoc(await doc.save({ addDefaultPage: false, updateFieldAppearances: false }))
    const count = doc.getPageCount()
    // Only the wide ones: a cover is often a single page.
    const cut = pages.filter((p) => !params.wide || viewOf(doc.getPage(p)).width > viewOf(doc.getPage(p)).height)
    if (!cut.length) throw new Error('None of these pages is wider than it is high')
    await bring(doc, from, cut)
    const at = params.at / 100
    const order = []
    for (let p = 0; p < count; p++) {
      order.push(p)
      const i = cut.indexOf(p)
      if (i < 0) continue
      const [a, b] = [doc.getPage(p), doc.getPage(count + i)]
      const { width, height } = viewOf(a)
      const first = params.across ? { x0: 0, y0: 0, x1: width, y1: height * at } : { x0: 0, y0: 0, x1: width * at, y1: height }
      const second = params.across ? { x0: 0, y0: height * at, x1: width, y1: height } : { x0: width * at, y0: 0, x1: width, y1: height }
      cropTo(a, params.right ? second : first)
      cropTo(b, params.right ? first : second)
      order.push(count + i)
    }
    reorder(doc, order)
    return { note: `${cut.length} ${cut.length === 1 ? 'page' : 'pages'} cut in two` }
  },
  async poster({ doc, pages, params }) {
    const out = await newDoc()
    const over = mm(params.overlap)
    const paper = paperOf(params.paper)
    const all = await flat(out, doc, pages)
    for (const [i, p] of pages.entries()) {
      const seen = all[i]
      const page = doc.getPage(p)
      const { width, height } = viewOf(page)
      const [w, h] = width > height === params.columns >= params.rows ? (width > height ? [paper[1], paper[0]] : paper) : width > height ? paper : paper
      const by = Math.min((params.columns * (w - over) + over) / width, (params.rows * (h - over) + over) / height)
      for (let r = 0; r < params.rows; r++)
        for (let c = 0; c < params.columns; c++) {
          const sheet = out.addPage([w, h])
          const pen = new Pen(out, sheet)
          pen.sheet(seen, -c * (w - over), h - height * by + r * (h - over), by)
          pen.done()
        }
    }
    return { doc: out }
  },
  upright({ doc, pages, params }) {
    let count = 0
    for (const p of pages) {
      const page = doc.getPage(p)
      const { width, height, turn } = viewOf(page)
      if (width === height || width > height === (params.lie === 'wide')) continue
      page.node.set(N('Rotate'), doc.context.obj((turn + (params.turn === 'left' ? 270 : 90)) % 360))
      count++
    }
    return count ? { note: `${count} turned` } : { note: 'They all are that way already', same: true }
  },
  async oneLong({ doc, pages, params }) {
    const out = await newDoc()
    const seen = await flat(out, doc, pages)
    const gap = mm(params.gap)
    const across = params.way === 'across'
    const sizes = pages.map((p) => viewOf(doc.getPage(p)))
    const wide = across ? sizes.reduce((s, v) => s + v.width + gap, -gap) : Math.max(...sizes.map((v) => v.width))
    const high = across ? Math.max(...sizes.map((v) => v.height)) : sizes.reduce((s, v) => s + v.height + gap, -gap)
    // Readers show no page larger than this.
    const by = Math.min(1, 14400 / Math.max(wide, high))
    const pen = new Pen(out, out.addPage([wide * by, high * by]))
    let at = 0
    sizes.forEach((v, i) => {
      if (across) pen.sheet(seen[i], at * by, ((high - v.height) / 2) * by, by)
      else pen.sheet(seen[i], ((wide - v.width) / 2) * by, (high - at - v.height) * by, by)
      at += (across ? v.width : v.height) + gap
    })
    pen.done()
    return { doc: out }
  },
  mirror({ doc, pages, params }) {
    for (const p of pages) {
      const page = doc.getPage(p)
      const { width, height } = viewOf(page)
      transform(page, params.way === 'down' ? [1, 0, 0, -1, 0, height] : [-1, 0, 0, 1, width, 0])
    }
  },
}

// ---- What they are made with

/** Where "at the start", "at the end" or "after page 3" is. */
function slot(doc, at) {
  const words = String(at ?? '').trim().toLowerCase()
  if (words === '0' || words === 'start') return 0
  if (!words || words === 'end') return doc.getPageCount()
  return pagesIn(words, doc.getPageCount()).at(-1) + 1
}

function cropTo(page, { x0, y0, x1, y1 }) {
  const view = viewOf(page)
  const m = matrixOf(view)
  const [ax, ay] = moved(m, x0, view.height - y0)
  const [bx, by] = moved(m, x1, view.height - y1)
  if (Math.abs(bx - ax) < 5 || Math.abs(by - ay) < 5) throw new Error('That would leave nothing of the page')
  setCrop(page, Math.min(ax, bx), Math.min(ay, by), Math.abs(bx - ax), Math.abs(by - ay))
}
function setCrop(page, x, y, w, h) {
  for (const name of ['ArtBox', 'BleedBox', 'TrimBox']) page.node.delete(N(name))
  page.setCropBox(x, y, w, h)
}

/** Paper added around a page. */
function grow(page, { left, right, top, bottom }) {
  const view = viewOf(page)
  const m = matrixOf(view)
  const [ax, ay] = moved(m, -left, -bottom)
  const [bx, by] = moved(m, view.width + right, view.height + top)
  clipTo(page, view)
  if (Math.abs(bx - ax) < 5 || Math.abs(by - ay) < 5) throw new Error('That would leave nothing of the page')
  setBox(page, Math.min(ax, bx), Math.min(ay, by), Math.abs(bx - ax), Math.abs(by - ay))
}
/** What was cut off a page stays unseen when the page grows. */
function clipTo(page, { x, y, w, h }) {
  const media = page.getMediaBox()
  if (Math.abs(media.width - w) < 0.5 && Math.abs(media.height - h) < 0.5) return
  wrap(page, `${x} ${y} ${w} ${h} re W n`)
}
function wrap(page, before) {
  const { context } = page.doc
  page.node.normalize()
  const list = page.node.lookup(N('Contents'))
  const inner = list?.asArray ? list.asArray() : list ? [page.node.get(N('Contents'))] : []
  page.node.set(N('Contents'), context.obj([context.register(context.stream(`q\n${before}\n`)), ...inner, context.register(context.stream('\nQ\n'))]))
}

/** Move, turn or stretch all that is on a page, its links and notes with it. `m` is for the page as it is seen. */
export function transform(page, m) {
  const view = viewOf(page)
  const to = matrixOf(view)
  const from = invertedOf(to)
  const whole = multiplied(multiplied(to, m), from)
  wrap(page, `${whole.map((v) => String(Math.round(v * 1e6) / 1e6)).join(' ')} cm`)
  moveMarks(page, whole)
}
const invertedOf = ([a, b, c, d, e, f]) => {
  const by = a * d - b * c
  return [d / by, -b / by, -c / by, a / by, (c * f - d * e) / by, (b * e - a * f) / by]
}
function moveMarks(page, m) {
  const { context } = page.doc
  for (const { dict } of annotationsOf(page)) {
    for (const name of ['Rect', 'QuadPoints', 'Vertices', 'L', 'CL']) {
      const v = numbersIn(dict, name)
      if (!v) continue
      const points = Array.from({ length: v.length / 2 }, (_, i) => moved(m, v[i * 2], v[i * 2 + 1]))
      const flat = name === 'Rect' ? [Math.min(...points.map((p) => p[0])), Math.min(...points.map((p) => p[1])), Math.max(...points.map((p) => p[0])), Math.max(...points.map((p) => p[1]))] : points.flat()
      dict.set(N(name), context.obj(flat))
    }
  }
}

/** The page in the middle of paper of `w` by `h`, at `by` times its size. */
function fitOn(page, w, h, by) {
  const view = viewOf(page)
  clipTo(page, view)
  transform(page, [by, 0, 0, by, 0, 0])
  // Seen from its bottom left corner, the page is `by` times as large now: the paper goes around it.
  const [left, bottom] = [(w - view.width * by) / 2, (h - view.height * by) / 2]
  const m = matrixOf(view)
  const [ax, ay] = moved(m, -left, -bottom)
  const [bx, by2] = moved(m, w - left, h - bottom)
  setBox(page, Math.min(ax, bx), Math.min(ay, by2), Math.abs(bx - ax), Math.abs(by2 - ay))
}

/** Where there is anything on a page, in points from its top left corner. */
async function inkBox(pdf, number) {
  const scale = 1.2
  const canvas = await pdf.draw(number, { scale, marks: true })
  const { width, height, data } = greyOf(canvas)
  // Two dots or more in a row or a column: one alone is dust.
  const rows = new Uint32Array(height)
  const columns = new Uint32Array(width)
  for (let y = 0, i = 0; y < height; y++) for (let x = 0; x < width; x++, i++) if (data[i] < 215) rows[y]++, columns[x]++
  const first = (list) => list.findIndex((v) => v > 1)
  const last = (list) => list.findLastIndex((v) => v > 1)
  if (first(rows) < 0 || first(columns) < 0) return null
  const by = canvas.width / (await pdf.view(number)).width
  return { x0: first(columns) / by, y0: first(rows) / by, x1: (last(columns) + 1) / by, y1: (last(rows) + 1) / by }
}

/** Pages of one PDF as pictures in another, upright, with what is cut off left out. They stay sharp, and keep their words. */
export async function flat(out, doc, numbers) {
  const pages = numbers.map((p) => doc.getPage(p))
  for (const page of pages) {
    // Its notes and fields are drawn on it: only what is drawn comes along.
    bake(page)
    page.node.normalize()
    if (!page.node.Contents()) page.node.set(N('Contents'), doc.context.obj([doc.context.register(doc.context.stream(' '))]))
  }
  const views = pages.map(viewOf)
  // All at once: what they share, such as fonts, is copied once then.
  return out.embedPages(
    pages,
    views.map((v) => ({ left: v.x, bottom: v.y, right: v.x + v.w, top: v.y + v.h })),
    views.map((v) => invertedOf(matrixOf(v))),
  )
}

async function onSheets({ doc }, groups, { columns, rows, paper, gap = 0, margin = 0, border = false, down = false }) {
  const out = await newDoc()
  const used = [...new Set(groups.flat().filter((p) => p !== null))]
  const seen = new Map((await flat(out, doc, used)).map((s, i) => [used[i], s]))
  const first = viewOf(doc.getPage(used[0]))
  let [w, h] = paperOf(paper)
  // The way that leaves the pages larger.
  const sizeOn = (a, b) => Math.min((a - 2 * mm(margin)) / columns / first.width, (b - 2 * mm(margin)) / rows / first.height)
  if (sizeOn(h, w) > sizeOn(w, h)) [w, h] = [h, w]
  const [edge, space] = [mm(margin), mm(gap)]
  const [cw, ch] = [(w - 2 * edge - space * (columns - 1)) / columns, (h - 2 * edge - space * (rows - 1)) / rows]
  for (const group of groups) {
    const pen = new Pen(out, out.addPage([w, h]))
    group.forEach((p, i) => {
      if (p === null) return
      const [c, r] = down ? [Math.floor(i / rows), i % rows] : [i % columns, Math.floor(i / columns)]
      const v = viewOf(doc.getPage(p))
      const by = Math.min(cw / v.width, ch / v.height)
      const x = edge + c * (cw + space) + (cw - v.width * by) / 2
      const y = h - edge - r * (ch + space) - ch + (ch - v.height * by) / 2
      pen.sheet(seen.get(p), x, y, by)
      if (border) pen.rect(x, y, v.width * by, v.height * by, { line: '#999999', wide: 0.5 })
    })
    pen.done()
  }
  return { doc: out }
}

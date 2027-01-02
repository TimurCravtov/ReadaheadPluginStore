// What was drawn, as marks (annotations) of the PDF: any reader shows them, and the pages under them stay as they are. What
// each was made of is kept with it, so that it can be changed here again.

import { ASCENT, box, boundsOf, DESCENT, LEADING, MARKER, pathOf } from '../shapes.js'
import { addAnnotation, annotationsOf, arrayIn, dictIn, isLocked, keepAnnotations, matrixOf, moved, N, numberIn, numbersIn, openDoc, S, saved, textIn, viewOf } from './doc.js'
import { fontIn } from './font.js'

const KEPT = 'RAItem'
const n = (v) => String(Math.round(v * 1000) / 1000)
const colorOf = (hex) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255)
const dateOf = (d = new Date()) => `D:${d.toISOString().replace(/[-:T]/g, '').slice(0, 14)}Z`
/** A page of a file can say that its points are larger than others': it is shown that much larger. */
const unitOf = (page) => numberIn(page.node, 'UserUnit') || 1
/** How the page was when something was put on it. Turned or cut since, the places are no longer the same. */
const shapeOf = (page) => {
  const { turn, width, height } = viewOf(page)
  return [turn, Math.round(width), Math.round(height)]
}
const isSame = (a, b, by) => a?.length === b?.length && a.every((v, i) => Math.abs(v - b[i]) <= by)

/** What of ours is on a page: [{ item, id, ref }], `id` as pdf.js calls the mark. */
function oursOn(page, number) {
  return annotationsOf(page).flatMap(({ ref, dict }) => {
    const text = textIn(dict, KEPT)
    if (!text || !ref.objectNumber) return []
    try {
      const { v, item, rect, page: shape } = JSON.parse(text)
      // Moved or turned in another app: it is that app's now, and left as it is.
      if (v !== 1 || !isSame(rect, numbersIn(dict, 'Rect'), 0.6) || !isSame(shape, shapeOf(page), 1)) return []
      return [{ item: { ...item, page: number }, id: `${ref.objectNumber}R${ref.generationNumber || ''}`, ref }]
    } catch {
      return []
    }
  })
}

const open = async (bytes) => {
  try {
    const doc = await openDoc(bytes)
    doc.getPages() // A damaged file may open, and have none.
    return doc
  } catch (e) {
    throw Object.assign(new Error(String(e?.message ?? e)), { kind: isLocked(e) ? 'locked' : 'broken' })
  }
}
const isSigned = (doc) => ((numberIn(dictIn(doc.catalog, 'AcroForm'), 'SigFlags') ?? 0) & 1) === 1

/** What there is to change in a PDF: { items, ids, signed }. */
export async function read(bytes) {
  const doc = await open(bytes)
  const all = doc.getPages().flatMap((page, i) => oursOn(page, i))
  return { items: all.map((a) => a.item), ids: all.map((a) => a.id), signed: isSigned(doc) }
}

/** The PDF with these items on its pages, in place of those that were. */
export async function write(bytes, items) {
  const doc = await open(bytes)
  const by = Map.groupBy ? Map.groupBy(items, (i) => i.page) : items.reduce((m, i) => m.set(i.page, [...(m.get(i.page) ?? []), i]), new Map())
  for (const [i, page] of doc.getPages().entries()) {
    const old = new Set(oursOn(page, i).map((o) => o.ref))
    if (old.size) keepAnnotations(page, (a) => !old.has(a.ref))
    for (const item of by.get(i) ?? []) await put(doc, page, item)
  }
  return saved(doc)
}

async function put(doc, page, item) {
  const { context } = doc
  const unit = unitOf(page)
  const view = viewOf(page)
  const m = matrixOf(view)
  /** From a place on the page as it is seen to one from its bottom left corner, which the picture of the mark is drawn from. */
  const at = (x, y) => [x / unit, view.height - y / unit]
  const inFile = (x, y) => moved(m, ...at(x, y)).map((v) => Math.round(v * 1000) / 1000)
  const room = boundsOf(item)
  const [a, b] = [inFile(room.x0 - 1, room.y0 - 1), inFile(room.x1 + 1, room.y1 + 1)]
  const rect = [Math.min(a[0], b[0]), Math.min(a[1], b[1]), Math.max(a[0], b[0]), Math.max(a[1], b[1])]
  const color = colorOf(item.c)
  const paint = color.map(n).join(' ')

  const resources = {}
  let ops
  if (item.t === 'text') ops = await words(doc, item, { at, unit, paint, resources })
  else {
    const line = pathOf(item).map(([kind, ...p]) => {
      const places = []
      for (let i = 0; i < p.length; i += 2) places.push(...at(p[i], p[i + 1]))
      return `${places.map(n).join(' ')} ${{ M: 'm', L: 'l', C: 'c', Z: 'h' }[kind]}`.trim()
    })
    resources.ExtGState = { G: item.m ? { Type: 'ExtGState', CA: MARKER, ca: MARKER, BM: 'Multiply' } : { Type: 'ExtGState', CA: 1 } }
    ops = `/G gs ${paint} RG ${n(item.w / unit)} w 1 J 1 j\n${line.join('\n')} S`
  }
  const look = context.register(
    context.flateStream(`q ${m.map(n).join(' ')} cm\n${ops}\nQ`, { Type: 'XObject', Subtype: 'Form', BBox: rect, Resources: resources, ...(item.m && { Group: { S: 'Transparency' } }) }),
  )
  const { page: _, ...kept } = item
  addAnnotation(page, {
    ...kindOf(item, { inFile, color, paint, unit }),
    Rect: rect,
    C: color,
    M: S(dateOf()),
    NM: S(item.id),
    AP: { N: look },
    [KEPT]: S(JSON.stringify({ v: 1, item: kept, rect, page: shapeOf(page) })),
  })
}

/** What kind of mark it is for other apps, which may draw it in their own way. */
function kindOf(item, { inFile, color, paint, unit }) {
  const BS = { W: item.w / unit, S: 'S' }
  if (item.t === 'text') return { Subtype: 'FreeText', Contents: S(item.s), DA: S(`/Helv ${n(item.f / unit)} Tf ${paint} rg`), BS: { W: 0 } }
  if (item.t === 'ink') {
    const places = []
    for (let i = 0; i < item.p.length; i += 2) places.push(...inFile(item.p[i], item.p[i + 1]))
    if (places.length === 2) places.push(...places)
    return { Subtype: 'Ink', InkList: [places], BS, CA: item.m ? MARKER : 1 }
  }
  if (item.t === 'line') return { Subtype: 'Line', L: [...inFile(item.p[0], item.p[1]), ...inFile(item.p[2], item.p[3])], LE: [N('None'), N(item.h ? 'OpenArrow' : 'None')], BS }
  return { Subtype: item.t === 'rect' ? 'Square' : 'Circle', BS }
}

async function words(doc, item, { at, unit, paint, resources }) {
  const font = await fontIn(doc)
  const size = item.f / unit
  // The line of the letters, as a browser puts it: in the middle of the room the line has.
  const down = item.f * ((LEADING - ASCENT - DESCENT) / 2 + ASCENT)
  if (font.has(item.l.join(''))) {
    resources.Font = { F: font.ref }
    const lines = item.l.map((line, i) => {
      const [x, y] = at(item.x, item.y + i * item.f * LEADING + down)
      return `1 0 0 1 ${n(x)} ${n(y)} Tm ${font.encode(line)} Tj`
    })
    return `BT /F ${n(size)} Tf ${paint} rg\n${lines.join('\n')}\nET`
  }
  // Letters the font does not have, such as Greek, Chinese or a smile: as a picture, in the fonts of this device. The words
  // are still in the mark, to be found and copied.
  const sharp = Math.min(4, 4000 / Math.max(item.wide, item.l.length * item.f * LEADING))
  const [wide, high] = [Math.ceil(item.wide * sharp) + 2, Math.ceil(item.l.length * item.f * LEADING * sharp)]
  const canvas = new OffscreenCanvas(wide, high)
  const c = canvas.getContext('2d')
  c.scale(sharp, sharp)
  c.fillStyle = item.c
  c.font = `${item.f}px "PDF Annotate", sans-serif`
  for (const [i, line] of item.l.entries()) c.fillText(line, 0, i * item.f * LEADING + down)
  const picture = await doc.embedPng(new Uint8Array(await (await canvas.convertToBlob({ type: 'image/png' })).arrayBuffer()))
  resources.XObject = { P: picture.ref }
  const [x, y] = at(item.x, item.y + high / sharp)
  return `q ${n(wide / sharp / unit)} 0 0 ${n(high / sharp / unit)} ${n(x)} ${n(y)} cm /P Do Q`
}

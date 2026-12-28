// A PDF that is being changed, over pdf-lib: opening and saving it, its pages as they are seen, and the numbers of pages.

import { EncryptedPDFError, PDFArray, PDFDict, PDFDocument, PDFHexString, PDFName, PDFNumber, PDFRef, PDFStream, PDFString } from '../lib/pdf-lib.js'
import { embedFonts } from './font.js'

export const N = (name) => PDFName.of(name)
/** Words that are not of a page: any letters can be in them. */
export const S = (text) => PDFHexString.fromText(String(text))

const HOW = { updateMetadata: false, throwOnInvalidObject: false, parseSpeed: 500 }

export const isLocked = (e) => e instanceof EncryptedPDFError || /encrypt|password/i.test(String(e?.message ?? e))
export const openDoc = (bytes, password) => PDFDocument.load(bytes, { ...HOW, ...(password !== undefined && { password }) })
export async function newDoc() {
  const doc = await PDFDocument.create({ updateMetadata: false })
  doc.setProducer('Readahead')
  return doc
}

export async function saved(doc, { objectStreams = true } = {}) {
  await embedFonts(doc)
  await doc.flush()
  if (!doc.context.trailerInfo.Encrypt) prune(doc)
  return doc.save({ useObjectStreams: objectStreams, addDefaultPage: false, updateFieldAppearances: false, objectsPerTick: 400 })
}

/** Leave out what nothing in the PDF leads to any more, such as pages that were taken out. */
export function prune(doc) {
  const { context } = doc
  const pages = new Set(doc.getPages().map((p) => p.ref))
  const seen = new Set()
  const queue = [context.trailerInfo.Root, context.trailerInfo.Info]
  while (queue.length) {
    const it = queue.pop()
    if (it instanceof PDFRef) {
      if (seen.has(it)) continue
      const target = context.lookup(it)
      if (target instanceof PDFDict && target.get(N('Type')) === N('Page') && !pages.has(it)) continue
      seen.add(it)
      if (target) queue.push(target)
    } else if (it instanceof PDFArray) queue.push(...it.asArray())
    else if (it instanceof PDFDict) queue.push(...it.values())
    else if (it instanceof PDFStream) queue.push(...it.dict.values())
  }
  for (const [ref] of context.enumerateIndirectObjects()) if (!seen.has(ref)) context.delete(ref)
}

// ---- A page as it is seen

/** The part of a page that is seen, and how it is turned: { x, y, w, h, turn, width, height }, in points. */
export function viewOf(page) {
  const media = page.getMediaBox()
  const crop = page.getCropBox()
  const x0 = Math.max(media.x, crop.x)
  const y0 = Math.max(media.y, crop.y)
  const x1 = Math.min(media.x + media.width, crop.x + crop.width)
  const y1 = Math.min(media.y + media.height, crop.y + crop.height)
  const box = x1 - x0 > 1 && y1 - y0 > 1 ? { x: x0, y: y0, w: x1 - x0, h: y1 - y0 } : { x: media.x, y: media.y, w: media.width, h: media.height }
  const turn = ((Math.round(page.getRotation().angle / 90) * 90) % 360 + 360) % 360
  const onSide = turn % 180 !== 0
  return { ...box, turn, width: onSide ? box.h : box.w, height: onSide ? box.w : box.h }
}

/** From places on the page as it is seen (from the bottom left corner, up) to those in the file. */
export function matrixOf({ x, y, w, h, turn }) {
  if (turn === 90) return [0, 1, -1, 0, x + w, y]
  if (turn === 180) return [-1, 0, 0, -1, x + w, y + h]
  if (turn === 270) return [0, -1, 1, 0, x, y + h]
  return [1, 0, 0, 1, x, y]
}
export const moved = (m, x, y) => [m[0] * x + m[2] * y + m[4], m[1] * x + m[3] * y + m[5]]
/** First `b`, then `a`. */
export const multiplied = (a, b) => [
  a[0] * b[0] + a[2] * b[1],
  a[1] * b[0] + a[3] * b[1],
  a[0] * b[2] + a[2] * b[3],
  a[1] * b[2] + a[3] * b[3],
  a[0] * b[4] + a[2] * b[5] + a[4],
  a[1] * b[4] + a[3] * b[5] + a[5],
]
export function inverted([a, b, c, d, e, f]) {
  const by = a * d - b * c || 1e-9
  return [d / by, -b / by, -c / by, a / by, (c * f - d * e) / by, (b * e - a * f) / by]
}

/** A box as the page is seen, from the top left corner, as [x0, y0, x1, y1] of the file. */
export function rectOf(page, { x0, y0, x1, y1 }) {
  const view = viewOf(page)
  const m = matrixOf(view)
  const [ax, ay] = moved(m, x0, view.height - y0)
  const [bx, by] = moved(m, x1, view.height - y1)
  return [Math.min(ax, bx), Math.min(ay, by), Math.max(ax, bx), Math.max(ay, by)]
}
/** The other way: where something of the file is on the page. */
export function boxOnPage(page, [ax, ay, bx, by]) {
  const view = viewOf(page)
  const back = inverted(matrixOf(view))
  const [x0, y0] = moved(back, ax, ay)
  const [x1, y1] = moved(back, bx, by)
  return { x0: Math.min(x0, x1), x1: Math.max(x0, x1), y0: view.height - Math.max(y0, y1), y1: view.height - Math.min(y0, y1) }
}

/** Every box of the page that says where it ends, set to one. */
export function setBox(page, x, y, w, h) {
  for (const name of ['ArtBox', 'BleedBox', 'TrimBox', 'CropBox']) page.node.delete(N(name))
  page.setMediaBox(x, y, w, h)
  page.setCropBox(x, y, w, h)
}

// ---- What is in a dictionary

export const numberIn = (dict, name) => {
  const v = dict?.lookup?.(N(name))
  return v instanceof PDFNumber ? v.asNumber() : undefined
}
export const textIn = (dict, name) => {
  const v = dict?.lookup?.(N(name))
  if (v instanceof PDFString || v instanceof PDFHexString) return v.decodeText()
  return v instanceof PDFName ? v.decodeText() : ''
}
export const dictIn = (dict, name) => {
  const v = dict?.lookup?.(N(name))
  return v instanceof PDFDict ? v : v instanceof PDFStream ? v.dict : null
}
export const arrayIn = (dict, name) => {
  const v = dict?.lookup?.(N(name))
  return v instanceof PDFArray ? v : null
}
export const numbersIn = (dict, name) => arrayIn(dict, name)?.asArray().map((_, i, all) => (arrayIn(dict, name).lookup(i) instanceof PDFNumber ? arrayIn(dict, name).lookup(i).asNumber() : 0)) ?? null

/** The notes, links and fields on a page: [{ ref, dict, type }]. */
export function annotationsOf(page) {
  const list = arrayIn(page.node, 'Annots')
  if (!list) return []
  return list.asArray().flatMap((ref, i) => {
    const dict = list.lookup(i)
    return dict instanceof PDFDict ? [{ ref, dict, type: textIn(dict, 'Subtype') }] : []
  })
}
/** Keep only the ones that `keep` says. Gives back how many went. */
export function keepAnnotations(page, keep) {
  const all = annotationsOf(page)
  const left = all.filter(keep)
  if (left.length === all.length) return 0
  if (left.length) page.node.set(N('Annots'), page.doc.context.obj(left.map((a) => a.ref)))
  else page.node.delete(N('Annots'))
  return all.length - left.length
}
export function addAnnotation(page, entries) {
  const { context } = page.doc
  const ref = context.register(context.obj({ Type: 'Annot', F: 4, P: page.ref, ...entries }))
  const list = arrayIn(page.node, 'Annots')
  if (list) list.push(ref)
  else page.node.set(N('Annots'), context.obj([ref]))
  return ref
}

export { PDFArray, PDFDict, PDFName, PDFNumber, PDFRef, PDFStream }

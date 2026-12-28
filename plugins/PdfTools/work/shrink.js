// Makes a PDF smaller. Nearly all of a large one is pictures, and most of those are scans. A scan is taken apart
// (layers.js): its letters stay sharp, in black and white and each shape kept once (letters.js, jbig2.js), and its paper
// becomes a small picture, or only a colour. Other pictures get as many pixels as can be seen where they are.

import { decodePDFRawStream, PDFArray, PDFDict, PDFObjectCopier, PDFRawStream, PDFRef } from '../lib/pdf-lib.js'
import { bytesOf, canvasOf } from '../read/canvas.js'
import { picturesIn, placesOf } from './content.js'
import { N, newDoc, numberIn, textIn } from './doc.js'
import { deflated } from './flate.js'
import { bitmapOf, pictureFile, shapesFile } from './jbig2.js'
import { bitmapFor, drawn, layersOf, shapesIn } from './layers.js'
import { Alphabet, levelled, settled } from './letters.js'
import { canvasOfPicture, packingOf } from './pictures.js'
import { sizeOf } from './sizes.js'

/**
 * `dpi` and `quality` of pictures. `scan`: how a scan is taken apart: the `ink` with so many pixels to an inch, in no more
 * than `colours`, and its paper as a picture, `plain` when all within so many shades of it is one colour. `together`: how
 * many scans share their letters: more take less room, and more memory while they are made.
 */
const LEVELS = {
  light: { dpi: 240, most: 2600, quality: 0.8 },
  usual: { dpi: 150, most: 1800, quality: 0.66, scan: { ink: 300, colours: 8, dpi: 110, quality: 0.5, together: 12 } },
  strong: { dpi: 100, most: 1200, quality: 0.48, scan: { ink: 300, colours: 8, dpi: 72, quality: 0.36, together: 12 } },
  least: { dpi: 72, most: 900, quality: 0.32, scan: { ink: 300, colours: 8, dpi: 72, quality: 0.3, plain: 30, together: 16 } },
  ultra: { dpi: 45, most: 560, quality: 0.2, isBare: true, scan: { ink: 300, colours: 4, dpi: 45, quality: 0.2, plain: 42, together: 40, isLevel: true } },
}
/** Letters are not sharp with fewer pixels to an inch than this. */
const FEWEST = 90
const MOST_PIXELS = 24_000_000

export async function shrink({ doc, params, size, progress, stopped, openPdf }) {
  const { context } = doc
  const level = LEVELS[params.level]
  joinSame(context)
  const places = placesOf(doc)
  const pictures = picturesIn(doc, doc.getPages().map((p, i) => [i, p])).filter((p) => p.ref instanceof PDFRef && p.stream instanceof PDFRawStream)
  let scans = new Scans(doc)
  for (const [i, { ref, stream }] of pictures.entries()) {
    if (stopped()) return null
    progress((i / pictures.length) * 0.92)
    const { dict } = stream
    const [w, h] = [numberIn(dict, 'Width'), numberIn(dict, 'Height')]
    // Colours that stand for nothing at all are lost in any other packing.
    if (!w || !h || stream.contents.length < 2000 || dict.lookup(N('Mask')) instanceof PDFArray || numberIn(dict, 'SMaskInData')) continue
    const place = places.get(stream)
    const dpi = place ? Math.max(w / place.width, h / place.height) * 72 : Math.max(w, h) / 11
    const it = { ref, stream, w, h, dpi, level, openPdf, doc }
    const isMask = dict.lookup(N('ImageMask'))?.asBoolean?.() ?? false
    if (isMask || numberIn(dict, 'BitsPerComponent') === 1) await blackAndWhite(it, scans, isMask, params.level !== 'light')
    else await inColour(it, scans)
    if (scans.count >= (level.scan?.together ?? 1)) {
      await scans.write()
      scans = new Scans(doc)
    }
  }
  await scans.write()
  await packed(context)
  for (const page of doc.getPages()) for (const name of ['Thumb', 'PieceInfo', ...(level.isBare ? ['Metadata', 'StructParents'] : [])]) page.node.delete(N(name))
  if (level.isBare) for (const name of ['Metadata', 'StructTreeRoot', 'MarkInfo', 'PieceInfo', 'OutputIntents']) doc.catalog.delete(N(name))
  return { note: (after) => (after < size ? `${sizeOf(size)} is ${sizeOf(after)} now, ${less(after, size)}% less` : 'It is as small as it gets without losing more of the pictures'), smaller: true }
}
/** 99.4 is more than 99, and is said to be. */
function less(after, size) {
  const part = (1 - after / size) * 100
  return part > 98.95 ? Math.floor(part * 10) / 10 : Math.round(part)
}

async function inColour({ ref, stream, w, h, dpi, level, openPdf, doc }, scans) {
  const { context } = doc
  const soft = stream.dict.get(N('SMask')) ?? stream.dict.get(N('Mask'))
  const { scan } = level
  const isScan = scan && !soft && dpi >= FEWEST && w * h > 300_000
  // Scans are looked at with more pixels than are kept of other pictures.
  const most = isScan ? Math.max(w, h) * (dpi > scan.ink * 1.4 ? scan.ink / dpi : 1) : Math.min(level.most, (Math.max(w, h) * level.dpi) / dpi)
  let canvas = await canvasOfPicture(stream, most)
  // Colours for a press, fax and JPEG 2000 are read by pdf.js.
  if (!canvas && scan) canvas = await drawnAlone(doc, stream, w, h, openPdf)
  if (!canvas) return
  if (isScan) {
    const has = (dpi * Math.max(canvas.width, canvas.height)) / Math.max(w, h)
    const by = has < scan.ink * 0.77 ? Math.min(2.6, scan.ink / has, Math.sqrt(MOST_PIXELS / (canvas.width * canvas.height))) : has > scan.ink * 1.4 ? scan.ink / has : 1
    const sized = by === 1 ? canvas : resized(canvas, by)
    const { width, height } = sized
    const layers = layersOf(sized.getContext('2d', { willReadFrequently: true }).getImageData(0, 0, width, height), has * by, scan)
    if (layers) return scans.add({ ref, was: stream.contents.length, width, height, shapes: layers.shapes, colours: layers.colours, paper: layers.paper, isLevel: scan.isLevel, picture: layers.picture && { ...layers.picture, bytes: await jpegOf(layers.picture.pixels, scan.quality) } })
  }
  const by = Math.min(1, (Math.min(level.most, (Math.max(w, h) * level.dpi) / dpi)) / Math.max(canvas.width, canvas.height))
  if (by < 1) canvas = resized(canvas, by)
  const bytes = await bytesOf(canvas, 'image/jpeg', level.quality)
  if (bytes.length > stream.contents.length * 0.92) return
  const made = context.stream(bytes, { Type: 'XObject', Subtype: 'Image', Width: canvas.width, Height: canvas.height, ColorSpace: 'DeviceRGB', BitsPerComponent: 8, Filter: 'DCTDecode' })
  if (soft instanceof PDFRef) {
    made.dict.set(N(stream.dict.has(N('SMask')) ? 'SMask' : 'Mask'), soft)
    await softer(context, soft, canvas)
  }
  context.assign(ref, made)
}

/** Fax pages and the like: the same pixels, only packed closer. Where some may change, letters are kept once. */
async function blackAndWhite({ ref, stream, w, h, openPdf, doc }, scans, isMask, isShared) {
  if (packingOf(stream).includes('JBIG2Decode') || w * h > MOST_PIXELS) return
  const canvas = await drawnAlone(doc, stream, w, h, openPdf)
  if (canvas?.width !== w || canvas.height !== h) return
  const { data } = canvas.getContext('2d', { willReadFrequently: true }).getImageData(0, 0, w, h)
  const kinds = new Uint8Array(w * h)
  for (let i = 0, k = 0; i < kinds.length; i++, k += 4) {
    // Two colours, but not these.
    if ((data[k] !== 0 && data[k] !== 255) || data[k] !== data[k + 1] || data[k] !== data[k + 2]) return
    if (!data[k]) kinds[i] = 1
  }
  await scans.add({ ref, was: stream.contents.length, width: w, height: h, shapes: shapesIn(kinds, w, h).map((s) => ({ ...s, colour: 0 })), isInk: true, isMask, isShared })
}

/** Scans whose letters are kept together. */
class Scans {
  alphabet = new Alphabet()
  all = []
  constructor(doc) {
    this.doc = doc
  }
  get count() {
    return this.all.length
  }
  add(scan) {
    if (scan.isShared !== false) for (const s of scan.shapes) if (s.area > 5) s.is = this.alphabet.add(bitmapFor(s), s.x0, s.y0)
    this.all.push(scan)
  }
  async write() {
    if (!this.all.length) return
    const { context } = this.doc
    const shapes = this.alphabet.repeated()
    let shared = null
    for (const scan of this.all) {
      const { ref, was, width, height, picture } = scan
      const files = (scan.colours ?? [null]).map((_, colour) => {
        const rest = bitmapOf(width, height)
        const letters = []
        for (const s of scan.shapes) {
          if (s.colour !== colour) continue
          const is = settled(s.is)
          const made = is?.shape.made
          const isIn = made && is.x >= 0 && is.y >= 1 && is.x + made.w <= width && is.y + made.h < height
          if (isIn) letters.push({ shape: is.shape.number, x: is.x, y: is.y + made.h - 1, w: made.w })
          else drawn(rest, s)
        }
        return { bytes: pictureFile(rest, scan.isLevel ? levelled(letters) : letters, shapes.length, scan.isLevel), isShared: letters.length > 0 }
      })
      scan.shapes = null
      const size = files.reduce((sum, f) => sum + f.bytes.length + 150, picture?.bytes.length ?? 0)
      if (size > was * 0.95) continue
      const inkOf = ({ bytes, isShared }, more) => {
        if (isShared) shared ??= context.register(context.stream(shapesFile(shapes.map((s) => s.made))))
        return context.stream(bytes, { Type: 'XObject', Subtype: 'Image', Width: width, Height: height, BitsPerComponent: 1, Filter: 'JBIG2Decode', ...(isShared && { DecodeParms: { JBIG2Globals: shared } }), ...more })
      }
      if (scan.isInk) {
        context.assign(ref, inkOf(files[0], scan.isMask ? { ImageMask: true } : { ColorSpace: 'DeviceGray' }))
        continue
      }
      // What was a picture is a small drawing now: the paper, and the ink of each colour over it.
      const names = {}
      const code = []
      if (!picture || picture.width < 1 || picture.height < 1) code.push(`${paint(scan.paper)} 0 0 1 1 re f`)
      if (picture) {
        const { pixels, bytes, x, y } = picture
        names.P = context.register(context.stream(bytes, { Type: 'XObject', Subtype: 'Image', Width: pixels.width, Height: pixels.height, ColorSpace: 'DeviceRGB', BitsPerComponent: 8, Filter: 'DCTDecode' }))
        code.push(`q ${[picture.width, 0, 0, picture.height, x, y].map((v) => Math.round(v * 1e5) / 1e5).join(' ')} cm /P Do Q`)
      }
      files.forEach((f, i) => {
        names[`I${i}`] = context.register(inkOf(f, { ImageMask: true }))
        code.push(`${paint(scan.colours[i])} /I${i} Do`)
      })
      context.assign(ref, context.stream(code.join('\n'), { Type: 'XObject', Subtype: 'Form', BBox: [0, 0, 1, 1], Resources: { XObject: names } }))
    }
  }
}
const paint = (color) => `${color.map((v) => Math.round((v / 255) * 1000) / 1000).join(' ')} rg`

function resized(canvas, by) {
  const made = canvasOf(Math.max(1, Math.round(canvas.width * by)), Math.max(1, Math.round(canvas.height * by)))
  const pen = made.getContext('2d')
  pen.imageSmoothingQuality = 'high'
  pen.drawImage(canvas, 0, 0, made.width, made.height)
  return made
}
async function jpegOf(picture, quality) {
  const canvas = canvasOf(picture.width, picture.height)
  canvas.getContext('2d').putImageData(picture, 0, 0)
  return bytesOf(canvas, 'image/jpeg', quality)
}

/** A picture on a page of its own, one point for each pixel, drawn as every page is. */
async function drawnAlone(doc, stream, w, h, openPdf) {
  if (w * h > MOST_PIXELS) return null
  const alone = await newDoc()
  const dict = stream.dict.clone(doc.context)
  for (const name of ['SMask', 'Mask', 'Metadata', 'OC', 'StructParent', 'OPI', 'Alternates']) dict.delete(N(name))
  const { context } = alone
  const it = context.register(PDFObjectCopier.for(doc.context, context).copy(PDFRawStream.of(dict, stream.contents)))
  const page = alone.addPage([w, h])
  page.node.set(N('Resources'), context.obj({ XObject: { I: it } }))
  page.node.set(N('Contents'), context.register(context.stream(`${w} 0 0 ${h} 0 0 cm /I Do`)))
  let pdf = null
  try {
    pdf = await openPdf(await alone.save({ useObjectStreams: false, addDefaultPage: false }))
    return await pdf.draw(1, { scale: 1 })
  } catch {
    return null
  } finally {
    pdf?.close()
  }
}

/** How see-through a picture is needs no more pixels than the picture. */
async function softer(context, ref, { width, height }) {
  const stream = context.lookup(ref)
  if (!(stream instanceof PDFRawStream) || numberIn(stream.dict, 'BitsPerComponent') !== 8 || numberIn(stream.dict, 'Width') <= width || stream.dict.has(N('Matte'))) return
  const canvas = await canvasOfPicture(stream, Math.max(width, height))
  if (!canvas) return
  const { data } = canvas.getContext('2d').getImageData(0, 0, canvas.width, canvas.height)
  const bytes = await deflated(Uint8Array.from({ length: canvas.width * canvas.height }, (_, i) => data[i * 4]))
  if (bytes.length < stream.contents.length) context.assign(ref, context.stream(bytes, { Type: 'XObject', Subtype: 'Image', Width: canvas.width, Height: canvas.height, ColorSpace: 'DeviceGray', BitsPerComponent: 8, Filter: 'FlateDecode' }))
}

/** What was put in without being packed, or in an old way that takes more. */
async function packed(context) {
  const OLD = ['LZWDecode', 'ASCII85Decode', 'ASCIIHexDecode', 'RunLengthDecode']
  for (const [ref, it] of context.enumerateIndirectObjects()) {
    if (!(it instanceof PDFRawStream) || it.contents.length < 200 || textIn(it.dict, 'Type') === 'Metadata') continue
    const packing = packingOf(it)
    if (packing.length && (it.dict.has(N('DecodeParms')) || !packing.some((p) => OLD.includes(p)) || !packing.every((p) => OLD.includes(p) || p === 'FlateDecode'))) continue
    let bytes
    try {
      bytes = await deflated(packing.length ? decodePDFRawStream(it).decode() : it.contents)
    } catch {
      continue
    }
    if (bytes.length >= it.contents.length) continue
    it.dict.set(N('Filter'), N('FlateDecode'))
    context.assign(ref, PDFRawStream.of(it.dict, bytes))
  }
}

/** Fonts and pictures that are in the file more than once, as in PDFs that were merged: one of each is enough. */
function joinSame(context) {
  const byKind = new Map()
  const instead = new Map()
  for (const [ref, it] of context.enumerateIndirectObjects()) {
    if (!(it instanceof PDFRawStream) || it.contents.length < 200) continue
    const key = `${it.contents.length} ${it.dict}`
    const like = byKind.get(key) ?? []
    const same = like.find((o) => o.it.contents.every((v, i) => v === it.contents[i]))
    if (same) instead.set(ref, same.ref)
    else byKind.set(key, [...like, { ref, it }])
  }
  if (!instead.size) return
  const walk = (it) => {
    const dict = it instanceof PDFDict ? it : it?.dict instanceof PDFDict ? it.dict : null
    if (dict) for (const [k, v] of dict.entries()) v instanceof PDFRef ? instead.has(v) && dict.set(k, instead.get(v)) : walk(v)
    else if (it instanceof PDFArray) it.asArray().forEach((v, i) => (v instanceof PDFRef ? instead.has(v) && it.set(i, instead.get(v)) : walk(v)))
  }
  for (const [, it] of context.enumerateIndirectObjects()) walk(it)
}

// Tools for scans: reading the words on them, setting them straight, and making them clean; and the colours of any page.

import { deflated } from './flate.js'
import { between, evened, greyOf } from '../ocr/ink.js'
import { codeOf } from '../ocr/languages.js'
import { readerIn } from '../ocr/reader.js'
import { readScan, tiltOf } from '../ocr/scan.js'
import { counted, languageOf } from '../read/language.js'
import { linesOn } from '../read/letters.js'
import { piecesOf, rowsOf } from '../read/pieces.js'
import { ordered } from '../read/order.js'
import { transform } from './arrange.js'
import { viewOf } from './doc.js'
import { contentsOf, Pen } from './pen.js'
import { asPicture } from './raster.js'

/** With fewer letters than this on it, a page is one that has to be read. */
const FEW = 30
const lettersOf = (lines) => lines.reduce((sum, l) => sum + l.text.length, 0)

/** The language of a scan, from a few lines of it. */
async function languageIn(pdf, number, tilt) {
  const text = (scan) => scan.runs.map((r) => r.text).join(' ')
  const sample = async (name) => readScan(pdf, number, { ...(await readerIn(name)), tilt, sample: 14 })
  const [latin, other] = [await sample('eng'), await sample('rus')]
  if (other.sure > latin.sure) return /[іїєґ]/i.test(text(await sample('ukr'))) && !/[ыэъ]/i.test(text(other)) ? 'ukr' : 'rus'
  const found = codeOf(languageOf(counted(text(latin)), 15) ?? 'en')
  return found ?? 'eng'
}

/** Read the pages that are pictures: gives each to `take(page, scan, tilt)`. Gives back how many. */
async function readPages({ pdf, pages, params, progress, stopped }, take) {
  let count = 0
  let language = params.language === 'auto' ? null : params.language
  for (const [i, p] of pages.entries()) {
    const tell = (v) => progress((i + v) / pages.length)
    if (stopped()) return null
    if (!params.again && lettersOf(await linesOn(pdf, p + 1)) >= FEW) {
      tell(1)
      continue
    }
    const tilt = await tiltOf(pdf, p + 1, 0)
    language ??= await languageIn(pdf, p + 1, tilt)
    const scan = await readScan(pdf, p + 1, { ...(await readerIn(language)), tilt, progress: tell, stopped })
    if (!scan) return null
    if (scan.runs.length) {
      count++
      await take(p, scan, tilt)
    }
  }
  return { count, language }
}
const said = ({ count }) => (count ? { note: `${count} ${count === 1 ? 'page' : 'pages'} read` } : { note: 'No page here had to be read: they all have text', same: true })

export const TOOLS = {
  async ocr(ctx) {
    const { doc } = ctx
    const done = await readPages(ctx, async (p, { runs }, tilt) => {
      const pen = new Pen(doc, doc.getPage(p), { under: true })
      pen.begin()
      if (tilt) {
        const [cx, cy] = [pen.width / 2, pen.height / 2]
        pen.turned(-tilt, cx, cy).matrix(1, 0, 0, 1, -cx, -cy)
      }
      for (const r of runs) await pen.text(r.text, r.x0, pen.height - r.y, { size: r.size, hidden: true, wide: Math.max(1, r.x1 - r.x0) })
      pen.end().done()
    })
    return done && said(done)
  },
  async ocrText(ctx) {
    const out = []
    const done = await readPages({ ...ctx, params: { ...ctx.params, again: true } }, (p, { runs }) => {
      const pieces = piecesOf(runs, 1.9)
      const parts = ordered(pieces, 11)
      out.push(`${ctx.params.numbers ? `--- ${p + 1} ---\n` : ''}${parts.map((part) => rowsOf(part.filter((x) => x.runs)).map((row) => row.of.map((x) => x.text).join(' ')).join('\n')).join('\n\n')}`)
    })
    if (!done) return null
    if (!out.length) throw new Error('No words were found on these pages')
    return { files: [{ name: `${ctx.name}.txt`, text: out.join('\n\n') }] }
  },
  async straighten({ doc, pdf, pages, progress }) {
    let count = 0
    for (const [i, p] of pages.entries()) {
      const tilt = await tiltOf(pdf, p + 1, 0)
      progress((i + 1) / pages.length)
      if (Math.abs(tilt) < 0.15) continue
      const page = doc.getPage(p)
      const { width, height } = viewOf(page)
      const a = (tilt * Math.PI) / 180
      const [cos, sin, x, y] = [Math.cos(a), Math.sin(a), width / 2, height / 2]
      transform(page, [cos, sin, -sin, cos, x - x * cos + y * sin, y - x * sin - y * cos])
      count++
    }
    return count ? { note: `${count} ${count === 1 ? 'page' : 'pages'} set straight` } : { note: 'These pages are straight already', same: true }
  },
  async whiten(ctx) {
    const { doc, pages, params, progress, stopped } = ctx
    for (const [i, p] of pages.entries()) {
      if (stopped()) return null
      await asPicture(ctx, p, {
        dpi: params.how === 'ink' ? 300 : 200,
        quality: 0.72,
        async change(canvas) {
          const grey = evened(greyOf(canvas))
          const { width, height, data } = grey
          if (params.how === 'ink') {
            const at = Math.min(235, Math.max(20, between(grey) + (params.dark - 50) * 1.2))
            return { ref: await inkPicture(doc, width, height, (k) => data[k] < at) }
          }
          const context = canvas.getContext('2d')
          const pixels = context.getImageData(0, 0, width, height)
          const [low, high] = [70 + (params.dark - 50), 215 - (params.dark - 50) * 0.3]
          for (let k = 0, o = 0; k < data.length; k++, o += 4) {
            const v = Math.max(0, Math.min(255, ((data[k] - low) * 255) / (high - low)))
            if (params.how === 'colour') {
              const old = Math.max(1, pixels.data[o] * 0.3 + pixels.data[o + 1] * 0.59 + pixels.data[o + 2] * 0.11)
              for (let c = 0; c < 3; c++) pixels.data[o + c] = v >= 250 ? 255 : (pixels.data[o + c] * v) / old
            } else pixels.data[o] = pixels.data[o + 1] = pixels.data[o + 2] = v
          }
          context.putImageData(pixels, 0, 0)
        },
      })
      progress((i + 1) / pages.length)
    }
  },
  /** Laid over the page rather than changed in it: what is on it stays sharp, and can still be found and copied. */
  grey: (ctx) => over(ctx, [['#ffffff', 'Normal', true], ['#808080', 'Saturation']]),
  invert: (ctx) => over(ctx, [['#ffffff', 'Normal', true], ['#ffffff', 'Difference'], ...(ctx.params.soft ? [['#1d2026', 'Lighten'], ['#dcdcd6', 'Darken']] : [])]),
  tint: (ctx) => over(ctx, [['#ffffff', 'Normal', true], [ctx.params.color, 'Multiply']]),
  asPictures: async (ctx) => {
    for (const [i, p] of ctx.pages.entries()) {
      if (ctx.stopped()) return null
      await asPicture(ctx, p, { dpi: ctx.params.dpi, quality: 0.85, words: ctx.params.words })
      ctx.progress((i + 1) / ctx.pages.length)
    }
  },
}

function over({ doc, pages }, layers) {
  for (const p of pages) {
    const page = doc.getPage(p)
    contentsOf(page, true)
    for (const [color, blend, under] of layers) {
      const pen = new Pen(doc, page, { under })
      pen.rect(0, 0, pen.width, pen.height, { fill: color, blend: under ? undefined : blend })
      pen.done()
    }
    page.node.set(doc.context.obj({ Group: 0 }).keys()[0], doc.context.obj({ Type: 'Group', S: 'Transparency', CS: 'DeviceRGB', I: true }))
  }
}

/** Black and white only, eight pixels in a byte: a page of text takes a few kilobytes. */
async function inkPicture(doc, width, height, isInk) {
  const row = Math.ceil(width / 8)
  const bits = new Uint8Array((row + 1) * height)
  for (let y = 0, k = 0; y < height; y++) {
    const at = y * (row + 1)
    // Each row as what differs from the one above (PNG's way), which packs far better.
    bits[at] = 2
    for (let x = 0; x < width; x++, k++) if (!isInk(k)) bits[at + 1 + (x >> 3)] |= 128 >> (x & 7)
  }
  for (let y = height - 1; y > 0; y--) for (let i = 1; i <= row; i++) bits[y * (row + 1) + i] = (bits[y * (row + 1) + i] - bits[(y - 1) * (row + 1) + i]) & 255
  const { context } = doc
  const parms = { Predictor: 15, Colors: 1, BitsPerComponent: 1, Columns: width }
  return context.register(context.stream(await deflated(bits), { Type: 'XObject', Subtype: 'Image', Width: width, Height: height, ColorSpace: 'DeviceGray', BitsPerComponent: 1, Filter: 'FlateDecode', DecodeParms: parms }))
}

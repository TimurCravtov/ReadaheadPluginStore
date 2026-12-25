// All that takes long with a photo of a page. It is done on a thread of its own (thread.js), or in the page where there
// can be none (open.js).

import { codeOf } from '../ocr/languages.js'
import { readerIn } from '../ocr/reader.js'
import { readScan, tiltOf } from '../ocr/scan.js'
import { whichLanguage } from '../ocr/which.js'
import { bytesOf, canvasOf } from '../read/canvas.js'
import { counted, languageOf } from '../read/language.js'
import { copyOf, pagesIn } from './find.js'
import { flattened } from './flat.js'
import { isWeak } from './sure.js'
import { pointsOf } from './pdf.js'

/** A photo is kept this high or wide: a page of a large book has about 300 dots to an inch then. */
const KEPT = 2800
/** The page as it is shown among others. */
const THUMB = 420

async function canvasFrom(bytes) {
  // Held on its side, a phone writes down how the photo has to be turned: this does it.
  const picture = await createImageBitmap(new Blob([bytes]), { imageOrientation: 'from-image' })
  const by = Math.min(1, KEPT / Math.max(picture.width, picture.height))
  const canvas = canvasOf(Math.round(picture.width * by), Math.round(picture.height * by))
  const context = canvas.getContext('2d', { willReadFrequently: true })
  context.imageSmoothingQuality = 'high'
  context.drawImage(picture, 0, 0, canvas.width, canvas.height)
  picture.close()
  return canvas
}

async function pageOf(photo, { corners, turn }, isCover) {
  const page = flattened(turn ? copyOf(photo, KEPT, turn) : photo, corners, { isCover })
  const thumb = await bytesOf(copyOf(page, THUMB), 'image/jpeg', 0.8)
  return { corners, turn, thumb, bytes: await bytesOf(page, 'image/jpeg', isCover ? 0.88 : 0.82), width: page.width, height: page.height }
}

/** A page as ocr/scan.js wants it: as it will be in the PDF, which is not there yet. */
function asInPdf(page) {
  const [width, height] = pointsOf(page.width, page.height)
  return {
    view: async () => ({ width, height }),
    async draw(_, { scale, box = { x0: 0, y0: 0, x1: width, y1: height }, tilt = 0 }) {
      const canvas = canvasOf(Math.round((box.x1 - box.x0) * scale), Math.round((box.y1 - box.y0) * scale))
      const g = canvas.getContext('2d', { willReadFrequently: true })
      g.fillStyle = '#fff'
      g.fillRect(0, 0, canvas.width, canvas.height)
      g.imageSmoothingQuality = 'high'
      g.translate((width / 2 - box.x0) * scale, (height / 2 - box.y0) * scale)
      g.rotate((-tilt * Math.PI) / 180)
      g.drawImage(page, (-width / 2) * scale, (-height / 2) * scale, width * scale, height * scale)
      return canvas
    },
  }
}

const TINY = 24

/** Where the words of a line are on the page, from 0 to 1: those beside each other that were read as well are one mark. */
function marksIn({ words, y, size }, { width, height }, tilt) {
  const marks = []
  for (const w of words) {
    const weak = isWeak(w)
    const last = marks.at(-1)
    if (last?.weak === weak) last.x1 = w.x1
    else marks.push({ x0: w.x0, x1: w.x1, weak })
  }
  const [cos, sin] = [Math.cos((tilt * Math.PI) / 180), Math.sin((tilt * Math.PI) / 180)]
  return marks.map(({ x0, x1, weak }) => {
    // The words are where they are on the straightened page: back to where they are on this one.
    const [mx, my] = [(x0 + x1) / 2 - width / 2, y - size * 0.26 - height / 2]
    const [cx, cy] = [mx * cos - my * sin + width / 2, mx * sin + my * cos + height / 2]
    const [w, h] = [(x1 - x0) / 2 + size * 0.1, size * 0.52]
    return { x0: (cx - w) / width, y0: (cy - h) / height, x1: (cx + w) / width, y1: (cy + h) / height, weak }
  })
}

export const tasks = {
  /**
   * The pages in a photo: { photo, pages: [{ corners, turn, thumb, bytes, width, height }] }. `photo` is the same one, no
   * larger than has to be kept. See find.js for `isCover` and `aside`. `hints`: where the pages were when the reader took
   * it, [{ corners, turn }], for when they cannot be found in it.
   */
  async look(bytes, { isCover = false, aside, hints = [] } = {}) {
    const photo = await canvasFrom(bytes)
    const pages = []
    const found = pagesIn(photo, { isCover, aside })
    for (const place of found[0].isFound || !hints.length ? found : hints) pages.push(await pageOf(photo, place, isCover))
    return { photo: await bytesOf(photo, 'image/jpeg', 0.82), pages }
  },
  /**
   * What the camera sees now, `picture` being an ImageBitmap: { pages, light, tiny }, with `pages` as in find.js or none.
   * `light` is how light it is, from 0 to 1, and `tiny` a very small grey picture, to tell whether something has moved.
   */
  async glance(picture, { isCover, aside }) {
    const canvas = canvasOf(picture.width, picture.height)
    canvas.getContext('2d', { willReadFrequently: true }).drawImage(picture, 0, 0)
    picture.close()
    const small = canvasOf(TINY, TINY)
    const g = small.getContext('2d', { willReadFrequently: true })
    g.imageSmoothingQuality = 'high'
    g.drawImage(canvas, 0, 0, TINY, TINY)
    const { data } = g.getImageData(0, 0, TINY, TINY)
    const tiny = Uint8Array.from({ length: TINY * TINY }, (_, i) => (data[i * 4] + data[i * 4 + 1] * 2 + data[i * 4 + 2]) / 4)
    const light = tiny.reduce((sum, v) => sum + v, 0) / tiny.length / 255
    return { pages: pagesIn(canvas, { isCover, aside, quick: true }).filter((p) => p.isFound), light, tiny }
  },
  /** One page again, with other corners or turned: `place` is { corners, turn }. */
  flat: async (bytes, place, isCover) => pageOf(await canvasFrom(bytes), place, isCover),
  /**
   * Read the words of a page, so that they need not be read again in the PDF. `language`: the one it is most likely in, if
   * that is known; `chosen`: it is no other. `likely`: the others, the likeliest first. `progress` is told { part, marks },
   * and { again: true } when it starts over in another language. Gives back { language, scan }, or null when stopped.
   */
  async read(bytes, { language, chosen, likely }, { progress = () => {}, stopped = () => false } = {}) {
    const page = await canvasFrom(bytes)
    const pdf = asInPdf(page)
    const view = await pdf.view()
    const tilt = await tiltOf(pdf, 1, 0)
    const which = () => whichLanguage([...new Set([language, ...likely].filter(Boolean))], async (name) => (await readScan(pdf, 1, { ...(await readerIn(name)), tilt, sample: 8, stopped })) ?? { sure: 0, runs: [] })
    const whole = async (name) => readScan(pdf, 1, { ...(await readerIn(name)), tilt, stopped, progress: (part, line) => progress({ part, marks: line ? marksIn(line, view, tilt) : [] }) })
    // It is read at once in the likeliest language, and again if it looks like another one.
    let name = language ?? likely[0]
    let read = await whole(name)
    if (read && !chosen && read.runs.length > 12) {
      const spoken = codeOf(languageOf(counted(read.runs.map((r) => r.text).join(' ')), 20))
      const other = read.sure < 0.85 || (spoken && spoken !== name) ? await which() : name
      if (stopped()) return null
      if (other && other !== name) {
        progress({ again: true })
        name = other
        read = await whole(name)
      }
    }
    return read && { language: name, scan: { number: 1, turn: 0, tilt, ...view, ...read, drawings: [], links: [], kind: 'scan' } }
  },
}

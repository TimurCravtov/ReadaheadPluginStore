// All that takes long with a photo of a page. It is done on a thread of its own (thread.js), or in the page where there
// can be none (open.js).

import { bytesOf, canvasOf } from '../read/canvas.js'
import { copyOf, pagesIn } from './find.js'
import { flattened } from './flat.js'

/** A photo is kept this high or wide: a page of a large book has about 300 dots to an inch then. */
const KEPT = 2800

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
  return { corners, turn, bytes: await bytesOf(page, 'image/jpeg', isCover ? 0.88 : 0.82), width: page.width, height: page.height }
}

export const tasks = {
  /**
   * The pages in a photo: { photo, pages: [{ corners, turn, bytes, width, height }] }. `photo` is the same one, no larger
   * than has to be kept. See find.js for `isCover` and `aside`.
   */
  async look(bytes, { isCover = false, aside } = {}) {
    const photo = await canvasFrom(bytes)
    const pages = []
    for (const place of pagesIn(photo, { isCover, aside })) pages.push(await pageOf(photo, place, isCover))
    return { photo: await bytesOf(photo, 'image/jpeg', 0.82), pages }
  },
  /** One page again, with other corners or turned: `place` is { corners, turn }. */
  flat: async (bytes, place, isCover) => pageOf(await canvasFrom(bytes), place, isCover),
}

// Pages made into pictures, for what only pixels can do: to take something out for sure, or to clean up a scan. The words
// stay on them, unseen, so that they can still be found and copied.

import { bytesOf } from '../read/canvas.js'
import { linesOn } from '../read/letters.js'
import { annotationsOf, arrayIn, boxOnPage, keepAnnotations, N, numbersIn, setBox, viewOf } from './doc.js'
import { Pen } from './pen.js'

/** Words that are there to be found and copied, each where it is seen. */
export async function hide(pen, lines, isLeft = () => true) {
  for (const line of lines)
    for (const w of line.words) {
      if (!isLeft({ ...w, y0: line.y0, y1: line.y1 })) continue
      await pen.text(w.text, w.x0, pen.height - line.y, { size: line.size, hidden: true, wide: Math.max(0.5, w.x1 - w.x0) })
    }
}

/**
 * Put a picture of the page in its place. `change(canvas)` may paint on it, or give back { ref } of a picture that is made
 * already. `isLeft`: which words stay to be found.
 */
export async function asPicture({ doc, pdf }, number, { dpi = 200, quality = 0.82, change, isLeft, words = true }) {
  const page = doc.getPage(number)
  const lines = words ? await linesOn(pdf, number + 1) : []
  const canvas = await pdf.draw(number + 1, { scale: dpi / 72, marks: true })
  const made = await change?.(canvas)
  const ref = made?.ref ?? (await doc.embedJpg(await bytesOf(canvas, 'image/jpeg', quality))).ref
  const { width, height } = viewOf(page)
  // Links stay where they lead somewhere and nothing of theirs was taken out. All else is in the picture now.
  const links = annotationsOf(page).filter((a) => a.type === 'Link' && numbersIn(a.dict, 'Rect') && (!isLeft || isLeft(boxOnPage(page, numbersIn(a.dict, 'Rect')))))
  const boxes = links.map((l) => boxOnPage(page, numbersIn(l.dict, 'Rect')))
  keepAnnotations(page, (a) => links.some((l) => l.dict === a.dict))
  page.node.set(N('Contents'), doc.context.obj([]))
  page.node.set(N('Resources'), doc.context.obj({}))
  for (const name of ['Thumb', 'PieceInfo', 'Metadata', 'StructParents', 'B', 'AA']) page.node.delete(N(name))
  page.node.set(N('Rotate'), doc.context.obj(0))
  setBox(page, 0, 0, width, height)
  links.forEach((l, i) => {
    l.dict.set(N('Rect'), doc.context.obj([boxes[i].x0, height - boxes[i].y1, boxes[i].x1, height - boxes[i].y0]))
    l.dict.delete(N('QuadPoints'))
  })
  const pen = new Pen(doc, page)
  await hide(pen, lines, isLeft)
  pen.image(ref, 0, 0, width, height)
  pen.done()
  return page
}
export { arrayIn }

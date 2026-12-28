// Makes marks, notes and fields a part of the page they are on.

import { annotationsOf, dictIn, keepAnnotations, moved, N, numbersIn, PDFStream } from './doc.js'
import { contentsOf } from './pen.js'

/** Draw what marks, notes and fields look like onto their page, and take them off. Gives back how many. */
export function bake(page, wanted = () => true) {
  const { context } = page.doc
  const done = new Set()
  const code = []
  for (const a of annotationsOf(page)) {
    if (a.type === 'Link' || a.type === 'Popup' || !wanted(a)) continue
    done.add(a.dict)
    const flags = a.dict.lookup(N('F'))?.asNumber?.() ?? 0
    const rect = numbersIn(a.dict, 'Rect')
    const looks = dictIn(a.dict, 'AP')
    let look = looks?.lookup(N('N'))
    let ref = looks?.get(N('N'))
    if (look && !(look instanceof PDFStream)) {
      const state = a.dict.lookup(N('AS'))
      if (!state) continue
      ref = look.get(state)
      look = look.lookup(state)
    }
    if (flags & 2 || !(look instanceof PDFStream) || !rect) continue
    const box = numbersIn(look.dict, 'BBox') ?? [0, 0, 1, 1]
    const m = numbersIn(look.dict, 'Matrix') ?? [1, 0, 0, 1, 0, 0]
    const corners = [[box[0], box[1]], [box[2], box[1]], [box[0], box[3]], [box[2], box[3]]].map(([x, y]) => moved(m, x, y))
    const [x0, x1] = [Math.min(...corners.map((c) => c[0])), Math.max(...corners.map((c) => c[0]))]
    const [y0, y1] = [Math.min(...corners.map((c) => c[1])), Math.max(...corners.map((c) => c[1]))]
    const [left, bottom] = [Math.min(rect[0], rect[2]), Math.min(rect[1], rect[3])]
    const sx = x1 - x0 ? Math.abs(rect[2] - rect[0]) / (x1 - x0) : 1
    const sy = y1 - y0 ? Math.abs(rect[3] - rect[1]) / (y1 - y0) : 1
    look.dict.set(N('Type'), N('XObject'))
    look.dict.set(N('Subtype'), N('Form'))
    if (typeof ref?.tag !== 'string') ref = context.register(look)
    const name = page.node.newXObject('RaM', ref).asString()
    code.push(`q ${[sx, 0, 0, sy, left - x0 * sx, bottom - y0 * sy].map((v) => Math.round(v * 1e5) / 1e5).join(' ')} cm ${name} Do Q`)
  }
  if (code.length) contentsOf(page, true).push(context.register(context.flateStream(code.join('\n'))))
  keepAnnotations(page, (a) => !done.has(a.dict) && !(a.type === 'Popup' && done.size))
  return done.size
}

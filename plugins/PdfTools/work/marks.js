// Tools for reading and working through a PDF: highlights and notes, and taking out what others must not see.

import { foundIn, linesOn, patternsFor } from '../read/letters.js'
import { addAnnotation, annotationsOf, dictIn, keepAnnotations, matrixOf, moved, N, numbersIn, rectOf, S, textIn, viewOf } from './doc.js'
import { bake } from './bake.js'
import { colorOf, n } from './pen.js'
import { readOutline, writeOutline } from './outline.js'
import { asPicture } from './raster.js'

const KINDS = { highlight: 'Highlight', underline: 'Underline', strike: 'StrikeOut', squiggle: 'Squiggly' }

/** A mark over words that any reader shows, and can take off again. `boxes` are the parts of lines it is on. */
export function mark(page, boxes, { kind, color, text = '', by = '' }) {
  const { context } = page.doc
  const view = viewOf(page)
  const m = matrixOf(view)
  const up = (y) => view.height - y
  const quads = boxes.flatMap((b) => [[b.x0, up(b.y0)], [b.x1, up(b.y0)], [b.x0, up(b.y1)], [b.x1, up(b.y1)]].flatMap(([x, y]) => moved(m, x, y)))
  const all = { x0: Math.min(...boxes.map((b) => b.x0)) - 1, y0: Math.min(...boxes.map((b) => b.y0)) - 1, x1: Math.max(...boxes.map((b) => b.x1)) + 1, y1: Math.max(...boxes.map((b) => b.y1)) + 2 }
  const rect = rectOf(page, all)
  const paint = colorOf(color).map(n).join(' ')
  const lines = boxes.map((b) => {
    const [w, h] = [b.x1 - b.x0, b.y1 - b.y0]
    if (kind === 'highlight') return `${n(b.x0)} ${n(up(b.y1))} ${n(w)} ${n(h)} re f`
    const y = kind === 'strike' ? up(b.y1) + h * 0.42 : up(b.y1) + h * 0.08
    if (kind !== 'squiggle') return `${n(b.x0)} ${n(y)} m ${n(b.x1)} ${n(y)} l S`
    const step = Math.max(1.5, h * 0.12)
    let path = `${n(b.x0)} ${n(y)} m`
    for (let x = b.x0 + step, i = 1; x <= b.x1; x += step, i++) path += ` ${n(x)} ${n(y + (i % 2 ? step * 0.9 : 0))} l`
    return `${path} S`
  })
  const wide = Math.max(0.7, (boxes[0].y1 - boxes[0].y0) * 0.065)
  const look = context.register(
    context.flateStream(`q ${m.map(n).join(' ')} cm /G gs ${paint} rg ${paint} RG ${n(wide)} w\n${lines.join('\n')}\nQ`, {
      Type: 'XObject',
      Subtype: 'Form',
      BBox: rect,
      Resources: { ExtGState: { G: kind === 'highlight' ? { Type: 'ExtGState', BM: 'Multiply', ca: 1 } : { Type: 'ExtGState', ca: 1 } } },
      Group: { S: 'Transparency' },
    }),
  )
  return addAnnotation(page, { Subtype: KINDS[kind], Rect: rect, QuadPoints: quads, C: colorOf(color), CA: 1, M: S(dateOf()), Contents: S(text), ...(by && { T: S(by) }), AP: { N: look } })
}
export const dateOf = (d = new Date()) => `D:${d.toISOString().replace(/[-:T]/g, '').slice(0, 14)}Z`

const markup = (kind) => ({ doc, items, params }) => {
  if (!items.length) throw new Error('Draw over the words on the page first')
  for (const i of items) if (i.boxes.length) mark(doc.getPage(i.page), i.boxes, { kind, color: i.color ?? params.color, text: i.text })
}

const isMark = (a) => !['Link', 'Widget', 'Popup'].includes(a.type)
const crosses = (a, b) => a.x0 < b.x1 && a.x1 > b.x0 && a.y0 < b.y1 && a.y1 > b.y0

/** Take the boxes out of the pages for good: { page number: boxes }. */
async function black(ctx, by, { color, label }) {
  const { doc, progress } = ctx
  let i = 0
  for (const [p, boxes] of by) {
    const far = (w) => !boxes.some((b) => crosses({ x0: w.x0 + 0.5, x1: w.x1 - 0.5, y0: w.y0 + (w.y1 - w.y0) * 0.25, y1: w.y1 - (w.y1 - w.y0) * 0.25 }, b))
    await asPicture(ctx, p, {
      dpi: 220,
      isLeft: far,
      change(canvas) {
        const c = canvas.getContext('2d')
        const scale = canvas.width / viewOf(doc.getPage(p)).width
        for (const b of boxes) {
          const [x, y, w, h] = [b.x0, b.y0, b.x1 - b.x0, b.y1 - b.y0].map((v) => v * scale)
          c.fillStyle = color
          c.fillRect(x - 2, y - 2, w + 4, h + 4)
          if (!label) continue
          c.fillStyle = color === '#ffffff' ? '#000000' : '#ffffff'
          c.font = `${Math.min(h * 0.6, (w * 1.5) / label.length)}px sans-serif`
          c.textAlign = 'center'
          c.textBaseline = 'middle'
          c.fillText(label, x + w / 2, y + h / 2, w)
        }
      },
    })
    progress(++i / by.size)
  }
}

export const TOOLS = {
  highlight: markup('highlight'),
  underline: markup('underline'),
  strike: markup('strike'),
  squiggle: markup('squiggle'),
  async markWords(ctx) {
    const { doc, pdf, pages, params, progress } = ctx
    const patterns = patternsFor({ words: params.find, whole: params.whole, exact: params.exact })
    if (!patterns.length) throw new Error('Write what to look for')
    let count = 0
    for (const [i, p] of pages.entries()) {
      for (const f of foundIn(await linesOn(pdf, p + 1), patterns)) {
        mark(doc.getPage(p), [f], { kind: params.kind, color: params.color, text: f.text })
        count++
      }
      progress((i + 1) / pages.length)
    }
    return count ? { note: `Marked in ${count} ${count === 1 ? 'place' : 'places'}` } : { note: 'These words are not in the PDF', same: true }
  },
  note({ doc, items }) {
    if (!items.length) throw new Error('Press the place on the page the note is for')
    for (const i of items) {
      if (!i.text?.trim()) throw new Error('One of the notes is empty')
      const page = doc.getPage(i.page)
      const { context } = doc
      const rect = rectOf(page, { x0: i.x0, y0: i.y0, x1: i.x0 + 20, y1: i.y0 + 20 })
      const paint = colorOf(i.color).map(n).join(' ')
      const look = context.register(context.flateStream(`${paint} rg 0.25 0.25 0.25 RG 0.8 w 1 1 18 18 re B 5 13.5 m 15 13.5 l 5 10 m 15 10 l 5 6.5 m 11 6.5 l S`, { Type: 'XObject', Subtype: 'Form', BBox: [0, 0, 20, 20] }))
      addAnnotation(page, { Subtype: 'Text', Rect: rect, Contents: S(i.text), C: colorOf(i.color), Name: 'Note', Open: false, F: 28, M: S(dateOf()), AP: { N: look } })
    }
  },
  removeMarks({ doc, pages, params }) {
    let count = 0
    for (const p of pages)
      count += keepAnnotations(doc.getPage(p), (a) => {
        if (a.type === 'Link') return !params.links
        if (a.type === 'Widget') return true
        return !params.marks
      })
    return count ? { note: `${count} taken off` } : { note: 'There is nothing like this on these pages', same: true }
  },
  bakeMarks({ doc, pages }) {
    let count = 0
    for (const p of pages) count += bake(doc.getPage(p), isMark)
    return count ? { note: `${count} are part of the page now` } : { note: 'There are no marks on these pages', same: true }
  },
  async marksList({ doc, pdf, pages, name, progress }) {
    const out = [`# Notes in ${name}`, '']
    let count = 0
    for (const [i, p] of pages.entries()) {
      const page = doc.getPage(p)
      const found = annotationsOf(page).filter(isMark)
      if (!found.length) continue
      const lines = await linesOn(pdf, p + 1)
      out.push(`## Page ${p + 1}`, '')
      const back = matrixOf(viewOf(page))
      for (const { dict, type } of found) {
        const note = textIn(dict, 'Contents').trim()
        const quads = numbersIn(dict, 'QuadPoints')
        const said = quads ? wordsUnder(lines, quads, back, viewOf(page).height) : ''
        if (!note && !said) continue
        count++
        const by = textIn(dict, 'T')
        out.push(said ? `- ${type === 'StrikeOut' ? `~~${said}~~` : `“${said}”`}${note && note !== said ? `\n  ${note.replace(/\s*\n\s*/g, '\n  ')}` : ''}${by ? ` (${by})` : ''}` : `- ${note}${by ? ` (${by})` : ''}`)
      }
      out.push('')
      progress((i + 1) / pages.length)
    }
    if (!count) throw new Error('There are no highlights or notes in this PDF')
    return { files: [{ name: `${name} - notes.md`, text: out.join('\n') }] }
  },
  async redact(ctx) {
    const { items, params } = ctx
    if (!items.length) throw new Error('Draw a box over what has to go')
    const by = new Map()
    for (const i of items) by.set(i.page, [...(by.get(i.page) ?? []), ...(i.boxes ?? [i])])
    await black(ctx, by, params)
    return { note: `Taken out of ${by.size} ${by.size === 1 ? 'page' : 'pages'} for good` }
  },
  async redactWords(ctx) {
    const { doc, pdf, pages, params, progress } = ctx
    const patterns = patternsFor({ words: params.find, kinds: params.kinds, whole: params.whole })
    if (!patterns.length) throw new Error('Write the words, or pick a kind of thing to look for')
    const by = new Map()
    let count = 0
    for (const [i, p] of pages.entries()) {
      const found = foundIn(await linesOn(pdf, p + 1), patterns)
      if (found.length) by.set(p, found)
      count += found.length
      progress(((i + 1) / pages.length) * 0.4)
    }
    if (!count) return { note: 'Nothing like this is in the PDF', same: true }
    await black({ ...ctx, progress: (v) => progress(0.4 + v * 0.6) }, by, params)
    // What is taken out of the pages should not be left in what describes them.
    const clean = (text) => patterns.reduce((t, r) => t.replace(r, '…'), String(text ?? ''))
    const entries = readOutline(doc)
    if (entries.length) writeOutline(doc, entries.map((e) => ({ ...e, title: clean(e.title) })))
    if (doc.getTitle()) doc.setTitle(clean(doc.getTitle()))
    return { note: `${count} taken out for good` }
  },
}

function wordsUnder(lines, quads, m, high) {
  const inverse = (x, y) => {
    const by = m[0] * m[3] - m[1] * m[2]
    return [(m[3] * (x - m[4]) - m[2] * (y - m[5])) / by, (m[0] * (y - m[5]) - m[1] * (x - m[4])) / by]
  }
  const out = []
  for (let i = 0; i + 7 < quads.length; i += 8) {
    const points = [0, 2, 4, 6].map((k) => inverse(quads[i + k], quads[i + k + 1]))
    const box = { x0: Math.min(...points.map((p) => p[0])), x1: Math.max(...points.map((p) => p[0])), y0: high - Math.max(...points.map((p) => p[1])), y1: high - Math.min(...points.map((p) => p[1])) }
    for (const l of lines) {
      const middle = (l.y0 + l.y1) / 2
      if (middle < box.y0 || middle > box.y1) continue
      out.push(...l.words.filter((w) => (w.x0 + w.x1) / 2 > box.x0 && (w.x0 + w.x1) / 2 < box.x1).map((w) => w.text))
    }
  }
  return out.join(' ')
}

// Draws on a page of a PDF: words, lines, shapes and pictures. Places are in points from the bottom left corner of the page
// as it is seen, however it is turned in the file.

import { canvasOf, bytesOf } from '../read/canvas.js'
import { arrayIn, dictIn, matrixOf, N, viewOf } from './doc.js'
import { faceOf, fontIn } from './font.js'

export const n = (v) => String(Math.round(v * 1000) / 1000)
/** '#ff8800' as the three numbers a PDF has for it. */
export const colorOf = (hex) => {
  const v = parseInt(String(hex ?? '#000000').replace('#', '').slice(0, 6), 16) || 0
  return [(v >> 16) & 255, (v >> 8) & 255, v & 255].map((c) => c / 255)
}
const paint = (hex, name) => `${colorOf(hex).map(n).join(' ')} ${name}`

export class Pen {
  /** `under`: behind what is on the page. `form`: not on a page but in a picture of its own, { width, height }. */
  constructor(doc, page, { under = false, form = null } = {}) {
    Object.assign(this, { doc, page, under, form, ops: [] })
    const { width, height } = form ?? viewOf(page)
    this.width = width
    this.height = height
    this.resources = form ? doc.context.obj({}) : null
    this.count = 0
  }

  #name(kind, ref) {
    if (this.page) return (kind === 'Font' ? this.page.node.newFontDictionary('RaF', ref) : kind === 'XObject' ? this.page.node.newXObject('RaX', ref) : this.page.node.newExtGState('RaG', ref)).asString()
    if (!this.resources.has(N(kind))) this.resources.set(N(kind), this.doc.context.obj({}))
    const name = N(`Ra${++this.count}`)
    dictIn(this.resources, kind).set(name, ref)
    return name.asString()
  }
  #fonts = new Map()
  #states = new Map()

  /** How see-through what follows is, and how it goes together with what is under it. Ends with `end`. */
  begin({ alpha = 1, blend } = {}) {
    this.ops.push('q')
    if (alpha >= 1 && !blend) return this
    const key = `${alpha} ${blend}`
    if (!this.#states.has(key)) this.#states.set(key, this.#name('ExtGState', this.doc.context.register(this.doc.context.obj({ Type: 'ExtGState', ca: alpha, CA: alpha, ...(blend && { BM: blend }) }))))
    this.ops.push(`${this.#states.get(key)} gs`)
    return this
  }
  end() {
    this.ops.push('Q')
    return this
  }
  matrix(...m) {
    this.ops.push(`${m.map((v) => String(Math.round(v * 1e6) / 1e6)).join(' ')} cm`)
    return this
  }
  /** Turned to the left around a point. */
  turned(angle, x, y) {
    const [cos, sin] = [Math.cos((angle * Math.PI) / 180), Math.sin((angle * Math.PI) / 180)]
    return this.matrix(cos, sin, -sin, cos, x, y)
  }

  /** `fill` and `line` are colours, `wide` how thick the line is. `path` is in the PDF's own signs. */
  shape(path, { fill, line, wide = 1, alpha = 1, blend, dash, round = false } = {}) {
    this.begin({ alpha, blend })
    if (fill) this.ops.push(paint(fill, 'rg'))
    if (line) this.ops.push(paint(line, 'RG'), `${n(wide)} w`, ...(round ? ['1 J 1 j'] : []), ...(dash ? [`[${dash.map(n).join(' ')}] 0 d`] : []))
    this.ops.push(path, fill && line ? 'B' : fill ? 'f' : line ? 'S' : 'n')
    return this.end()
  }
  rect = (x, y, w, h, how) => this.shape(`${n(x)} ${n(y)} ${n(w)} ${n(h)} re`, how)
  line = (x0, y0, x1, y1, how) => this.shape(`${n(x0)} ${n(y0)} m ${n(x1)} ${n(y1)} l`, how)
  ellipse(x, y, w, h, how) {
    const [cx, cy, rx, ry] = [x + w / 2, y + h / 2, w / 2, h / 2]
    const [kx, ky] = [rx * 0.5523, ry * 0.5523]
    const c = (...v) => `${v.map(n).join(' ')} c`
    const path = [`${n(cx + rx)} ${n(cy)} m`, c(cx + rx, cy + ky, cx + kx, cy + ry, cx, cy + ry), c(cx - kx, cy + ry, cx - rx, cy + ky, cx - rx, cy), c(cx - rx, cy - ky, cx - kx, cy - ry, cx, cy - ry), c(cx + kx, cy - ry, cx + rx, cy - ky, cx + rx, cy), 'h']
    return this.shape(path.join(' '), how)
  }
  /** What a hand has drawn: soft curves through the points. */
  stroke(points, how) {
    if (points.length === 1) points = [points[0], [points[0][0] + 0.1, points[0][1]]]
    let path = `${n(points[0][0])} ${n(points[0][1])} m`
    for (let i = 1; i < points.length - 1; i++) {
      const [a, b] = [points[i - 1], points[i]]
      const from = i === 1 ? a : [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2]
      const to = [(b[0] + points[i + 1][0]) / 2, (b[1] + points[i + 1][1]) / 2]
      const c = [from, to].map((p) => [p[0] + ((b[0] - p[0]) * 2) / 3, p[1] + ((b[1] - p[1]) * 2) / 3])
      path += ` ${[...c[0], ...c[1], ...to].map(n).join(' ')} c`
    }
    path += ` ${points.at(-1).map(n).join(' ')} l`
    return this.shape(path, { round: true, ...how })
  }

  /** One line of words from its start on the baseline. `hidden`: there to be found, not to be seen. `wide`: made to fit. */
  async text(text, x, y, { font = 'sans', size = 12, color = '#000000', alpha = 1, blend, align = 'left', angle = 0, hidden = false, wide, bold = false, italic = false } = {}) {
    text = String(text).replace(/[\t\u00a0]/g, ' ').replace(/[\u0000-\u001f]/g, '')
    if (!text.trim()) return this
    const { name: face, slant, heavy } = faceOf(font, bold, italic)
    const type = await fontIn(this.doc, face)
    if (!type.has(text) && !hidden) return this.#drawnText(text, x, y, { size, color, alpha, blend, align, angle })
    const own = type.width(text, size)
    const start = align === 'center' ? -(wide ?? own) / 2 : align === 'right' ? -(wide ?? own) : 0
    if (!this.#fonts.has(face)) this.#fonts.set(face, this.#name('Font', type.ref))
    this.begin({ alpha, blend })
    if (angle) this.turned(angle, x, y)
    this.ops.push(
      `BT ${paint(color, 'rg')} ${this.#fonts.get(face)} ${n(size)} Tf`,
      hidden ? '3 Tr' : '',
      wide && own ? `${n((wide / own) * 100)} Tz` : '',
      heavy && !hidden ? `${paint(color, 'RG')} ${n(size * 0.03)} w 2 Tr` : '',
      `1 0 ${slant ? 0.21 : 0} 1 ${n(angle ? start : x + start)} ${n(angle ? 0 : y)} Tm ${type.encode(text)} Tj ET`,
    )
    return this.end()
  }
  /** Letters that the fonts here do not have, such as Chinese ones: a sharp picture, drawn with the system's. */
  async #drawnText(text, x, y, { size, color, alpha, blend, align, angle }) {
    const by = Math.max(4, 48 / size)
    const css = `${size * by}px sans-serif`
    const measure = canvasOf(1, 1).getContext('2d')
    measure.font = css
    const wide = measure.measureText(text).width / by
    const canvas = canvasOf(Math.ceil(wide * by) + 2, Math.ceil(size * 1.5 * by))
    const context = canvas.getContext('2d')
    Object.assign(context, { font: css, fillStyle: color })
    context.fillText(text, 0, size * 1.1 * by)
    const image = await this.doc.embedPng(await bytesOf(canvas, 'image/png'))
    this.begin({ alpha, blend }).turned(angle, x, y)
    this.image(image.ref, align === 'center' ? -wide / 2 : align === 'right' ? -wide : 0, -size * 0.4, canvas.width / by, size * 1.5)
    return this.end()
  }

  /** A picture, or anything else that is one unit wide and high. */
  image(ref, x, y, w, h, { alpha = 1, blend, angle = 0 } = {}) {
    this.begin({ alpha, blend })
    if (angle) this.turned(angle, x + w / 2, y + h / 2).matrix(w, 0, 0, h, -w / 2, -h / 2)
    else this.matrix(w, 0, 0, h, x, y)
    this.ops.push(`${this.#name('XObject', ref)} Do`)
    return this.end()
  }
  /** A whole page as doc.embedPages gives it, `by` times its size, from its bottom left corner. */
  sheet(embedded, x, y, by, { alpha = 1, blend, angle = 0 } = {}) {
    this.begin({ alpha, blend }).turned(angle, x, y).matrix(by, 0, 0, by, 0, 0)
    this.ops.push(`${this.#name('XObject', embedded.ref)} Do`)
    return this.end()
  }

  /** Put it on the page. */
  done() {
    if (!this.ops.length) return this
    const { context } = this.doc
    const { node } = this.page
    const code = this.ops.filter(Boolean).join('\n')
    const ref = context.register(context.flateStream(`q\n${matrixOf(viewOf(this.page)).map(n).join(' ')} cm\n${code}\nQ\n`))
    contentsOf(this.page, true)
    const list = arrayIn(node, 'Contents')
    if (this.under) list.insert(0, ref)
    else list.push(ref)
    this.ops = []
    return this
  }
  /** Make it a picture of its own instead, for a mark or a field to be seen by. */
  asForm(more = {}) {
    const { context } = this.doc
    return context.register(context.flateStream(this.ops.filter(Boolean).join('\n'), { Type: 'XObject', Subtype: 'Form', BBox: [0, 0, this.width, this.height], Resources: this.resources, ...more }))
  }
}

/** Have what is on a page as a list. `closed`: so that nothing it sets is left for what comes after it. */
const closed = new WeakSet()
export function contentsOf(page, isClosed) {
  const { node, doc } = page
  node.normalize()
  const { context } = doc
  let list = arrayIn(node, 'Contents')
  if (!list) node.set(N('Contents'), (list = context.obj([])))
  // The same list may be another page's.
  if (!closed.has(node)) node.set(N('Contents'), (list = context.obj(list.asArray())))
  if (isClosed && !closed.has(node)) {
    closed.add(node)
    if (list.size()) {
      list.insert(0, context.register(context.stream('q\n')))
      list.push(context.register(context.stream('\nQ\n')))
    }
  }
  return list
}

/** Words broken into lines no wider than `wide`. */
export function linesFor(type, text, size, wide) {
  const out = []
  for (const part of String(text).split('\n')) {
    let line = ''
    for (let word of part.split(/(?<=\s)/)) {
      if (line && type.width((line + word).trimEnd(), size) > wide) {
        out.push(line.trimEnd())
        line = ''
      }
      while (type.width(word.trimEnd(), size) > wide && word.length > 1) {
        let fits = word.length - 1
        while (fits > 1 && type.width(word.slice(0, fits), size) > wide) fits--
        out.push(word.slice(0, fits))
        word = word.slice(fits)
      }
      line += word
    }
    out.push(line.trimEnd())
  }
  return out
}

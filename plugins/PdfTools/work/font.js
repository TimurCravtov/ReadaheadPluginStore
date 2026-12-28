// The fonts that words are written with, put into a PDF: only the letters that are used, and in a way that they can be
// found and copied. The fonts of every PDF reader (Helvetica and so on) have no Cyrillic, and not all of Latin.

import { PDFNumber, PDFString } from '../lib/pdf-lib.js'
import { partsIn } from '../read/bytes.js'

const FONTS = {
  sans: () => import('../fonts/sans.js'),
  bold: () => import('../fonts/bold.js'),
  'sans-italic': () => import('../fonts/sans-italic.js'),
  'bold-italic': () => import('../fonts/bold-italic.js'),
  serif: () => import('../fonts/serif.js'),
  'serif-bold': () => import('../fonts/serif-bold.js'),
  'serif-italic': () => import('../fonts/serif-italic.js'),
  'serif-bold-italic': () => import('../fonts/serif-bold-italic.js'),
  mono: () => import('../fonts/mono.js'),
  hand: () => import('../fonts/hand.js'),
  script: () => import('../fonts/script.js'),
}
/** The font for words that are bold or italic. The others have none of their own: `slant` and `heavy` say to make it. */
export function faceOf(font = 'sans', bold = false, italic = false) {
  if (font === 'sans' || font === 'bold') return { name: `${bold || font === 'bold' ? 'bold' : 'sans'}${italic ? '-italic' : ''}` }
  if (font === 'serif') return { name: `serif${bold ? '-bold' : ''}${italic ? '-italic' : ''}` }
  return { name: font, slant: italic, heavy: bold }
}
const loaded = new Map()
/** The file of a font, for the page to show words with it as they will be. */
export async function fontBytes(name) {
  if (!loaded.has(name)) loaded.set(name, partsIn(await (FONTS[name] ?? FONTS.sans)())[0])
  return loaded.get(name)
}

/** What is needed of a TrueType file: its tables, which letter is which shape, and how wide each is. */
class TrueType {
  constructor(bytes) {
    this.bytes = bytes
    this.view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength)
    this.tables = new Map()
    const { view } = this
    for (let i = 0, at = 12; i < view.getUint16(4); i++, at += 16) this.tables.set(String.fromCharCode(...bytes.subarray(at, at + 4)), { at: view.getUint32(at + 8), size: view.getUint32(at + 12) })
    const at = (name) => this.tables.get(name).at
    this.unit = view.getUint16(at('head') + 18)
    this.isLong = view.getInt16(at('head') + 50) === 1
    this.box = [36, 38, 40, 42].map((o) => (view.getInt16(at('head') + o) * 1000) / this.unit)
    this.ascent = (view.getInt16(at('hhea') + 4) * 1000) / this.unit
    this.descent = (view.getInt16(at('hhea') + 6) * 1000) / this.unit
    this.wide = view.getUint16(at('hhea') + 34)
    this.count = view.getUint16(at('maxp') + 4)
    this.shapes = this.#characters(at('cmap'))
  }
  #characters(at) {
    const { view } = this
    const found = new Map()
    for (let i = 0; i < view.getUint16(at + 2); i++) {
      const table = at + view.getUint32(at + 8 + i * 8)
      if (view.getUint16(table) !== 4) continue
      const twice = view.getUint16(table + 6)
      for (let s = 0; s < twice; s += 2) {
        const end = view.getUint16(table + 14 + s)
        const start = view.getUint16(table + 16 + twice + s)
        const delta = view.getUint16(table + 16 + twice * 2 + s)
        const offsetAt = table + 16 + twice * 3 + s
        const offset = view.getUint16(offsetAt)
        for (let c = start; c <= end && c < 0xffff; c++) {
          const shape = offset ? view.getUint16(offsetAt + offset + (c - start) * 2) : c
          if (shape || !offset) found.set(c, (shape + delta) & 0xffff)
        }
      }
    }
    return found
  }
  width(shape) {
    return (this.view.getUint16(this.tables.get('hmtx').at + Math.min(shape, this.wide - 1) * 4) * 1000) / this.unit
  }
  #place(shape) {
    const at = this.tables.get('loca').at
    const of = (n) => (this.isLong ? this.view.getUint32(at + n * 4) : this.view.getUint16(at + n * 2) * 2)
    return [of(shape), of(shape + 1)]
  }
  /** The file with only these shapes in it. All keep their numbers, and the others are empty. */
  subset(shapes) {
    const glyf = this.tables.get('glyf').at
    const wanted = new Set([0, ...shapes])
    for (const shape of wanted) {
      const [from, to] = this.#place(shape)
      if (to - from < 10 || this.view.getInt16(glyf + from) >= 0) continue
      // Made of others, such as é of e and its accent.
      for (let at = glyf + from + 10, flags = 32; flags & 32; ) {
        flags = this.view.getUint16(at)
        wanted.add(this.view.getUint16(at + 2))
        at += 4 + (flags & 1 ? 4 : 2) + (flags & 8 ? 2 : flags & 64 ? 4 : flags & 128 ? 8 : 0)
      }
    }
    const pieces = []
    const loca = new DataView(new ArrayBuffer((this.count + 1) * 4))
    let size = 0
    for (let i = 0; i < this.count; i++) {
      loca.setUint32(i * 4, size)
      if (!wanted.has(i)) continue
      const [from, to] = this.#place(i)
      pieces.push([size, this.bytes.subarray(glyf + from, glyf + to)])
      size += (to - from + 3) & ~3
    }
    loca.setUint32(this.count * 4, size)
    const shapesTable = new Uint8Array(size)
    for (const [at, piece] of pieces) shapesTable.set(piece, at)
    const take = (name) => this.bytes.slice(this.tables.get(name).at, this.tables.get(name).at + this.tables.get(name).size)
    const head = take('head')
    new DataView(head.buffer).setInt16(50, 1)
    return fileOf({ head, hhea: take('hhea'), maxp: take('maxp'), hmtx: take('hmtx'), loca: new Uint8Array(loca.buffer), glyf: shapesTable })
  }
}

function fileOf(tables) {
  const names = Object.keys(tables).sort()
  const start = 12 + names.length * 16
  const out = new Uint8Array(names.reduce((sum, n) => sum + ((tables[n].length + 3) & ~3), start))
  const view = new DataView(out.buffer)
  view.setUint32(0, 0x00010000)
  view.setUint16(4, names.length)
  const power = 2 ** Math.floor(Math.log2(names.length))
  view.setUint16(6, power * 16)
  view.setUint16(8, Math.log2(power))
  view.setUint16(10, (names.length - power) * 16)
  let at = start
  names.forEach((name, i) => {
    out.set(tables[name], at)
    let sum = 0
    for (let k = at; k < at + tables[name].length; k += 4) sum = (sum + view.getUint32(k)) >>> 0
    const entry = 12 + i * 16
    for (let k = 0; k < 4; k++) out[entry + k] = name.charCodeAt(k)
    view.setUint32(entry + 4, sum)
    view.setUint32(entry + 8, at)
    view.setUint32(entry + 12, tables[name].length)
    at += (tables[name].length + 3) & ~3
  })
  return out
}

const hex4 = (n) => n.toString(16).toUpperCase().padStart(4, '0')
const NAMES = { sans: 'PTSans-Regular', bold: 'PTSans-Bold', 'sans-italic': 'PTSans-Italic', 'bold-italic': 'PTSans-BoldItalic', serif: 'PTSerif-Regular', 'serif-bold': 'PTSerif-Bold', 'serif-italic': 'PTSerif-Italic', 'serif-bold-italic': 'PTSerif-BoldItalic', mono: 'PTMono-Regular', hand: 'Caveat-Medium', script: 'MarckScript-Regular' }

/** One font in one PDF. Its letters are put in when the PDF is saved, when it is known which are used. */
class FontIn {
  constructor(doc, name, type) {
    Object.assign(this, { doc, name, type, ref: doc.context.nextRef(), used: new Map() })
  }
  /** Whether it has every letter of `text`. */
  has = (text) => [...text].every((c) => this.type.shapes.has(c.codePointAt(0)))
  width = (text, size) => [...text].reduce((sum, c) => sum + this.type.width(this.type.shapes.get(c.codePointAt(0)) ?? 0), 0) * (size / 1000)
  encode(text) {
    let out = ''
    for (const c of text) {
      const shape = this.type.shapes.get(c.codePointAt(0)) ?? 0
      if (shape) this.used.set(shape, c)
      out += hex4(shape)
    }
    return `<${out}>`
  }
  embed() {
    const { context } = this.doc
    const { type, used } = this
    const name = `RDAHED+${NAMES[this.name]}`
    const shapes = [...used.keys()].sort((a, b) => a - b)
    const file = type.subset(shapes)
    const lines = shapes.map((s) => `<${hex4(s)}> <${[...used.get(s)].map((c) => hex4(c.charCodeAt(0))).join('')}>`)
    const groups = Array.from({ length: Math.ceil(lines.length / 100) }, (_, i) => lines.slice(i * 100, i * 100 + 100))
    const table = `/CIDInit /ProcSet findresource begin 12 dict begin begincmap
/CIDSystemInfo << /Registry (Adobe) /Ordering (UCS) /Supplement 0 >> def
/CMapName /Adobe-Identity-UCS def /CMapType 2 def
1 begincodespacerange <0000> <FFFF> endcodespacerange
${groups.map((g) => `${g.length} beginbfchar\n${g.join('\n')}\nendbfchar`).join('\n')}
endcmap CMapName currentdict /CMap defineresource pop end end`
    const descriptor = context.register(
      context.obj({ Type: 'FontDescriptor', FontName: name, Flags: this.name.startsWith('serif') ? 6 : 4, FontBBox: type.box, ItalicAngle: this.name.endsWith('italic') ? -12 : 0, Ascent: type.ascent, Descent: type.descent, CapHeight: type.ascent * 0.7, StemV: 80, FontFile2: context.register(context.flateStream(file, { Length1: file.length })) }),
    )
    const widths = context.obj(shapes.flatMap((s) => [PDFNumber.of(s), context.obj([Math.round(type.width(s))])]))
    const kind = { Registry: PDFString.of('Adobe'), Ordering: PDFString.of('Identity'), Supplement: 0 }
    const inner = context.obj({ Type: 'Font', Subtype: 'CIDFontType2', BaseFont: name, CIDSystemInfo: kind, CIDToGIDMap: 'Identity', DW: 500, W: widths, FontDescriptor: descriptor })
    context.assign(this.ref, context.obj({ Type: 'Font', Subtype: 'Type0', BaseFont: name, Encoding: 'Identity-H', DescendantFonts: [context.register(inner)], ToUnicode: context.register(context.flateStream(table)) }))
  }
}

/** The fonts used in each PDF, by name. */
const inDoc = new WeakMap()
export async function fontIn(doc, name = 'sans') {
  if (!FONTS[name]) name = 'sans'
  if (!inDoc.has(doc)) inDoc.set(doc, new Map())
  const fonts = inDoc.get(doc)
  if (!fonts.has(name)) {
    const type = new TrueType(await fontBytes(name))
    if (!fonts.has(name)) fonts.set(name, new FontIn(doc, name, type))
  }
  return fonts.get(name)
}
export async function embedFonts(doc) {
  for (const font of inDoc.get(doc)?.values() ?? []) font.embed()
}

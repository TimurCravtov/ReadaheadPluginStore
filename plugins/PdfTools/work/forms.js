// Tools for signing, and for forms: filling them in, making fields, and taking out what was written.

import { PDFButton, PDFCheckBox, PDFDropdown, PDFHexString, PDFOptionList, PDFRadioGroup, PDFSignature, PDFTextField } from '../lib/pdf-lib.js'
import { onItems, spot } from './add.js'
import { annotationsOf, arrayIn, dictIn, N, numbersIn, rectOf, textIn, viewOf } from './doc.js'
import { fontIn } from './font.js'
import { bake } from './bake.js'
import { colorOf, linesFor, n, Pen } from './pen.js'
import { pictureIn } from './pictures.js'

const mm = (v) => (v * 72) / 25.4

/** The fields of the form: [{ name, label, kind, value, options, page, many }]. */
export function fieldsOf(doc) {
  if (!dictIn(doc.catalog, 'AcroForm')) return []
  const where = new Map()
  doc.getPages().forEach((page, i) => annotationsOf(page).forEach((a) => a.type === 'Widget' && where.set(a.dict, i)))
  return doc
    .getForm()
    .getFields()
    .filter((f) => !(f instanceof PDFButton) && !(f instanceof PDFSignature))
    .map((f) => {
      const widget = f.acroField.getWidgets()[0]
      const read = (what, otherwise) => {
        try {
          return what() ?? otherwise
        } catch {
          return otherwise
        }
      }
      const about = { name: f.getName(), label: textIn(f.acroField.dict, 'TU') || f.getName().split('.').at(-1).replace(/[_-]+/g, ' ').replace(/\[\d+\]$/, ''), page: where.get(widget?.dict) ?? 0, locked: f.isReadOnly() }
      if (f instanceof PDFTextField) return { ...about, kind: 'text', value: read(() => f.getText(), ''), many: f.isMultiline(), most: f.getMaxLength() }
      if (f instanceof PDFCheckBox) return { ...about, kind: 'check', value: f.isChecked() }
      if (f instanceof PDFRadioGroup) return { ...about, kind: 'choice', value: read(() => f.getSelected(), ''), options: f.getOptions() }
      if (f instanceof PDFDropdown || f instanceof PDFOptionList) return { ...about, kind: 'choice', value: read(() => f.getSelected()[0], ''), options: f.getOptions() }
      return null
    })
    .filter(Boolean)
}

/** Write in a field, in a font that has the letters for it. */
async function writeIn(doc, field, text) {
  field.acroField.dict.set(N('V'), PDFHexString.fromText(text))
  const isMany = field instanceof PDFTextField && field.isMultiline()
  const type = await fontIn(doc, 'sans')
  for (const widget of field.acroField.getWidgets()) {
    const { width, height } = widget.getRectangle()
    const turn = dictIn(widget.dict, 'MK')?.lookup(N('R'))?.asNumber?.() ?? 0
    const [w, h] = turn % 180 ? [height, width] : [width, height]
    const said = /([\d.]+)\s+Tf/.exec(textIn(widget.dict, 'DA') || textIn(field.acroField.dict, 'DA'))
    let size = Number(said?.[1]) || (isMany ? 11 : Math.min(12, h * 0.68))
    if (!isMany) while (size > 4 && type.width(text, size) > w - 4) size -= 0.25
    const pen = new Pen(doc, null, { form: { width: w, height: h } })
    const look = dictIn(widget.dict, 'MK')
    const [fill, line] = [numbersIn(look, 'BG'), numbersIn(look, 'BC')]
    const hex = (c) => `#${(c.length === 1 ? [c[0], c[0], c[0]] : c.slice(0, 3)).map((v) => Math.round(v * 255).toString(16).padStart(2, '0')).join('')}`
    if (fill?.length) pen.rect(0, 0, w, h, { fill: hex(fill) })
    if (line?.length) pen.rect(0.5, 0.5, w - 1, h - 1, { line: hex(line), wide: 1 })
    pen.ops.push(`/Tx BMC q 1 1 ${n(w - 2)} ${n(h - 2)} re W n`)
    const lines = isMany ? linesFor(type, text, size, w - 6) : [text]
    for (const [i, l] of lines.entries()) await pen.text(l, 2.5, isMany ? h - size * 1.05 - i * size * 1.2 - 1 : (h - size * 0.7) / 2, { size })
    pen.ops.push('Q EMC')
    const m = { 90: [0, 1, -1, 0, width, 0], 180: [-1, 0, 0, -1, width, height], 270: [0, -1, 1, 0, 0, height] }[turn]
    widget.dict.set(N('AP'), doc.context.obj({ N: pen.asForm(m ? { Matrix: m } : {}) }))
  }
}

function dropForm(doc) {
  doc.catalog.delete(N('AcroForm'))
  doc.catalog.delete(N('NeedsRendering'))
}

export const TOOLS = {
  async sign(ctx) {
    const { doc, files, items } = ctx
    if (!items.length) throw new Error('Press the place on the page to sign at')
    const made = new Map()
    await onItems(ctx, async (pen, i) => {
      if (i.file !== undefined) {
        if (!made.has(i.file)) made.set(i.file, await pictureIn(doc, files[i.file].bytes))
        return void pen.image(made.get(i.file).ref, i.x0, pen.height - i.y1, i.x1 - i.x0, i.y1 - i.y0)
      }
      await signed(pen, i, i)
    })
    return { note: 'Signed. “Make changes final” keeps it from being moved' }
  },
  async initials(ctx) {
    const { doc, pages, files, params } = ctx
    const mark = params.signature
    if (!mark) throw new Error('Draw or write your initials first')
    const made = mark.file !== undefined ? await pictureIn(doc, files[mark.file].bytes) : null
    for (const p of pages) {
      const pen = new Pen(doc, doc.getPage(p))
      const w = mm(params.size)
      const h = w / (made ? made.width / made.height : mark.ratio)
      const [x, y] = spot(params.place, pen, w, h, mm(params.edge))
      if (made) pen.image(made.ref, x, y, w, h)
      else await signed(pen, mark, { x0: x, y0: pen.height - y - h, x1: x + w, y1: pen.height - y })
      pen.done()
    }
  },
  async fill({ doc, params }) {
    const form = doc.getForm()
    const values = params.values ?? {}
    let count = 0
    for (const f of form.getFields()) {
      const name = f.getName()
      if (!(name in values)) continue
      const v = values[name]
      count++
      if (f instanceof PDFTextField) await writeIn(doc, f, String(v))
      else if (f instanceof PDFCheckBox) v ? f.check() : f.uncheck()
      else if (f instanceof PDFRadioGroup) v ? f.select(v) : f.clear()
      else if (f instanceof PDFDropdown || f instanceof PDFOptionList) {
        if (v) f.select(v)
        else f.clear()
        await writeIn(doc, f, v)
        continue
      }
      if (!(f instanceof PDFTextField) && f.needsAppearancesUpdate()) f.defaultUpdateAppearances()
    }
    const about = dictIn(doc.catalog, 'AcroForm')
    about?.delete(N('NeedAppearances'))
    about?.delete(N('XFA'))
    if (!count) throw new Error('Nothing was filled in')
  },
  addFields({ doc, items }) {
    if (!items.length) throw new Error('Draw a box where a field is to be')
    const form = doc.getForm()
    const taken = new Set(form.getFields().map((f) => f.getName()))
    const free = (name) => {
      let out = name
      for (let i = 2; taken.has(out); i++) out = `${name} ${i}`
      taken.add(out)
      return out
    }
    for (const i of items) {
      const page = doc.getPage(i.page)
      const [x0, y0, x1, y1] = rectOf(page, i)
      const name = free((i.name || { text: 'Text', many: 'Notes', check: 'Check', list: 'Choice' }[i.field]).replace(/\./g, ' '))
      const { turn } = viewOf(page)
      const how = { x: x0, y: y0, width: x1 - x0, height: y1 - y0, borderWidth: 1, borderColor: rgbOf('#8a8f98'), backgroundColor: rgbOf('#f4f6fb'), rotate: { type: 'degrees', angle: 0 } }
      let field
      if (i.field === 'check') field = form.createCheckBox(name)
      else if (i.field === 'list') {
        field = form.createDropdown(name)
        field.setOptions(String(i.options || 'Yes, No').split(/[,\n]/).map((o) => o.trim()).filter(Boolean))
      } else {
        field = form.createTextField(name)
        if (i.field === 'many') field.enableMultiline()
      }
      field.addToPage(page, how)
      // Without a size of its own, the letters would be as high as the field.
      if (i.field !== 'check') field.setFontSize(i.field === 'many' ? 11 : Math.max(4, Math.min(12, Math.round((y1 - y0) * 0.68))))
      if (turn) for (const w of field.acroField.getWidgets()) w.getOrCreateAppearanceCharacteristics().dict.set(N('R'), doc.context.obj(turn))
    }
  },
  flattenForm({ doc }) {
    if (!fieldsOf(doc).length && !dictIn(doc.catalog, 'AcroForm')) throw new Error('There is no form in this PDF')
    for (const f of doc.getForm().getFields()) {
      try {
        if (f.needsAppearancesUpdate?.()) f.defaultUpdateAppearances?.()
      } catch {
        // It is drawn as it was.
      }
    }
    let count = 0
    for (const page of doc.getPages()) count += bake(page, (a) => a.type === 'Widget')
    dropForm(doc)
    return { note: `${count} ${count === 1 ? 'field is' : 'fields are'} part of the page now` }
  },
  async clearForm({ doc }) {
    let count = 0
    for (const f of doc.getForm().getFields()) {
      if (f instanceof PDFTextField) await writeIn(doc, f, '')
      else if (f instanceof PDFCheckBox) f.uncheck()
      else if (f instanceof PDFRadioGroup || f instanceof PDFOptionList) f.clear()
      else if (f instanceof PDFDropdown) {
        f.clear()
        await writeIn(doc, f, '')
      } else continue
      count++
    }
    if (!count) throw new Error('There is no form in this PDF')
    return { note: `${count} ${count === 1 ? 'field' : 'fields'} emptied` }
  },
  removeForm({ doc }) {
    let count = 0
    for (const page of doc.getPages()) {
      const before = annotationsOf(page)
      const left = before.filter((a) => a.type !== 'Widget')
      count += before.length - left.length
      if (left.length) page.node.set(N('Annots'), doc.context.obj(left.map((a) => a.ref)))
      else page.node.delete(N('Annots'))
    }
    dropForm(doc)
    return count ? { note: `${count} ${count === 1 ? 'field' : 'fields'} taken out` } : { note: 'There is no form in this PDF', same: true }
  },
  formData({ doc, name, params }) {
    const fields = fieldsOf(doc)
    if (!fields.length) throw new Error('There is no form in this PDF')
    const quoted = (v) => (/[",\n]/.test(v) ? `"${v.replaceAll('"', '""')}"` : v)
    if (params.as === 'json') return { files: [{ name: `${name} - form.json`, text: JSON.stringify(Object.fromEntries(fields.map((f) => [f.name, f.value])), null, 2) }] }
    return { files: [{ name: `${name} - form.csv`, text: ['Field,Value,Page', ...fields.map((f) => [f.name, f.value === true ? 'Yes' : f.value === false ? 'No' : f.value, f.page + 1].map((v) => quoted(String(v ?? ''))).join(','))].join('\n') }] }
  },
}

/** A signature that was drawn or written, in the box `at`. */
export async function signed(pen, { strokes, text, font, color, box }, at) {
  const [w, h] = [at.x1 - at.x0, at.y1 - at.y0]
  if (strokes) {
    const by = Math.min(w / box.w, h / box.h)
    for (const s of strokes) pen.stroke(s.map(([x, y]) => [at.x0 + x * by, pen.height - at.y0 - y * by]), { line: color, wide: Math.max(0.6, box.wide * by) })
    return
  }
  const type = await fontIn(pen.doc, font)
  const size = Math.min(w / Math.max(0.1, type.width(text, 1)), h / 1.25)
  await pen.text(text, at.x0, pen.height - at.y1 + h * 0.3, { font, size, color })
}
const rgbOf = (hex) => {
  const [red, green, blue] = colorOf(hex)
  return { type: 'RGB', red, green, blue }
}
export { arrayIn }

// Tools that make something else of a PDF, or a PDF of something else.

import { bytesOf } from '../read/canvas.js'
import { blocksOf } from '../read/blocks.js'
import { documentOf, flowing, levelled, prepare } from '../read/book.js'
import { linesOn } from '../read/letters.js'
import { outlineOf, readPage } from '../read/page.js'
import { textOf } from '../read/spans.js'
import { paperOf, stem } from './arrange.js'
import { annotationsOf, dictIn, newDoc, numberIn, textIn } from './doc.js'
import { placesOf } from './outline.js'
import { picturesIn } from './content.js'
import { fontIn } from './font.js'
import { linesFor, n, Pen } from './pen.js'
import { canvasOfPicture, packingOf, pictureIn } from './pictures.js'
import { zipOf } from './zip.js'

const mm = (v) => (v * 72) / 25.4
const quoted = (v) => (/[",\n]/.test(v) ? `"${v.replaceAll('"', '""')}"` : v)
export const csvOf = (rows) => rows.map((r) => r.map((c) => quoted(String(c ?? ''))).join(',')).join('\n')

/** The headings, paragraphs, lists and tables of the pages, in the order they are read. */
export async function readBlocks({ pdf, pages, progress, stopped = () => false }, { join = true } = {}) {
  const read = []
  for (const [i, p] of pages.entries()) {
    if (stopped()) return []
    read.push(prepare(await readPage(pdf, p + 1)))
    progress(((i + 1) / pages.length) * 0.9)
  }
  const doc = documentOf(read)
  const blocks = levelled(read.flatMap((p) => blocksOf(p, doc)), await outlineOf(pdf))
  return join ? flowing(blocks, doc.words) : blocks
}

const marked = (spans) => spans.map((s) => {
  const [, before, text, after] = /^(\s*)([\s\S]*?)(\s*)$/.exec(s.text)
  if (!text) return s.text
  const sign = s.bold && s.italic ? '***' : s.bold ? '**' : s.italic ? '*' : ''
  const inside = `${sign}${text}${sign}`
  return before + (s.url ? `[${inside}](${s.url})` : inside) + after
}).join('')
const cellText = (cell) => (Array.isArray(cell) ? textOf(cell) : cell?.spans ? textOf(cell.spans) : String(cell?.text ?? cell ?? '')).replace(/\s+/g, ' ').trim()

function markdownOf(blocks) {
  const out = []
  for (const b of blocks) {
    if (b.type === 'heading') out.push(`${'#'.repeat(b.level ?? 2)} ${textOf(b.spans)}`)
    else if (b.type === 'item') out.push(`${'  '.repeat(b.depth ?? 0)}${/\d/.test(b.mark ?? '') ? b.mark : '-'} ${marked(b.spans)}`)
    else if (b.type === 'quote') out.push(`> ${marked(b.spans)}`)
    else if (b.type === 'code') out.push(`\`\`\`\n${textOf(b.spans)}\n\`\`\``)
    else if (b.type === 'note') out.push(`[^${b.mark ?? ''}]: ${marked(b.spans)}`)
    else if (b.type === 'table') {
      const rows = b.rows.map((r) => r.map(cellText))
      const wide = Math.max(...rows.map((r) => r.length))
      const line = (r) => `| ${Array.from({ length: wide }, (_, i) => (r[i] ?? '').replaceAll('|', '\\|')).join(' | ')} |`
      out.push([line(rows[0]), `|${' --- |'.repeat(wide)}`, ...rows.slice(1).map(line)].join('\n'))
    } else if (b.type === 'lines') out.push(textOf(b.spans).split('\n').join('  \n'))
    else if (b.spans?.length) out.push(marked(b.spans))
  }
  return out.filter((t) => t.trim()).join('\n\n')
}

async function pagesAs({ pdf, pages, progress, stopped, name }, { type, dpi, change }) {
  const files = []
  for (const [i, p] of pages.entries()) {
    if (stopped()) return null
    const canvas = await pdf.draw(p + 1, { scale: dpi / 72, marks: true })
    change?.(canvas)
    files.push({ name: `${String(p + 1).padStart(4, '0')}.${type}`, bytes: await bytesOf(canvas, type === 'png' ? 'image/png' : 'image/jpeg', 0.88) })
    progress((i + 1) / pages.length)
  }
  return files
}
const zipped = (files) => zipOf(files.map((f) => ({ name: f.name, content: f.bytes, stored: true })))

export const TOOLS = {
  async toText({ pdf, pages, params, name, progress }) {
    const out = []
    for (const [i, p] of pages.entries()) {
      const lines = await linesOn(pdf, p + 1)
      const rows = []
      for (const l of lines) {
        const row = rows.at(-1)
        if (params.keep && row && Math.abs(row[0].y - l.y) < l.size * 0.4) row.push(l)
        else rows.push([l])
      }
      const each = params.keep
        ? rows.map((row) => row.sort((a, b) => a.x0 - b.x0).reduce((text, l) => text + ' '.repeat(Math.max(text ? 2 : 0, Math.round(l.x0 / 5) - text.length)) + l.text, ''))
        : null
      if (each) out.push(`${params.numbers ? `--- ${p + 1} ---\n` : ''}${each.join('\n')}`)
      progress(((i + 1) / pages.length) * (params.keep ? 1 : 0.1))
    }
    if (!params.keep) {
      const blocks = await readBlocks({ pdf, pages, progress: (v) => progress(0.1 + v * 0.9) }, { join: !params.numbers })
      let last = -1
      for (const b of blocks) {
        const text = b.type === 'table' ? b.rows.map((r) => r.map(cellText).join('\t')).join('\n') : b.spans ? `${b.type === 'item' && b.mark ? `${b.mark} ` : ''}${textOf(b.spans)}` : ''
        if (params.numbers && b.page !== last) out.push(`--- ${b.page} ---`)
        last = b.page
        if (text.trim()) out.push(text)
      }
    }
    const text = out.join('\n\n')
    if (!text.replace(/--- \d+ ---/g, '').trim()) throw new Error('These pages have no text: they are pictures. “Text from a scan” can read them')
    return { files: [{ name: `${name}.txt`, text }] }
  },
  async toMarkdown(ctx) {
    const text = markdownOf(await readBlocks(ctx))
    if (!text.trim()) throw new Error('These pages have no text: they are pictures. “Text from a scan” can read them')
    return { files: [{ name: `${ctx.name}.md`, text }] }
  },
  async tables(ctx) {
    const blocks = (await readBlocks(ctx, { join: false })).filter((b) => b.type === 'table')
    if (!blocks.length) throw new Error('No tables were found on these pages')
    return { files: blocks.map((b, i) => ({ name: `${ctx.name} - table ${i + 1} (page ${b.page}).csv`, text: csvOf(b.rows.map((r) => r.map(cellText))) })) }
  },
  async toPictures(ctx) {
    const files = await pagesAs(ctx, { type: ctx.params.type, dpi: ctx.params.dpi })
    return files && { files: [{ name: `${ctx.name} - pictures.cbz`, bytes: await zipped(files), pages: files.length }] }
  },
  async pullPictures({ doc, pages, params, name, progress }) {
    const all = picturesIn(doc, pages.map((p) => [p, doc.getPage(p)]))
    const files = []
    for (const [i, { stream, page }] of all.entries()) {
      progress((i + 1) / all.length)
      const packing = packingOf(stream)
      const [w, h] = [numberIn(stream.dict, 'Width') ?? 0, numberIn(stream.dict, 'Height') ?? 0]
      if (Math.min(w, h) < params.least) continue
      const at = `${String(files.length + 1).padStart(4, '0')} page ${page + 1}`
      if (packing.length === 1 && packing[0] === 'DCTDecode') files.push({ name: `${at}.jpg`, bytes: stream.getContents() })
      else {
        const canvas = await canvasOfPicture(stream)
        if (canvas) files.push({ name: `${at}.png`, bytes: await bytesOf(canvas, 'image/png') })
      }
    }
    if (!files.length) throw new Error('There are no pictures of this size on these pages')
    return { files: [{ name: `${name} - pictures.cbz`, bytes: await zipped(files), pages: files.length }], note: `${files.length} ${files.length === 1 ? 'picture' : 'pictures'} found` }
  },
  linksList({ doc, pages, name }) {
    const placeOf = placesOf(doc)
    const rows = [['Page', 'Leads to']]
    for (const p of pages)
      for (const { dict, type } of annotationsOf(doc.getPage(p))) {
        if (type !== 'Link') continue
        const url = textIn(dictIn(dict, 'A'), 'URI')
        const { page } = placeOf(dict)
        if (url || page >= 0) rows.push([p + 1, url || `Page ${page + 1}`])
      }
    if (rows.length < 2) throw new Error('There are no links on these pages')
    return { files: [{ name: `${name} - links.csv`, text: csvOf(rows) }] }
  },
  async fromPictures({ files, params, progress }) {
    const doc = await newDoc()
    for (const [i, f] of files.entries()) {
      const made = await pictureIn(doc, f.bytes)
      let [w, h] = params.paper === 'own' ? [made.width * 0.75, made.height * 0.75] : paperOf(params.paper)
      if (params.paper !== 'own' && made.width > made.height !== w > h) [w, h] = [h, w]
      const most = 14400 / Math.max(w, h)
      if (most < 1) [w, h] = [w * most, h * most]
      const edge = params.paper === 'own' ? 0 : mm(params.margin)
      const by = Math.min((w - edge * 2) / made.width, (h - edge * 2) / made.height)
      const pen = new Pen(doc, doc.addPage([w, h]))
      pen.image(made.ref, (w - made.width * by) / 2, (h - made.height * by) / 2, made.width * by, made.height * by)
      pen.done()
      progress((i + 1) / files.length)
    }
    return { doc, name: files.length === 1 ? stem(files[0].name) : `${stem(files[0].name)} and ${files.length - 1} more` }
  },
  async fromText({ files, params }) {
    const text = files[0] ? new TextDecoder().decode(files[0].bytes) : params.text
    if (!text?.trim()) throw new Error('Write or paste the text, or choose a file')
    const doc = await newDoc()
    await laidOut(doc, text, params)
    return { doc, name: files[0] ? stem(files[0].name) : (text.trim().split('\n')[0].replace(/^#+\s*/, '').slice(0, 60) || 'Text') }
  },
  async fromTable({ files, params }) {
    const rows = rowsIn(new TextDecoder().decode(files[0].bytes))
    if (!rows.length) throw new Error('This file is empty')
    const doc = await newDoc()
    await tableOn(doc, rows, params, stem(files[0].name))
    return { doc, name: stem(files[0].name) }
  },
  async paper({ params }) {
    const doc = await newDoc()
    for (let i = 0; i < params.count; i++) {
      const [w, h] = params.lie === 'wide' ? [...paperOf(params.paper)].reverse() : paperOf(params.paper)
      const pen = new Pen(doc, doc.addPage([w, h]))
      const step = mm(params.step)
      const how = { line: params.color, wide: 0.5 }
      const edge = mm(10)
      const [left, right, low, high] = [edge, w - edge, edge, h - edge]
      const rowsAt = Array.from({ length: Math.floor((high - low) / step) + 1 }, (_, k) => high - k * step)
      const columnsAt = Array.from({ length: Math.floor((right - left) / step) + 1 }, (_, k) => left + k * step)
      const end = { x: columnsAt.at(-1), y: rowsAt.at(-1) }
      if (params.kind === 'lines') {
        for (const y of rowsAt.slice(2)) pen.line(left, y, right, y, how)
        pen.line(left + mm(18), 0, left + mm(18), h, { line: '#d98a8a', wide: 0.6 })
      } else if (params.kind === 'grid') {
        for (const y of rowsAt) pen.line(left, y, end.x, y, how)
        for (const x of columnsAt) pen.line(x, high, x, end.y, how)
      } else if (params.kind === 'dots') pen.shape(rowsAt.flatMap((y) => columnsAt.map((x) => `${n(x - 0.55)} ${n(y - 0.55)} 1.1 1.1 re`)).join('\n'), { fill: params.color })
      else if (params.kind === 'music') {
        const gap = mm(2)
        for (let y = high - mm(8); y - gap * 4 > low; y -= gap * 4 + mm(12)) for (let k = 0; k < 5; k++) pen.line(left, y - k * gap, right, y - k * gap, how)
      } else if (params.kind === 'cornell') {
        const [side, foot] = [left + (right - left) * 0.3, low + mm(45)]
        for (const y of rowsAt.slice(3)) if (y > foot + 2) pen.line(side + 6, y, right, y, how)
        pen.line(side, high - mm(16), side, foot, { ...how, wide: 1 })
        pen.line(left, foot, right, foot, { ...how, wide: 1 })
        pen.line(left, high - mm(16), right, high - mm(16), { ...how, wide: 1 })
      } else if (params.kind === 'month') await monthOn(pen, params, { left, right, low, high }, i)
      pen.done()
    }
    return { doc, name: { lines: 'Lined paper', grid: 'Squared paper', dots: 'Dotted paper', music: 'Music paper', cornell: 'Cornell notes', month: 'Calendar' }[params.kind] }
  },
}

async function monthOn(pen, { color, language }, { left, right, low, high }, add) {
  const now = new Date()
  const first = new Date(now.getFullYear(), now.getMonth() + add, 1)
  const days = new Date(first.getFullYear(), first.getMonth() + 1, 0).getDate()
  const name = first.toLocaleDateString(language, { month: 'long', year: 'numeric' })
  await pen.text(name[0].toUpperCase() + name.slice(1), left, high - 22, { font: 'bold', size: 24 })
  const [w, top] = [(right - left) / 7, high - 62]
  const before = (first.getDay() + 6) % 7
  const weeks = Math.ceil((before + days) / 7)
  const h = (top - low) / weeks
  for (let i = 0; i < 7; i++) await pen.text(new Date(2024, 0, 1 + i).toLocaleDateString(language, { weekday: 'short' }), left + i * w + 4, top + 6, { size: 10, color: '#666666' })
  for (let i = 0; i <= 7; i++) pen.line(left + i * w, top, left + i * w, low, { line: color, wide: 0.6 })
  for (let i = 0; i <= weeks; i++) pen.line(left, top - i * h, right, top - i * h, { line: color, wide: 0.6 })
  for (let d = 1; d <= days; d++) await pen.text(String(d), left + ((before + d - 1) % 7) * w + 5, top - Math.floor((before + d - 1) / 7) * h - 14, { size: 11 })
}

export function rowsIn(text) {
  const by = [',', ';', '\t'].map((c) => [text.split('\n')[0].split(c).length, c]).sort((a, b) => b[0] - a[0])[0][1]
  const rows = [[]]
  let cell = ''
  let isQuoted = false
  for (let i = 0; i < text.length; i++) {
    const c = text[i]
    if (isQuoted) {
      if (c === '"' && text[i + 1] === '"') cell += text[++i]
      else if (c === '"') isQuoted = false
      else cell += c
    } else if (c === '"' && !cell) isQuoted = true
    else if (c === by || c === '\n') {
      rows.at(-1).push(cell.replace(/\r$/, ''))
      cell = ''
      if (c === '\n') rows.push([])
    } else cell += c
  }
  rows.at(-1).push(cell)
  return rows.filter((r) => r.some((c) => c.trim()))
}

/** Text with the signs of Markdown, on pages. */
async function laidOut(doc, text, { paper, font = 'serif', size = 11, margin = 22, numbers = true }) {
  const [width, height] = paperOf(paper)
  const edge = mm(margin)
  const wide = width - edge * 2
  let pen = null
  let y = 0
  const next = () => {
    pen?.done()
    pen = new Pen(doc, doc.addPage([width, height]))
    y = height - edge
  }
  next()
  const fonts = { plain: await fontIn(doc, font), bold: await fontIn(doc, 'bold'), code: await fontIn(doc, 'mono') }
  const names = { plain: font, bold: 'bold', code: 'mono' }
  /** Words with their looks, broken into lines. */
  const write = async (words, { size: s = size, x = 0, lead = 1.42, color, all }) => {
    const pieces = words.split(/(\*\*[^*]+\*\*|`[^`]+`)/).filter(Boolean).flatMap((p) => {
      const look = all ?? (/^\*\*/.test(p) ? 'bold' : /^`/.test(p) ? 'code' : 'plain')
      return p.replace(/^\*\*|\*\*$|^`|`$/g, '').replace(/\[([^\]]+)\]\(([^)]+)\)/g, '$1').split(/(?<=\s)/).map((t) => ({ t, look }))
    })
    let line = []
    let at = 0
    const flush = async () => {
      if (y - s * lead < edge) next()
      y -= s * lead
      let from = edge + x
      let run = null
      const runs = []
      for (const p of line) {
        if (run?.look === p.look) run.t += p.t
        else runs.push((run = { ...p }))
      }
      for (const r of runs) {
        await pen.text(r.t, from, y + s * 0.3, { font: names[r.look], size: r.look === 'code' ? s * 0.92 : s, color })
        from += fonts[r.look].width(r.t, r.look === 'code' ? s * 0.92 : s)
      }
      line = []
      at = 0
    }
    for (const p of pieces) {
      const w = fonts[p.look].width(p.t.trimEnd(), s)
      if (line.length && at + w > wide - x) await flush()
      line.push(p)
      at += fonts[p.look].width(p.t, s)
    }
    if (line.length) await flush()
  }
  const blocks = text.replace(/\r\n?/g, '\n').split(/\n{2,}/)
  for (const block of blocks) {
    const lines = block.split('\n')
    if (/^```/.test(block)) {
      for (const l of lines.filter((l) => !/^```/.test(l))) await write(l || ' ', { all: 'code', size: size * 0.9, lead: 1.3 })
      y -= size * 0.7
      continue
    }
    let para = ''
    const end = async () => {
      if (para) await write(para, {})
      para = ''
    }
    for (const l of lines) {
      const heading = /^(#{1,6})\s+(.*)/.exec(l)
      const item = /^(\s*)([-*•]|\d+[.)])\s+(.*)/.exec(l)
      if (heading) {
        await end()
        const s = size * [2, 1.55, 1.25, 1.1, 1, 1][heading[1].length - 1]
        if (y < edge + s * 4) next()
        else if (y < height - edge) y -= s * 0.5
        await write(heading[2], { size: s, all: 'bold', lead: 1.25 })
        y -= s * 0.2
      } else if (item) {
        await end()
        const x = size * (1.3 + item[1].length * 0.6)
        if (y - size * 1.42 < edge) next()
        const from = y
        await pen.text(/\d/.test(item[2]) ? item[2] : '•', edge + x - size * 1.3, from - size * 1.42 + size * 0.3, { font, size })
        await write(item[3], { x: x + (/\d/.test(item[2]) ? size * 0.5 : 0) })
      } else if (/^>\s?/.test(l)) {
        await end()
        await write(l.replace(/^>\s?/, ''), { x: size * 1.6, color: '#555555' })
      } else if (/^(-{3,}|\*{3,})$/.test(l.trim())) {
        await end()
        y -= size * 0.6
        pen.line(edge, y, width - edge, y, { line: '#999999', wide: 0.6 })
      } else para += (para ? ' ' : '') + l.trim()
    }
    await end()
    y -= size * 0.75
  }
  pen.done()
  if (numbers) for (const [i, page] of doc.getPages().entries()) await new Pen(doc, page).text(String(i + 1), width / 2, edge * 0.5, { font, size: size * 0.8, align: 'center', color: '#666666' }).then((p) => p.done())
}

async function tableOn(doc, rows, { paper, lie, size = 9, head = true }, title) {
  const [w, h] = lie === 'wide' ? [...paperOf(paper)].reverse() : paperOf(paper)
  const edge = mm(14)
  const [plain, bold] = [await fontIn(doc, 'sans'), await fontIn(doc, 'bold')]
  const count = Math.max(...rows.map((r) => r.length))
  const want = Array.from({ length: count }, (_, c) => Math.min(w * 0.5, Math.max(size * 2, ...rows.slice(0, 400).map((r) => bold.width(String(r[c] ?? ''), size) + 10))))
  const sum = want.reduce((a, b) => a + b, 0)
  const wide = want.map((v) => (sum > w - edge * 2 ? (v * (w - edge * 2)) / sum : v))
  let pen = null
  let y = 0
  const row = async (r, isHead) => {
    const cells = wide.map((c, i) => linesFor(isHead ? bold : plain, String(r[i] ?? ''), size, c - 8))
    const high = Math.max(...cells.map((c) => c.length)) * size * 1.25 + 6
    if (y - high < edge) await sheet()
    if (isHead) pen.rect(edge, y - high, wide.reduce((a, b) => a + b, 0), high, { fill: '#eceef2' })
    let x = edge
    for (const [i, lines] of cells.entries()) {
      for (const [k, l] of lines.entries()) await pen.text(l, x + 4, y - 3 - size * (0.95 + k * 1.25), { font: isHead ? 'bold' : 'sans', size })
      pen.rect(x, y - high, wide[i], high, { line: '#b9bec8', wide: 0.5 })
      x += wide[i]
    }
    y -= high
  }
  const sheet = async () => {
    pen?.done()
    const isFirst = !pen
    pen = new Pen(doc, doc.addPage([w, h]))
    y = h - edge
    if (isFirst) {
      await pen.text(title, edge, y - 14, { font: 'bold', size: 15 })
      y -= 28
    } else if (head) await row(rows[0], true)
  }
  await sheet()
  if (head) await row(rows[0], true)
  for (const r of head ? rows.slice(1) : rows) await row(r, false)
  pen.done()
}

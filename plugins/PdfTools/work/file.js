// Tools for the file as a whole: its size, its password, what is known of it, its contents, and what is hidden in it.

import { bytesOf } from '../read/canvas.js'
import { linesOn } from '../read/letters.js'
import { textOf } from '../read/spans.js'
import { pagesIn } from '../tools/pages.js'
import { numbered } from './add.js'
import { picturesIn } from './content.js'
import { readBlocks } from './convert.js'
import { deflated } from './flate.js'
import { addAnnotation, annotationsOf, arrayIn, dictIn, keepAnnotations, N, numberIn, PDFDict, PDFRef, rectOf, S, textIn, viewOf } from './doc.js'
import { mark, dateOf } from './marks.js'
import { colorOf, n } from './pen.js'
import { readOutline, writeOutline } from './outline.js'
import { canvasOfPicture, packingOf } from './pictures.js'
import { PDFRawStream } from '../lib/pdf-lib.js'

export const sizeOf = (bytes) => (bytes < 1000 ? `${bytes} bytes` : bytes < 1e6 ? `${Math.round(bytes / 1000)} KB` : `${(bytes / 1e6).toFixed(bytes < 1e7 ? 1 : 0)} MB`)

const LEVELS = { light: { most: 2600, quality: 0.8 }, usual: { most: 1700, quality: 0.66 }, strong: { most: 1100, quality: 0.48 } }

export const TOOLS = {
  async compress({ doc, params, size, progress, stopped }) {
    const { context } = doc
    const { most, quality } = LEVELS[params.level]
    const pictures = picturesIn(doc, doc.getPages().map((p, i) => [i, p])).filter((p) => p.ref instanceof PDFRef)
    let count = 0
    for (const [i, { ref, stream }] of pictures.entries()) {
      if (stopped()) return null
      progress((i / pictures.length) * 0.9)
      // Black and white ones are as small as they get.
      if (!(stream instanceof PDFRawStream) || (numberIn(stream.dict, 'BitsPerComponent') ?? 8) < 4 || stream.contents.length < 6000) continue
      const canvas = await canvasOfPicture(stream, most)
      if (!canvas) continue
      const bytes = await bytesOf(canvas, 'image/jpeg', quality)
      if (bytes.length > stream.contents.length * 0.92) continue
      const mask = stream.dict.get(N('SMask')) ?? stream.dict.get(N('Mask'))
      const made = context.stream(bytes, { Type: 'XObject', Subtype: 'Image', Width: canvas.width, Height: canvas.height, ColorSpace: 'DeviceRGB', BitsPerComponent: 8, Filter: 'DCTDecode' })
      if (mask instanceof PDFRef) made.dict.set(N(stream.dict.has(N('SMask')) ? 'SMask' : 'Mask'), mask)
      context.assign(ref, made)
      count++
    }
    // What was put in without being packed, and small pictures of the pages that readers make themselves.
    for (const [ref, it] of context.enumerateIndirectObjects()) {
      if (it instanceof PDFRawStream && !packingOf(it).length && it.contents.length > 200 && textIn(it.dict, 'Type') !== 'Metadata') {
        const packed = await deflated(it.contents)
        if (packed.length < it.contents.length) {
          it.dict.set(N('Filter'), N('FlateDecode'))
          context.assign(ref, PDFRawStream.of(it.dict, packed))
        }
      }
    }
    for (const page of doc.getPages()) for (const name of ['Thumb', 'PieceInfo']) page.node.delete(N(name))
    return { note: (after) => (after < size ? `${sizeOf(size)} is ${sizeOf(after)} now, ${Math.round((1 - after / size) * 100)}% less` : 'It is as small as it gets without losing more of the pictures'), smaller: true, count }
  },
  protect({ doc, params }) {
    if (!params.password && !params.owner) throw new Error('Write a password')
    const isFree = (v) => !(params.forbid ?? []).includes(v)
    doc.encrypt({
      userPassword: params.password || '',
      ownerPassword: params.owner || params.password,
      permissions: { printing: isFree('print') && 'highResolution', copying: isFree('copy'), modifying: isFree('change'), annotating: isFree('change'), documentAssembly: isFree('change'), fillingForms: true, contentAccessibility: true },
    })
    return { note: 'Protected. Keep the password: nobody can open it without', locks: params.owner || params.password }
  },
  unlock: ({ wasLocked }) => (wasLocked ? { note: 'It has no password now' } : { note: 'This PDF has no password', same: true }),
  about({ doc, params }) {
    doc.setTitle(params.title, { showInWindowTitleBar: true })
    doc.setAuthor(params.author)
    doc.setSubject(params.subject)
    doc.setKeywords([params.keywords])
    if (params.language) doc.setLanguage(params.language)
    // It is said a second time there, and readers may take that for the truth.
    doc.catalog.delete(N('Metadata'))
  },
  clean({ doc, params }) {
    const { catalog, context } = doc
    const gone = []
    if (params.about) {
      context.trailerInfo.Info = undefined
      catalog.delete(N('Metadata'))
      gone.push('who made it and with what')
    }
    const names = dictIn(catalog, 'Names')
    if (params.files) {
      names?.delete(N('EmbeddedFiles'))
      catalog.delete(N('AF'))
      gone.push('attached files')
    }
    if (params.scripts) {
      names?.delete(N('JavaScript'))
      for (const k of ['OpenAction', 'AA']) catalog.delete(N(k))
      dictIn(catalog, 'AcroForm')?.delete(N('CO'))
      dictIn(catalog, 'AcroForm')?.delete(N('XFA'))
      for (const [, it] of context.enumerateIndirectObjects()) {
        if (!(it instanceof PDFDict)) continue
        const isScript = (d) => ['JavaScript', 'Launch', 'SubmitForm', 'ImportData'].includes(textIn(d, 'S'))
        if (dictIn(it, 'A') && isScript(dictIn(it, 'A'))) it.delete(N('A'))
        it.delete(N('AA'))
      }
      gone.push('scripts')
    }
    for (const page of doc.getPages()) {
      for (const k of ['Metadata', 'PieceInfo', 'Thumb', 'AA', ...(params.about ? ['LastModified'] : [])]) page.node.delete(N(k))
      if (params.marks) keepAnnotations(page, (a) => a.type === 'Link' || a.type === 'Widget')
      if (params.files) keepAnnotations(page, (a) => a.type !== 'FileAttachment')
    }
    if (params.marks) gone.push('notes')
    if (params.about) for (const { stream } of picturesIn(doc, doc.getPages().map((p, i) => [i, p]))) stream.dict.delete(N('Metadata'))
    if (!gone.length) throw new Error('Pick what to take out')
    return { note: `Taken out: ${gone.join(', ')}`, bare: params.about }
  },
  contentsEdit({ doc, params }) {
    const total = doc.getPageCount()
    const entries = String(params.lines).split('\n').filter((l) => l.trim()).map((l) => {
      const [, space, title, page] = /^(\s*)(.*?)[\s.…]+(\d+)\s*$/.exec(l) ?? []
      if (!title) throw new Error(`Each line ends with its page. This one does not: “${l.trim().slice(0, 40)}”`)
      if (Number(page) < 1 || Number(page) > total) throw new Error(`There is no page ${page}`)
      return { title, level: 1 + Math.floor(space.replaceAll('\t', '  ').length / 2), page: Number(page) - 1 }
    })
    writeOutline(doc, entries)
    return { note: `${entries.length} ${entries.length === 1 ? 'entry' : 'entries'}` }
  },
  async contentsFind(ctx) {
    const blocks = await readBlocks({ ...ctx, pages: ctx.doc.getPageIndices() }, { join: false })
    const found = blocks.filter((b) => b.type === 'heading' && (b.level ?? 1) <= ctx.params.level).map((b) => ({ title: textOf(b.spans).replace(/\s+/g, ' ').trim(), level: b.level ?? 1, page: b.page - 1 }))
    if (!found.length) throw new Error('No headings were found')
    writeOutline(ctx.doc, found)
    return { note: `${found.length} ${found.length === 1 ? 'heading' : 'headings'} found` }
  },
  contentsRemove({ doc }) {
    const had = doc.catalog.has(N('Outlines'))
    doc.catalog.delete(N('Outlines'))
    return had ? {} : { note: 'This PDF has no contents', same: true }
  },
  labels({ doc, params }) {
    const total = doc.getPageCount()
    const from = pagesIn(params.from || '1', total)[0]
    const sign = { roman: 'r', ROMAN: 'R', letters: 'a', plain: 'D' }
    const nums = []
    if (from > 0) nums.push(0, { S: sign[params.before] ?? 'r' })
    nums.push(from, { S: 'D', St: params.start })
    doc.catalog.set(N('PageLabels'), doc.context.obj({ Nums: nums }))
    return { note: from ? `${numbered(1, params.before)} to ${numbered(from, params.before)}, then from ${params.start}` : `From ${params.start}` }
  },
  async attach({ doc, files }) {
    for (const f of files) await doc.attach(f.bytes, f.name, { mimeType: f.type || 'application/octet-stream', creationDate: new Date(), modificationDate: new Date() })
    return { note: `${files.length} ${files.length === 1 ? 'file is' : 'files are'} in the PDF now` }
  },
  repair({ doc }) {
    let count = 0
    for (const page of doc.getPages()) {
      const box = page.node.lookup(N('MediaBox'))
      if (!box) page.setMediaBox(0, 0, 595.28, 841.89), count++
      count += keepAnnotations(page, (a) => !!arrayIn(a.dict, 'Rect') && (a.type !== 'Link' || dictIn(a.dict, 'A') || a.dict.has(N('Dest'))))
    }
    return { note: count ? `Written anew, and ${count} broken ${count === 1 ? 'part' : 'parts'} mended` : 'Written anew. Nothing was found broken' }
  },
  async compare(ctx) {
    const { doc, pdf, files, params, progress, openPdf } = ctx
    const other = await openPdf(files[0].bytes)
    const read = async (from, count, at) => {
      const words = []
      for (let i = 1; i <= count; i++) {
        for (const l of await linesOn(from, i)) for (const w of l.words) words.push({ ...w, y0: l.y0, y1: l.y1, page: i - 1 })
        progress(at + (i / count) * 0.4)
      }
      return words
    }
    const [now, before] = [await read(pdf, doc.getPageCount(), 0), await read(other, other.pages, 0.4)]
    await other.close()
    if (!now.length || !before.length) throw new Error('One of them has no text to compare. “Make a scan searchable” gives it some')
    const { added, gone } = changes(before.map((w) => w.text), now.map((w) => w.text))
    // Words beside each other on a line are one mark.
    const runs = []
    for (const i of added) {
      const [w, last] = [now[i], runs.at(-1)]
      if (last?.to === i - 1 && last.page === w.page && Math.abs(last.boxes.at(-1).y1 - w.y1) < 2 && w.x0 > last.boxes.at(-1).x0) last.boxes.at(-1).x1 = w.x1
      else if (last?.to === i - 1 && last.page === w.page) last.boxes.push({ ...w })
      else runs.push({ page: w.page, boxes: [{ ...w }], to: i })
      runs.at(-1).to = i
    }
    for (const r of runs) mark(doc.getPage(r.page), r.boxes, { kind: 'highlight', color: params.color, text: 'New here' })
    for (const { at, words } of gone) {
      const w = now[Math.min(at, now.length - 1)]
      const page = doc.getPage(w.page)
      const { context } = doc
      const paint = colorOf('#d23b3b').map(n).join(' ')
      const look = context.register(context.flateStream(`${paint} rg 0 0 m 10 0 l 5 8 l h f`, { Type: 'XObject', Subtype: 'Form', BBox: [0, 0, 10, 8] }))
      const x = at < now.length ? w.x0 - 1 : w.x1
      addAnnotation(page, { Subtype: 'Text', Rect: rectOf(page, { x0: x - 4, y0: w.y1 - 1, x1: x + 4, y1: w.y1 + 5.4 }), Contents: S(`Gone from here: ${words.join(' ')}`), C: colorOf('#d23b3b'), Name: 'Insert', F: 28, M: S(dateOf()), AP: { N: look } })
    }
    if (!runs.length && !gone.length) return { note: 'The words are the same in both', same: true }
    const count = gone.reduce((sum, g) => sum + g.words.length, 0)
    return { note: `${added.length} ${added.length === 1 ? 'word is' : 'words are'} new, ${count} ${count === 1 ? 'is' : 'are'} gone` }
  },
  async report(ctx) {
    const { doc, pdf, name, size } = ctx
    const out = [`# ${name}`, '', `- Pages: ${doc.getPageCount()}`, `- Size: ${sizeOf(size)}`]
    const say = (k, v) => v && out.push(`- ${k}: ${v}`)
    say('Title', doc.getTitle())
    say('Author', doc.getAuthor())
    say('Subject', doc.getSubject())
    say('Keywords', doc.getKeywords())
    say('Made with', doc.getCreator())
    say('Written by', doc.getProducer())
    say('Made on', readDate(() => doc.getCreationDate()))
    say('Changed on', readDate(() => doc.getModificationDate()))
    const sizes = new Map()
    let [links, marks, fields, words, scans] = [0, 0, 0, 0, 0]
    for (const [i, page] of doc.getPages().entries()) {
      const { width, height } = viewOf(page)
      const key = `${Math.round((width / 72) * 25.4)} × ${Math.round((height / 72) * 25.4)} mm`
      sizes.set(key, (sizes.get(key) ?? 0) + 1)
      for (const a of annotationsOf(page)) a.type === 'Link' ? links++ : a.type === 'Widget' ? fields++ : a.type !== 'Popup' && marks++
      const count = (await linesOn(pdf, i + 1)).reduce((sum, l) => sum + l.words.length, 0)
      words += count
      if (count < 5) scans++
      ctx.progress((i + 1) / doc.getPageCount())
    }
    out.push('', '## Pages', '', ...[...sizes].sort((a, b) => b[1] - a[1]).map(([k, v]) => `- ${k}: ${v} ${v === 1 ? 'page' : 'pages'}`), '', '## On them', '')
    out.push(`- Words: ${words.toLocaleString('en')} (about ${Math.max(1, Math.round(words / 230))} min to read)`)
    if (scans) out.push(`- Pages without text: ${scans}`)
    out.push(`- Links: ${links}`, `- Notes and highlights: ${marks}`, `- Form fields: ${fields}`, `- Entries in the contents: ${readOutline(doc).length}`)
    const pictures = picturesIn(doc, doc.getPages().map((p, i) => [i, p]))
    out.push(`- Pictures: ${pictures.length} (${sizeOf(pictures.reduce((sum, p) => sum + (p.stream.contents?.length ?? 0), 0))})`)
    const fonts = new Map()
    for (const [, it] of doc.context.enumerateIndirectObjects()) {
      if (!(it instanceof PDFDict) || textIn(it, 'Type') !== 'Font' || !textIn(it, 'BaseFont') || /^CIDFont/.test(textIn(it, 'Subtype'))) continue
      const inner = arrayIn(it, 'DescendantFonts')?.lookup(0) ?? it
      const about = dictIn(inner, 'FontDescriptor')
      fonts.set(textIn(it, 'BaseFont').replace(/^[A-Z]{6}\+/, ''), ['FontFile', 'FontFile2', 'FontFile3'].some((k) => about?.has(N(k))))
    }
    if (fonts.size) out.push('', '## Fonts', '', ...[...fonts].map(([k, has]) => `- ${k}${has ? '' : ' (not in the file)'}`))
    return { files: [{ name: `${name} - about.md`, text: out.join('\n') }] }
  },
  opening({ doc, params }) {
    const { catalog, context } = doc
    const page = pagesIn(params.page || '1', doc.getPageCount())[0]
    catalog.set(N('OpenAction'), context.obj([doc.getPage(page).ref, { page: 'Fit', width: 'FitH', real: 'XYZ' }[params.zoom], ...(params.zoom === 'width' ? [null] : params.zoom === 'real' ? [null, null, 1] : [])]))
    catalog.set(N('PageLayout'), N(params.layout))
    catalog.set(N('PageMode'), N(params.beside))
  },
}
const readDate = (what) => {
  try {
    return what()?.toLocaleString()
  } catch {
    return ''
  }
}

/** What to do to `a` to make `b` of it (Myers): which of `b` are added, and what was at each place that is gone. */
export function changes(a, b) {
  let start = 0
  while (start < a.length && start < b.length && a[start] === b[start]) start++
  let end = 0
  while (end < a.length - start && end < b.length - start && a[a.length - 1 - end] === b[b.length - 1 - end]) end++
  const [n1, m1] = [a.length - start - end, b.length - start - end]
  const most = Math.min(n1 + m1, 4000)
  const trace = []
  let v = new Map([[1, 0]])
  let found = false
  for (let d = 0; d <= most && !found; d++) {
    trace.push(new Map(v))
    for (let k = -d; k <= d; k += 2) {
      let x = k === -d || (k !== d && (v.get(k - 1) ?? -1) < (v.get(k + 1) ?? -1)) ? (v.get(k + 1) ?? 0) : (v.get(k - 1) ?? 0) + 1
      while (x < n1 && x - k < m1 && a[start + x] === b[start + x - k]) x++
      v.set(k, x)
      if (x >= n1 && x - k >= m1) {
        found = true
        break
      }
    }
  }
  if (!found) throw new Error('These two have too little in common to be compared')
  const added = []
  const taken = []
  let [x, y] = [n1, m1]
  for (let d = trace.length - 1; d >= 0; d--) {
    const was = trace[d]
    const k = x - y
    const from = k === -d || (k !== d && (was.get(k - 1) ?? -1) < (was.get(k + 1) ?? -1)) ? k + 1 : k - 1
    const px = was.get(from) ?? 0
    const py = px - from
    while (x > px && y > py && x > 0 && y > 0) x--, y--
    if (d > 0) {
      if (x === px) added.push(start + y - 1)
      else taken.push([start + x - 1, start + y])
      ;[x, y] = [px, py]
    }
  }
  const gone = []
  for (const [i, at] of taken.reverse()) {
    if (gone.at(-1)?.at === at) gone.at(-1).words.push(a[i])
    else gone.push({ at, words: [a[i]] })
  }
  return { added: added.reverse(), gone }
}

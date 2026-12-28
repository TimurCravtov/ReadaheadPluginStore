// Tools that put something on the pages: words, pictures, shapes, numbers, stamps, links.

import { editPage } from './content.js'
import { openDoc, rectOf, viewOf } from './doc.js'
import { faceOf, fontIn } from './font.js'
import { addLink, readOutline, writeOutline } from './outline.js'
import { linesFor, Pen } from './pen.js'
import { pictureIn } from './pictures.js'
import { qrOf } from './qr.js'
import { flat, stem } from './arrange.js'
import { foundIn, linesOn, patternsFor } from '../read/letters.js'

const mm = (v) => (v * 72) / 25.4

/** The items on each page, with a pen for it: `draw(pen, item, page)`. */
export async function onItems({ doc, items }, draw) {
  if (!items.length) throw new Error('Nothing has been put on a page yet')
  const by = new Map()
  for (const item of items) by.set(item.page, [...(by.get(item.page) ?? []), item])
  for (const [number, list] of by) {
    const page = doc.getPage(number)
    const pen = new Pen(doc, page)
    for (const item of list) await draw(pen, item, page)
    pen.done()
  }
  return items.length
}
async function onPages({ doc, pages, progress }, draw, how) {
  for (const [i, p] of pages.entries()) {
    const page = doc.getPage(p)
    const pen = new Pen(doc, page, how)
    await draw(pen, p, i, page)
    pen.done()
    progress((i + 1) / pages.length)
  }
}

/** Words in a box whose top left corner is x, y from the top. */
export async function writeAt(pen, { text, x, y, size, font, color, alpha, align = 'left', wide = 0, lead = 1.25 }) {
  const type = await fontIn(pen.doc, font)
  const lines = wide ? linesFor(type, text, size, wide) : String(text).split('\n')
  const across = align === 'center' ? x + wide / 2 : align === 'right' ? x + wide : x
  for (const [i, line] of lines.entries()) await pen.text(line, across, pen.height - y - size * 0.98 - i * size * lead, { font, size, color, alpha, align })
  return lines.length * size * lead
}

/** Lines as they stood on the page (view/words.js), the first of them at `y` from the top. */
async function writeLines(pen, { lines, x0, size, lead = 1.25, font, color, alpha }, y) {
  for (const { at, parts } of lines) {
    for (const p of parts) await pen.text(p.text, x0 + p.x, pen.height - y - at * size * lead, { font, size, color, alpha, bold: p.bold, italic: p.italic })
  }
}

/** x, y of something `w` by `h` at 'top left', 'middle', 'bottom right'… */
export function spot(place, pen, w, h, edge) {
  const words = String(place)
  const x = /left/.test(words) ? edge : /right/.test(words) ? pen.width - edge - w : (pen.width - w) / 2
  const y = /top/.test(words) ? pen.height - edge - h : /bottom/.test(words) ? edge : (pen.height - h) / 2
  return [x, y]
}

const roman = (v) => {
  let out = ''
  for (const [n, s] of [[1000, 'm'], [900, 'cm'], [500, 'd'], [400, 'cd'], [100, 'c'], [90, 'xc'], [50, 'l'], [40, 'xl'], [10, 'x'], [9, 'ix'], [5, 'v'], [4, 'iv'], [1, 'i']]) for (; v >= n; v -= n) out += s
  return out
}
const lettered = (v) => (v > 26 ? lettered(Math.floor((v - 1) / 26)) : '') + String.fromCharCode(97 + ((v - 1) % 26))
export const numbered = (v, kind) => (kind === 'roman' ? roman(v) : kind === 'ROMAN' ? roman(v).toUpperCase() : kind === 'letters' ? lettered(v) : String(v))

/** The colour of the paper and of the ink in a part of a page. */
export async function colorsIn(pdf, number, { x0, y0, x1, y1 }) {
  const canvas = await pdf.draw(number, { scale: 3, box: { x0: Math.max(0, x0 - 1), y0: Math.max(0, y0 - 1), x1: x1 + 1, y1: y1 + 1 }, marks: true })
  const { data } = canvas.getContext('2d').getImageData(0, 0, canvas.width, canvas.height)
  const seen = new Map()
  for (let i = 0; i < data.length; i += 4) {
    const key = ((data[i] >> 3) << 10) | ((data[i + 1] >> 3) << 5) | (data[i + 2] >> 3)
    const one = seen.get(key) ?? [0, 0, 0, 0]
    seen.set(key, [one[0] + 1, one[1] + data[i], one[2] + data[i + 1], one[3] + data[i + 2]])
  }
  const all = [...seen.values()].map(([n, r, g, b]) => ({ n, c: [r / n, g / n, b / n] })).sort((a, b) => b.n - a.n)
  const paper = all[0].c
  const far = ({ c }) => Math.abs(c[0] - paper[0]) + Math.abs(c[1] - paper[1]) + Math.abs(c[2] - paper[2])
  const most = Math.max(...all.map(far))
  // Of the colours far from the paper's, the most common: the edges of letters are paler.
  const ink = all.find((o) => far(o) > most * 0.8)?.c ?? [0, 0, 0]
  const hex = (c) => `#${c.map((v) => Math.round(v).toString(16).padStart(2, '0')).join('')}`
  return { paper: hex(paper), ink: most < 40 ? '#000000' : hex(ink) }
}

/** Take the letters in the boxes out of a page. Where they are only a picture, they are covered. */
export async function takeOut({ pdf }, page, number, boxes) {
  const covers = await Promise.all(boxes.map((b) => (b.cover ? b.cover : pdf ? colorsIn(pdf, number + 1, b).then((c) => c.paper) : '#ffffff')))
  let left = boxes.length
  for (const [i, b] of boxes.entries()) {
    const { letters } = editPage(page, { drop: (x, y) => x > b.x0 - 0.3 && x < b.x1 + 0.3 && y > b.y0 && y < b.y1 })
    if (letters && !b.always) continue
    left--
    const pen = new Pen(page.doc, page)
    pen.rect(b.x0 - 0.5, pen.height - b.y1, b.x1 - b.x0 + 1, b.y1 - b.y0, { fill: covers[i] })
    pen.done()
  }
  return left
}

const fontLike = (line) => faceOf(line.mono ? 'mono' : line.serif ? 'serif' : 'sans', line.bold, line.italic).name

const words = (text, { number, total, name, title }) =>
  String(text ?? '')
    .replaceAll('{page}', number)
    .replaceAll('{pages}', total)
    .replaceAll('{file}', name)
    .replaceAll('{title}', title || name)
    .replaceAll('{date}', new Date().toLocaleDateString())

export const TOOLS = {
  text: (ctx) => onItems(ctx, (pen, i) => (i.lines ? writeLines(pen, i, i.y0 + i.size * 0.98) : writeAt(pen, { ...i, x: i.x0, y: i.y0 }))).then(() => {}),
  async editText(ctx) {
    const { doc, items } = ctx
    const changed = items.filter((i) => i.text !== i.was || i.isRestyled)
    if (!changed.length) throw new Error('Press words on the page and change them')
    for (const i of changed) {
      const page = doc.getPage(i.page)
      await takeOut(ctx, page, i.page, i.from ?? [i])
      const pen = new Pen(doc, page)
      const lines = i.lines ?? linesFor(await fontIn(doc, i.font), i.text, i.size, pen.width - i.x0 - 8).map((text, at) => ({ at, parts: [{ text, x: 0 }] }))
      await writeLines(pen, { ...i, lines }, i.y)
      pen.done()
    }
    return { note: `Changed in ${changed.length} ${changed.length === 1 ? 'place' : 'places'}` }
  },
  async replaceWords(ctx) {
    const { doc, pdf, pages, params, progress } = ctx
    const patterns = patternsFor({ words: params.find, whole: params.whole, exact: params.exact })
    if (!patterns.length) throw new Error('Write what to look for')
    let count = 0
    for (const [k, p] of pages.entries()) {
      const found = foundIn(await linesOn(pdf, p + 1), patterns)
      if (found.length) {
        const page = doc.getPage(p)
        const colors = []
        for (const f of found) colors.push((await colorsIn(pdf, p + 1, f)).ink)
        await takeOut(ctx, page, p, found)
        const pen = new Pen(doc, page)
        for (const [i, f] of found.entries()) {
          if (!params.put) continue
          const font = fontLike(f.line)
          const own = (await fontIn(doc, font)).width(params.put, f.line.size)
          const room = f.x1 - f.x0
          // A longer word is made narrower rather than drawn over the next one, unless the line ends here.
          const isLast = f.x1 > f.line.x1 - 1
          await pen.text(params.put, f.x0, pen.height - f.line.y, { font, size: f.line.size, color: colors[i], wide: own > room && !isLast ? room : undefined })
        }
        pen.done()
        count += found.length
      }
      progress((k + 1) / pages.length)
    }
    return count ? { note: `Changed in ${count} ${count === 1 ? 'place' : 'places'}` } : { note: 'These words are not in the PDF', same: true }
  },
  async picture(ctx) {
    const { doc, files } = ctx
    const made = new Map()
    await onItems(ctx, async (pen, i) => {
      if (!made.has(i.file)) made.set(i.file, await pictureIn(doc, files[i.file].bytes))
      pen.image(made.get(i.file).ref, i.x0, pen.height - i.y1, i.x1 - i.x0, i.y1 - i.y0, { alpha: i.alpha ?? 1 })
    })
  },
  draw: (ctx) => onItems(ctx, (pen, i) => void i.strokes.forEach((s) => pen.stroke(s.map(([x, y]) => [x, pen.height - y]), { line: i.color, wide: i.wide, alpha: i.alpha, blend: i.marker ? 'Multiply' : undefined }))).then(() => {}),
  shapes: (ctx) =>
    onItems(ctx, (pen, i) => {
      const how = { line: i.wide ? i.color : undefined, wide: i.wide, fill: i.fill ? i.fillColor : undefined, alpha: i.alpha }
      const [x, y, w, h] = [i.x0, pen.height - i.y1, i.x1 - i.x0, i.y1 - i.y0]
      if (i.shape === 'box') pen.rect(x, y, w, h, how)
      else if (i.shape === 'circle') pen.ellipse(x, y, w, h, how)
      else {
        const [ax, ay] = [i.fromRight ? i.x1 : i.x0, pen.height - (i.fromBottom ? i.y1 : i.y0)]
        const [bx, by] = [i.fromRight ? i.x0 : i.x1, pen.height - (i.fromBottom ? i.y0 : i.y1)]
        const wide = Math.max(0.5, i.wide)
        const angle = Math.atan2(by - ay, bx - ax)
        const head = i.shape === 'arrow' ? 5 + wide * 3 : 0
        pen.line(ax, ay, bx - Math.cos(angle) * head * 0.7, by - Math.sin(angle) * head * 0.7, { line: i.color, wide, alpha: i.alpha, round: !head })
        if (head) {
          const at = (turn, far) => `${bx - Math.cos(angle + turn) * far} ${by - Math.sin(angle + turn) * far}`
          pen.shape(`${bx} ${by} m ${at(0.42, head)} l ${at(-0.42, head)} l h`, { fill: i.color, alpha: i.alpha })
        }
      }
    }).then(() => {}),
  async cover(ctx) {
    const { doc, items, params } = ctx
    if (!items.length) throw new Error('Draw a box over what is to go')
    for (const i of items) await takeOut(ctx, doc.getPage(i.page), i.page, [{ ...i, always: true, cover: params.match ? undefined : params.color }])
  },
  async watermark(ctx) {
    const { params } = ctx
    const type = await fontIn(ctx.doc, params.font)
    await onPages(ctx, async (pen) => {
      const across = params.tile ? pen.width / 3 : pen.width
      const slope = params.slope === 'up' ? (Math.atan2(pen.height, pen.width) * 180) / Math.PI : params.slope === 'down' ? (-Math.atan2(pen.height, pen.width) * 180) / Math.PI : 0
      const room = slope && !params.tile ? Math.hypot(pen.width, pen.height) * 0.72 : across * 0.8
      const size = Math.min(params.size * 4, (room / Math.max(1, type.width(params.text, 1)))) * (params.size / 50)
      const how = { font: params.font, size, color: params.color, alpha: params.alpha / 100, align: 'center', angle: slope }
      const places = params.tile ? Array.from({ length: 15 }, (_, i) => [((i % 3) + 0.5) * (pen.width / 3), ((Math.floor(i / 3) + 0.5) * pen.height) / 5]) : [[pen.width / 2, pen.height / 2]]
      for (const [x, y] of places) {
        const a = (slope * Math.PI) / 180
        await pen.text(params.text, x + Math.sin(a) * size * 0.35, y - Math.cos(a) * size * 0.35, how)
      }
    }, { under: params.under })
  },
  async watermarkPicture(ctx) {
    const { doc, files, params } = ctx
    const made = await pictureIn(doc, files[0].bytes)
    await onPages(ctx, (pen) => {
      const by = Math.min((pen.width * params.size) / 100 / made.width, (pen.height * params.size) / 100 / made.height)
      const [w, h] = [made.width * by, made.height * by]
      const [x, y] = spot(params.place, pen, w, h, mm(params.edge))
      pen.image(made.ref, x, y, w, h, { alpha: params.alpha / 100 })
    }, { under: params.under })
  },
  async numbers(ctx) {
    const { params, pages, total } = ctx
    await onPages(ctx, async (pen, p, i) => {
      const v = params.start + (params.count === 'picked' ? i : ctx.numberOf(p) - 1)
      if (v < 1) return
      const text = params.form.replaceAll('{n}', numbered(v, params.kind)).replaceAll('{total}', numbered(params.count === 'picked' ? pages.length + params.start - 1 : total + params.start - 1, params.kind))
      const place = params.outside ? params.place.replace(/left|right|center/, (ctx.numberOf(p) % 2 ? 'right' : 'left')) : params.place
      await corner(pen, text, place, params)
    })
  },
  async headFoot(ctx) {
    const { params, name, doc, total } = ctx
    const title = doc.getTitle()
    await onPages(ctx, async (pen, p) => {
      const about = { number: ctx.numberOf(p), total, name, title }
      for (const [key, place] of [['headLeft', 'top left'], ['head', 'top center'], ['headRight', 'top right'], ['footLeft', 'bottom left'], ['foot', 'bottom center'], ['footRight', 'bottom right']]) if (params[key]) await corner(pen, words(params[key], about), place, params)
      if (params.line) {
        const y = mm(params.edge) + params.size * 1.5
        const far = [mm(params.edge) + 4, pen.width - mm(params.edge) - 4]
        if (params.headLeft || params.head || params.headRight) pen.line(far[0], pen.height - y, far[1], pen.height - y, { line: params.color, wide: 0.5 })
        if (params.footLeft || params.foot || params.footRight) pen.line(far[0], y, far[1], y, { line: params.color, wide: 0.5 })
      }
    })
  },
  bates: (ctx) =>
    onPages(ctx, (pen, p, i) => corner(pen, `${ctx.params.before}${String(ctx.params.start + (ctx.isPart ? ctx.numberOf(p) - 1 : i)).padStart(ctx.params.digits, '0')}${ctx.params.after}`, ctx.params.place, { font: 'mono', ...ctx.params })),
  async stamp(ctx) {
    const { params, doc } = ctx
    const type = await fontIn(doc, 'bold')
    await onItems(ctx, async (pen, i) => {
      const [w, h] = [i.x1 - i.x0, i.y1 - i.y0]
      const text = (i.words || 'APPROVED').toUpperCase()
      const under = i.under ?? ''
      const size = Math.min((w * 0.86) / Math.max(0.1, type.width(text, 1)), h * (under ? 0.44 : 0.62))
      pen.begin({ alpha: 0.9 }).turned(i.slope ?? 0, i.x0 + w / 2, pen.height - i.y0 - h / 2)
      pen.shape(rounded(-w / 2 + 1.5, -h / 2 + 1.5, w - 3, h - 3, h * 0.12), { line: i.color, wide: Math.max(1.2, h * 0.05) })
      await pen.text(text, 0, under ? h * 0.02 : -size * 0.35, { font: 'bold', size, color: i.color, align: 'center' })
      if (under) await pen.text(under, 0, -h * 0.32, { font: 'sans', size: h * 0.19, color: i.color, align: 'center' })
      pen.end()
    })
    return params ? undefined : undefined
  },
  background: async (ctx) => {
    const { doc, files, params } = ctx
    const made = files[0] ? await pictureIn(doc, files[0].bytes) : null
    await onPages(ctx, (pen) => {
      if (!made) return pen.rect(0, 0, pen.width, pen.height, { fill: params.color })
      const by = Math.max(pen.width / made.width, pen.height / made.height)
      pen.image(made.ref, (pen.width - made.width * by) / 2, (pen.height - made.height * by) / 2, made.width * by, made.height * by, { alpha: params.alpha / 100 })
    }, { under: true })
  },
  async letterhead(ctx) {
    const { doc, files, params } = ctx
    const other = await openDoc(files[0].bytes)
    const theirs = other.getPageCount()
    const used = params.how === 'each' ? other.getPageIndices() : [0]
    const seen = await flat(doc, other, used)
    await onPages(ctx, (pen, p) => {
      const k = params.how === 'each' ? (ctx.numberOf(p) - 1) % theirs : 0
      const by = Math.min(pen.width / seen[k].width, pen.height / seen[k].height)
      pen.sheet(seen[k], (pen.width - seen[k].width * by) / 2, (pen.height - seen[k].height * by) / 2, by, { alpha: params.alpha / 100, blend: params.under ? undefined : 'Multiply' })
    }, { under: params.under })
  },
  frame: (ctx) =>
    onPages(ctx, (pen) => {
      const { edge, wide, color, twice, round } = ctx.params
      const box = (by, thick) => pen.shape(round ? rounded(by, by, pen.width - by * 2, pen.height - by * 2, 10) : `${by} ${by} ${pen.width - by * 2} ${pen.height - by * 2} re`, { line: color, wide: thick })
      box(mm(edge), wide)
      if (twice) box(mm(edge) + wide * 2.2 + 1, Math.max(0.4, wide / 3))
    }),
  async link(ctx) {
    const { doc, items } = ctx
    if (!items.length) throw new Error('Draw a box where the link is to be')
    for (const i of items) {
      const page = doc.getPage(i.page)
      const to = String(i.to ?? '').trim()
      if (!to) throw new Error('Write where the link leads: a web address, or a page such as 12')
      const isPage = /^\d+$/.test(to)
      if (isPage && !doc.getPageIndices().includes(Number(to) - 1)) throw new Error(`There is no page ${to}`)
      addLink(page, rectOf(page, i), isPage ? { to: doc.getPage(Number(to) - 1) } : { url: /^[a-z][a-z0-9+.-]*:/i.test(to) ? to : /@/.test(to) && !/\//.test(to) ? `mailto:${to}` : `https://${to}` })
      if (i.seen) {
        const pen = new Pen(doc, page)
        pen.line(i.x0, pen.height - i.y1, i.x1, pen.height - i.y1, { line: '#2563c9', wide: 0.8 })
        pen.done()
      }
    }
  },
  async autoLinks(ctx) {
    const { doc, pdf, pages, progress } = ctx
    let count = 0
    for (const [k, p] of pages.entries()) {
      const page = doc.getPage(p)
      for (const f of foundIn(await linesOn(pdf, p + 1), patternsFor({ kinds: ['link', 'email'] }))) {
        const text = f.text.replace(/[.,;:]+$/, '')
        addLink(page, rectOf(page, f), { url: /@/.test(text) && !/\//.test(text) ? `mailto:${text}` : /^https?:/i.test(text) ? text : `https://${text}` })
        count++
      }
      progress((k + 1) / pages.length)
    }
    return count ? { note: `${count} ${count === 1 ? 'link' : 'links'} made` } : { note: 'There are no web addresses in the text', same: true }
  },
  qr: (ctx) =>
    onItems(ctx, (pen, i) => {
      if (!String(i.code ?? '').trim()) throw new Error('Write what the QR code says')
      const cells = qrOf(i.code)
      const size = i.x1 - i.x0
      const by = size / (cells.length + 4)
      const top = pen.height - i.y0
      pen.rect(i.x0, top - size, size, size, { fill: '#ffffff' })
      const path = cells.flatMap((row, y) => row.flatMap((dark, x) => (dark ? [`${(i.x0 + (x + 2) * by).toFixed(3)} ${(top - (y + 3) * by).toFixed(3)} ${(by * 1.01).toFixed(3)} ${(by * 1.01).toFixed(3)} re`] : [])))
      pen.shape(path.join('\n'), { fill: i.color })
    }).then(() => {}),
  async contentsPage(ctx) {
    const { doc, params } = ctx
    const entries = readOutline(doc).filter((e) => e.level <= params.level)
    if (!entries.length) throw new Error('This PDF has no contents yet. “Contents from headings” can make them')
    const { width, height } = viewOf(doc.getPage(0))
    const edge = Math.min(width, height) * 0.11
    const size = Math.max(8, Math.min(12, width / 48))
    const each = Math.floor((height - edge * 2 - size * 3.5) / (size * 1.75))
    const count = Math.ceil(entries.length / each)
    const outline = readOutline(doc)
    const sheets = Array.from({ length: count }, (_, i) => doc.insertPage(i, [width, height]))
    const type = await fontIn(doc, 'sans')
    for (const [s, sheet] of sheets.entries()) {
      const pen = new Pen(doc, sheet)
      let y = height - edge - size * 1.5
      if (!s) await pen.text(params.title, edge, y, { font: 'bold', size: size * 1.7 })
      y -= size * 2.6
      for (const e of entries.slice(s * each, (s + 1) * each)) {
        const x = edge + (e.level - 1) * size * 1.4
        const number = String(e.page + 1 + (params.counted ? count : 0))
        const wide = type.width(number, size)
        let title = e.title
        while (title.length > 4 && type.width(title, size) > width - edge - wide - x - size * 2) title = `${title.replace(/…$/, '').slice(0, -1)}…`
        await pen.text(title, x, y, { size, font: e.level === 1 ? 'bold' : 'sans' })
        await pen.text(number, width - edge, y, { size, align: 'right' })
        const from = x + (await fontIn(doc, e.level === 1 ? 'bold' : 'sans')).width(title, size) + 5
        pen.line(from, y + 1, width - edge - wide - 5, y + 1, { line: '#999999', wide: 0.6, dash: [0.6, 3] })
        addLink(sheet, [x, y - size * 0.4, width - edge, y + size], { to: doc.getPage(e.page + count) })
        y -= size * 1.75
      }
      pen.done()
    }
    writeOutline(doc, outline.map((e) => ({ ...e, page: e.page + count })))
    return { note: `${entries.length} entries on ${count} ${count === 1 ? 'page' : 'pages'}` }
  },
}

async function corner(pen, text, place, { size = 10, font = 'sans', color = '#000000', edge = 10 }) {
  const [x, y] = spot(place, pen, 0, size * 0.75, mm(edge))
  await pen.text(text, x, y, { font, size, color, align: /left/.test(place) ? 'left' : /right/.test(place) ? 'right' : 'center' })
}

export function rounded(x, y, w, h, r) {
  const k = r * 0.4477
  const f = (...v) => v.map((a) => Math.round(a * 100) / 100).join(' ')
  return [`${f(x + r, y)} m ${f(x + w - r, y)} l`, `${f(x + w - k, y, x + w, y + k, x + w, y + r)} c ${f(x + w, y + h - r)} l`, `${f(x + w, y + h - k, x + w - k, y + h, x + w - r, y + h)} c ${f(x + r, y + h)} l`, `${f(x + k, y + h, x, y + h - k, x, y + h - r)} c ${f(x, y + r)} l ${f(x, y + k, x + k, y, x + r, y)} c h`].join(' ')
}
export { stem }

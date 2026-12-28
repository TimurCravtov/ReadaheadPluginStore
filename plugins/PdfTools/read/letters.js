// Every letter on a page and exactly where it is, as pdf.js draws it, put together into words and lines. Places are in
// points from the top left corner of the page as it is seen.

const multiplied = (a, b) => [
  a[0] * b[0] + a[2] * b[1],
  a[1] * b[0] + a[3] * b[1],
  a[0] * b[2] + a[2] * b[3],
  a[1] * b[2] + a[3] * b[3],
  a[0] * b[4] + a[2] * b[5] + a[4],
  a[1] * b[4] + a[3] * b[5] + a[5],
]

/** [{ c, x0, x1, y (its baseline), size, font, flat }], in the order they are drawn. */
async function lettersOn(pdf, number) {
  const page = await pdf.page(number)
  const view = await pdf.view(number)
  const { OPS } = pdf.pdfjs
  const { fnArray, argsArray } = await page.getOperatorList({ intent: 'print', annotationMode: pdf.pdfjs.AnnotationMode.DISABLE })
  const letters = []
  const fonts = new Map()
  const fontOf = (id) => {
    if (!fonts.has(id)) {
      let font = null
      try {
        const objects = id.startsWith('g_') ? page.commonObjs : page.objs
        font = objects.has(id) ? objects.get(id) : null
      } catch {
        // It could not be read, and is drawn with another.
      }
      fonts.set(id, { id, unit: font?.fontMatrix?.[0] || 0.001, name: String(font?.name ?? ''), bold: !!font?.bold || !!font?.black || /bold|black|heavy|demi|cmbx/i.test(font?.name ?? ''), italic: !!font?.italic || /ital|obliq|slant|cmti/i.test(font?.name ?? ''), serif: (!!font?.isSerifFont || SERIF.test(font?.name ?? '')) && !/sans/i.test(font?.name ?? ''), mono: !!font?.isMonospace || /mono|courier/i.test(font?.name ?? '') })
    }
    return fonts.get(id)
  }
  let now = { m: view.transform, font: null, size: 1, way: 1, char: 0, word: 0, wide: 1, lead: 0, rise: 0 }
  const kept = []
  let line = [1, 0, 0, 1, 0, 0]
  let text = line
  for (let i = 0; i < fnArray.length; i++) {
    const args = argsArray[i]
    switch (fnArray[i]) {
      case OPS.save:
        kept.push({ ...now })
        break
      case OPS.restore:
      case OPS.paintFormXObjectEnd:
      case OPS.endGroup:
        now = kept.pop() ?? now
        break
      case OPS.beginGroup:
        kept.push({ ...now })
        break
      case OPS.transform:
        now.m = multiplied(now.m, args)
        break
      case OPS.paintFormXObjectBegin:
        kept.push({ ...now })
        if (args[0]) now.m = multiplied(now.m, args[0])
        break
      case OPS.beginText:
        line = text = [1, 0, 0, 1, 0, 0]
        break
      case OPS.setFont:
        now.font = fontOf(args[0])
        now.size = args[1]
        break
      case OPS.setCharSpacing:
        now.char = args[0]
        break
      case OPS.setWordSpacing:
        now.word = args[0]
        break
      case OPS.setHScale:
        now.wide = args[0] / 100
        break
      case OPS.setLeading:
        now.lead = -args[0]
        break
      case OPS.setTextRise:
        now.rise = args[0]
        break
      case OPS.setTextMatrix:
        line = text = [...(args[0]?.length === 6 ? args[0] : args)]
        break
      case OPS.setLeadingMoveText:
        now.lead = args[1]
        line = text = multiplied(line, [1, 0, 0, 1, args[0], args[1]])
        break
      case OPS.moveText:
        line = text = multiplied(line, [1, 0, 0, 1, args[0], args[1]])
        break
      case OPS.nextLine:
        line = text = multiplied(line, [1, 0, 0, 1, 0, now.lead])
        break
      case OPS.showText:
        for (const glyph of args[0]) {
          if (typeof glyph === 'number') {
            text = multiplied(text, [1, 0, 0, 1, (-glyph / 1000) * now.size * now.wide, 0])
            continue
          }
          if (!glyph) continue
          const wide = glyph.width * now.size * (now.font?.unit ?? 0.001) * now.wide
          const m = multiplied(now.m, text)
          const at = (x) => [m[0] * x + m[2] * now.rise + m[4], m[1] * x + m[3] * now.rise + m[5]]
          const [a, b] = [at(0), at(wide)]
          const high = Math.hypot(m[2], m[3]) * Math.abs(now.size)
          if (high > 0.5 && glyph.unicode) letters.push({ c: glyph.unicode, x0: Math.min(a[0], b[0]), x1: Math.max(a[0], b[0]), y: a[1], size: high, font: now.font, flat: Math.abs(m[1]) < Math.abs(m[0]) * 0.05 })
          text = multiplied(text, [1, 0, 0, 1, wide + (now.char + (glyph.isSpace ? now.word : 0)) * now.wide, 0])
        }
        break
    }
  }
  return letters
}

const topOf = (l) => l.y - l.size * 0.78
/** Fonts with serifs, by name: not every PDF says it of its own. */
const SERIF = /serif|times|roman|georgia|garamond|minion|cambria|palatino|bookman|baskerville|caslon|century|charter|libertin|cmr\d|sfrm/i
const bottomOf = (l) => l.y + l.size * 0.24
/** How a letter looks: 1 is bold, 2 italic, 3 both. */
const markOf = (l) => String((l.font?.bold ? 1 : 0) + (l.font?.italic ? 2 : 0))

/**
 * [{ text, x0, y0, x1, y1, y, size, words: [{ text, x0, x1 }], ends, marks, bold, italic, serif, mono }]: `ends` has where
 * each sign of `text` starts and ends, and `marks` how each looks. Two columns side by side are two lines.
 */
export async function linesOn(pdf, number) {
  const letters = (await lettersOn(pdf, number)).filter((l) => l.flat)
  // Those on one baseline, from the left: a gap wider than one between words starts another line.
  const rows = []
  for (const l of letters.sort((a, b) => a.y - b.y)) {
    const row = rows.at(-1)
    if (row && l.y - row[0].y < Math.min(row[0].size, l.size) * 0.3) row.push(l)
    else rows.push([l])
  }
  const lines = []
  for (const row of rows) {
    let line = null
    for (const l of row.sort((a, b) => a.x0 - b.x0)) {
      if (!line || l.x0 - line.x1 > Math.min(l.size, line.size) * 1.2) lines.push((line = { letters: [], x1: l.x1, size: l.size }))
      // Bold is sometimes made by drawing a letter twice.
      if (line.letters.some((o, i) => i > line.letters.length - 4 && o.c === l.c && Math.abs(o.x0 - l.x0) < l.size * 0.05)) continue
      line.letters.push(l)
      line.x1 = Math.max(line.x1, l.x1)
      line.size = Math.max(line.size, l.size)
    }
  }
  return lines
    .map(({ letters: ordered }) => {
      const ends = []
      const words = []
      let text = ''
      let marks = ''
      let last = null
      for (const l of ordered) {
        const isSpace = !l.c.trim()
        if (last && !isSpace && l.x0 - last.x1 > Math.min(l.size, last.size) * 0.17 && !text.endsWith(' ')) {
          ends.push([last.x1, l.x0])
          text += ' '
          marks += markOf(last)
        }
        if (isSpace) {
          if (text && !text.endsWith(' ')) {
            ends.push([l.x0, l.x1])
            text += ' '
            marks += markOf(l)
          }
          last = l
          continue
        }
        if (!text || text.endsWith(' ')) words.push({ text: '', x0: l.x0, x1: l.x1 })
        const word = words.at(-1)
        word.text += l.c
        word.x1 = Math.max(word.x1, l.x1)
        for (let i = 0; i < l.c.length; i++) ends.push([l.x0 + ((l.x1 - l.x0) * i) / l.c.length, l.x0 + ((l.x1 - l.x0) * (i + 1)) / l.c.length])
        text += l.c
        marks += markOf(l).repeat(l.c.length)
        last = l
      }
      const real = ordered.filter((l) => l.c.trim())
      if (!real.length) return null
      const main = real[Math.floor(real.length / 2)]
      const kept = text.trimEnd()
      return { text: kept, ends: ends.slice(0, kept.length), marks: marks.slice(0, kept.length), words, x0: real[0].x0, x1: Math.max(...real.map((l) => l.x1)), y0: Math.min(...real.map(topOf)), y1: Math.max(...real.map(bottomOf)), y: main.y, size: main.size, bold: main.font?.bold ?? false, italic: main.font?.italic ?? false, serif: main.font?.serif ?? false, mono: main.font?.mono ?? false }
    })
    .filter(Boolean)
    .sort((a, b) => a.y - b.y || a.x0 - b.x0)
}

const escaped = (text) => text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
/** What to look for in a line: words as they are written, or one of the usual kinds of thing. */
export function patternsFor({ words = '', whole = false, exact = false, kinds = [] }) {
  const out = String(words)
    .split('\n')
    .map((w) => w.trim())
    .filter(Boolean)
    .map((w) => new RegExp(`${whole ? '(?<![\\p{L}\\p{N}])' : ''}${escaped(w).replace(/\s+/g, '\\s+')}${whole ? '(?![\\p{L}\\p{N}])' : ''}`, exact ? 'gu' : 'giu'))
  const usual = {
    email: /[\w.+-]+@[\w-]+(?:\.[\w-]+)+/gu,
    phone: /(?<![\w.])\+?\(?\d[\d\s().-]{7,16}\d(?![\w])/gu,
    link: /(?:https?:\/\/|www\.)[^\s<>"')\]]+/giu,
    number: /(?<!\d)\d(?:[ -]?\d){5,}(?!\d)/gu,
    date: /(?<!\d)(?:\d{1,2}[./-]\d{1,2}[./-]\d{2,4}|\d{4}-\d{2}-\d{2})(?!\d)/gu,
  }
  for (const k of kinds) if (usual[k]) out.push(usual[k])
  return out
}
/** Where they are on the lines of a page: [{ text, x0, y0, x1, y1, line }]. */
export function foundIn(lines, patterns) {
  const out = []
  for (const line of lines)
    for (const p of patterns)
      for (const m of line.text.matchAll(p)) {
        if (!m[0]) continue
        const [from, to] = [line.ends[m.index], line.ends[m.index + m[0].length - 1]]
        if (from && to) out.push({ text: m[0], x0: from[0], x1: to[1], y0: line.y0, y1: line.y1, line })
      }
  return out
}

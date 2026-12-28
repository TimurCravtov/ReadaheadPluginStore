// Words that are written on a page, or changed on it: parts of them bold or italic, on as many lines as they need. The
// page shows them as they will be, and the PDF is given the lines as they stood there.

/** Parts with one look each: [{ text, bold, italic }]. */
const same = (a, b) => !!a.bold === !!b.bold && !!a.italic === !!b.italic
export function tidy(runs) {
  const out = []
  for (const r of runs) {
    if (!r.text) continue
    if (out.length && same(out.at(-1), r)) out.at(-1).text += r.text
    else out.push({ text: r.text, bold: !!r.bold, italic: !!r.italic })
  }
  return out
}
export const textOf = (runs) => runs.map((r) => r.text).join('')
export const keyOf = (runs) => JSON.stringify(tidy(runs))

const part = (runs, from, to) => {
  const out = []
  let at = 0
  for (const r of runs) {
    const text = r.text.slice(Math.max(0, from - at), Math.max(0, to - at))
    if (text) out.push({ ...r, text })
    at += r.text.length
  }
  return out
}
/** The parts when their words were written anew elsewhere: what is new looks as what it is put into. */
export function rewritten(runs, text) {
  const was = textOf(runs)
  let start = 0
  while (start < Math.min(was.length, text.length) && was[start] === text[start]) start++
  let end = 0
  while (end < Math.min(was.length, text.length) - start && was.at(-1 - end) === text.at(-1 - end)) end++
  const look = part(runs, Math.max(0, start - 1), Math.max(1, start))[0] ?? runs[0] ?? {}
  return tidy([...part(runs, 0, start), { ...look, text: text.slice(start, text.length - end) }, ...part(runs, was.length - end, was.length)])
}

/** Put the parts into the element they are written in. */
export function fill(element, runs) {
  element.replaceChildren(...runs.map((r) => {
    let node = document.createTextNode(r.text)
    for (const [is, tag] of [[r.italic, 'i'], [r.bold, 'b']]) {
      if (!is) continue
      const outer = document.createElement(tag)
      outer.append(node)
      node = outer
    }
    return node
  }))
}

/** [{ text, bold, italic, node, from }] as they stand in the element: a line that ends has '\n'. */
function piecesIn(element) {
  const out = []
  const looks = (node) => {
    const style = getComputedStyle(node.parentElement)
    return { bold: Number(style.fontWeight) >= 600, italic: style.fontStyle !== 'normal' }
  }
  const walk = (parent) => {
    for (const node of parent.childNodes) {
      if (node.nodeType === 3) out.push({ text: node.data, node, ...looks(node) })
      else if (node.nodeName === 'BR') out.push({ text: '\n', ...looks(node) })
      else {
        // Pasted, or made by a browser: a block begins a line.
        if (/^(DIV|P)$/.test(node.nodeName) && out.length && !out.at(-1).text.endsWith('\n')) out.push({ text: '\n', ...looks(node) })
        walk(node)
      }
    }
  }
  walk(element)
  return out
}
export function runsIn(element) {
  const runs = tidy(piecesIn(element).map(({ text, bold, italic }) => ({ text: text.replace(/\u00a0/g, ' '), bold, italic })))
  // The browser keeps an empty line at the end, for the caret to stand in.
  const last = runs.at(-1)
  if (last?.text.endsWith('\n')) last.text = last.text.slice(0, -1)
  return tidy(runs)
}

/**
 * Where the words stand: [{ at, parts: [{ text, x, bold, italic }] }], in points. `at` is how many lines down. `by` is
 * pixels in a point, and `high` the height of a line in points.
 */
export function linesIn(element, by, high) {
  const box = element.getBoundingClientRect()
  const range = document.createRange()
  const lines = new Map()
  const put = (text, rect, look) => {
    const at = Math.max(0, Math.round(((rect.top + rect.bottom) / 2 - box.top) / by / high - 0.5))
    if (!lines.has(at)) lines.set(at, [])
    lines.get(at).push({ text, x: (rect.left - box.left) / by, bold: look.bold, italic: look.italic })
  }
  for (const { node, ...look } of piecesIn(element)) {
    if (!node) continue
    for (const { 0: found, index } of node.data.matchAll(/[^\s\u00a0]+[\s\u00a0]*/g)) {
      const word = found.trimEnd()
      const space = found.length > word.length ? ' ' : ''
      const rects = (from, to) => {
        range.setStart(node, index + from)
        range.setEnd(node, index + to)
        return [...range.getClientRects()].filter((r) => r.width)
      }
      const own = rects(0, word.length)
      if (!own.length) continue
      if (own.every((r) => Math.abs(r.top - own[0].top) < 2)) {
        put(word + space, own[0], look)
        continue
      }
      // A word longer than a line goes on in the next one.
      for (let i = 0; i < word.length; i++) {
        const wide = word.codePointAt(i) > 0xffff ? 2 : 1
        const rect = rects(i, i + wide)[0]
        if (rect) put(word.slice(i, i + wide), rect, look)
        i += wide - 1
      }
    }
  }
  return [...lines].map(([at, parts]) => ({ at, parts })).sort((a, b) => a.at - b.at)
}

// ---- Lines that belong together
const BEGINS = /^(?:[•●▪◦‣*–—-]|\(?(?:\d{1,3}|[a-zA-Z])[.)])\s/
const isAll = (line, bit) => [...line.marks].every((m) => Number(m) & bit)
/** The lines of a page as paragraphs, each a list of lines. Two columns are side by side, so they are told by their left edge. */
export function paragraphsOf(lines) {
  const all = []
  for (const l of lines) {
    const own = all.find((p) => {
      const last = p.at(-1)
      const { size } = last
      const gap = l.y - last.y
      if (Math.abs(l.size / size - 1) > 0.04 || l.mono !== last.mono || gap < size * 0.85 || gap > size * 1.8 || BEGINS.test(l.text)) return false
      if (p.length > 1 && Math.abs(gap - (p[1].y - p[0].y)) > size * 0.12) return false
      if (p.length === 1 && (isAll(last, 1) !== isAll(l, 1) || l.x0 > last.x0 + size * (BEGINS.test(last.text) ? 3 : 0.4) || last.x0 - l.x0 > size * 4)) return false
      if (p.length > 1 && Math.abs(l.x0 - p[1].x0) > size * 0.4) return false
      // The one above had room for the first word of this one: it was the end of its paragraph.
      const right = Math.max(...lines.filter((o) => Math.abs(o.x0 - l.x0) < size * 0.5 && Math.abs(o.size / size - 1) < 0.04).map((o) => o.x1), ...p.map((o) => o.x1))
      const first = l.words[0]
      return last.x1 + size * 0.3 + (first.x1 - first.x0) > right
    })
    if (own) own.push(l)
    else all.push([l])
  }
  return all
}

/** Lines as what can be written in: where they are, their parts, and how they stand. */
export function blockOf(lines) {
  const [first] = lines
  const runs = []
  for (const [i, l] of lines.entries()) {
    let [text, marks] = [l.text, l.marks]
    const next = lines[i + 1]
    if (next && /\p{L}[-\u00ad\u2010]$/u.test(text) && /^\p{Ll}/u.test(next.text)) [text, marks] = [text.slice(0, -1), marks.slice(0, -1)]
    else if (next) [text, marks] = [`${text} `, marks + marks.at(-1)]
    for (let k = 0; k < text.length; k++) runs.push({ text: text[k], bold: !!(marks[k] & 1), italic: !!(marks[k] & 2) })
  }
  const rest = lines.slice(1)
  const left = rest.length ? Math.min(...rest.map((l) => l.x0)) : first.x0
  const right = Math.max(...lines.map((l) => l.x1))
  const lead = rest.length ? (lines.at(-1).y - first.y) / rest.length / first.size : 1.25
  const isEven = lines.length > 2 && lines.slice(0, -1).every((l) => right - l.x1 < first.size * 0.15)
  return {
    x0: left, x1: right, y: first.y, size: first.size, runs: tidy(runs), lead,
    indent: Math.abs(first.x0 - left) > first.size * 0.3 ? first.x0 - left : 0,
    align: isEven ? 'justify' : 'left',
    wide: rest.length ? right - left : null,
    from: lines.map(({ x0, y0, x1, y1 }) => ({ x0, y0, x1, y1 })),
  }
}

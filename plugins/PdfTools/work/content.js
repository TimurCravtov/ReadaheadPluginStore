// What is drawn on a page, as the PDF has it: a list of signs. Here words, pictures and colours are taken out of it or
// changed, so that what is taken away is no longer in the file.

import { decodePDFRawStream, PDFRawStream } from '../lib/pdf-lib.js'
import { arrayIn, dictIn, inverted, matrixOf, moved, multiplied, N, numberIn, numbersIn, PDFArray, PDFNumber, PDFStream, textIn, viewOf } from './doc.js'

const SPACE = new Set([0, 9, 10, 12, 13, 32])
const ENDS = new Set([...'()<>[]{}/%'].map((c) => c.charCodeAt(0)))
const latin = (bytes) => {
  let out = ''
  for (let i = 0; i < bytes.length; i += 8192) out += String.fromCharCode(...bytes.subarray(i, i + 8192))
  return out
}
export const bytesFrom = (text) => Uint8Array.from(text, (c) => c.charCodeAt(0) & 255)

/** The signs one after the other: { op, args, raw }, each argument as it is written. */
export function* signsIn(code) {
  let args = []
  let start = 0
  let at = 0
  const { length } = code
  const isSpace = (i) => SPACE.has(code.charCodeAt(i))
  while (at < length) {
    const c = code[at]
    if (isSpace(at)) at++
    else if (c === '%') while (at < length && code[at] !== '\n' && code[at] !== '\r') at++
    else if (c === '(') {
      const from = at
      for (let deep = 0; at < length; at++) {
        if (code[at] === '\\') at++
        else if (code[at] === '(') deep++
        else if (code[at] === ')' && !--deep) break
      }
      args.push(code.slice(from, ++at))
    } else if (c === '<' && code[at + 1] !== '<') {
      const end = code.indexOf('>', at)
      args.push(code.slice(at, (at = end < 0 ? length : end + 1)))
    } else if (c === '[' || (c === '<' && code[at + 1] === '<')) {
      // A list or a dictionary is one argument, with all that is in it.
      const from = at
      let deep = 0
      while (at < length) {
        if (code[at] === '(') {
          for (let d = 0; at < length; at++) {
            if (code[at] === '\\') at++
            else if (code[at] === '(') d++
            else if (code[at] === ')' && !--d) break
          }
        } else if (code[at] === '[' || code.startsWith('<<', at)) {
          deep++
          if (code[at] === '<') at++
        } else if (code[at] === ']' || code.startsWith('>>', at)) {
          deep--
          if (code[at] === '>') at++
        }
        at++
        if (!deep) break
      }
      args.push(code.slice(from, at))
    } else {
      const from = at++
      while (at < length && !isSpace(at) && !ENDS.has(code.charCodeAt(at))) at++
      const word = code.slice(from, at)
      if (c === '/' || /^[+-]?[\d.]/.test(word) || /^(true|false|null)$/.test(word)) args.push(word)
      else {
        if (word === 'BI') {
          // A small picture in the middle of it all: it ends with EI on its own.
          const end = /[\s]EI(?=[\s]|$)/g
          end.lastIndex = code.indexOf('ID', at)
          at = end.exec(code) ? end.lastIndex : length
        }
        yield { op: word, args, raw: code.slice(start, at) }
        args = []
        start = at
      }
    }
  }
}

/** The bytes in a string as it is written, (so) or <736F>. */
export function stringOf(raw) {
  if (raw[0] === '<') {
    const hex = raw.slice(1, -1).replace(/\s/g, '')
    return Uint8Array.from({ length: Math.ceil(hex.length / 2) }, (_, i) => parseInt(hex.slice(i * 2, i * 2 + 2).padEnd(2, '0'), 16))
  }
  const out = []
  const inside = raw.slice(1, -1)
  for (let i = 0; i < inside.length; i++) {
    if (inside[i] !== '\\') {
      out.push(inside.charCodeAt(i))
      continue
    }
    const c = inside[++i]
    const octal = /^[0-7]{1,3}/.exec(inside.slice(i, i + 3))
    if (octal) {
      out.push(parseInt(octal[0], 8) & 255)
      i += octal[0].length - 1
    } else if (c === '\r' || c === '\n') i += c === '\r' && inside[i + 1] === '\n' ? 1 : 0
    else out.push({ n: 10, r: 13, t: 9, b: 8, f: 12 }[c] ?? inside.charCodeAt(i))
  }
  return Uint8Array.from(out)
}
const written = (bytes) => `<${[...bytes].map((b) => b.toString(16).padStart(2, '0')).join('')}>`
/** What is in a list of strings and numbers, as TJ has. */
function partsOf(list) {
  const out = []
  for (const [part] of list.slice(1, -1).matchAll(/\((?:\\[\s\S]|[^\\()]|\((?:\\[\s\S]|[^\\()])*\))*\)|<[^>]*>|[+-]?[\d.]+/g)) out.push(/^[(<]/.test(part) ? stringOf(part) : Number(part))
  return out
}

// ---- How wide each letter is

const known = new WeakMap()
/** { bytes: how many a letter takes, width(code) } of a font. */
function measureOf(font) {
  if (!font) return { bytes: 1, width: () => 500 }
  if (known.has(font)) return known.get(font)
  let made
  if (textIn(font, 'Subtype') === 'Type0') {
    const inner = arrayIn(font, 'DescendantFonts')?.lookup(0)
    const usual = numberIn(inner, 'DW') ?? 1000
    const widths = new Map()
    const list = arrayIn(inner, 'W')
    for (let i = 0; list && i < list.size(); ) {
      const first = list.lookup(i)?.asNumber?.() ?? 0
      const next = list.lookup(i + 1)
      if (next instanceof PDFArray) {
        next.asArray().forEach((_, k) => widths.set(first + k, next.lookup(k)?.asNumber?.() ?? usual))
        i += 2
      } else {
        const w = list.lookup(i + 2)?.asNumber?.() ?? usual
        for (let c = first; c <= (next?.asNumber?.() ?? first); c++) widths.set(c, w)
        i += 3
      }
    }
    made = { bytes: 2, width: (c) => widths.get(c) ?? usual }
  } else {
    const first = numberIn(font, 'FirstChar') ?? 0
    const widths = numbersIn(font, 'Widths')
    const missing = numberIn(dictIn(font, 'FontDescriptor'), 'MissingWidth') ?? 500
    const by = textIn(font, 'Subtype') === 'Type3' ? (numbersIn(font, 'FontMatrix')?.[0] ?? 0.001) * 1000 : 1
    // Those that every reader has do not say how wide they are.
    const isMono = /courier|mono/i.test(textIn(font, 'BaseFont'))
    const guess = (c) => (isMono ? 600 : c === 32 || /[iljtfI.,:;'|!]/.test(String.fromCharCode(c)) ? 278 : /[mwMW]/.test(String.fromCharCode(c)) ? 800 : /[A-Z]/.test(String.fromCharCode(c)) ? 680 : 530)
    made = { bytes: 1, width: (c) => (widths ? (widths[c - first] ?? missing) * by : guess(c)) }
  }
  known.set(font, made)
  return made
}

// ---- Changing it

/**
 * Change what a page draws. `rules`:
 * - drop(x, y): whether a letter with its middle there goes. In points from the top left corner of the page as it is seen.
 * - noText, noPictures, noDrawings: whether all of these go.
 * Gives back how many letters and pictures went.
 */
export function editPage(page, rules) {
  const view = viewOf(page)
  const back = inverted(matrixOf(view))
  const list = arrayIn(page.node, 'Contents') ?? page.node.lookup(N('Contents'))
  const { context } = page.doc
  const told = { letters: 0, pictures: 0 }
  if (!list) return told
  const streams = list instanceof PDFArray ? list.asArray().map((_, i) => list.lookup(i)) : [list]
  const code = streams.filter((s) => s instanceof PDFStream).map((s) => latin(contentOf(s))).join('\n')
  page.node.normalize()
  const made = edited(page.doc, code, page.node.Resources(), back, view.height, rules, told, 0)
  if (made !== null) page.node.set(N('Contents'), context.obj([context.register(context.flateStream(bytesFrom(made)))]))
  return told
}

export const contentOf = (stream) => (stream instanceof PDFRawStream ? decodePDFRawStream(stream).decode() : (stream.getUnencodedContents?.() ?? stream.getContents()))

const PAINTS = new Set(['f', 'F', 'f*', 'B', 'B*', 'b', 'b*', 'S', 's', 'sh'])

function edited(doc, code, resources, start, high, rules, told, depth) {
  const out = []
  let changed = false
  let now = { m: start, font: null, size: 1, char: 0, word: 0, wide: 1, lead: 0, rise: 0 }
  const kept = []
  let line = [1, 0, 0, 1, 0, 0]
  let text = line
  const fonts = dictIn(resources, 'Font')
  const objects = dictIn(resources, 'XObject')

  /** Goes on from a string or a list of them. Gives back what is left of it, or null if all is. */
  function show(parts) {
    const measure = measureOf(now.font)
    const left = []
    let went = 0
    for (const part of parts) {
      if (typeof part === 'number') {
        text = multiplied(text, [1, 0, 0, 1, (-part / 1000) * now.size * now.wide, 0])
        left.push(part)
        continue
      }
      let run = []
      for (let i = 0; i < part.length; i += measure.bytes) {
        const letter = part.subarray(i, i + measure.bytes)
        const c = measure.bytes === 2 ? letter[0] * 256 + (letter[1] ?? 0) : letter[0]
        const width = measure.width(c) / 1000
        const spaced = now.char + (measure.bytes === 1 && c === 32 ? now.word : 0)
        const goes = rules.noText || (rules.drop && drops(width))
        if (goes) {
          went++
          if (run.length) left.push(Uint8Array.from(run))
          run = []
          left.push(-(width + spaced / now.size) * 1000)
        } else run.push(...letter)
        text = multiplied(text, [1, 0, 0, 1, (width * now.size + spaced) * now.wide, 0])
      }
      if (run.length) left.push(Uint8Array.from(run))
    }
    told.letters += went
    return went ? left : null
  }
  const drops = (width) => {
    const m = multiplied(now.m, text)
    const [x, y] = moved(m, (width * now.size * now.wide) / 2, now.rise + now.size * 0.28)
    return rules.drop(x, high - y)
  }

  for (const { op, args, raw } of signsIn(code)) {
    let instead = null
    const v = args.map(Number)
    switch (op) {
      case 'q':
        kept.push({ ...now })
        break
      case 'Q':
        now = kept.pop() ?? now
        break
      case 'cm':
        now.m = multiplied(now.m, v)
        break
      case 'BT':
        line = text = [1, 0, 0, 1, 0, 0]
        break
      case 'Tf':
        now.font = fonts ? fonts.lookup(N(nameOf(args[0]))) : null
        now.size = v[1] || 1
        break
      case 'Tc':
        now.char = v[0]
        break
      case 'Tw':
        now.word = v[0]
        break
      case 'Tz':
        now.wide = v[0] / 100
        break
      case 'TL':
        now.lead = v[0]
        break
      case 'Ts':
        now.rise = v[0]
        break
      case 'Tm':
        line = text = v
        break
      case 'TD':
        now.lead = -v[1]
      // falls through
      case 'Td':
        line = text = multiplied(line, [1, 0, 0, 1, v[0], v[1]])
        break
      case 'T*':
        line = text = multiplied(line, [1, 0, 0, 1, 0, -now.lead])
        break
      case "'":
      case '"':
        if (op === '"') [now.word, now.char] = v
        line = text = multiplied(line, [1, 0, 0, 1, 0, -now.lead])
      // falls through
      case 'Tj': {
        const left = show([stringOf(args.at(-1))])
        if (left) instead = `${op === 'Tj' ? '' : `${op === '"' ? `${args[0]} Tw ${args[1]} Tc ` : ''}T* `}${listed(left)} TJ`
        break
      }
      case 'TJ': {
        const left = show(partsOf(args[0]))
        if (left) instead = `${listed(left)} TJ`
        break
      }
      case 'BI':
        if (rules.noPictures) {
          instead = ''
          told.pictures++
        }
        break
      case 'Do': {
        const name = N(nameOf(args[0]))
        const it = objects?.lookup(name)
        if (!(it instanceof PDFStream)) break
        if (textIn(it.dict, 'Subtype') === 'Image') {
          if (rules.noPictures) {
            instead = ''
            told.pictures++
          }
        } else if (depth < 6) {
          const inner = multiplied(now.m, numbersIn(it.dict, 'Matrix') ?? [1, 0, 0, 1, 0, 0])
          const made = edited(doc, latin(contentOf(it)), dictIn(it.dict, 'Resources') ?? resources, inner, high, rules, told, depth + 1)
          if (made !== null) {
            const copy = doc.context.flateStream(bytesFrom(made))
            for (const [k, value] of it.dict.entries()) if (!['Length', 'Filter', 'DecodeParms'].includes(k.decodeText())) copy.dict.set(k, value)
            const fresh = N(`RaE${doc.context.largestObjectNumber}`)
            objects.set(fresh, doc.context.register(copy))
            instead = `${fresh.asString()} Do`
          }
        }
        break
      }
      default:
        if (rules.noDrawings && PAINTS.has(op)) instead = op === 'sh' ? '' : 'n'
    }
    if (instead === null) out.push(raw)
    else {
      changed = true
      out.push(` ${instead}`)
    }
  }
  return changed ? out.join('') : null
}
const nameOf = (raw) => String(raw ?? '').slice(1).replace(/#([0-9a-f]{2})/gi, (_, h) => String.fromCharCode(parseInt(h, 16)))
const listed = (parts) => `[${parts.map((p) => (typeof p === 'number' ? String(Math.round(p * 100) / 100) : written(p))).join(' ')}]`

/** Every picture in the PDF: [{ ref, stream }], each once. */
export function picturesIn(doc, pages) {
  const found = new Map()
  const seen = new Set()
  const walk = (resources, number) => {
    const objects = dictIn(resources, 'XObject')
    if (!objects || seen.has(objects)) return
    seen.add(objects)
    for (const [name, ref] of objects.entries()) {
      const it = objects.lookup(name)
      if (!(it instanceof PDFStream)) continue
      if (textIn(it.dict, 'Subtype') === 'Image') found.has(it) || found.set(it, { ref, stream: it, page: number })
      else if (dictIn(it.dict, 'Resources')) walk(dictIn(it.dict, 'Resources'), number)
    }
  }
  for (const [i, page] of pages) walk(page.node.Resources(), i)
  return [...found.values()]
}

/** How large each picture is shown, where it is the largest: a map from the picture to { width, height }, in points. */
export function placesOf(doc) {
  const found = new Map()
  const walk = (code, resources, start, depth) => {
    const objects = dictIn(resources, 'XObject')
    if (!objects) return
    let m = start
    const kept = []
    for (const { op, args } of signsIn(code)) {
      if (op === 'q') kept.push(m)
      else if (op === 'Q') m = kept.pop() ?? m
      else if (op === 'cm') m = multiplied(m, args.map(Number))
      else if (op === 'Do') {
        const it = objects.lookup(N(nameOf(args[0])))
        if (!(it instanceof PDFStream)) continue
        if (textIn(it.dict, 'Subtype') === 'Image') {
          const [width, height] = [Math.hypot(m[0], m[1]), Math.hypot(m[2], m[3])]
          const was = found.get(it)
          found.set(it, { width: Math.max(width, was?.width ?? 0), height: Math.max(height, was?.height ?? 0) })
        } else if (depth < 5) walk(latin(contentOf(it)), dictIn(it.dict, 'Resources') ?? resources, multiplied(m, numbersIn(it.dict, 'Matrix') ?? [1, 0, 0, 1, 0, 0]), depth + 1)
      }
    }
  }
  for (const page of doc.getPages()) {
    const list = page.node.lookup(N('Contents'))
    const streams = list instanceof PDFArray ? list.asArray().map((_, i) => list.lookup(i)) : [list]
    try {
      walk(streams.filter((s) => s instanceof PDFStream).map((s) => latin(contentOf(s))).join('\n'), page.node.Resources(), [1, 0, 0, 1, 0, 0], 0)
    } catch {
      // A page that cannot be read is left as it is, and so are its pictures' sizes unknown.
    }
  }
  return found
}
export { PDFNumber }

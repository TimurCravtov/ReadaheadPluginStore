// A place in an EPUB, as Readahead writes it (a CFI) and as KOReader does (an XPointer):
//
//   epubcfi(/6/8!/4/2/6/1:120)                      the 4th file of the book, then child by child. Texts have odd numbers.
//   /body/DocFragment[4]/body/div[1]/p[3]/text()[1].118
//
// Both count letters, but KOReader (its engine, crengine) first makes every run of spaces one space, and leaves out texts
// that are only spaces where they would not show. So both are turned into a letter of the chapter as it is in the file.

import { child, elements, parseXml, textOf, walk } from './xml.js'
import { openZip } from './zip.js'

/** Elements in a line of text. Everything else starts a block of its own. */
const INLINE = new Set('a abbr acronym audio b bdi bdo big br button cite code data del dfn em font i img input ins kbd label mark math object q rp rt ruby s samp select small span strike strong sub sup svg time tt u var video wbr'.split(' '))
const PICTURES = new Set(['img', 'svg', 'image'])
/** What KOReader puts around parts of a page for itself. Old versions wrote these into places too. */
const BOXES = /^(autoBoxing|inlineBox|floatBox|tabularBox|rubyBox|mathBox)$/
/** KOReader cuts a longer text in two, at a space. */
const LONGEST = 8192
const SPACE = /[ \t\n\r]/
/** About a page of letters: two places this close are the same one, as the pages of two devices never start alike. */
const A_PAGE = 1200

const isBlank = (text) => !/[^ \t\n\r]/.test(text)
const isText = (node) => node.tag === undefined
const isBlock = (node) => !isText(node) && !INLINE.has(node.tag)
const inPre = (node) => !!node && (node.tag === 'pre' || inPre(node.parent))

/** Walk a text letter by letter: `at(mine, theirs)` gets where each is in the file and in KOReader, until it gives true. */
function count(text, pre, at) {
  let theirs = 0
  let mine = 0
  let afterSpace = false
  let column = 0
  for (const letter of text) {
    if (at(mine, theirs)) return
    mine += letter.length
    if (pre) {
      // In code every space counts, and a tab is as many as it takes to the next column of 8.
      const wide = letter === '\t' ? 8 - (column % 8) : 1
      theirs += wide
      column = letter === '\n' ? 0 : column + wide
      continue
    }
    const isSpace = SPACE.test(letter)
    if (!isSpace || !afterSpace) theirs++
    afterSpace = isSpace
  }
  at(mine, theirs)
}

const toTheirs = (text, pre, offset) => {
  let found = 0
  count(text, pre, (mine, theirs) => ((found = theirs), mine >= offset))
  return found
}
const toMine = (text, pre, offset) => {
  let found = 0
  count(text, pre, (mine, theirs) => ((found = mine), theirs >= offset))
  return found
}

/** A text in the pieces KOReader keeps it in, each with where it starts. */
function pieces(node) {
  if (node.raw.length <= LONGEST) return [{ node, text: node.text, from: 0 }]
  const out = []
  let from = 0
  let raw = node.raw
  // Only a text without characters such as &amp; is cut exactly where KOReader does. Few are this long.
  while (raw.length > LONGEST) {
    let cut = LONGEST
    while (cut > 0 && !SPACE.test(raw[cut - 1])) cut--
    cut ||= LONGEST
    const length = Math.min(cut, node.text.length - from)
    out.push({ node, text: node.text.slice(from, from + length), from })
    from += length
    raw = raw.slice(cut)
  }
  out.push({ node, text: node.text.slice(from), from })
  return out
}

/** What is in an element for KOReader: its elements, and the pieces of text that it keeps. */
function kept(element) {
  let kids = element.kids.flatMap((k) => (isText(k) ? pieces(k) : [{ node: k }]))
  if (inPre(element)) {
    // The line break right after <pre> is not part of its text.
    const [first] = kids
    if (element.tag === 'pre' && first?.text?.startsWith('\n')) kids[0] = { ...first, text: first.text.slice(1), from: 1 }
    return kids
  }
  const blank = (k) => k && k.text !== undefined && isBlank(k.text)
  if (!INLINE.has(element.tag)) while (blank(kids[0])) kids.shift()
  // Next to a block, a text of spaces alone would not show.
  if (kids.some((k) => isBlock(k.node))) {
    const out = []
    let line = []
    const endLine = () => {
      while (blank(line[0])) line.shift()
      while (blank(line.at(-1))) line.pop()
      out.push(...line)
      line = []
    }
    for (const k of kids) {
      if (isBlock(k.node)) {
        endLine()
        out.push(k)
      } else line.push(k)
    }
    endLine()
    kids = out
  }
  return kids
}

/** The steps of a CFI after the spine, without the names in brackets. A range is where it starts. */
function readCfi(cfi) {
  const plain = cfi.replace(/^epubcfi\(|\)$/g, '').replace(/\[(?:\^.|[^\]^])*\]/g, '')
  const [whole, start] = plain.split(',')
  const [spine, inside = ''] = (whole + (start ?? '')).split('!')
  const numbers = (steps) => [...steps.matchAll(/\/(\d+)/g)].map((m) => Number(m[1]))
  return { spine: numbers(spine).at(-1) / 2 - 1, steps: numbers(inside), offset: Number(/:(\d+)/.exec(inside)?.[1] ?? 0) }
}

/** A letter of a chapter, `{ node, offset }`, from a CFI. */
function fromCfi(html, { steps, offset }) {
  let node = html
  for (const step of steps) {
    const inside = elements(node)
    if (step % 2 === 0) {
      if (!inside[step / 2 - 1]) break
      node = inside[step / 2 - 1]
      continue
    }
    // The texts between two elements count as one.
    const before = inside[(step - 1) / 2 - 1]
    let at = before ? node.kids.indexOf(before) + 1 : 0
    let left = offset
    let last = null
    for (; at < node.kids.length && isText(node.kids[at]); at++) {
      last = node.kids[at]
      if (left <= last.text.length) return { node: last, offset: left }
      left -= last.text.length
    }
    if (last) return { node: last, offset: last.text.length }
    return node.kids[at] ? { node: node.kids[at], offset: 0 } : { node, offset: 0 }
  }
  return { node, offset: 0 }
}

function toCfi(spineStep, index, { node, offset }) {
  let end = ''
  let at = node
  if (isText(node)) {
    const kids = node.parent.kids
    let i = kids.indexOf(node)
    let letters = offset
    while (i > 0 && isText(kids[i - 1])) letters += kids[--i].text.length
    end = `/${kids.slice(0, i).filter((k) => !isText(k)).length * 2 + 1}:${letters}`
    at = node.parent
  }
  for (; at.parent?.tag; at = at.parent) end = `/${(elements(at.parent).indexOf(at) + 1) * 2}${end}`
  return `epubcfi(/${spineStep}/${(index + 1) * 2}!${end})`
}

/** The first letter or picture that shows, from a place on. */
function shown(body, { node, offset }) {
  const all = [...walk(body)]
  let at = all.indexOf(node)
  if (at < 0) at = 0
  else if (isText(node)) {
    if (!isBlank(node.text.slice(offset))) return { node, offset }
    at++
  }
  for (const next of all.slice(at)) {
    if (isText(next) ? !isBlank(next.text) : PICTURES.has(next.tag)) return { node: next, offset: 0 }
  }
  // Only spaces until the end of the chapter.
  return { node, offset }
}

function toPointer(index, { node, offset }) {
  let end = '.0'
  let at = node
  if (isText(node)) {
    const texts = kept(node.parent).filter((k) => k.text !== undefined)
    const mine = Math.max(texts.findLastIndex((k) => k.node === node && k.from <= offset), texts.findIndex((k) => k.node === node))
    if (mine >= 0) end = `/text()[${mine + 1}].${toTheirs(texts[mine].text, inPre(node), Math.max(0, offset - texts[mine].from))}`
    at = node.parent
  }
  for (; at.parent?.tag; at = at.parent) end = `/${at.tag}[${elements(at.parent).filter((k) => k.tag === at.tag).indexOf(at) + 1}]${end}`
  return `/body/DocFragment[${index + 1}]${end}`
}

/** As far as the steps of an XPointer can be followed: a chapter and a paragraph are better than nothing. */
function fromPointer(html, path) {
  const [, steps, point] = /^(.*?)(?:\.(\d+))?$/.exec(path)
  let node = html
  for (const step of steps.split('/').filter(Boolean)) {
    const [, name, number] = /^([^[]+)(?:\[(\d+)\])?$/.exec(step) ?? []
    const nth = Number(number ?? 1) - 1
    if (BOXES.test(name)) continue
    if (name === 'text()') {
      const texts = kept(node).filter((k) => k.text !== undefined)
      const found = texts[nth]
      if (!found) break
      return { node: found.node, offset: found.from + toMine(found.text, inPre(node), Number(point ?? 0)) }
    }
    const next = elements(node).filter((k) => k.tag === name.toLowerCase())[nth]
    if (!next) break
    node = next
  }
  const inside = point > 0 && kept(node)[point]
  return inside ? { node: inside.node, offset: inside.from ?? 0 } : { node, offset: 0 }
}

/** How many letters of a chapter come before a place. */
function lettersBefore(body, { node, offset }) {
  let letters = 0
  for (const each of walk(body)) {
    if (each === node) return letters + offset
    if (isText(each)) letters += each.text.length
  }
  return letters
}

/** The places in one EPUB, from its bytes. */
export async function openEpub(bytes) {
  const zip = openZip(bytes)
  const xml = async (name) => parseXml(textOf(await zip.read(name)))

  const container = await xml('META-INF/container.xml')
  const opfName = [...walk(container)].find((n) => n.tag === 'rootfile')?.attrs['full-path']
  if (!opfName) throw new Error('This EPUB does not say where its book is')
  const book = child(await xml(opfName), 'package')
  const spine = child(book, 'spine')
  const files = new Map(elements(child(book, 'manifest')).map((item) => [item.attrs.id, item.attrs.href]))
  const folder = new URL(opfName.split('/').map(encodeURIComponent).join('/'), 'https://book/')
  const items = elements(spine).filter((k) => k.tag === 'itemref')
  const names = items.map((item) => {
    const href = files.get(item.attrs.idref)
    if (!href) return null
    const path = new URL(href, folder).pathname.slice(1)
    return [path, safeDecode(path)].find((p) => zip.sizes.has(p)) ?? null
  })
  /** Where the spine is among the parts of the package: the first step of every CFI. */
  const spineStep = (elements(book).indexOf(spine) + 1) * 2

  // Going back and forth within a chapter is the usual case.
  let last = { index: -1, html: null }
  const chapter = async (index) => {
    if (last.index !== index) {
      if (!names[index]) throw new Error('This place is not in the book')
      const html = child(await xml(names[index]), 'html')
      if (!child(html, 'body')) throw new Error('This chapter cannot be read')
      last = { index, html }
    }
    return last.html
  }

  return {
    /** KOReader's name for a place of Readahead's. */
    async toTheirs(cfi) {
      const place = readCfi(cfi)
      const html = await chapter(place.spine)
      return toPointer(place.spine, shown(child(html, 'body'), fromCfi(html, place)))
    },
    /** And back. null for what is no place in this book. */
    async toMine(pointer) {
      const [, number, path] = /^\/body(?:\[1\])?\/DocFragment(?:\[(\d+)\])?(.*)$/.exec(pointer) ?? []
      const index = Number(number ?? 1) - 1
      if (path === undefined || !names[index]) return null
      const html = await chapter(index)
      const place = fromPointer(html, path)
      return toCfi(spineStep, index, place.node === html ? { node: child(html, 'body'), offset: 0 } : place)
    },
    /** For a place that is only known by how far it is, 0 to 1. Readahead counts that in bytes of the chapters. */
    async atProgress(progress) {
      const sizes = names.map((name, i) => (name && items[i].attrs.linear !== 'no' ? zip.sizes.get(name) : 0))
      let left = progress * sizes.reduce((a, b) => a + b, 0)
      let index = sizes.findIndex((size) => size > 0 && (left -= size) < 0)
      if (index < 0) index = sizes.findLastIndex((size) => size > 0)
      const part = Math.min(1, Math.max(0, 1 + left / sizes[index]))
      const html = await chapter(index)
      const body = child(html, 'body')
      const texts = [...walk(body)].filter((n) => isText(n) && !isBlank(n.text))
      let letters = part * texts.reduce((n, t) => n + t.text.length, 0)
      const node = texts.find((t) => (letters -= t.text.length) < 0)
      return toCfi(spineStep, index, node ? { node, offset: Math.max(0, Math.floor(node.text.length + letters)) } : { node: body, offset: 0 })
    },
    /** Whether two places are about a page apart or less. */
    async isNear(a, b) {
      const [x, y] = [readCfi(a), readCfi(b)]
      if (x.spine !== y.spine) return false
      const html = await chapter(x.spine)
      const body = child(html, 'body')
      return Math.abs(lettersBefore(body, fromCfi(html, x)) - lettersBefore(body, fromCfi(html, y))) <= A_PAGE
    },
  }
}

const safeDecode = (path) => {
  try {
    return decodeURIComponent(path)
  } catch {
    return path
  }
}

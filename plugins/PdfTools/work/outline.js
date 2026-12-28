// The contents of a PDF, which readers show beside the pages, and the links between its pages.

import { addAnnotation, annotationsOf, arrayIn, dictIn, N, numbersIn, PDFArray, PDFDict, PDFRef, S, textIn } from './doc.js'
import { PDFHexString, PDFString } from '../lib/pdf-lib.js'

/** Which page a place in the PDF is on, from 0, or -1. */
export function placesOf(doc) {
  const numbers = new Map(doc.getPages().map((p, i) => [p.ref, i]))
  const named = new Map()
  const old = dictIn(doc.catalog, 'Dests')
  for (const [k] of old?.entries() ?? []) named.set(k.decodeText(), old.lookup(k))
  const walk = (node, deep) => {
    if (!node || deep > 20) return
    const names = arrayIn(node, 'Names')
    for (let i = 0; names && i + 1 < names.size(); i += 2) named.set(names.lookup(i)?.decodeText?.(), names.lookup(i + 1))
    const kids = arrayIn(node, 'Kids')
    for (let i = 0; kids && i < kids.size(); i++) walk(kids.lookup(i), deep + 1)
  }
  walk(dictIn(dictIn(doc.catalog, 'Names'), 'Dests'), 0)
  const place = (dest) => {
    if (dest instanceof PDFRef) dest = doc.context.lookup(dest)
    if (dest instanceof PDFString || dest instanceof PDFHexString || dest?.decodeText) dest = named.get(dest.decodeText())
    if (dest instanceof PDFDict) dest = dest.lookup(N('D'))
    if (!(dest instanceof PDFArray) || !dest.size()) return { page: -1 }
    const first = dest.get(0)
    const page = first instanceof PDFRef ? (numbers.get(first) ?? -1) : (first?.asNumber?.() ?? -1)
    return { page, rest: dest.asArray().slice(1) }
  }
  /** Where a link or an entry of the contents leads. */
  return (dict) => {
    const dest = dict.lookup(N('Dest'))
    if (dest) return place(dest)
    const action = dictIn(dict, 'A')
    return textIn(action, 'S') === 'GoTo' ? place(action.lookup(N('D'))) : { page: -1, isElsewhere: !!action }
  }
}

/** [{ title, level, page, open }], from the top. Entries that lead nowhere have the page of the one after them. */
export function readOutline(doc) {
  const out = []
  const placeOf = placesOf(doc)
  const seen = new Set()
  const walk = (dict, level) => {
    for (let it = dictIn(dict, 'First'); it && !seen.has(it) && out.length < 5000; it = dictIn(it, 'Next')) {
      seen.add(it)
      out.push({ title: textIn(it, 'Title').replace(/\s+/g, ' ').trim(), level, page: placeOf(it).page })
      walk(it, level + 1)
    }
  }
  const root = dictIn(doc.catalog, 'Outlines')
  if (root) walk(root, 1)
  for (let i = out.length - 2; i >= 0; i--) if (out[i].page < 0) out[i].page = out[i + 1].page
  return out.filter((o) => o.title && o.page >= 0)
}

export function writeOutline(doc, entries) {
  const { context } = doc
  const pages = doc.getPages()
  const list = entries.filter((e) => pages[e.page])
  if (!list.length) return void doc.catalog.delete(N('Outlines'))
  const root = { ref: context.nextRef(), kids: [], level: 0 }
  const line = [root]
  for (const e of list) {
    while (line.length > 1 && line.at(-1).level >= e.level) line.pop()
    const node = { ...e, ref: context.nextRef(), kids: [], parent: line.at(-1) }
    line.at(-1).kids.push(node)
    line.push(node)
  }
  const write = (node) => {
    node.kids.forEach((kid, i) => {
      const inside = kid.kids.length
      context.assign(
        kid.ref,
        context.obj({
          Title: S(kid.title),
          Parent: node.ref,
          Dest: [pages[kid.page].ref, 'XYZ', null, null, null],
          ...(i && { Prev: node.kids[i - 1].ref }),
          ...(i < node.kids.length - 1 && { Next: node.kids[i + 1].ref }),
          ...(inside && { First: kid.kids[0].ref, Last: kid.kids.at(-1).ref, Count: -inside }),
        }),
      )
      write(kid)
    })
  }
  write(root)
  context.assign(root.ref, context.obj({ Type: 'Outlines', First: root.kids[0].ref, Last: root.kids.at(-1).ref, Count: root.kids.length }))
  doc.catalog.set(N('Outlines'), root.ref)
}

/**
 * Copy pages of `from` to `doc`, at `at` or at the end. Links between them lead to the copies, and those to other pages go:
 * they would bring these pages with them.
 */
export async function bring(doc, from, numbers, at = doc.getPageCount()) {
  const links = linksOut(from)
  const copies = numbers.length ? await doc.copyPages(from, numbers) : []
  copies.forEach((page, i) => doc.insertPage(at + i, page))
  const { context } = doc
  copies.forEach((page, i) => {
    for (const { at: k, to, rest } of links.get(numbers[i]) ?? []) {
      const target = numbers.indexOf(to)
      const link = annotationsOf(page)[k]
      if (target < 0 || !link) continue
      link.dict.set(N('Dest'), context.obj([copies[target].ref, ...rest.map((r) => (r instanceof PDFRef ? null : r))]))
    }
  })
  adoptFields(doc, copies)
  return copies
}

/** Take the links between pages out of a PDF that is copied from, and remember them: page → [{ at, to, rest }]. */
const taken = new WeakMap()
function linksOut(doc) {
  if (taken.has(doc)) return taken.get(doc)
  const placeOf = placesOf(doc)
  const found = new Map()
  doc.getPages().forEach((page, i) => {
    page.node.delete(N('B'))
    annotationsOf(page).forEach(({ dict, type }, at) => {
      dict.delete(N('P'))
      if (type !== 'Link') return
      const { page: to, rest, isElsewhere } = placeOf(dict)
      if (isElsewhere) return
      dict.delete(N('Dest'))
      dict.delete(N('A'))
      if (to >= 0) found.set(i, [...(found.get(i) ?? []), { at, to, rest: rest ?? [] }])
    })
  })
  taken.set(doc, found)
  return found
}

/** Fields on pages that were copied can still be filled in. */
export function adoptFields(doc, pages) {
  const roots = new Set()
  for (const page of pages)
    for (const { ref, dict, type } of annotationsOf(page)) {
      if (type !== 'Widget' || !(ref instanceof PDFRef)) continue
      let [root, it] = [ref, dict]
      for (let i = 0; i < 20 && it.get(N('Parent')) instanceof PDFRef; i++) {
        root = it.get(N('Parent'))
        it = doc.context.lookup(root)
      }
      roots.add(root)
    }
  if (!roots.size) return
  const fields = doc.catalog.getOrCreateAcroForm().dict
  const list = arrayIn(fields, 'Fields')
  const has = new Set(list.asArray())
  for (const ref of roots) if (!has.has(ref)) list.push(ref)
}

export function addLink(page, rect, { to, url }) {
  const { context } = page.doc
  addAnnotation(page, { Subtype: 'Link', Rect: rect, Border: [0, 0, 0], ...(url ? { A: context.obj({ Type: 'Action', S: 'URI', URI: PDFString.of(encodeURI(decodeSafely(url))) }) } : { Dest: [to.ref, 'XYZ', null, null, null] }) })
}
const decodeSafely = (url) => {
  try {
    return decodeURI(url)
  } catch {
    return url
  }
}
export { numbersIn }

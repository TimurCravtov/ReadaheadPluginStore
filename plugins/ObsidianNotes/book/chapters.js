// The chapter of each section of an EPUB, as its table of contents calls it.
import { decodeXmlBytes, findAll, findFirst, getAttr, parseXml, textContent } from './xml.js'
import { openZip, unpack } from './zip.js'

/** The address `href` in a file, from the top of the book. */
function pathFrom(file, href) {
  const parts = file.split('/').slice(0, -1)
  let path = href.split('#')[0]
  try {
    path = decodeURIComponent(path)
  } catch {
    // It is written as it is.
  }
  for (const part of path.split('/')) {
    if (part === '..') parts.pop()
    else if (part && part !== '.') parts.push(part)
  }
  return parts.join('/')
}
const words = (node) => textContent(node).replace(/\s+/g, ' ').trim()
const children = (node, name) => (node?.children ?? []).filter((c) => c.type === 'element' && c.local === name)

/** Every line of the contents, with the parts it is in before it: [[file, 'Part One · IV']]. */
function fromNav(nav, file) {
  const lines = []
  const walk = (list, within) => {
    for (const item of children(list, 'li')) {
      const link = item.children.find((c) => c.type === 'element' && (c.local === 'a' || c.local === 'span'))
      const label = link ? words(link) : ''
      const all = label ? [...within, label] : within
      if (label && link.local === 'a' && getAttr(link, 'href')) lines.push([pathFrom(file, getAttr(link, 'href')), all.join(' · ')])
      for (const inner of children(item, 'ol')) walk(inner, all)
    }
  }
  const toc = findAll(nav, 'nav').find((n) => /\btoc\b/.test(getAttr(n, 'epub:type') ?? '')) ?? findFirst(nav, 'nav')
  for (const list of children(toc, 'ol')) walk(list, [])
  return lines
}
function fromNcx(ncx, file) {
  const lines = []
  const walk = (node, within) => {
    for (const point of children(node, 'navpoint')) {
      const label = words(children(point, 'navlabel')[0])
      const all = label ? [...within, label] : within
      const src = getAttr(children(point, 'content')[0], 'src')
      if (label && src) lines.push([pathFrom(file, src), all.join(' · ')])
      walk(point, all)
    }
  }
  walk(findFirst(ncx, 'navmap'), [])
  return lines
}

/** The chapters of an EPUB's sections, '' where there is none. */
export async function chaptersOf(bytes) {
  const zip = openZip(bytes)
  const read = async (name) => (zip.has(name) ? parseXml(decodeXmlBytes(await unpack(zip.get(name)))) : null)
  const opf = getAttr(findFirst(await read('META-INF/container.xml'), 'rootfile'), 'full-path')
  const book = await read(opf)
  const items = new Map(findAll(findFirst(book, 'manifest'), 'item').map((i) => [getAttr(i, 'id'), { file: pathFrom(opf, getAttr(i, 'href') ?? ''), is: getAttr(i, 'properties') ?? '', type: getAttr(i, 'media-type') }]))
  const spine = findFirst(book, 'spine')
  const sections = findAll(spine, 'itemref').map((r) => items.get(getAttr(r, 'idref'))?.file)
  const all = [...items.values()]
  const nav = all.find((i) => /\bnav\b/.test(i.is))
  const ncx = items.get(getAttr(spine, 'toc')) ?? all.find((i) => i.type === 'application/x-dtbncx+xml')
  let lines = nav ? fromNav(await read(nav.file), nav.file) : []
  if (!lines.length && ncx) lines = fromNcx(await read(ncx.file), ncx.file)
  // A section with several lines is called by the first: a passage's own one cannot be known.
  const named = new Map()
  for (const [file, label] of lines) if (!named.has(file)) named.set(file, label)
  let now = ''
  return sections.map((file) => (now = named.get(file) ?? now))
}

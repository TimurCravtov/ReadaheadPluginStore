// Reads an EPUB: its chapters in order, and the sentences in them, each with its place, so that it can be marked there.
import { decodeXmlBytes, findAll, findFirst, getAttr, parseXml, textContent } from './xml.js'
import { openZip, unpack } from './zip.js'

const BLOCKS = new Set('address article aside blockquote body caption center dd details div dl dt fieldset figcaption figure footer form h1 h2 h3 h4 h5 h6 header hr li main nav ol p pre section summary table tbody td tfoot th thead tr ul'.split(' '))
/** What nobody reads out. */
const SILENT = new Set(['script', 'style', 'svg', 'math', 'rt', 'rp', 'audio', 'video', 'object', 'iframe', 'sup', 'head', 'template'])
/** Only fonts may be scrambled with these: anything else that is, is locked. */
const FOR_FONTS = ['http://www.idpf.org/2008/embedding', 'http://ns.adobe.com/pdf/enc#RC']

const typesOf = (node) => `${getAttr(node, 'epub:type') ?? ''} ${getAttr(node, 'role') ?? ''}`
const isSilent = (node) => node.type === 'raw' || (node.type === 'element' && (SILENT.has(node.local) || /noteref|pagebreak/.test(typesOf(node))))

/** The address `href` in a file, from the top of the book. */
export function pathFrom(file, href) {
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

/** The words of a node, as long as the text in it: what is not read out is spaces, so that places stay right. */
function wordsOf(node) {
  if (node.type === 'text' || node.type === 'cdata') return node.value
  if (node.type !== 'element') return ''
  return isSilent(node) ? ' '.repeat(lengthOf(node)) : node.children.map(wordsOf).join('')
}
const lengthOf = (node) => (node.type === 'text' || node.type === 'cdata' ? node.value.length : node.type === 'element' ? node.children.reduce((sum, c) => sum + lengthOf(c), 0) : 0)

/** Where sentences end in `text`. */
function endsIn(text, language) {
  if (typeof Intl.Segmenter === 'function') {
    try {
      return [...new Intl.Segmenter(language || undefined, { granularity: 'sentence' }).segment(text)].map((s) => s.index + s.segment.length)
    } catch {
      // A language written in a way it does not know.
      if (language) return endsIn(text, '')
    }
  }
  return [...text.matchAll(/[.!?…。！？]+["'”’»)\]]*\s+|$/g)].map((m) => m.index + m[0].length)
}

/** The sentences in a chapter: [{ text, block, run, from, to }], from one letter to another in a run of nodes beside each other. */
function sentencesIn(body, language) {
  const list = []
  function addRun(parent, start, end) {
    let nodes = parent.children.slice(start, end)
    // Into what is around all of it, such as <p><span>…</span></p>.
    for (;;) {
      const real = nodes.filter((n) => (n.type === 'text' ? n.value.trim() : n.type !== 'raw'))
      if (real.length !== 1 || real[0].type !== 'element' || isSilent(real[0]) || !real[0].children.length) break
      parent = real[0]
      ;[start, end, nodes] = [0, parent.children.length, parent.children]
    }
    const words = nodes.map(wordsOf)
    const text = words.join('')
    if (!/[\p{L}\p{N}]/u.test(text)) return
    // A sentence can only end between nodes or in a text: where it does not, it goes on into the next one.
    const inText = (at) => {
      let from = 0
      for (const [i, w] of words.entries()) {
        if (at === from) return true
        if (at < from + w.length) return nodes[i].type === 'text'
        from += w.length
      }
      return true
    }
    const run = { parent, start, end }
    let from = 0
    let isFirst = true
    // A line that ends in the file is no end of a sentence.
    const ends = endsIn(text.replace(/\s/g, ' '), language).filter(inText)
    for (const to of ends) {
      const own = text.slice(from, to)
      // What has no words in it, such as a dash, is with the one before.
      if (!/[\p{L}\p{N}]/u.test(own)) {
        if (!isFirst) list.at(-1).to = to
        continue
      }
      list.push({ text: own.replace(/\s+/g, ' ').trim(), block: isFirst, run, from, to })
      isFirst = false
      from = to
    }
  }
  function walk(node) {
    if (isSilent(node)) return
    let start = -1
    node.children.forEach((child, i) => {
      const isBlock = child.type === 'element' && (BLOCKS.has(child.local) || holdsBlock(child))
      if (isBlock || child.local === 'br') {
        if (start >= 0) addRun(node, start, i)
        start = -1
        if (isBlock) walk(child)
      } else if (start < 0) start = i
    })
    if (start >= 0) addRun(node, start, node.children.length)
  }
  const holdsBlock = (node) => node.children?.some((c) => c.type === 'element' && (BLOCKS.has(c.local) || holdsBlock(c)))
  walk(body)
  return list
}

/** Rejected with a `reason` of 'protected' if it is locked. */
export async function openBook(bytes) {
  const files = openZip(bytes)
  const textOf = async (path) => decodeXmlBytes(await unpack(files.get(path)))
  const locks = files.has('META-INF/encryption.xml') ? findAll(parseXml(await textOf('META-INF/encryption.xml')), 'encryptionmethod').map((n) => getAttr(n, 'Algorithm')) : []
  if (files.has('META-INF/rights.xml') || locks.some((way) => !FOR_FONTS.includes(way))) throw Object.assign(new Error('The book is protected'), { reason: 'protected' })
  const container = parseXml(await textOf('META-INF/container.xml'))
  const opfPath = getAttr(findFirst(container, 'rootfile'), 'full-path')
  const opf = parseXml(await textOf(opfPath), { htmlVoid: false })
  const items = new Map(findAll(findFirst(opf, 'manifest'), 'item').map((node) => [getAttr(node, 'id'), node]))
  const about = (name) => textContent(findFirst(findFirst(opf, 'metadata'), name) ?? null).trim()
  const language = about('language')
  const sections = []
  for (const ref of findAll(findFirst(opf, 'spine'), 'itemref')) {
    const item = items.get(getAttr(ref, 'idref'))
    const path = item && pathFrom(opfPath, getAttr(item, 'href') ?? '')
    if (!path || !files.has(path) || !/html/.test(getAttr(item, 'media-type') ?? '') || /\bnav\b/.test(getAttr(item, 'properties') ?? '')) continue
    const tree = parseXml(await textOf(path))
    const body = findFirst(tree, 'body')
    if (body) sections.push({ path, item, tree, sentences: sentencesIn(body, language) })
  }
  return { files, opfPath, opf, items, language, title: about('title'), textOf, sections, hasSound: [...items.values()].some((n) => getAttr(n, 'media-overlay')) }
}

/** The sentences of all the chapters, for the matcher. */
export const sentencesOf = (book) => book.sections.flatMap((section, n) => section.sentences.map((s, i) => ({ ...s, section: n, opens: !i })))

// Puts the recording into the book as EPUB 3 has it (media overlays): every sentence gets an id, each chapter a list of when
// each of them is said, and the sound is cut so that a chapter has its own.
import { escapeAttr, escapeXml, findAll, findFirst, getAttr, parseXml, serializeXml, setAttr, textContent } from './xml.js'
import { pathFrom } from './read.js'
import { packedOf, zipOf } from './zip.js'

const FOLDER = 'audiobook'
/** Seconds of the pause before a sentence that are with it, and at the two ends of a piece of sound. */
const LEAD = 0.1
const MARGIN = 0.3

const element = (name, attrs, children = []) => ({ type: 'element', name, local: name.replace(/^.*:/, '').toLowerCase(), attrs: Object.entries(attrs), children, selfClosing: !children.length })
const text = (value) => ({ type: 'text', value })
const clock = (s) => `${Math.floor(s / 3600)}:${String(Math.floor(s / 60) % 60).padStart(2, '0')}:${(s % 60).toFixed(3).padStart(6, '0')}`

/** Put `marks` ([{ from, to, id }]) around their letters in a run of nodes. They are in order, and each begins and ends between nodes or in a text. */
function wrap({ parent, start, end }, marks) {
  const nodes = parent.children.slice(start, end)
  const prefix = parent.name.includes(':') ? parent.name.replace(/:.*$/, ':') : ''
  const out = []
  let at = 0
  const lengthOf = (n) => (n.type === 'text' || n.type === 'cdata' ? n.value.length : (n.children ?? []).reduce((sum, c) => sum + lengthOf(c), 0))
  const place = (node, from) => {
    const mark = marks.find((m) => from >= m.from && from < m.to)
    if (!mark) return void out.push(node)
    if (!mark.span) out.push((mark.span = element(`${prefix}span`, { id: mark.id })))
    mark.span.selfClosing = false
    mark.span.children.push(node)
  }
  for (const node of nodes) {
    const long = lengthOf(node)
    if (node.type !== 'text') place(node, at)
    else {
      const cuts = [at, ...marks.flatMap((m) => [m.from, m.to]).filter((c) => c > at && c < at + long), at + long].sort((a, b) => a - b)
      for (let i = 0; i + 1 < cuts.length; i++) if (cuts[i + 1] > cuts[i]) place(text(node.value.slice(cuts[i] - at, cuts[i + 1] - at)), cuts[i])
    }
    at += long
  }
  return out
}

/** An EPUB 2 has only the older kind of contents (NCX), and a book with sound has to have the newer one. */
async function contentsFor(book, folder) {
  const ncx = [...book.items.values()].find((n) => /ncx/.test(getAttr(n, 'media-type') ?? ''))
  const ncxPath = ncx && pathFrom(book.opfPath, getAttr(ncx, 'href'))
  const list = (node) => {
    const points = (node?.children ?? []).filter((c) => c.local === 'navpoint')
    return points.length ? `<ol>${points.map((p) => `<li><a href="${escapeAttr(relative(`${folder}nav.xhtml`, ncxPath, getAttr(findFirst(p, 'content'), 'src') ?? ''))}">${escapeXml(textContent(findFirst(p, 'text')).trim() || '–')}</a>${list(p)}</li>`).join('')}</ol>` : ''
  }
  const map = ncxPath && book.files.has(ncxPath) ? list(findFirst(parseXml(await book.textOf(ncxPath)), 'navmap')) : ''
  const body = map || `<ol><li><a href="${escapeAttr(relative(`${folder}nav.xhtml`, book.sections[0].path, ''))}">${escapeXml(book.title || '–')}</a></li></ol>`
  return `<?xml version="1.0" encoding="utf-8"?>\n<html xmlns="http://www.w3.org/1999/xhtml" xmlns:epub="http://www.idpf.org/2007/ops"><head><title>${escapeXml(book.title)}</title></head><body><nav epub:type="toc">${body}</nav></body></html>`
}
const encoded = (path) => path.split('/').map(encodeURIComponent).join('/')
/** The address, from `file`, of what `href` is in `from`. */
function relative(file, from, href) {
  const target = href ? pathFrom(from, href) : from
  const hash = href.includes('#') ? href.slice(href.indexOf('#')) : ''
  return '../'.repeat(file.split('/').length - 1) + encoded(target) + hash
}

/**
 * The book with its sound, as the bytes of an EPUB. `found`: for each of the book's sentences { file, from, to } or null.
 * `title`: its new name. `cut(file, from, to)` gives { bytes, from, type, ending }: that piece of a recording. `onPart`:
 * how far it is, from 0 to 1.
 */
export async function withSound(book, found, { title, cut, onPart }) {
  const folder = book.opfPath.includes('/') ? book.opfPath.replace(/[^/]*$/, '') : ''
  const manifest = findFirst(book.opf, 'manifest')
  const metadata = findFirst(book.opf, 'metadata')
  const named = (node, name) => (node.name.includes(':') ? node.name.replace(/:.*$/, ':') : '') + name
  const added = []
  const addItem = (id, href, type, more = {}) => manifest.children.push(text('\n    '), element(named(manifest, 'item'), { id, href, 'media-type': type, ...more }))
  const addMeta = (attrs, value) => metadata.children.push(text('\n    '), element(named(metadata, 'meta'), attrs, [text(value)]))

  let index = 0
  let whole = 0
  for (const [n, section] of book.sections.entries()) {
    const own = section.sentences.map((s, i) => ({ s, at: found[index + i] })).filter(({ at }) => at)
    index += section.sentences.length
    onPart?.(n / book.sections.length)
    if (!own.length) continue
    // ---- The ids
    const source = serializeXml(section.tree)
    let prefix = 'said'
    while (source.includes(`id="${prefix}`)) prefix += 'x'
    const runs = new Map()
    own.forEach(({ s }, i) => {
      const marks = runs.get(s.run) ?? runs.set(s.run, []).get(s.run)
      marks.push({ from: s.from, to: s.to, id: `${prefix}${i + 1}` })
    })
    // From the last to the first, so that the places of the others stay right.
    for (const [run, marks] of [...runs].reverse()) run.parent.children.splice(run.start, run.end - run.start, ...wrap(run, marks))
    // ---- The sound, a piece of each file that has some of the chapter
    const pieces = []
    own.forEach(({ at }, i) => {
      if (pieces.at(-1)?.file !== at.file) pieces.push({ file: at.file, from: Math.max(0, at.from - MARGIN), to: 0, all: [] })
      const piece = pieces.at(-1)
      piece.all.push({ id: `${prefix}${i + 1}`, ...at })
      piece.to = at.to + MARGIN
    })
    const pars = []
    let seconds = 0
    for (const [k, piece] of pieces.entries()) {
      const sound = await cut(piece.file, piece.from, piece.to)
      const name = `${FOLDER}/chapter-${n + 1}${pieces.length > 1 ? `-${k + 1}` : ''}.${sound.ending}`
      added.push(await packedOf(folder + name, sound.bytes))
      addItem(`audiobook-sound-${n + 1}-${k + 1}`, name, sound.type)
      piece.all.forEach(({ id, from, to }, i) => {
        // The next one begins where this one ends: what is between them belongs to neither, but is heard.
        const begin = Math.max(0, from - LEAD - sound.from)
        const end = Math.max(begin + 0.05, Math.min(to, (piece.all[i + 1]?.from ?? Infinity) - LEAD) - sound.from)
        seconds += end - begin
        pars.push(`    <par id="p${pars.length + 1}"><text src="${escapeAttr(relative(`${FOLDER}/x`, section.path.slice(folder.length), ''))}#${id}"/><audio src="${escapeAttr(name.slice(FOLDER.length + 1))}" clipBegin="${clock(begin)}" clipEnd="${clock(end)}"/></par>`)
      })
    }
    const smil = `<?xml version="1.0" encoding="utf-8"?>\n<smil xmlns="http://www.w3.org/ns/SMIL" version="3.0">\n  <body>\n${pars.join('\n')}\n  </body>\n</smil>\n`
    const id = `audiobook-${n + 1}`
    added.push(await packedOf(`${folder}${FOLDER}/chapter-${n + 1}.smil`, smil))
    addItem(id, `${FOLDER}/chapter-${n + 1}.smil`, 'application/smil+xml')
    addMeta({ property: 'media:duration', refines: `#${id}` }, clock(seconds))
    setAttr(section.item, 'media-overlay', id)
    whole += seconds
    book.files.set(section.path, await packedOf(section.path, serializeXml(section.tree)))
  }

  // ---- What the book says about itself
  const name = findFirst(metadata, 'title')
  if (name && title) name.children = [text(title)]
  addMeta({ property: 'media:duration' }, clock(whole))
  addMeta({ property: 'media:active-class' }, '-epub-media-overlay-active')
  const top = findFirst(book.opf, 'package')
  if (!/^3/.test(getAttr(top, 'version') ?? '')) {
    setAttr(top, 'version', '3.0')
    added.push(await packedOf(`${folder}${FOLDER}/nav.xhtml`, await contentsFor(book, `${folder}${FOLDER}/`)))
    addItem('audiobook-nav', `${FOLDER}/nav.xhtml`, 'application/xhtml+xml', { properties: 'nav' })
    addMeta({ property: 'dcterms:modified' }, new Date().toISOString().replace(/\.\d+Z$/, 'Z'))
  }
  book.files.set(book.opfPath, await packedOf(book.opfPath, serializeXml(book.opf)))
  const all = [...book.files.values()]
  // This one has to be the first, and not packed.
  const first = await packedOf('mimetype', 'application/epub+zip')
  onPart?.(1)
  return zipOf([first, ...all.filter((f) => f.name !== 'mimetype'), ...added])
}

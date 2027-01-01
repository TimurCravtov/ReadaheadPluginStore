// Just enough XML to count the elements and letters of a chapter: a plugin has no DOMParser.
//
// An element is { tag, attrs, kids, parent }, and a text { text, raw, parent }. `raw` is the text as in the file, which
// KOReader goes by where it cuts a long one. Comments are left out, but the texts on either side stay apart, as in
// KOReader and in a browser.

const NAMED = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'", nbsp: '\u00a0' }
/** Without an end, in the HTML that some books have in place of XHTML. */
const EMPTY = new Set(['area', 'base', 'br', 'col', 'embed', 'hr', 'img', 'input', 'link', 'meta', 'param', 'source', 'track', 'wbr'])

/** Only the length of a text and where its spaces are matter here, so any other named character is one letter. */
export const decode = (text) =>
  text.replace(/&(?:#x([0-9a-f]+)|#(\d+)|([a-z][a-z0-9]*));/gi, (whole, hex, decimal, name) => {
    if (name) return NAMED[name] ?? '\ufffd'
    const code = hex ? parseInt(hex, 16) : Number(decimal)
    return code <= 0x10ffff ? String.fromCodePoint(code) : whole
  })

export function textOf(bytes) {
  const start = new TextDecoder('latin1').decode(bytes.subarray(0, 200))
  const named = bytes[0] === 0xff && bytes[1] === 0xfe ? 'utf-16le' : bytes[0] === 0xfe && bytes[1] === 0xff ? 'utf-16be' : /^\s*<\?xml[^>]*encoding=["']([\w-]+)/.exec(start)?.[1]
  let decoder
  try {
    decoder = new TextDecoder(named || 'utf-8')
  } catch {
    decoder = new TextDecoder()
  }
  return decoder.decode(bytes).replace(/\r\n?/g, '\n')
}

export function parseXml(source) {
  const root = { tag: '', attrs: {}, kids: [], parent: null }
  let into = root
  const addText = (raw, text) => raw && into.kids.push({ text, raw, parent: into })
  const parts = /<!--[\s\S]*?(?:-->|$)|<!\[CDATA\[([\s\S]*?)(?:\]\]>|$)|<\?[\s\S]*?(?:\?>|$)|<!(?:[^>[]|\[[\s\S]*?\]\s*(?=>))*>|<\/([^\s>]+)\s*>|<([a-z_][^\s/>]*)((?:"[^"]*"|'[^']*'|[^>"'])*?)(\/?)>/gi
  let from = 0
  for (const m of source.matchAll(parts)) {
    const before = source.slice(from, m.index)
    addText(before, decode(before))
    from = m.index + m[0].length
    const [, cdata, closes, opens, rest, isEmpty] = m
    if (cdata !== undefined) addText(cdata, cdata)
    else if (closes) {
      const tag = local(closes)
      let at = into
      while (at && at.tag !== tag) at = at.parent
      if (at) into = at.parent
    } else if (opens) {
      const element = { tag: local(opens), attrs: {}, kids: [], parent: into }
      for (const [, name, a, b] of rest.matchAll(/([^\s=]+)\s*=\s*(?:"([^"]*)"|'([^']*)')/g)) element.attrs[local(name)] = decode(a ?? b)
      into.kids.push(element)
      if (!isEmpty && !EMPTY.has(element.tag)) into = element
    }
  }
  const after = source.slice(from)
  addText(after, decode(after))
  return root
}

const local = (name) => name.slice(name.indexOf(':') + 1).toLowerCase()

export const elements = (node) => node.kids.filter((k) => k.tag !== undefined)
export const child = (node, tag) => node?.kids.find((k) => k.tag === tag)

/** Everything in a node, in the order of the book. */
export function* walk(node) {
  for (const kid of node.kids) {
    yield kid
    if (kid.tag !== undefined) yield* walk(kid)
  }
}

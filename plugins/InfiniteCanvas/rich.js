// Markdown and math in the words of a card, as in the app's own notes: `**bold**`, lists, `$x^2$`, `$$ … $$`.
//
// marked reads the Markdown and KaTeX the math. Both are loaded the first time a card needs them: many never do. What
// marked finds is made into elements here, so HTML in a card is only ever shown as it is written.

/** `$x$`: no space just inside the dollars and no digit after them, so "$5 and $10" stays money. */
const INLINE = /^\$(?![\s$])((?:\\.|[^\\$\n])*?(?:\\.|[^\\$\s]))\$(?![\d$])/
/** `$$x$$` in the middle of a line. */
const DISPLAY = /^\$\$((?:\\.|[^\\$\n])+?)\$\$/
/** `$$ … $$` on lines of its own. No blank line inside: one left open takes no more than its paragraph. */
const BLOCK = /^ {0,3}\$\$((?:(?!\$\$|\n[ \t]*\n)[\s\S])+?)\$\$[ \t]*(?=\n|$)/

/** Whether words may read differently as Markdown. Plain ones are shown as they are, and load nothing. */
const mayBeRich = (text) =>
  /[\\`*_~#>[\]$|<&]|https?:\/\/|www\.|^\s*(?:[-+]|\d+[.)])\s|^(?: {4}|\t)|^\s*(?:-{3,}|=+)\s*$/m.test(text)
const safe = (url) => /^(?:https?|mailto):/i.test(url)

const MATH = [
  {
    name: 'blockMath',
    level: 'block',
    start: (src) => src.match(/^ {0,3}\$\$/m)?.index,
    tokenizer(src) {
      const m = BLOCK.exec(src)
      if (m) return { type: 'blockMath', raw: m[0], text: m[1].trim() }
    },
  },
  {
    name: 'inlineMath',
    level: 'inline',
    // Not a `\$`, which is a dollar sign.
    start: (src) => src.match(/(?<!\\)\$/)?.index,
    tokenizer(src) {
      const display = DISPLAY.exec(src)
      const m = display ?? INLINE.exec(src)
      if (m) return { type: 'inlineMath', raw: m[0], text: m[1], display: !!display }
    },
  },
]

/** `later()` is called when words that were shown as written can be drawn: once what reads them is here. */
export function richIn(api, later) {
  const { el } = api
  let marked = null
  let katex = null
  const loading = {}
  const load = (what, get) => (loading[what] ??= get().then(later, (e) => console.error(e)))
  const loadMarked = () =>
    load('marked', async () => {
      const { Marked } = await import('./marked/marked.js')
      // A new line is a new line.
      marked = new Marked({ gfm: true, breaks: true, extensions: MATH })
    })
  const loadKatex = () =>
    load('katex', async () => {
      const [{ render }, { katexLook }] = await Promise.all([import('./katex/katex.js'), import('./katex/look.js')])
      if (!document.getElementById('katex')) document.head.append(el('style', { id: 'katex' }, katexLook((name) => api.asset(`katex/fonts/${name}`))))
      katex = render
    })

  function math(tex, display) {
    const node = el('span', { class: display ? 'math display' : 'math' }, tex)
    if (!katex) return loadKatex(), node
    try {
      katex(tex, node, { displayMode: display, throwOnError: false, trust: false, strict: 'ignore', maxSize: 20, maxExpand: 300, errorColor: 'currentColor' })
    } catch {
      node.textContent = tex
    }
    return node
  }

  const all = (tokens) => (tokens ?? []).map(one)
  const words = (x) => (x.tokens ? all(x.tokens) : x.text)
  const link = (href, inside) => (safe(href) ? el('a', { href, title: href, draggable: 'false', tabindex: '-1' }, inside) : inside)
  const cell = (tag) => (c) => el(tag, c.align ? { style: `text-align: ${c.align}` } : {}, all(c.tokens))
  const MADE = {
    space: () => null,
    def: () => null,
    br: () => el('br'),
    hr: () => el('hr'),
    heading: (x) => el(`h${x.depth}`, {}, all(x.tokens)),
    paragraph: (x) => el('p', {}, all(x.tokens)),
    blockquote: (x) => el('blockquote', {}, all(x.tokens)),
    code: (x) => el('pre', {}, el('code', {}, x.text)),
    list: (x) => el(x.ordered ? 'ol' : 'ul', x.ordered && x.start !== 1 ? { start: x.start } : {}, x.items.map((i) => el('li', i.task ? { class: 'to-do' } : {}, all(i.tokens)))),
    checkbox: (x) => x.checked ? '☑ ' : '☐ ',
    table: (x) => el('table', {}, el('thead', {}, el('tr', {}, x.header.map(cell('th')))), el('tbody', {}, x.rows.map((r) => el('tr', {}, r.map(cell('td')))))),
    blockMath: (x) => math(x.text, true),
    inlineMath: (x) => math(x.text, x.display),
    strong: (x) => el('strong', {}, all(x.tokens)),
    em: (x) => el('em', {}, all(x.tokens)),
    del: (x) => el('del', {}, all(x.tokens)),
    codespan: (x) => el('code', {}, x.text),
    link: (x) => link(x.href, all(x.tokens)),
    // A picture from the web would tell its server that it is looked at, and a plugin cannot load one: a link to it.
    image: (x) => link(x.href, x.text || x.href),
  }
  const one = (token) => (MADE[token.type] ?? words)(token)

  /** Words as they read, for a card. `line`: they are one line, with no headings or lists. */
  return function rich(text = '', { line = false, ...attributes } = {}) {
    const plain = () => el('div', attributes, text)
    if (!mayBeRich(text)) return plain()
    if (!marked) return loadMarked(), plain()
    try {
      const tokens = line ? marked.Lexer.lexInline(text, marked.defaults) : marked.lexer(text)
      return el('div', { ...attributes, class: `${attributes.class} md` }, all(tokens))
    } catch (e) {
      console.error(e)
      return plain()
    }
  }
}

// FixationReader: bolds the first letters of every word, so the eye has something to land on.

const WORD = /\p{L}[\p{L}\p{M}'’-]*/gu
const SKIP = new Set(['SCRIPT', 'STYLE', 'PRE', 'CODE', 'KBD', 'SAMP', 'TEXTAREA', 'B', 'STRONG'])
const MARK = 'fr-fixation'

/** How many letters of a word to bold: one for a short word, a bit under half for a long one. */
export function fixationLength(word) {
  const n = [...word].length
  if (n <= 3) return 1
  return Math.ceil(n * 0.4)
}

/** A word as markup: its first letters in a <b>, the rest as they were. */
function boldStart(doc, word) {
  const letters = [...word]
  const n = fixationLength(word)
  const b = doc.createElement('b')
  b.className = MARK
  b.textContent = letters.slice(0, n).join('')
  const frag = doc.createDocumentFragment()
  frag.append(b, letters.slice(n).join(''))
  return frag
}

function textNodes(doc) {
  const walker = doc.createTreeWalker(doc.body, 4 /* NodeFilter.SHOW_TEXT */, {
    acceptNode(node) {
      if (!node.nodeValue.trim()) return 2 /* FILTER_REJECT */
      for (let el = node.parentElement; el; el = el.parentElement) {
        if (SKIP.has(el.tagName) || el.classList.contains(MARK)) return 2
      }
      return 1 /* FILTER_ACCEPT */
    },
  })
  const nodes = []
  for (let n = walker.nextNode(); n; n = walker.nextNode()) nodes.push(n)
  return nodes
}

export function apply(doc) {
  if (!doc?.body || doc.body.querySelector('.' + MARK)) return
  for (const node of textNodes(doc)) {
    const text = node.nodeValue
    const frag = doc.createDocumentFragment()
    let last = 0
    for (const m of text.matchAll(WORD)) {
      if (m.index > last) frag.append(text.slice(last, m.index))
      frag.append(boldStart(doc, m[0]))
      last = m.index + m[0].length
    }
    if (last === 0) continue
    if (last < text.length) frag.append(text.slice(last))
    node.replaceWith(frag)
  }
}

export function remove(doc) {
  if (!doc?.body) return
  for (const b of [...doc.body.querySelectorAll('.' + MARK)]) b.replaceWith(b.textContent)
  doc.body.normalize()
}

export default {
  docs: new Set(),
  enabled: true,

  onload(api) {
    this.api = api
    // `section-load` fires each time a chapter is put on the page, with that chapter's document.
    this.off = api.on('section-load', ({ doc }) => {
      this.docs.add(doc)
      if (this.enabled) apply(doc)
    })
    api.addCommand({
      id: 'toggle',
      name: 'Toggle bold word starts',
      run: () => {
        this.enabled = !this.enabled
        for (const doc of this.docs) (this.enabled ? apply : remove)(doc)
      },
    })
  },

  onunload() {
    this.off?.()
    for (const doc of this.docs) remove(doc)
    this.docs.clear()
  },
}

// What a tool made beside the PDF: parts of it, a text, a table, pictures. And keeping the PDF itself.

import { icon } from '../icons.js'

const sizeOf = (b) => (b < 1000 ? `${b} bytes` : b < 1e6 ? `${Math.round(b / 1000)} KB` : `${(b / 1e6).toFixed(1)} MB`)
const IN_LIBRARY = /\.(pdf|cbz|txt|md|csv)$/i
const said = (e) => (e?.isSaid || e?.constructor === Error ? e.message : 'It could not be added')

export function showResults(api, { files, note }) {
  const { el } = api
  api.openDialog({
    title: note || (files.length === 1 ? 'Here it is' : `${files.length} files`), width: 620,
    open(element, close) {
      const rows = files.map((f) => {
        const words = f.isText ? new TextDecoder().decode(f.bytes) : ''
        const state = el('span', { class: 'state' })
        const add = async () => {
          if (f.book) return
          button.disabled = true
          try {
            f.book = (await api.library.add(f.name, f.bytes)).book
            button.replaceChildren('Open')
            button.onclick = () => {
              close()
              api.library.open(f.book.id)
            }
            state.replaceChildren(icon('check', 14), 'In the library')
          } catch (e) {
            console.warn('A file could not be added:', e)
            api.notice(said(e))
          }
          button.disabled = false
        }
        const button = el('button', { onclick: add }, 'Add to library')
        const others = f.isText
          ? [el('button', { onclick: async () => (await api.saveFile(f.name, words)) && api.notice(`Saved ${f.name}`) }, 'Save as a file'), el('button', { class: 'ghost', async onclick() {
              try {
                await navigator.clipboard.writeText(words)
              } catch {
                // A frame may not be let at the clipboard this way.
                area.select()
                document.execCommand('copy')
              }
              api.notice('Copied')
            } }, 'Copy')]
          : []
        const area = f.isText && files.length < 4 ? el('textarea', { class: 'words', readonly: true, rows: files.length === 1 ? 14 : 6, 'aria-label': f.name }) : null
        if (area) area.value = words.length > 200000 ? `${words.slice(0, 200000)}…` : words
        return { add, node: el('div', { class: 'made' }, el('div', { class: 'made-top' }, el('span', { class: 'who' }, el('b', {}, f.name), el('small', { class: 'ra-quiet' }, [f.pages ? `${f.pages} ${f.pages === 1 ? 'page' : 'pages'}` : '', sizeOf(f.bytes.length)].filter(Boolean).join(', ')), state), others, IN_LIBRARY.test(f.name) ? button : null), area) }
      })
      const all = files.filter((f) => IN_LIBRARY.test(f.name)).length > 1 && el('button', { class: 'ra-main', async onclick() {
        all.disabled = true
        for (const r of rows) await r.add()
        all.textContent = 'All in the library'
      } }, 'Add all to the library')
      element.append(el('div', { class: 'mades' }, rows.map((r) => r.node)), el('div', { class: 'ra-buttons' }, el('button', { onclick: close }, 'Done'), all || null))
    },
  })
}

/** Asks for a name, and puts the PDF in the library beside the one it was made from. */
export function askSave(api, { name, pages, size, isLocked, make }) {
  const { el } = api
  return new Promise((done) => {
    let saved = null
    api.openDialog({
      title: 'Save to the library', width: 460,
      open(element, close) {
        const input = el('input', { type: 'text', value: name, autofocus: true, 'aria-label': 'Name' })
        const save = el('button', { class: 'ra-main', type: 'submit' }, 'Save')
        const form = el('form', { async onsubmit(e) {
          e.preventDefault()
          const title = input.value.trim() || name
          save.disabled = true
          try {
            const { book, isNew } = await api.library.add(`${title.replace(/[/\\:*?"<>|]/g, ' ').slice(0, 150)}.pdf`, await make(title))
            saved = book
            element.replaceChildren(el('p', { class: 'saved' }, icon('check', 20), isNew ? `“${title}” is in your library now` : 'This very PDF is in your library already'), el('div', { class: 'ra-buttons' }, el('button', { onclick: close }, 'Go on here'), el('button', { class: 'ra-main', onclick() {
              close()
              api.library.open(book.id)
            } }, 'Open it')))
          } catch (e) {
            console.warn('The PDF could not be saved:', e)
            api.notice(said(e))
            save.disabled = false
          }
        } }, el('label', { class: 'ra-field' }, el('span', { class: 'ra-field-label' }, 'Name'), input), el('p', { class: 'ra-quiet' }, `${pages} ${pages === 1 ? 'page' : 'pages'}, ${sizeOf(size)}${isLocked ? ', with a password' : ''}. The PDF you began with stays as it is.`), el('div', { class: 'ra-buttons' }, el('button', { type: 'button', onclick: close }, 'Cancel'), save))
        element.append(form)
      },
      close: () => done(saved),
    })
  })
}

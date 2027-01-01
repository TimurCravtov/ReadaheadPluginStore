// The dialogs: how the notes are made, with a preview, and which note is one book's.
import { LOOK } from './look.js'
import { wrongIn } from './note/template.js'
import { choiceOf, pickerOf } from './picker.js'
import { suggestOf } from './suggest.js'
import { notesIn, typedPath } from './vault.js'
import { NAMES, namesFor } from './values.js'

const field = (el, label, ...inside) => el('div', { class: 'ra-field' }, el('span', { class: 'ra-field-label' }, label), ...inside)

/** `onSaved` gets how it is set up now. */
export function setupDialog(api, t, { store, wholeNote, sendAll, onSaved }) {
  const { el } = api
  return api.openDialog({
    title: t.setup,
    width: 860,
    async open(root, close) {
      const setup = store.setup()
      const templates = store.templates()
      let vault = await api.folder.path()

      // ---- Where
      const name = el('strong', {}, '')
      const pick = el('button', { type: 'button', async onclick() {
        vault = await api.folder.choose()
        shared.forget()
        show()
      } })
      const mode = choiceOf(api, t.where)
      const fileName = el('input', { type: 'text', 'aria-label': t.fileName, spellcheck: false, value: templates.name, oninput() {
        templates.name = fileName.value
        preview()
      } })
      const shared = suggestOf(api, { label: t.oneFile, value: setup.file, list: () => notesIn(api), onInput: () => preview() })
      const goes = el('p', { class: 'ra-quiet goes' })
      const each = field(el, t.fileName, fileName)
      const one = field(el, t.oneFile, shared.element)
      const auto = el('input', { type: 'checkbox', role: 'switch', 'aria-label': t.auto, checked: setup.auto })

      // ---- How
      let which = 'note'
      const tabs = choiceOf(api, t.templates)
      const text = el('textarea', { 'aria-label': t.template, spellcheck: false, oninput() {
        templates[keyOf(which)] = text.value
        preview()
      } })
      const seen = el('pre', { 'aria-label': t.preview, tabindex: '0' })
      const wrong = el('p', { class: 'wrong', role: 'status', hidden: true })
      const chips = el('div', { class: 'chips' })
      const back = el('button', { type: 'button', class: 'ghost', onclick() {
        delete templates[keyOf(which)]
        templates[keyOf(which)] = store.defaults[keyOf(which)]
        show()
      } }, t.reset)
      const books = (await api.library.books()).sort((a, b) => (b.lastReadAt ?? b.addedAt) - (a.lastReadAt ?? a.addedAt))
      let book = books[0]
      for (const b of books.slice(0, 12)) {
        if (!(await api.highlights.list(b.id)).length) continue
        book = b
        break
      }
      const ofBook = pickerOf(api, { label: t.previewOf, find: t.findBook, none: t.noBook, empty: '', options: books.map((b) => ({ value: b.id, name: b.title, about: b.author })), onPick(id) {
        book = books.find((b) => b.id === id)
        preview()
      } })
      if (book) ofBook.set(book.id)
      const keyOf = (tab) => (tab === 'content' && mode.value === 'shared' ? 'contentShared' : tab)

      let turn = 0
      async function preview() {
        const mine = ++turn
        const isShared = mode.value === 'shared'
        const known = new Set(['content', ...namesFor(keyOf(which))])
        const bad = [...wrongIn(text.value, known), ...(isShared ? [] : wrongIn(fileName.value, new Set(NAMES.book)))]
        wrong.hidden = !bad.length
        wrong.textContent = bad.length ? t.unknown(bad.join('  ')) : ''
        back.hidden = templates[keyOf(which)] === store.defaults[keyOf(which)]
        if (!book) return seen.replaceChildren(el('span', { class: 'quiet' }, t.noBook))
        try {
          const made = await wholeNote(book, templates, mode.value)
          if (mine !== turn) return
          goes.textContent = isShared ? t.allGoTo(typedPath(shared.input.value, vault ?? '')) : t.goesTo(book.title, made.path)
          const shown = which === 'note' ? made.text : made.content
          seen.replaceChildren(shown.trim() ? shown : el('span', { class: 'quiet' }, t.nothing))
        } catch (e) {
          console.warn('Obsidian Notes:', e)
        }
      }
      function put(name) {
        text.focus()
        // So that it can be undone like anything typed.
        const word = `{{${name}}}`
        if (!document.execCommand('insertText', false, word)) text.setRangeText(word, text.selectionStart, text.selectionEnd, 'end')
        templates[keyOf(which)] = text.value
        preview()
      }
      function show() {
        name.textContent = vault ? vault.split(/[\\/]/).filter(Boolean).at(-1) : t.noVault
        name.title = vault ?? ''
        pick.textContent = vault ? t.change : t.pickVault
        pick.classList.toggle('ra-main', !vault)
        save.disabled = !vault
        all.disabled = !vault
        each.hidden = mode.value === 'shared'
        one.hidden = mode.value !== 'shared'
        if (mode.value === 'shared' && which === 'note') which = 'content'
        tabs.set([...(mode.value === 'shared' ? [] : [['note', t.tabs.note]]), ['content', mode.value === 'shared' ? t.tabs.shared : t.tabs.content], ...['chapter', 'highlight', 'bookmark', 'character'].map((k) => [k, t.tabs[k]])], which)
        text.value = templates[keyOf(which)]
        const own = NAMES[keyOf(which)] ?? []
        chips.replaceChildren(...namesFor(keyOf(which)).map((n) => el('button', { type: 'button', class: own.includes(n) ? '' : 'more', onclick: () => put(n) }, n)))
        preview()
      }
      tabs.element.addEventListener('click', () => tabs.value !== which && ((which = tabs.value), show()))
      mode.element.addEventListener('click', () => show())
      mode.set([['each', t.each], ['shared', t.shared]], setup.mode)

      async function keep() {
        const changed = Object.fromEntries(Object.entries(templates).filter(([k, v]) => v !== store.defaults[k]))
        const next = { mode: mode.value, file: typedPath(shared.input.value || 'Readahead', vault ?? ''), auto: auto.checked, since: setup.since || Date.now(), templates: changed }
        await store.saveSetup(next)
        onSaved(next)
      }
      const save = el('button', { type: 'button', class: 'ra-main', onclick: async () => (await keep(), close()) }, t.save)
      const all = el('button', { type: 'button', class: 'all', onclick: async () => (await keep(), close(), sendAll()) }, t.saveAndSend)

      root.append(
        el('style', {}, LOOK),
        el('div', { class: 'setup' },
          field(el, t.vault, el('div', { class: 'line' }, el('span', { class: 'vault' }, name, el('span', { class: 'ra-quiet' }, t.vaultAbout)), pick)),
          el('div', { class: 'block' }, field(el, t.where, mode.element), each, one, goes),
          el('label', { class: 'line' }, el('span', { class: 'vault' }, t.auto, el('span', { class: 'ra-quiet' }, t.autoAbout)), auto),
          el('div', { class: 'templates' },
            tabs.element,
            el('div', { class: 'sides' },
              el('div', { class: 'block' }, el('div', { class: 'head-of' }, el('span', { class: 'ra-field-label' }, t.template), back), text),
              el('div', { class: 'block' }, el('div', { class: 'head-of' }, el('span', { class: 'ra-field-label' }, t.preview), ofBook.element), seen)),
            wrong,
            chips,
            el('p', { class: 'ra-quiet' }, t.help)),
          el('div', { class: 'foot' }, all, el('button', { type: 'button', onclick: close }, t.cancel), save)),
      )
      show()
    },
  })
}

/** Which note one book's highlights go to: gives the path to `onPick`, or null for the usual one. */
export function noteDialog(api, t, book, { store, onPick }) {
  const { el } = api
  const { own, path } = store.book(book.id)
  return api.openDialog({
    title: t.itsNote,
    width: 480,
    async open(root, close) {
      const vault = (await api.folder.path()) ?? ''
      const note = suggestOf(api, { label: t.oneFile, value: own ?? path ?? '', list: () => notesIn(api) })
      const done = (to) => (close(), onPick(to))
      root.append(
        el('style', {}, `${LOOK} .form { display: flex; flex-direction: column; gap: 0.9rem; min-height: 330px; } .form > .foot { margin-top: auto; }`),
        el('div', { class: 'form' },
          el('p', {}, t.itsNoteAbout(book.title)),
          field(el, t.oneFile, note.element),
          el('p', { class: 'ra-quiet' }, t.keeps),
          el('div', { class: 'foot' },
            own ? el('button', { type: 'button', class: 'all', onclick: () => done(null) }, t.usual) : el('span', { class: 'all' }),
            el('button', { type: 'button', onclick: close }, t.cancel),
            el('button', { type: 'button', class: 'ra-main', onclick: () => note.input.value.trim() && done(typedPath(note.input.value, vault)) }, t.send))),
      )
    },
  })
}

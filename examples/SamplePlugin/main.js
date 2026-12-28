// A little of everything a plugin can do. Copy what you need.
import { toMarkdown } from './markdown.js'

const escape = (text) => text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')

export default {
  async onload(api) {
    const { el, settings } = api

    // ---- Marking words. The text of the book comes a paragraph at a time; the app does the drawing.
    let marks = null
    const mark = () => {
      marks?.remove()
      const color = settings.get('color')
      const looks = {
        background: { background: color + '66' },
        underline: { underline: 'wavy', underlineColor: color },
        color: { color, bold: true },
      }
      marks = api.reader.decorate({
        id: 'word',
        style: looks[settings.get('look')],
        find(text) {
          const word = settings.get('word').trim()
          if (!word) return []
          const whole = new RegExp(`(?<!\\p{L})${escape(word)}(?!\\p{L})`, 'giu')
          return [...text.matchAll(whole)].map((m) => [m.index, m.index + m[0].length])
        },
      })
    }
    mark()

    // ---- CSS for the pages. This one moves the text, so the pages are counted again.
    const space = () => api.reader.style(settings.get('wide') ? 'p { line-height: 2.2 !important }' : '')
    space()

    settings.onChange((changed) => {
      if (changed.includes('wide')) space()
      else mark()
    })

    // ---- Keeping something between starts.
    const today = new Date().toDateString()
    let kept = (await api.data.load()) ?? { day: today, pages: 0 }
    if (kept.day !== today) kept = { ...kept, day: today, pages: 0, before: [...(kept.before ?? []), kept.pages].slice(-6) }
    // The plugin runs once in every window, so another one may have saved something newer.
    api.data.onChange((newer) => {
      kept = newer
      refresh()
    })
    api.on('page', () => {
      kept.pages++
      api.data.save(kept)
      refresh()
    })

    // ---- A panel. `open` gets an empty element to fill.
    let shown = null
    async function refresh() {
      widget.refresh()
      const at = shown
      if (!at) return
      const book = await api.reader.book()
      const position = await api.reader.position()
      const highlights = book ? await api.highlights.list(book.id) : []
      if (at !== shown) return // closed meanwhile
      at.replaceChildren(
        el('h2', {}, book ? book.title : 'No book is open'),
        el('p', { class: 'ra-quiet' }, book ? `${Math.round((position?.progress ?? 0) * 100)}% read, ${position?.chapter ?? ''}` : 'Open one to see it here'),
        el('p', {}, el('span', { class: 'ra-chip' }, `${kept.pages} pages today`)),
        highlights.length
          ? el('div', {}, highlights.map((h) => el('button', { class: 'ra-row', onclick: () => api.reader.goTo(h.cfi) }, el('span', {}, h.text))))
          : el('p', { class: 'ra-empty' }, 'No highlights in this book'),
        el('button', { onclick: exportNotes, disabled: !highlights.length }, 'Write them to a file'),
      )
    }
    const panel = api.addPanel({
      id: 'today',
      name: 'Reading today',
      icon: 'book',
      open(element) {
        shown = element
        return refresh()
      },
      close: () => (shown = null),
    })
    api.on('highlights', refresh)
    api.on('book-open', refresh)

    // ---- A page, with the whole window to itself. `show` can hand it something to open with.
    const page = api.addPage({
      id: 'books',
      name: 'Books by author',
      icon: 'person',
      where: 'library',
      async open(element, author) {
        const books = (await api.library.books()).filter((b) => !author || b.author === author)
        const authors = [...new Set(books.map((b) => b.author || 'Unknown author'))].sort((a, b) => a.localeCompare(b))
        element.append(
          ...authors.map((name) =>
            el(
              'section',
              {},
              el('h2', {}, name),
              books.filter((b) => (b.author || 'Unknown author') === name).map((b) =>
                el('button', { class: 'ra-row', onclick: () => api.library.open(b.id) }, el('span', {}, b.title), el('span', { class: 'ra-quiet' }, `${Math.round(b.progress * 100)}%`)),
              ),
            ),
          ),
        )
      },
    })
    api.addBookAction({ id: 'author', name: 'More by this author', icon: 'person', run: (book) => page.show(book.author) })

    // ---- A widget at the top of the library. `render` says what is on it, and the app draws it.
    const widget = api.addWidget({
      id: 'today',
      name: 'Pages today',
      icon: 'book',
      render: () => ({
        label: 'Pages today',
        title: kept.pages ? `${kept.pages} pages` : 'Nothing yet',
        bars: kept.before && [...kept.before.map((value) => ({ value, label: 'Before' })), { value: kept.pages, label: 'Today' }],
        buttons: [{ name: 'Books by author', icon: 'person', run: () => page.show() }],
        open: () => panel.show(),
      }),
    })

    // ---- A widget on a phone's home screen. It is a picture, drawn here for the size the widget has there.
    // Older versions of Readahead do not have it.
    api.addHomeWidget?.({
      id: 'today',
      name: 'Pages today',
      draw(canvas, { width, height, dark }) {
        const ink = dark ? '#f2eee6' : '#1d1b18'
        canvas.fillStyle = dark ? '#211f1c' : '#f7f3ea'
        canvas.fillRect(0, 0, width, height)
        const room = Math.min(width, height)
        canvas.fillStyle = ink
        canvas.font = `700 ${room * 0.36}px system-ui, sans-serif`
        canvas.fillText(String(kept.pages), 16, room * 0.44)
        canvas.globalAlpha = 0.6
        canvas.font = `${Math.max(11, room * 0.1)}px system-ui, sans-serif`
        canvas.fillText('pages today', 16, room * 0.44 + Math.max(16, room * 0.15))
        canvas.globalAlpha = 1
        // A wide one has room for the days before, too.
        const days = [...(kept.before ?? []), kept.pages]
        if (width < 260 || days.length < 2) return
        const most = Math.max(1, ...days)
        const step = (width / 2 - 16) / days.length
        days.forEach((pages, i) => {
          const tall = Math.max(4, (pages / most) * (height - 32))
          canvas.fillStyle = i === days.length - 1 ? '#4fb866' : `${ink}40`
          canvas.beginPath()
          canvas.roundRect(width / 2 + i * step, height - 16 - tall, step * 0.7, tall, 4)
          canvas.fill()
        })
      },
      open: () => page.show(),
    })

    // ---- Files, in the one folder the reader picks. A phone and the web version have none: there it is saved once.
    async function exportNotes() {
      const book = await api.reader.book()
      if (!book) return
      const name = `${book.title.replace(/[\\/:*?"<>|]/g, ' ').trim()}.md`
      const text = async () => toMarkdown(book, await api.highlights.list(book.id))
      if (!api.app.folders) return api.saveFile(name, await text())
      if (!(await api.folder.path()) && !(await api.folder.choose())) return
      await api.folder.write(name, await text())
      api.notice(`Wrote ${name}`)
    }

    // ---- Commands, for the list that Ctrl+P opens.
    api.addCommand({ id: 'show', name: 'Show reading today', hotkey: 'Ctrl+Shift+Y', run: () => panel.show() })
    api.addCommand({ id: 'export', name: 'Write highlights to a file', icon: 'download', where: 'book', run: exportNotes })
    api.addCommand({
      id: 'count',
      name: 'Count my books',
      icon: 'grid',
      run: async () => api.notice(`You have ${(await api.library.books()).length} books`),
    })

    // ---- A button over selected text.
    api.addSelectionAction({
      id: 'later',
      name: 'Look up later',
      icon: 'bookmark',
      async run(selection) {
        await api.highlights.save(selection.bookId, { ...selection, color: 'blue', note: 'Look up later' })
        api.notice('Highlighted, with a note')
      },
    })

    // ---- A line in a book's menu (the ⋯ button or a right click in the library), and a dialog that `open` fills.
    api.addBookAction({
      id: 'goal',
      name: 'Set a goal…',
      icon: 'check',
      run(book) {
        const goal = el('input', { type: 'number', min: 1, max: 1000, value: kept.goals?.[book.id] ?? 20 })
        api.openDialog({
          title: book.title,
          width: 380,
          open(element, close) {
            const save = () => {
              kept.goals = { ...kept.goals, [book.id]: goal.valueAsNumber }
              api.data.save(kept)
              api.notice(`${goal.value} pages a day`)
              close()
            }
            element.append(
              el('label', {}, 'Pages a day ', goal),
              el('div', { class: 'ra-buttons' }, el('button', { onclick: close }, 'Cancel'), el('button', { class: 'ra-main', onclick: save }, 'Save')),
            )
          },
        })
      },
    })

    // ---- A line in the menu of the library's + button: another way to add a book. Here the plugin writes it itself.
    // Older versions of Readahead do not have it.
    api.addSource?.({
      id: 'notebook',
      name: 'Empty notebook',
      about: 'A book with a page for each day of the week',
      icon: 'pencil',
      async run() {
        const days = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday']
        const text = `# My week\n\n${days.map((d) => `## ${d}\n\n…\n`).join('\n')}`
        const { isNew } = await api.library.add('My week.md', new TextEncoder().encode(text))
        api.notice(isNew ? 'A notebook is in your library' : 'The notebook is there already')
      },
    })
  },

  onunload() {
    // Everything added above goes by itself. This is for what only the plugin knows of.
  },
}

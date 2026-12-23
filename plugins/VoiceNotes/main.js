// Voice notes: a button over selected words records one, and a page has them all. Each note is an item of its own, sound
// and all, so that they sync.
import { icon } from './icons.js'
import { LOOK } from './look.js'
import { players } from './player.js'
import { recorderFor } from './recorder.js'
import { clock, fileName, mostKept, roomIn, toBytes, toText, usedBy } from './sound.js'
import { wordsIn } from './words.js'

const COLOR = 'blue'

export default {
  async onload(api) {
    const { el, app, settings } = api
    const t = wordsIn(app.language)
    document.head.append(el('style', {}, LOOK))

    // ---- What is kept: { words, cfi, section, progress, book, at, seconds, type, audio, marked }, by a key of its own
    let kept = {}
    /** Draw again what is on show. */
    let redraw = () => {}
    /** Where there are notes, shown by the app. */
    let signs = null
    async function load() {
      kept = await api.items.all()
      redraw()
      signs?.refresh()
    }
    await load()
    api.items.onChange(load)

    const list = () => Object.entries(kept).map(([key, note]) => ({ key, ...note }))
    const isAt = (place) => (note) => note.book.id === place.book.id && note.cfi === place.cfi

    async function add(place, { bytes, type, seconds }) {
      const at = Date.now()
      const how = settings.get('mark')
      // A highlight the reader made there stays as it is.
      const marked = how !== 'none' && !(await api.highlights.list(place.book.id)).some((h) => h.cfi === place.cfi) ? how : undefined
      await api.items.set(`${at.toString(36)}-${Math.random().toString(36).slice(2, 8)}`, { ...place, words: place.words.slice(0, 500), at, seconds, type, audio: toText(bytes), marked })
      await load()
      if (marked) {
        const { cfi, section, progress, words: text } = place
        await api.highlights.save(place.book.id, { cfi, section, progress, text, style: marked, color: COLOR })
      }
    }

    async function remove(key) {
      const note = kept[key]
      if (!note) return
      const [other] = list().filter((n) => n.key !== key && isAt(note)(n))
      await api.items.remove(key)
      if (note.marked && other) {
        const { key: its, ...rest } = other
        await api.items.set(its, { ...rest, marked: note.marked })
      }
      await load()
      if (!note.marked || other) return
      // The mark goes with its last note, unless the reader has made it their own since.
      const mark = (await api.highlights.list(note.book.id).catch(() => [])).find((h) => h.cfi === note.cfi)
      if (mark && !mark.note && mark.style === note.marked && mark.color === COLOR) await api.highlights.remove(note.book.id, note.cfi)
    }

    // ---- Notes on show, in the dialog and on the page
    const when = (at) => new Date(at).toLocaleString(app.language, { dateStyle: 'medium', timeStyle: 'short' })

    function removeButton(key) {
      let sure = false
      let timer
      const button = el('button', {
        class: 'ghost small remove',
        onclick() {
          clearTimeout(timer)
          if (sure) return remove(key)
          ask(true)
          timer = setTimeout(() => ask(false), 4000)
        },
      })
      const ask = (now) => {
        sure = now
        button.classList.toggle('sure', sure)
        button.replaceChildren(sure ? t.sure : icon('trash', 16))
        button.title = sure ? '' : t.remove
        button.setAttribute('aria-label', sure ? t.sure : t.remove)
      }
      ask(false)
      return button
    }

    const downloadButton = (note) =>
      el(
        'button',
        {
          class: 'ghost small',
          title: t.download,
          'aria-label': t.download,
          onclick: () =>
            api.saveFile(fileName(note), toBytes(note.audio)).catch((e) => {
              console.warn(e)
              api.notice(t.notDownloaded)
            }),
        },
        icon('download', 16),
      )

    /** Gives an element for each note, the same one each time: one that plays goes on when the list is drawn again. */
    function rows(sounds, above = () => null) {
      const made = new Map()
      return (note) => {
        if (!made.has(note.key))
          made.set(note.key, el('div', { class: 'note' }, above(note), sounds.player(note), el('div', { class: 'under' }, el('span', { class: 'ra-quiet' }, when(note.at)), downloadButton(note), removeButton(note.key))))
        return made.get(note.key)
      }
    }

    // ---- The button over selected words
    let dialogOpen = false
    function dialog(place) {
      const here = () => list().filter(isAt(place)).sort((a, b) => b.at - a.at)
      const sounds = players(api, t)
      const recorder = recorderFor(api, t, {
        room: () => roomIn(kept),
        save: async (recording) => {
          await add(place, recording)
          if (!dialogOpen) api.notice(t.saved)
        },
      })
      const before = redraw
      api.openDialog({
        title: t.name,
        width: 420,
        open(element) {
          dialogOpen = true
          const row = rows(sounds)
          const notes = el('div', { class: 'notes' })
          redraw = () => (before(), notes.replaceChildren(...here().map(row)))
          redraw()
          element.append(el('div', { class: 'words' }, place.words), recorder.box, notes)
          if (settings.get('start') && !here().length) recorder.start()
        },
        close() {
          dialogOpen = false
          redraw = before
          sounds.close()
          return recorder.close()
        },
      })
    }
    api.addSelectionAction({
      id: 'record',
      name: t.name,
      icon: 'mic',
      async run({ bookId, text, cfi, section, progress }) {
        const { id, title } = await api.library.book(bookId)
        dialog({ words: text.trim(), cfi, section, progress, book: { id, title } })
      },
    })

    // ---- The sign at the end of the words, and under them in the lists of notes
    signs = api.addSigns({
      id: 'notes',
      name: t.name,
      icon: 'mic',
      list() {
        const places = new Map()
        for (const note of list().sort((a, b) => a.at - b.at)) {
          const at = `${note.book.id} ${note.cfi}`
          places.set(at, [...(places.get(at) ?? []), note])
        }
        return [...places.values()].map((notes) => ({
          bookId: notes[0].book.id,
          cfi: notes[0].cfi,
          section: notes[0].section,
          label: notes.length > 4 ? `× ${notes.length}` : notes.map((n) => clock(n.seconds)).join(', '),
        }))
      },
      open({ bookId, cfi }) {
        const note = list().find((n) => n.book.id === bookId && n.cfi === cfi)
        if (!note) return
        const { words, section, progress, book } = note
        dialog({ words, cfi, section, progress, book })
      },
    })

    // ---- The page
    let sounds = null
    api.addPage({
      id: 'notes',
      name: t.all,
      icon: 'mic',
      async open(element) {
        const reading = await api.reader.book()
        sounds = players(api, t)
        const row = rows(sounds, (note) =>
          el(
            'button',
            { class: 'place', onclick: () => api.library.open(note.book.id, note.cfi).catch(() => api.notice(t.gone)) },
            el('span', { class: 'words' }, note.words),
          ),
        )
        redraw = () => {
          const books = new Map()
          for (const note of list()) books.set(note.book.id, [...(books.get(note.book.id) ?? []), note])
          // The open book first, then the ones with the newest notes.
          const newest = (notes) => (notes[0].book.id === reading?.id ? Infinity : Math.max(...notes.map((n) => n.at)))
          const groups = [...books.values()].sort((a, b) => newest(b) - newest(a))
          const mb = (bytes) => (bytes / 1024 / 1024).toLocaleString(app.language, { maximumFractionDigits: 1 })
          element.replaceChildren(
            ...groups.map((notes) =>
              el('section', {}, el('h2', {}, notes[0].book.title), notes.sort((a, b) => (a.progress ?? 0) - (b.progress ?? 0) || a.at - b.at).map(row)),
            ),
            groups.length ? el('p', { class: 'ra-quiet' }, t.used(mb(usedBy(kept)), mb(mostKept))) : el('p', { class: 'ra-empty' }, t.none),
          )
        }
        redraw()
      },
      close() {
        redraw = () => {}
        sounds?.close()
      },
    })
  },
}

// The dialog: the book, the recordings and how they are to be put together, and then how it comes along.
import { openBook, sentencesOf } from './book/read.js'
import { startJob } from './job.js'
import { languageOf, languages, missingFor } from './packs.js'
import { choiceOf, pickerOf } from './picker.js'
import { ACCEPTED, openSound } from './sound/open.js'
import { canMakeSmall, smallSize } from './sound/small.js'

/** Bytes of sound from which on the smaller one is chosen at first: a book is held in memory while it is read. */
const LARGE = 120e6

/** `going`: { job } that is being made, if there is one. `given`: the book it was opened for, if there is one. */
export function openDialog(api, t, going, given) {
  const { el, app } = api
  const number = new Intl.NumberFormat(app.language)
  const megabytes = (bytes) => number.format(Math.max(1, Math.round(bytes / 1e6)))
  const nameOf = (code) => {
    try {
      const name = new Intl.DisplayNames([app.language], { type: 'language' }).of(code)
      return name[0].toLocaleUpperCase(app.language) + name.slice(1)
    } catch {
      return code
    }
  }
  const lengthOf = (seconds) => t.length(Math.floor(seconds / 3600), Math.round((seconds % 3600) / 60))
  const field = (label, ...more) => el('div', { class: 'ra-field' }, el('span', { class: 'ra-field-label' }, label), ...more)
  const buttons = (...all) => el('div', { class: 'ra-buttons' }, ...all)
  const covers = []
  async function showCover(place, { id, title }) {
    const picture = await api.library.cover(id).catch(() => null)
    if (closed) return
    if (!picture) return void (place.textContent = title.trim()[0] ?? '')
    covers.push(URL.createObjectURL(picture))
    place.replaceChildren(el('img', { src: covers.at(-1), alt: '' }))
  }
  let leave = () => {}
  let closed = false

  api.openDialog({
    title: t.addTo,
    width: 480,
    async open(element, close) {
      if (going.job && !going.job.isOver()) return show(going.job)
      await choose()

      // ---- What it is made of
      async function choose() {
        let book = null
        let bookTurn = 0
        let sounds = []
        let canBeSmall = false

        const bookNote = el('p', { class: 'note', role: 'status' })
        const soundNote = el('p', { class: 'note', role: 'status' })
        const list = el('ol', { class: 'sounds' })
        const named = [...languages].map(([code, { isNear, name }]) => ({ value: code, name: isNear ? t.near(nameOf(code), nameOf(name)) : nameOf(code) })).sort((a, b) => a.name.localeCompare(b.name, app.language))
        const language = pickerOf(api, { label: t.language, find: t.findLanguage, none: t.noneFound, options: named, onPick: draw })
        const size = choiceOf(api, t.size)
        const download = el('p', { class: 'ra-quiet' })
        const start = el('button', { class: 'ra-main', disabled: true, onclick: begin }, t.start)
        const quality = field(t.size, size.element, el('p', { class: 'note' }, t.sizeNote))
        const more = el('div', { class: 'more', hidden: true }, field(t.language, language.element), quality, download)

        const warn = (note, text) => {
          note.textContent = text
          note.classList.toggle('warn', !!text)
        }

        // ---- The book
        async function takeBook(title, bytesOf) {
          const mine = ++bookTurn
          book = null
          draw()
          warn(bookNote, '')
          bookNote.textContent = t.opening
          try {
            const opened = await openBook(await bytesOf())
            if (mine !== bookTurn) return
            if (opened.hasSound) return warn(bookNote, t.hasSound)
            const all = sentencesOf(opened)
            if (all.length < 5) return warn(bookNote, t.noText)
            bookNote.textContent = ''
            book = { opened, title: title || opened.title || t.untitled }
            const sample = all.slice(all.length >> 1, (all.length >> 1) + 200).map((s) => s.text).join(' ')
            language.set(languageOf(opened.language, sample) || languageOf(app.language, '') || 'en')
          } catch (e) {
            if (mine !== bookTurn) return
            console.warn('The book could not be opened:', e)
            warn(bookNote, e.reason === 'protected' ? t.bookProtected : t.bookNotOpened)
          }
          draw()
        }
        let fromFile = null
        const takeFile = () => takeBook('', async () => new Uint8Array(await fromFile.arrayBuffer()))
        const bookFile = el('input', { type: 'file', accept: '.epub,application/epub+zip', hidden: true, onchange() {
          const [file] = bookFile.files
          if (!file) return
          pick.add({ value: 'file', name: file.name })
          pick.set('file')
          pick.close()
          fromFile = file
          takeFile()
          bookFile.value = ''
        } })
        const books = given ? [given] : (await api.library.books()).filter((b) => b.format === 'epub').sort((a, b) => (b.lastReadAt ?? b.addedAt) - (a.lastReadAt ?? a.addedAt))
        if (closed) return
        const pick = pickerOf(api, {
          label: t.book, empty: t.pickBook, find: t.findBook, none: t.noneFound,
          options: books.map((b) => ({ value: b.id, name: b.title, about: b.author, face: (place) => showCover(place, b) })),
          onPick(id) {
            const own = books.find((b) => b.id === id)
            if (own) takeBook(own.title, () => api.library.file(own.id))
            else takeFile()
          },
        })

        // ---- The recordings
        const soundFile = el('input', { type: 'file', accept: ACCEPTED, multiple: true, hidden: true, async onchange() {
          const files = [...soundFile.files]
          soundFile.value = ''
          const bad = []
          for (const [i, file] of files.entries()) {
            if (sounds.some((s) => s.name === file.name && s.size === file.size)) continue
            soundNote.classList.remove('warn')
            soundNote.textContent = files.length > 1 ? t.reading(i + 1, files.length) : t.opening
            try {
              sounds.push({ ...(await openSound(file)), name: file.name, size: file.size })
            } catch (e) {
              console.warn(`${file.name} could not be read:`, e)
              bad.push(e.reason === 'protected' ? t.soundProtected(file.name) : t.soundNotRead(file.name))
            }
            if (closed) return
          }
          const order = new Intl.Collator(app.language, { numeric: true })
          sounds.sort((a, b) => order.compare(a.name, b.name))
          warn(soundNote, bad.slice(0, 3).join(' '))
          chooseSize()
          draw()
        } })
        const all = (what) => sounds.reduce((sum, s) => sum + s[what], 0)
        function chooseSize() {
          const canShrink = canBeSmall && smallSize(all('seconds')) < all('size') * 0.8
          const options = [['same', t.same(megabytes(all('size')))], ['small', t.small(megabytes(smallSize(all('seconds'))))]]
          size.set(options, canShrink && (app.mobile || all('size') > LARGE) ? 'small' : 'same')
          // Where it would save nothing, there is nothing to choose.
          quality.hidden = !canShrink
        }

        function draw() {
          list.replaceChildren(
            ...sounds.map((sound) =>
              el('li', {}, el('span', { class: 'of' }, sound.name), el('span', { class: 'ra-quiet' }, lengthOf(sound.seconds)),
                el('button', { class: 'ghost', title: t.remove, 'aria-label': `${t.remove}: ${sound.name}`, onclick() {
                  sounds = sounds.filter((s) => s !== sound)
                  chooseSize()
                  draw()
                } }, '×')),
            ),
          )
          list.hidden = !sounds.length
          const isReady = !!book && sounds.length > 0
          more.hidden = !isReady
          start.disabled = !isReady
          if (isReady) missingFor(api, language.value).then((bytes) => (download.textContent = bytes ? t.download(megabytes(bytes)) : ''), () => {})
        }
        function begin() {
          if (going.job && !going.job.isOver()) return show(going.job)
          going.start(startJob(api, { book: book.opened, title: t.withSound(book.title), sounds, language: language.value, small: size.value === 'small' }))
          show(going.job)
        }

        element.replaceChildren(el('div', { class: 'form' },
          el('p', {}, t.about),
          field(t.book, given ? el('p', { class: 'given' }, given.title) : el('div', { class: 'pick' }, pick.element, el('button', { class: 'ghost', onclick: () => bookFile.click() }, t.fromFile)), bookNote),
          field(t.sound, list, el('button', { class: 'ghost add', onclick: () => soundFile.click() }, t.addSound), soundNote),
          more, bookFile, soundFile,
          buttons(el('button', { class: 'ghost', onclick: close }, t.cancel), start),
        ))
        canBeSmall = await canMakeSmall()
        draw()
        if (given) await takeBook(given.title, () => api.library.file(given.id))
      }

      // ---- How it comes along
      function show(job) {
        const line = el('p', { role: 'status' })
        const fill = el('b')
        const left = el('p', { class: 'ra-quiet' })
        let shown = ''
        function draw() {
          fill.style.width = `${(job.part * 100).toFixed(1)}%`
          const gone = (Date.now() - job.since) / 1000
          left.textContent = job.state === 'work' && gone > 15 && job.part > 0.05 ? t.left(Math.ceil((gone * (1 / job.part - 1)) / 60)) : ''
          if (job.state === shown) return
          shown = job.state
          const over = (text, ...more) => element.replaceChildren(el('p', { class: 'warn', role: 'alert' }, text), buttons(...more))
          const shut = el('button', { class: 'ghost', onclick: close }, t.close)
          if (shown === 'done') {
            element.replaceChildren(
              el('p', { role: 'status' }, t.done(job.title)),
              el('p', { class: 'ra-quiet' }, t.said(number.format(job.said), number.format(job.all))),
              el('p', { class: 'ra-quiet' }, t.howToPlay),
              buttons(el('button', { class: 'ghost', onclick: close }, t.close), el('button', { class: 'ra-main', onclick: () => (close(), api.library.open(job.made.id)) }, t.open)),
            )
          } else if (shown === 'cancelled') close()
          else if (shown === 'other') over(t.other, shut)
          else if (shown === 'offline') over(t.offline, shut)
          else if (shown === 'failed') over(t.failed, shut)
          else {
            line.textContent = { download: t.downloading, work: t.listening, write: t.writing }[shown]
            element.replaceChildren(
              line, el('i', { class: 'bar-of' }, fill), left, el('p', { class: 'ra-quiet' }, t.meanwhile),
              buttons(el('button', { class: 'ghost', onclick: () => job.cancel() }, t.stop), el('button', { class: 'ra-main', onclick: close }, t.background)),
            )
          }
        }
        leave()
        const unlisten = job.listen(draw)
        job.isWatched = true
        leave = () => {
          job.isWatched = false
          unlisten()
        }
        draw()
      }
    },
    close() {
      closed = true
      for (const url of covers) URL.revokeObjectURL(url)
      leave()
    },
  })
}

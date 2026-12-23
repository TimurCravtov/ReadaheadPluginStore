// The last questions, and then the book. It waits for the scans: a page that is not read yet is only a picture.

import { scansSoFar } from './progress.js'

const LANGUAGES = 'en fr de es it pt nl pl ro ru uk be bg ca cs da el et eu fi ga hr hu id is ja ko la lt lv nb sk sl sq sr sv tr vi zh ar fa he hi'.split(' ')

export function openFinish(api, t, session, { onOpen }) {
  const { el, settings, app } = api
  const { about, pages } = session
  // One at a time: this one takes the place of one that waits in the background.
  session.making?.abort()
  const making = new AbortController()
  /** The dialog can be closed, and the book is made all the same. Only Cancel stops it. */
  let shown = true
  const nameOf = (code) => {
    try {
      const name = new Intl.DisplayNames([app.language], { type: 'language' }).of(code)
      return name[0].toLocaleUpperCase(app.language) + name.slice(1)
    } catch {
      return code
    }
  }
  const field = (label, input) => el('label', { class: 'ra-field' }, el('span', { class: 'ra-field-label' }, label), input)

  api.openDialog({
    title: t.make,
    width: 460,
    open(element, close) {
      const title = el('input', { value: about.title || session.book.title })
      const author = el('input', { value: about.author ?? '' })
      const own = String(session.spoken()).toLowerCase().split('-')[0]
      const codes = [...new Set([own, ...LANGUAGES])].map((c) => [c, nameOf(c)]).sort((a, b) => a[1].localeCompare(b[1]))
      const language = el('select', {}, codes.map(([c, name]) => el('option', { value: c }, name)))
      language.value = own
      const isPart = !!about.cover?.page
      const cover = el('select', {}, el('option', { value: 'first' }, t.coverFirst), isPart ? el('option', { value: 'part' }, t.coverPart(about.cover.page)) : null, el('option', { value: 'none' }, t.coverNone))
      cover.value = isPart ? 'part' : (about.cover ?? (settings.get('cover') ? 1 : 0)) ? 'first' : 'none'
      const quality = el('select', {}, ['small', 'standard', 'sharp'].map((q) => el('option', { value: q }, t.qualities[q])))
      quality.value = settings.get('pictures')

      const left = session.scansLeft()
      const failed = pages.filter((p) => p.state === 'failed').length
      const notes = [left && t.waits(left), failed && t.someFailed(failed)].filter(Boolean).map((line) => el('p', { class: 'warn' }, line))
      const buttons = (...all) => el('div', { class: 'ra-buttons' }, all)
      const stop = () => {
        making.abort()
        close()
      }
      const asPictures = () => el('button', { class: 'ghost', onclick: async () => (await take()) && make() }, t.makeNow)
      const start = el('button', { class: 'ra-main', onclick: async () => (await take()) && wait() }, t.makeIt)
      element.replaceChildren(field(t.title, title), field(t.author, author), el('div', { class: 'two' }, field(t.language, language), field(t.cover, cover)), field(t.quality, quality), ...notes, buttons(left ? asPictures() : el('button', { class: 'ghost', onclick: close }, t.cancel), start))

      /** What is written in the form, if it is still there. */
      async function take() {
        if (!title.isConnected) return true
        if (!title.value.trim()) return title.focus()
        // A language nobody chose is found again when the scans are read.
        Object.assign(about, { title: title.value.trim(), author: author.value.trim(), language: language.value === own ? about.language : language.value, cover: cover.value === 'part' ? about.cover : cover.value === 'first' ? 1 : 0 })
        if (quality.value !== settings.get('pictures')) await settings.set('pictures', quality.value)
        session.save()
        return true
      }

      async function wait() {
        if (!session.scansLeft()) return make()
        const line = el('p', { role: 'status' })
        const fill = el('b')
        const draw = () => {
          if (!session.scansLeft()) return
          const soFar = scansSoFar(t, app, session)
          line.textContent = soFar.line
          fill.style.width = `${(soFar.part * 100).toFixed(1)}%`
        }
        draw()
        element.replaceChildren(line, el('i', { class: 'bar-of' }, fill), el('p', { class: 'ra-quiet' }, t.meanwhile), buttons(el('button', { class: 'ghost', onclick: stop }, t.cancel), el('button', { class: 'ra-main', onclick: close }, t.background)))
        const unlisten = session.listen(draw)
        session.making = making
        const how = await session.allRead(making.signal)
        unlisten()
        if (session.making === making) session.making = null
        if (how === 'read') make()
        else if (how === 'closed') api.notice(t.notFinished(about.title))
        else if (how === 'error') {
          if (!shown) return api.notice(t.notRead)
          element.replaceChildren(el('p', { class: 'warn', role: 'alert' }, t.notRead), buttons(asPictures(), el('button', { class: 'ra-main', onclick: wait }, t.again)))
        }
      }

      async function make() {
        const stopped = () => making.signal.aborted
        session.making = making
        const fill = el('b', { style: { width: '0%' } })
        element.replaceChildren(el('p', { role: 'status' }, t.making), el('i', { class: 'bar-of' }, fill), buttons(el('button', { class: 'ghost', onclick: stop }, t.cancel)))
        try {
          const made = await session.build((part) => (fill.style.width = `${Math.round(part * 100)}%`), stopped)
          if (stopped()) return
          // Another PDF was opened meanwhile.
          if (!made) return api.notice(t.notFinished(about.title))
          const { book } = await api.library.add(made.name, made.bytes)
          session.made = book.id
          if (!shown) return api.notice(t.isMade(about.title))
          const size = (made.bytes.length / 1048576).toLocaleString(app.language, { maximumFractionDigits: 1, minimumFractionDigits: 1 })
          element.replaceChildren(
            el('p', { role: 'status' }, t.isMade(about.title)),
            el('p', { class: 'ra-quiet' }, t.size(size)),
            el('div', { class: 'ra-buttons' }, el('button', { class: 'ghost', onclick: close }, t.stay), el('button', { class: 'ra-main', autofocus: true, onclick: () => (close(), onOpen(book.id)) }, t.open)),
          )
        } catch (e) {
          if (stopped()) return
          console.warn('The book could not be made:', e)
          if (!shown) return api.notice(t.notMade)
          element.replaceChildren(el('p', { class: 'warn', role: 'alert' }, t.notMade), el('div', { class: 'ra-buttons' }, el('button', { class: 'ghost', onclick: close }, t.close)))
        } finally {
          if (session.making === making) session.making = null
        }
      }
    },
    close() {
      shown = false
    },
  })
}

/** Ask for the password of a PDF: gives back what was written, or null. */
export const askPassword = (api, t, wrong) =>
  new Promise((done) => {
    const { el } = api
    let given = null
    api.openDialog({
      title: t.locked,
      width: 380,
      open(element, close) {
        const word = el('input', { type: 'password', class: 'secret', 'aria-label': t.password, autofocus: true })
        element.append(
          el(
            'form',
            {
              onsubmit(e) {
                e.preventDefault()
                given = word.value
                close()
              },
            },
            el('p', { class: 'ra-quiet' }, wrong ? t.wrongPassword : t.needsPassword),
            word,
            el('div', { class: 'ra-buttons' }, el('button', { type: 'button', class: 'ghost', onclick: close }, t.cancel), el('button', { class: 'ra-main' }, t.unlock)),
          ),
        )
      },
      close: () => done(given),
    })
  })

// The last questions, and then how the book comes along (making.js). Closed, it goes on in the background.

import { startMaking } from '../making.js'

const LANGUAGES = 'en fr de es it pt nl pl ro ru uk be bg ca cs da el et eu fi ga hr hu id is ja ko la lt lv nb sk sl sq sr sv tr vi zh ar fa he hi'.split(' ')

export function openFinish(api, t, session, { onOpen }) {
  const { el, settings, app } = api
  const { about, pages } = session
  const nameOf = (code) => {
    try {
      const name = new Intl.DisplayNames([app.language], { type: 'language' }).of(code)
      return name[0].toLocaleUpperCase(app.language) + name.slice(1)
    } catch {
      return code
    }
  }
  const field = (label, input) => el('label', { class: 'ra-field' }, el('span', { class: 'ra-field-label' }, label), input)

  let closed = () => {}
  api.openDialog({
    title: t.make,
    width: 460,
    open(element, close) {
      const buttons = (...all) => el('div', { class: 'ra-buttons' }, all)
      const line = el('p', { role: 'status' })
      const fill = el('b')
      let shown = ''
      function draw(job) {
        line.textContent = job.line
        fill.style.width = `${(job.part * 100).toFixed(1)}%`
        if (job.state === shown) return
        shown = job.state
        const cancel = el('button', { class: 'ghost', onclick: () => (job.cancel(), close()) }, t.cancel)
        const over = (text, ...more) => element.replaceChildren(el('p', { class: 'warn', role: 'alert' }, text), buttons(...more))
        const done = el('button', { class: 'ghost', onclick: close }, t.close)
        if (shown === 'waiting' || shown === 'making') element.replaceChildren(line, el('i', { class: 'bar-of' }, fill), el('p', { class: 'ra-quiet' }, t.meanwhile), buttons(cancel, el('button', { class: 'ra-main', onclick: close }, t.background)))
        else if (shown === 'done') {
          const size = (job.size / 1048576).toLocaleString(app.language, { maximumFractionDigits: 1, minimumFractionDigits: 1 })
          element.replaceChildren(
            el('p', { role: 'status' }, t.isMade(about.title)),
            el('p', { class: 'ra-quiet' }, t.size(size)),
            buttons(el('button', { class: 'ghost', onclick: close }, t.stay), el('button', { class: 'ra-main', autofocus: true, onclick: () => (close(), onOpen(job.book.id)) }, t.open)),
          )
        } else if (shown === 'unread') over(t.notRead, el('button', { class: 'ghost', onclick: () => show(startMaking(api, t, session, { asPictures: true })) }, t.makeNow), el('button', { class: 'ra-main', onclick: () => show(startMaking(api, t, session)) }, t.again))
        else if (shown === 'gone') over(t.notFinished(about.title), done)
        else if (shown === 'failed') over(t.notMade, done)
      }
      let leave = () => {}
      function show(job) {
        leave()
        job.isWatched = true
        const unlisten = job.listen(() => draw(job))
        leave = () => {
          job.isWatched = false
          unlisten()
        }
        draw(job)
      }
      closed = () => leave()
      if (session.job) return show(session.job)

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
      const make = async (options) => (await take()) && show(startMaking(api, t, session, options))
      const start = el('button', { class: 'ra-main', onclick: () => make() }, t.makeIt)
      element.replaceChildren(field(t.title, title), field(t.author, author), el('div', { class: 'two' }, field(t.language, language), field(t.cover, cover)), field(t.quality, quality), ...notes, buttons(left ? el('button', { class: 'ghost', onclick: () => make({ asPictures: true }) }, t.makeNow) : el('button', { class: 'ghost', onclick: close }, t.cancel), start))

      /** What is written in the form. */
      async function take() {
        if (!title.value.trim()) return title.focus()
        // A language nobody chose is found again when the scans are read.
        Object.assign(about, { title: title.value.trim(), author: author.value.trim(), language: language.value === own ? about.language : language.value, cover: cover.value === 'part' ? about.cover : cover.value === 'first' ? 1 : 0 })
        if (quality.value !== settings.get('pictures')) await settings.set('pictures', quality.value)
        session.save()
        return true
      }
    },
    close: () => closed(),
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

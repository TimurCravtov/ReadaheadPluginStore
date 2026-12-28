// All that is done to a PDF, on a thread of its own (thread.js) or in the page where there can be none (desk.js).
//
// One PDF is open at a time. A tool gets it as `doc` (pdf-lib, to change it) and as `pdf` (pdf.js, to see it), and gives
// back nothing when `doc` is what it made, or { doc }, { files }, { note }, and `same` when nothing was changed.

import { linesOn } from '../read/letters.js'
import { openPdf } from '../read/pdf.js'
import { TOOLS as ADD, colorsIn } from './add.js'
import { TOOLS as ARRANGE } from './arrange.js'
import { TOOLS as CONVERT } from './convert.js'
import { isLocked, newDoc, openDoc, saved } from './doc.js'
import { TOOLS as FILE } from './file.js'
import { fieldsOf, TOOLS as FORMS } from './forms.js'
import { fontBytes } from './font.js'
import { TOOLS as MARKS } from './marks.js'
import { bring, readOutline } from './outline.js'
import { TOOLS as SCAN } from './scan.js'

const TOOLS = { ...ARRANGE, ...ADD, ...MARKS, ...FORMS, ...CONVERT, ...SCAN, ...FILE }
const QUIET = { progress() {}, stopped: () => false }

export function runner({ mobile = false } = {}) {
  /** { bytes, pdf, doc (for previews), wasLocked } */
  let open = null
  const see = (bytes) => openPdf(bytes.slice(), { mobile, password: async () => null })

  async function use(bytes, wasLocked = false) {
    const pdf = await see(bytes)
    open?.pdf.close()
    open = { bytes, pdf, doc: null, wasLocked }
    const first = await pdf.view(1)
    return { bytes, pages: pdf.pages, width: first.width, height: first.height, size: bytes.length, wasLocked }
  }

  /** The PDF of another file, without its password. A small mistake in it is no reason to give up. */
  const others = (files) =>
    Promise.all(
      (files ?? []).map(async (f) => {
        if (!/\.pdf$/i.test(f.name) || f.keep) return f
        await openDoc(f.bytes).catch((e) => {
          if (isLocked(e)) throw new Error(`${f.name} has a password. Open it here first and take the password off`)
          throw new Error(`${f.name} could not be read`)
        })
        return f
      }),
    )

  const context = (id, { pages, params = {}, items = [], files = [], name = 'PDF' }, told) => ({ pages, params, items, files, name, size: open?.bytes.length ?? 0, wasLocked: open?.wasLocked, pdf: open?.pdf, openPdf: see, numberOf: (p) => p + 1, total: open?.pdf.pages ?? 0, ...QUIET, ...told })

  return {
    /** Gives back { needsPassword } when it has one and `password` does not open it. */
    async open(bytes, password) {
      let wasLocked = false
      let error = null
      try {
        await openDoc(bytes)
      } catch (e) {
        error = e
      }
      if (error && isLocked(error)) {
        wasLocked = true
        const tries = [password, ''].filter((p) => p !== undefined)
        let doc = null
        for (const p of tries) doc ??= await openDoc(bytes, p).catch(() => null)
        if (!doc) return { needsPassword: true, isWrong: password !== undefined }
        bytes = await saved(doc)
      }
      return use(bytes, wasLocked).catch((e) => {
        console.warn('The PDF could not be opened:', e)
        throw new Error('This file could not be read. It may be damaged, or not be a PDF')
      })
    },
    close() {
      open?.pdf.close()
      open = null
    },
    /** A page as a picture. */
    draw: (number, how) => open.pdf.draw(number, { marks: true, ...how }),
    view: async (number) => {
      const { width, height } = await open.pdf.view(number)
      return { width, height }
    },
    lines: (number) => linesOn(open.pdf, number),
    colors: (number, box) => colorsIn(open.pdf, number, box),
    font: (name) => fontBytes(name).then((b) => b.slice()),
    /** What some tools begin with: the fields of the form, the contents, or what is known of the PDF. */
    async known(what) {
      const doc = await openDoc(open.bytes)
      if (what === 'fields') return fieldsOf(doc)
      if (what === 'outline') return readOutline(doc)
      return { title: doc.getTitle() ?? '', author: doc.getAuthor() ?? '', subject: doc.getSubject() ?? '', keywords: doc.getKeywords() ?? '', language: doc.getLanguage?.() ?? '' }
    },

    /** The PDF as it is to be kept: under `title` where it has one, and with its password. */
    async finish({ title, lock }) {
      const doc = await openDoc(open.bytes)
      if (title) doc.setTitle(title)
      if (lock) TOOLS.protect({ doc, params: lock })
      return title || lock ? saved(doc) : open.bytes.slice()
    },

    /** Use a tool. Gives back { bytes, pages, … , note } of what it made, { files, note }, or null when it was stopped. */
    async run(id, given, told) {
      const files = await others(given.files)
      const makes = !open
      const doc = makes ? null : await openDoc(open.bytes)
      const ctx = context(id, { ...given, files }, told)
      const pages = given.pages ?? doc?.getPageIndices() ?? []
      const done = (await TOOLS[id]({ ...ctx, doc, pages })) ?? {}
      if (ctx.stopped() || done === null) return null
      if (done.files) return { files: done.files.map((f) => ({ name: f.name, pages: f.pages, bytes: f.bytes ?? new TextEncoder().encode(f.text), isText: f.text !== undefined })), note: done.note }
      if (done.same) return { same: true, note: done.note }
      const out = done.doc ?? doc
      if (done.bare) out.context.trailerInfo.Info = undefined
      const bytes = await saved(out)
      const note = typeof done.note === 'function' ? done.note(bytes.length) : done.note
      if (done.smaller && bytes.length >= open.bytes.length) return { same: true, note }
      if (done.locks) return { bytes, locked: true, note, pages: open.pdf.pages }
      return { ...(await use(bytes)), note, name: done.name }
    },

    /** How one page will look with a tool used on it, before it is. */
    async preview(id, given, number, how) {
      open.doc ??= await openDoc(open.bytes)
      const doc = await newDoc()
      const [isOn, files] = [!given.pages || given.pages.includes(number - 1), await others(given.files)]
      await bring(doc, open.doc, [number - 1])
      if (open.doc.getTitle()) doc.setTitle(open.doc.getTitle())
      const ctx = context(id, { ...given, files, pages: isOn ? [0] : [], items: (given.items ?? []).filter((i) => i.page === number - 1).map((i) => ({ ...i, page: 0 })) })
      let made = doc
      if (isOn) {
        const single = await see(await saved(doc))
        try {
          made = ((await TOOLS[id]({ ...ctx, doc, pdf: single, isPart: true, numberOf: () => number })) ?? {}).doc ?? doc
        } finally {
          single.close()
        }
      }
      const pdf = await see(await saved(made))
      try {
        const { width, height } = await pdf.view(1)
        return { canvas: await pdf.draw(1, { marks: true, scale: how.wide / width }), width, height }
      } finally {
        pdf.close()
      }
    },
  }
}

// A paper book that is being photographed: its cover and its pages, which stay on this device until they are made into a
// PDF. A book takes more than one sitting, so everything is put away at once, and gone on with when the app is opened again.

import { codeOf, LANGUAGES } from './ocr/languages.js'
import { openPhotos } from './photo/open.js'
import { pdfOfPhotos } from './photo/pdf.js'
import { isBad, isUnsure } from './photo/sure.js'

const LIST = 'scan.json'
/** What is kept of a page, besides what the list says of it: the photo it is in, itself, small, and its words. */
const keyOf = (what, id) => `scan-${what}-${id}`
const json = (value) => new TextEncoder().encode(JSON.stringify(value))
const parsed = (bytes) => JSON.parse(new TextDecoder().decode(bytes))

/** A page that was taken away can be had back for so long. */
export const UNDO_MS = 6000

let count = 0
const newId = () => `${Date.now().toString(36)}${(count++ % 1296).toString(36).padStart(2, '0')}`

/** How many pages wait there from last time, without opening them. */
export async function draftSize(api) {
  const kept = await api.cache.get(LIST).catch(() => null)
  if (!kept) return 0
  const { cover, pages } = parsed(kept)
  return pages.length + (cover ? 1 : 0)
}

/** What the list says of a page. */
const listed = ({ id, photo, state, hint, corners, turn, width, height, text, sure }) => ({ id, photo, state, hint, corners, turn, width, height, text, sure })

/**
 * Each page is { id, photo, state, corners, turn, width, height }: `photo` is the id of the photo it is in, which may have
 * another page in it, and `state` is 'taking' while there is no photo yet, 'waiting' to be looked at, 'ready', or 'failed'.
 * `text` is 'read' once its words are, as surely as `sure`, or 'failed'. While they are read, `part` is how much is done
 * and `marks` where the words are. `glimpse` is a canvas to show until it is ready.
 */
export async function openDraft(api) {
  const { cache } = api
  const kept = await cache.get(LIST).catch(() => null)
  /** `language`: the one the last page was in, by its name in ocr/languages.js. */
  const draft = { title: '', aside: undefined, language: undefined, cover: null, pages: [], ...(kept && parsed(kept)) }
  /** The page on show: it goes before the others. */
  draft.first = null
  const listeners = new Set()
  const addresses = new Map()
  /** Pages are made flat on one thread and read on another: they do not wait for each other. */
  let photos = null
  let reader = null
  let looking = null
  let reading = null
  let closed = false

  /** `page`: only something about that one. */
  const changed = (page) => {
    for (const listener of [...listeners]) listener(page)
  }
  /** Written one after the other, or an older list could come last. */
  let writing = Promise.resolve()
  const save = () => {
    const { title, aside, language, cover, pages } = draft
    // One that has no photo yet is none when the app is closed now.
    const isThere = (p) => p.state !== 'taking'
    const bytes = json({ title, aside, language, cover: cover && isThere(cover) ? listed(cover) : null, pages: pages.filter(isThere).map(listed) })
    writing = writing.catch(() => {}).then(() => cache.set(LIST, bytes))
    return writing
  }
  const all = () => [draft.cover, ...draft.pages].filter(Boolean)
  const forget = (id) => {
    for (const what of ['page', 'thumb']) {
      URL.revokeObjectURL(addresses.get(keyOf(what, id)))
      addresses.delete(keyOf(what, id))
    }
  }
  /** The photo goes with the last page in it. */
  async function drop(page) {
    if (all().includes(page)) return
    forget(page.id)
    for (const what of ['page', 'thumb', 'text']) await cache.remove(keyOf(what, page.id))
    if (!all().some((p) => p.photo === page.photo)) await cache.remove(keyOf('photo', page.photo))
  }
  async function keep(page, { bytes, thumb, corners, turn, width, height }) {
    await cache.set(keyOf('page', page.id), bytes)
    await cache.set(keyOf('thumb', page.id), thumb)
    await cache.remove(keyOf('text', page.id))
    forget(page.id)
    Object.assign(page, { corners, turn, width, height, state: 'ready', hint: undefined, text: undefined, sure: undefined, part: 0, marks: undefined })
  }

  // ---- Finding the pages in the photos, one after the other
  const nextToLook = () => {
    const waiting = all().filter((p) => p.state === 'waiting')
    return waiting.includes(draft.first) ? draft.first : waiting[0]
  }
  async function lookAtAll() {
    photos ??= await openPhotos(api)
    for (let page; !closed && (page = nextToLook()); ) {
      const isCover = page === draft.cover
      const same = isCover ? [page] : draft.pages.filter((p) => p.photo === page.photo && p.state === 'waiting')
      try {
        const { photo, pages } = await photos.look(await cache.get(keyOf('photo', page.photo)), { isCover, aside: draft.aside, hints: same.map((p) => p.hint).filter(Boolean) })
        if (closed) return
        const isThere = (p) => all().includes(p)
        if (!same.some(isThere)) continue
        await cache.set(keyOf('photo', page.photo), photo)
        let last = same.findLast(isThere)
        for (const [i, place] of pages.entries()) {
          if (same[i]) {
            // One the reader has thrown away meanwhile stays away.
            if (isThere(same[i])) await keep(same[i], place)
            continue
          }
          // Both pages of an open book are two pages.
          const more = { id: newId(), photo: page.photo }
          await keep(more, place)
          draft.pages.splice(draft.pages.indexOf(last) + 1, 0, more)
          last = more
        }
        for (const p of same.slice(pages.length)) if (isThere(p)) draft.pages.splice(draft.pages.indexOf(p), 1)
      } catch (e) {
        if (closed) return
        console.warn('A photo could not be made into a page:', e)
        for (const p of same) p.state = 'failed'
      }
      await save()
      changed()
      read()
    }
  }
  const look = () =>
    (looking ??= lookAtAll()
      .catch((e) => console.warn('The photos could not be looked at:', e))
      .finally(() => {
        looking = null
        // One came in just as it ended.
        if (!closed && photos && nextToLook()) look()
      }))

  // ---- The words, read while the reader turns to the next page
  const nextToRead = () => {
    const unread = draft.pages.filter((p) => p.state === 'ready' && !p.text)
    return unread.includes(draft.first) ? draft.first : unread[0]
  }
  function read() {
    reading ??= readAll()
      .catch((e) => console.warn('The pages could not be read:', e))
      .finally(() => {
        reading = null
        if (!closed && reader && nextToRead()) read()
      })
  }
  async function readAll() {
    if (!nextToRead()) return
    reader ??= await openPhotos(api)
    const chosen = LANGUAGES[api.settings.get('language')] ? api.settings.get('language') : null
    const likely = [...new Set([api.app.language, 'en'].map(codeOf).filter(Boolean))]
    for (let page; !closed && (page = nextToRead()); ) {
      const cut = `${page.turn} ${page.corners.join()}`
      const isSame = () => !closed && draft.pages.includes(page) && page.state === 'ready' && `${page.turn} ${page.corners.join()}` === cut
      // The one on show does not wait for another that has only just been begun.
      const stopped = () => !isSame() || (page.part < 0.5 && draft.first !== page && nextToRead() === draft.first)
      Object.assign(page, { part: 0, marks: [] })
      try {
        const progress = ({ part = 0, marks = [], again }) => {
          if (!isSame()) return
          // What was marked in the wrong language goes.
          if (again) page.marks = []
          page.marks.push(...marks)
          page.part = part
          changed(page)
        }
        const got = await reader.read(await cache.get(keyOf('page', page.id)), { language: chosen ?? draft.language, chosen: !!chosen, likely }, { progress, stopped })
        if (!got || !isSame()) {
          page.part = 0
          continue
        }
        const { language, scan } = got
        await cache.set(keyOf('text', page.id), json(scan))
        Object.assign(page, { text: 'read', sure: scan.runs.length ? scan.sure : undefined })
        if (page.sure > 0.85) draft.language = language
      } catch (e) {
        if (closed) return
        console.warn('A page could not be read:', e)
        if (!isSame()) continue
        page.text = 'failed'
      }
      page.part = 0
      await save()
      changed(page)
    }
  }

  /** The address of a picture of a page. */
  async function address(what, page) {
    const key = keyOf(what, page.id)
    if (!addresses.has(key)) {
      const bytes = await cache.get(key)
      if (!bytes) throw new Error('The page is not there')
      if (!addresses.has(key)) addresses.set(key, URL.createObjectURL(new Blob([bytes], { type: 'image/jpeg' })))
    }
    return addresses.get(key)
  }

  // What was thrown away just before the app was closed is still there.
  const known = new Set(all().flatMap((p) => [p.id, p.photo]))
  const tidy = async () => {
    for (const { key } of await cache.list()) if (/^scan-/.test(key) && !known.has(key.split('-').at(-1))) await cache.remove(key)
  }
  await tidy().catch((e) => console.warn('What is left of old pages could not be removed:', e))

  return Object.assign(draft, {
    listen(listener) {
      listeners.add(listener)
      return () => listeners.delete(listener)
    },
    save,
    all,
    waiting: () => all().filter((p) => p.state === 'taking' || p.state === 'waiting').length,
    /** Whether its words were hard to read: it may have to be taken again. */
    isUnsure: (page) => isUnsure(page.sure),
    /**
     * The reader has taken a photo, which is on its way (`coming`, a promise of its bytes): its pages are there at once.
     * `places` is where they are in it, [{ corners, turn }], or [null] if nobody knows. `at`: 'cover', or the last ones if
     * left out. `instead`: the page it is taken anew for. Gives back { pages, kept }: `kept` fails when it could not be
     * had or kept, and then everything is as before.
     */
    take(coming, { places = [null], at, instead } = {}) {
      const isCover = at === 'cover' || (!!instead && instead === draft.cover)
      const photo = newId()
      const pages = (isCover ? places.slice(0, 1) : places).map((hint, i) => ({ id: i ? newId() : photo, photo, state: 'taking', ...(hint && { hint }) }))
      const old = (isCover ? draft.cover : instead) ?? null
      if (isCover) draft.cover = pages[0]
      else if (old) draft.pages.splice(draft.pages.indexOf(old), 1, ...pages)
      else draft.pages.push(...pages)
      changed()
      const store = async () => {
        try {
          await cache.set(keyOf('photo', photo), await coming)
        } catch (e) {
          const first = draft.pages.indexOf(pages[0])
          if (draft.cover === pages[0]) draft.cover = old
          else if (first >= 0) draft.pages.splice(first, pages.length, ...(old ? [old] : []))
          changed()
          throw e
        }
        for (const p of pages) p.state = 'waiting'
        if (old) await drop(old)
        if (!pages.some((p) => all().includes(p))) return cache.remove(keyOf('photo', photo))
        await save()
        changed()
        look()
      }
      return { pages, kept: store() }
    },
    /** `canvas` is what to show of a page until it is ready. */
    glimpse(page, canvas) {
      page.glimpse = canvas
      changed(page)
    },
    /** Gives back what undoes it, for UNDO_MS. */
    async remove(page) {
      const isCover = page === draft.cover
      const at = draft.pages.indexOf(page)
      if (isCover) draft.cover = null
      else draft.pages.splice(at, 1)
      changed()
      const later = setTimeout(() => !closed && drop(page).catch((e) => console.warn(e)), UNDO_MS + 1000)
      await save()
      return async () => {
        clearTimeout(later)
        if (isCover) draft.cover ??= page
        else draft.pages.splice(Math.min(at, draft.pages.length), 0, page)
        changed()
        await save()
        look()
        read()
      }
    },
    async move(page, by) {
      const from = draft.pages.indexOf(page)
      const to = from + by
      if (from < 0 || to < 0 || to >= draft.pages.length) return
      draft.pages.splice(from, 1)
      draft.pages.splice(to, 0, page)
      changed()
      await save()
    },
    /** Cut a page out of its photo again: `place` is { corners, turn }. */
    async recut(page, place) {
      photos ??= await openPhotos(api)
      const made = await photos.flat(await cache.get(keyOf('photo', page.photo)), place, page === draft.cover)
      if (closed || !all().includes(page)) return
      await keep(page, made)
      // A book that lies on its side in one photo does so in the next.
      if (place.turn % 180) draft.aside = place.turn
      await save()
      changed()
      read()
    },
    /** The address of a page as a picture, and of a small one. */
    picture: (page) => address('page', page),
    thumb: (page) => address('thumb', page).catch(() => address('page', page)),
    photoOf: (page) => cache.get(keyOf('photo', page.photo)),
    /** The words of a page (ocr/scan.js), or null. */
    async words(page) {
      const bytes = page.text === 'read' && (await cache.get(keyOf('text', page.id)))
      return bytes ? parsed(bytes) : null
    },
    /** The words of each page as session.js keeps them, or null where they are not read, or not well. */
    async scans() {
      const ready = all().filter((p) => p.state === 'ready')
      return Promise.all(ready.map(async (page, i) => {
        const scan = page === draft.cover || isBad(page.sure) ? null : await draft.words(page)
        return scan && { ...scan, number: i + 1 }
      }))
    },
    /** The PDF of it, once all photos are looked at. */
    async pdf(title, progress) {
      while (!closed && draft.waiting()) await (nextToLook() ? look() : new Promise((done) => setTimeout(done, 100)))
      const pages = all().filter((p) => p.state === 'ready')
      return pdfOfPhotos(pages.map((p) => ({ width: p.width, height: p.height, load: () => cache.get(keyOf('page', p.id)) })), { title, progress })
    },
    /** Throw all of it away. */
    async clear() {
      for (const page of all()) forget(page.id)
      Object.assign(draft, { title: '', aside: undefined, language: undefined, cover: null, pages: [], first: null })
      changed()
      await writing.catch(() => {})
      await cache.remove(LIST)
      for (const { key } of await cache.list()) if (/^scan-/.test(key)) await cache.remove(key)
    },
    /** Go on with what waited when the app was closed. */
    start() {
      if (nextToLook()) look()
      if (nextToRead()) read()
    },
    async close() {
      closed = true
      photos?.close()
      reader?.close()
      for (const url of addresses.values()) URL.revokeObjectURL(url)
      addresses.clear()
      await writing.catch(() => {})
    },
  })
}

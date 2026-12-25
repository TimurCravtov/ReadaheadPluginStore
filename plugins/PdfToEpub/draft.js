// A paper book that is being photographed: its cover and its pages, which stay on this device until they are made into a
// PDF. A book takes more than one sitting, so everything is put away at once, and gone on with when the app is opened again.

import { openPhotos } from './photo/open.js'
import { pdfOfPhotos } from './photo/pdf.js'

const LIST = 'scan.json'
const photoKey = (id) => `scan-photo-${id}`
const pageKey = (id) => `scan-page-${id}`

let count = 0
const newId = () => `${Date.now().toString(36)}${(count++ % 1296).toString(36).padStart(2, '0')}`

/** How many pages wait there from last time, without opening them. */
export async function draftSize(api) {
  const kept = await api.cache.get(LIST).catch(() => null)
  if (!kept) return 0
  const { cover, pages } = JSON.parse(new TextDecoder().decode(kept))
  return pages.length + (cover ? 1 : 0)
}

/**
 * Each page is { id, photo, state, corners, turn, width, height }: `photo` is the id of the photo it is in, which may have
 * another page in it, and `state` is 'waiting' to be looked at, 'ready', or 'failed'.
 */
export async function openDraft(api) {
  const { cache } = api
  const kept = await cache.get(LIST).catch(() => null)
  const draft = { title: '', aside: undefined, cover: null, pages: [], ...(kept && JSON.parse(new TextDecoder().decode(kept))) }
  const listeners = new Set()
  const addresses = new Map()
  let photos = null
  let working = null
  let closed = false

  const changed = () => {
    for (const listener of [...listeners]) listener()
  }
  /** Written one after the other, or an older list could come last. */
  let writing = Promise.resolve()
  const save = () => {
    const { title, aside, cover, pages } = draft
    const bytes = new TextEncoder().encode(JSON.stringify({ title, aside, cover, pages }))
    writing = writing.catch(() => {}).then(() => cache.set(LIST, bytes))
    return writing
  }
  const all = () => [draft.cover, ...draft.pages].filter(Boolean)
  const forget = (id) => {
    URL.revokeObjectURL(addresses.get(id))
    addresses.delete(id)
  }
  /** The photo goes with the last page in it. */
  async function drop(page) {
    forget(page.id)
    await cache.remove(pageKey(page.id))
    if (!all().some((p) => p.photo === page.photo)) await cache.remove(photoKey(page.photo))
  }
  async function keep(page, { bytes, corners, turn, width, height }) {
    await cache.set(pageKey(page.id), bytes)
    forget(page.id)
    Object.assign(page, { corners, turn, width, height, state: 'ready' })
  }

  /** Look at the photos that wait, one after the other. */
  async function work() {
    photos ??= await openPhotos(api)
    for (let page; !closed && (page = all().find((p) => p.state === 'waiting')); ) {
      const isCover = page === draft.cover
      try {
        const { photo, pages } = await photos.look(await cache.get(photoKey(page.photo)), { isCover, aside: draft.aside })
        // Taken away meanwhile, or the cover was taken again.
        if (closed || !all().includes(page)) continue
        await cache.set(photoKey(page.photo), photo)
        await keep(page, pages[0])
        // Both pages of an open book are two pages.
        for (const more of pages.slice(1)) {
          const next = { id: newId(), photo: page.photo }
          await keep(next, more)
          draft.pages.splice(draft.pages.indexOf(page) + 1, 0, next)
          page = next
        }
      } catch (e) {
        if (closed) return
        console.warn('A photo could not be made into a page:', e)
        page.state = 'failed'
      }
      await save()
      changed()
    }
  }
  const start = () =>
    (working ??= work().then(
      () => {
        working = null
        // One came in just as it ended.
        if (!closed && draft.waiting()) return start()
      },
      (e) => {
        working = null
        throw e
      },
    ))

  return Object.assign(draft, {
    listen(listener) {
      listeners.add(listener)
      return () => listeners.delete(listener)
    },
    save,
    all,
    waiting: () => all().filter((p) => p.state === 'waiting').length,
    /** `bytes` is a photo. `at`: where among the pages, or 'cover'; at the end if left out. `instead`: the page it is taken anew for. */
    async add(bytes, { at, instead } = {}) {
      const page = { id: newId(), state: 'waiting' }
      page.photo = page.id
      await cache.set(photoKey(page.photo), bytes)
      const isCover = at === 'cover' || (instead && instead === draft.cover)
      const old = isCover ? draft.cover : instead
      if (isCover) draft.cover = page
      else if (instead) draft.pages.splice(draft.pages.indexOf(instead), 1, page)
      else draft.pages.splice(at ?? draft.pages.length, 0, page)
      if (old) await drop(old)
      await save()
      changed()
      start().catch((e) => console.warn('The photos could not be looked at:', e))
      return page
    },
    async remove(page) {
      if (page === draft.cover) draft.cover = null
      else draft.pages.splice(draft.pages.indexOf(page), 1)
      await save()
      changed()
      await drop(page)
    },
    async move(page, by) {
      const from = draft.pages.indexOf(page)
      const to = from + by
      if (from < 0 || to < 0 || to >= draft.pages.length) return
      draft.pages.splice(from, 1)
      draft.pages.splice(to, 0, page)
      await save()
      changed()
    },
    /** Cut a page out of its photo again: `place` is { corners, turn }. */
    async recut(page, place) {
      photos ??= await openPhotos(api)
      const isAside = place.turn % 180 !== 0
      const made = await photos.flat(await cache.get(photoKey(page.photo)), place, page === draft.cover)
      if (closed || !all().includes(page)) return
      await keep(page, made)
      // A book that lies on its side in one photo does so in the next.
      if (isAside) draft.aside = place.turn
      await save()
      changed()
    },
    /** The address of a page as a picture. */
    async picture(page) {
      if (!addresses.has(page.id)) {
        const bytes = await cache.get(pageKey(page.id))
        if (!bytes) throw new Error('The page is not there')
        if (!addresses.has(page.id)) addresses.set(page.id, URL.createObjectURL(new Blob([bytes], { type: 'image/jpeg' })))
      }
      return addresses.get(page.id)
    },
    photoOf: (page) => cache.get(photoKey(page.photo)),
    /** The PDF of it, once all photos are looked at. */
    async pdf(title, progress) {
      while (draft.waiting()) await start()
      const pages = all().filter((p) => p.state === 'ready')
      return pdfOfPhotos(pages.map((p) => ({ width: p.width, height: p.height, load: () => cache.get(pageKey(p.id)) })), { title, progress })
    },
    /** Throw all of it away. */
    async clear() {
      for (const page of all()) forget(page.id)
      Object.assign(draft, { title: '', aside: undefined, cover: null, pages: [] })
      await cache.remove(LIST)
      for (const { key } of await cache.list()) if (/^scan-/.test(key)) await cache.remove(key)
      changed()
    },
    /** Go on with what waited when the app was closed. */
    start: () => draft.waiting() && start().catch((e) => console.warn('The photos could not be looked at:', e)),
    async close() {
      closed = true
      photos?.close()
      for (const id of [...addresses.keys()]) forget(id)
      await writing.catch(() => {})
    },
  })
}

// Keeps one open book in step with KOReader.
//
// The server keeps one place for each book: the last that any device sent. `seen` is the one this device last knew of, so
// a place of another device that is not `seen` is news. News is asked about before anything is sent over it. What could
// not be sent waits in `waiting`, for when there is a connection.

import { isSupported, placesOf } from './book/places.js'
import { SyncError } from './server.js'

/** KOReader waits as long after a page turn before it sends. */
const QUIET = 10_000
const KEEP = 1500
/** After so long without asking, another device may well have been used. */
const STALE = 5 * 60_000
const MOST_BOOKS = 500

const nameOf = (place) => `${place.timestamp ?? ''}|${place.progress}`

/**
 * @param {object} with_
 *   `store`: { get(), change(f) } with { account, deviceId, seen, waiting }.
 *   `choose(news, here)`: asks the reader, and gives 'go', 'stay' or null if they closed it.
 */
export function sync({ api, server, store, choose, onTrouble, now = Date.now, later = setTimeout, never = clearTimeout }) {
  /** The open book: { book, places, here, moved, asked }. */
  let open = null
  let sending = null
  let keeping = null
  /** One thing at a time, in order. */
  let line = Promise.resolve()
  const inLine = (f) => (line = line.catch(() => {}).then(f))

  const saw = (document, place) =>
    store.change((s) => {
      delete s.seen[document]
      s.seen[document] = nameOf(place)
      const all = Object.keys(s.seen)
      for (const old of all.slice(0, Math.max(0, all.length - MOST_BOOKS))) delete s.seen[old]
    })
  const isNews = (document, place) => {
    const { deviceId, seen } = store.get()
    return !!place && place.device_id !== deviceId && seen[document] !== nameOf(place)
  }

  async function places(at) {
    at.reading ??= placesOf(api, at.book)
    return at.reading
  }

  /** What to send for where the reader is. */
  async function mine(at) {
    const p = await places(at)
    return {
      document: p.id,
      progress: await p.toTheirs(at.here.cfi),
      percentage: Math.round(at.here.progress * 10_000) / 10_000,
      device: String(api.settings.get('device') || 'Readahead').slice(0, 100),
      device_id: store.get().deviceId,
    }
  }

  async function send(at) {
    const place = await mine(at)
    await store.change((s) => void (s.waiting[place.document] = place))
    const turn = at.turn
    const got = await server.send(store.get().account, place)
    at.asked = now()
    await store.change((s) => void delete s.waiting[place.document])
    await saw(place.document, { timestamp: got?.timestamp, progress: place.progress })
    if (at.turn === turn) at.moved = false
  }

  /** Look at the server. Gives what came of it: 'none', 'same', 'sent', 'went', 'stayed' or 'later'. */
  async function look(at, { byHand = false } = {}) {
    const p = await places(at)
    const theirs = await server.place(store.get().account, p.id)
    at.asked = now()
    if (open !== at) {
      // The book was closed meanwhile: what is news can be asked about when it is opened again.
      if (at.moved && !isNews(p.id, theirs)) await send(at)
      return 'later'
    }
    const isOther = theirs && theirs.device_id !== store.get().deviceId
    if (!isOther || !(byHand || isNews(p.id, theirs))) {
      if (!at.moved && !byHand && !store.get().waiting[p.id]) return theirs ? 'same' : 'none'
      await send(at)
      return 'sent'
    }

    const cfi = (theirs.progress && (await p.toMine(String(theirs.progress)))) || (await p.atProgress(theirs.percentage))
    if (await p.isNear(cfi, at.here.cfi)) {
      await saw(p.id, theirs)
      return 'same'
    }
    // Going back without a word could lose the reader's place.
    const goes = !byHand && api.settings.get('newer') === 'go' && theirs.percentage >= at.here.progress && !at.moved
    const choice = goes ? 'go' : await choose(theirs, at.here)
    if (open !== at) return 'later'
    if (choice === 'go') {
      at.goingTo = now()
      await api.reader.goTo(cfi)
      at.moved = false
      await saw(p.id, theirs)
      await store.change((s) => void delete s.waiting[p.id])
      return 'went'
    }
    await saw(p.id, theirs)
    await send(at)
    return 'stayed'
  }

  const ready = () => !!store.get().account
  const byItself = () => ready() && api.settings.get('auto') !== false

  async function quietly(f) {
    try {
      return await f()
    } catch (e) {
      // Without a connection it is tried again with the next page; a password that no longer works is worth a word.
      if (e instanceof SyncError && e.why !== 'offline') onTrouble(e)
      else if (!(e instanceof SyncError)) console.warn('KOReader Sync:', e)
    }
  }

  const stop = () => {
    never(sending)
    never(keeping)
  }

  /** Send where the reader is, or ask about news first if this device may not know of it. */
  const step = (at) =>
    inLine(() => quietly(async () => {
      if (!byItself() || !at.here || !at.moved) return
      if (!at.asked || now() - at.asked > STALE) await look(at)
      else await send(at)
    }))

  return {
    opened(book, here) {
      stop()
      if (!isSupported(book)) return void (open = null)
      const at = (open = { book, here: here ?? null, moved: false, asked: 0, turn: 0, reading: null, goingTo: 0 })
      if (byItself() && here) inLine(() => quietly(() => open === at && look(at)))
    },
    turned(here) {
      const at = open
      if (!at || !here?.cfi) return
      const first = !at.here
      const same = at.here?.cfi === here.cfi
      at.here = here
      if (first) {
        if (byItself()) inLine(() => quietly(() => open === at && look(at)))
        return
      }
      // The page that `goTo` shows is not a turn of the reader's.
      if (same || now() - at.goingTo < 1500) return
      at.moved = true
      at.turn++
      stop()
      if (!byItself()) return
      // Kept first: the window may be closed before it is sent.
      keeping = later(() => quietly(async () => {
        if (open !== at) return
        const place = await mine(at)
        await store.change((s) => void (s.waiting[place.document] = place))
      }), KEEP)
      sending = later(() => step(at), QUIET)
    },
    closed() {
      stop()
      const at = open
      open = null
      if (at?.moved) return step(at)
    },
    /** The app is on screen again: with a book left open, another device may have been used. */
    back() {
      const at = open
      if (at?.here && byItself() && now() - at.asked > STALE) inLine(() => quietly(() => open === at && look(at)))
    },
    /** The command. Rejected with what went wrong. */
    byHand: () =>
      inLine(() => {
        if (!open?.here) return 'unsupported'
        return look(open, { byHand: true })
      }),
    /** Books that were closed without a connection. */
    sendWaiting: () =>
      inLine(() => quietly(async () => {
        if (!byItself()) return
        for (const [document, place] of Object.entries(store.get().waiting)) {
          const theirs = await server.place(store.get().account, document)
          // News wins: the reader is asked when the book is opened.
          if (!isNews(document, theirs)) {
            const got = await server.send(store.get().account, place)
            await saw(document, { timestamp: got?.timestamp, progress: place.progress })
          }
          await store.change((s) => void delete s.waiting[document])
        }
      })),
    idle: () => line,
  }
}

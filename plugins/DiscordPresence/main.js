// Shows the open book on the reader's Discord profile. The app talks to Discord: this only says what to show.

import { coversFrom } from './covers.js'
import { shownFor } from './shown.js'

/** A book opened again within this time goes on counting: another tab was looked at, or the library. */
const AWAY_MS = 10 * 60_000

export default {
  onload(api) {
    if (api.app.mobile || api.app.platform === 'web') return void api.notice('Discord presence works only in Readahead on a computer')

    /** The open book: its id, how far it is, and since when. */
    let open = null
    /** The one that was closed last, and when. */
    let left = null
    /** Nothing was turned for a while. */
    let idle = false
    let timer
    /** Goes up with each change, so that a slow answer does not undo a newer one. */
    let turn = 0

    const draw = async () => {
      const mine = ++turn
      const now = open
      // Asked anew each time: its title and tags can be changed while it is open.
      const book = now && !idle ? await api.library.book(now.id).catch(() => null) : null
      if (mine !== turn) return
      const what = book && shownFor(book, now, (key) => api.settings.get(key), coverOf)
      await (what ? api.discord.set(what) : api.discord.clear())
    }

    // The book is shown at once, and its cover when it was found.
    const coverOf = coversFrom(api, () => open && draw())

    /** Something was done in the book: wait anew. */
    const awake = () => {
      clearTimeout(timer)
      idle = false
      const minutes = api.settings.get('idle')
      if (!open || !minutes) return
      timer = setTimeout(() => {
        idle = true
        draw()
      }, minutes * 60_000)
    }

    api.on('book-open', (book) => {
      const again = left?.id === book.id && Date.now() - left.at < AWAY_MS
      open = { id: book.id, progress: book.progress, since: again ? left.since : Date.now() }
      awake()
      return draw()
    })
    api.on('book-close', () => {
      if (open) left = { ...open, at: Date.now() }
      open = null
      awake()
      return draw()
    })
    api.on('page', ({ progress }) => {
      if (!open) return
      open.progress = progress
      awake()
      return draw()
    })
    api.on('library', () => open && draw())
    api.settings.onChange(() => {
      awake()
      return draw()
    })
  },
}

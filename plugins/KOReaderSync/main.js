// Where the reader is in a book, kept the same here and in KOReader, through the sync server that KOReader has built in.
// sync.js says when something is sent or asked, and book/ turns a place of one app into one of the other.

import { accountDialog, chooseDialog, troubleOf } from './dialogs.js'
import { isFor, server as serverOf } from './server.js'
import { openStore } from './store.js'
import { sync } from './sync.js'
import { wordsIn } from './words.js'

let leave = () => {}

export default {
  async onload(api) {
    const t = wordsIn(api.app.language)
    // The app may say that a book is open while the store is still being read.
    let now = null
    const early = []
    const when = (f) => (...args) => (now ? f(now, ...args) : early.push(() => f(now, ...args)))

    api.on('book-open', when(async ({ sync, store }, book) => {
      sync.opened(book, await api.reader.position())
      if (store.get().account || store.get().hinted || book.format !== 'epub') return
      await store.change((s) => (s.hinted = true))
      api.notice(t.hint)
    }))
    api.on('page', when(({ sync }, position) => sync.turned(position)))
    api.on('book-close', when((all) => {
      all.asking?.close()
      return all.sync.closed()
    }))

    const store = await openStore(api)
    const server = serverOf(api)
    let isTold = false
    const all = {
      store,
      asking: null,
      sync: sync({
        api,
        server,
        store,
        async choose(theirs, here) {
          all.asking = chooseDialog(api, t, theirs, here)
          try {
            return await all.asking.answer
          } finally {
            all.asking = null
          }
        },
        onTrouble(e) {
          if (isTold) return
          isTold = true
          api.notice(e.why === 'login' ? t.trouble.expired : troubleOf(t, { ...e, why: 'server' }))
        },
      }),
    }
    now = all
    for (const f of early.splice(0)) f()

    const account = () => accountDialog(api, t, { store, server, onSignedIn: () => ((isTold = false), all.sync.back()) })
    api.addCommand({ id: 'account', name: t.account, icon: 'cloud', run: account })
    api.addCommand({
      id: 'sync',
      name: t.syncNow,
      icon: 'refresh',
      where: 'book',
      async run() {
        if (!isFor(store.get().account, await api.server.address())) return account()
        try {
          const what = await all.sync.byHand()
          if (t.results[what]) api.notice(t.results[what])
        } catch (e) {
          api.notice(troubleOf(t, e) ?? t.trouble.book)
          if (!e.why) console.warn('KOReader Sync:', e)
        }
      },
    })

    const back = () => document.visibilityState === 'visible' && all.sync.back()
    document.addEventListener('visibilitychange', back)
    leave = () => document.removeEventListener('visibilitychange', back)

    if (api.app.window === 'library') all.sync.sendWaiting()
  },
  onunload: () => leave(),
}

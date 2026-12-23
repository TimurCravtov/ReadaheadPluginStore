// The book being made: it waits for the scans, as a page that is not read yet is only a picture, and then the book is
// written and put in the library. The dialog and the widget in the library only show it: it goes on without them, and
// after the app was closed (main.js, `goOn`).

import { soFar } from './view/progress.js'

/**
 * `state` is 'waiting', 'making', and in the end 'done' (then there are `book` and `size`), 'failed', 'unread' (the
 * scans cannot be read), 'gone' (another PDF was opened) or 'cancelled'. `isWatched`: the dialog shows it, so no notice
 * has to say how it ended.
 */
export function startMaking(api, t, session, { asPictures = false } = {}) {
  const stop = new AbortController()
  const listeners = new Set()
  const job = {
    state: 'waiting',
    line: '',
    part: 0,
    book: null,
    size: 0,
    isWatched: false,
    get isOver() {
      return !['waiting', 'making'].includes(job.state)
    },
    listen(listener) {
      listeners.add(listener)
      return () => listeners.delete(listener)
    },
    cancel() {
      stop.abort()
      end('cancelled')
    },
  }
  const set = (what) => {
    Object.assign(job, what)
    for (const listener of [...listeners]) listener()
    session.tell('job')
  }
  function end(state, what) {
    if (job.isOver) return
    session.job = null
    // One that had to make way for another PDF is gone on with later (main.js, `goOn`).
    if (state !== 'gone') session.keepMaking(false)
    set({ state, ...what })
    if (job.isWatched || state === 'cancelled') return
    api.notice({ done: t.isMade, gone: t.notFinished }[state]?.(session.about.title) ?? (state === 'unread' ? t.notRead : t.notMade))
  }
  const wait = (what) => what !== 'job' && job.state === 'waiting' && set(soFar(t, api.app, session))

  async function run() {
    try {
      const unlisten = session.listen(wait)
      const how = await session.allRead(stop.signal, asPictures)
      unlisten()
      if (how !== 'read') return end({ stopped: 'cancelled', closed: 'gone', error: 'unread' }[how])
      set({ state: 'making', line: t.making, part: 0 })
      const made = await session.build((part) => set({ part }), () => stop.signal.aborted)
      if (stop.signal.aborted) return
      if (!made) return end('gone')
      const { book } = await api.library.add(made.name, made.bytes)
      session.made = book.id
      end('done', { book, size: made.bytes.length })
    } catch (e) {
      console.warn('The book could not be made:', e)
      end('failed')
    }
  }
  session.job = job
  session.keepMaking(true)
  wait()
  run()
  return job
}

// Audiobook Sync: puts an audiobook into its e-book, so that each sentence is marked while it is heard. What finds the
// sentences in the recording is in match/ and work/, what reads the recordings in sound/, and what writes the book in book/.
import { LOOK } from './look.js'
import { wordsIn } from './words.js'

export default {
  onload(api) {
    const t = wordsIn(api.app.language)
    document.head.append(api.el('style', {}, LOOK))

    /** The one that is being made: one at a time, as it needs all the device has. */
    const going = {
      job: null,
      start(job) {
        going.job = job
        job.listen(() => {
          if (job.isWatched || !job.isOver()) return
          // Nobody is watching: say how it ended.
          const text = { done: t.done(job.title), other: t.other, offline: t.offline, failed: t.failed }[job.state]
          if (text) api.notice(text)
        })
      },
    }
    const show = async (book) => {
      const { openDialog } = await import('./view.js')
      openDialog(api, t, going, book)
    }

    api.addBookAction({ id: 'add-sound', name: t.addTo, icon: 'listen', formats: ['epub'], run: (book) => show(book) })
    api.addCommand({
      id: 'make', name: t.addTo, icon: 'listen',
      // Over an open book it is for that one. In the library the book is picked first.
      async run() {
        const book = await api.reader.book()
        if (book && book.format !== 'epub') return api.notice(t.notEpub)
        show(book)
      },
    })
    api.addSource({ id: 'source', name: t.source, about: t.sourceAbout, icon: 'listen', run: () => show() })
  },
}

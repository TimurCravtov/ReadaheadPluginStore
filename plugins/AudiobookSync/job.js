// Makes the book with sound, from the reader's choice to the new book in the library. It goes on while the dialog is closed.
import { sentencesOf } from './book/read.js'
import { withSound } from './book/write.js'
import { partsFor } from './packs.js'
import { samplesOf } from './sound/open.js'
import { cutSmall } from './sound/small.js'
import { startMatch } from './work/open.js'

/** The share of the sentences between the first and the last that has to be heard: with fewer it is another book. */
const ENOUGH = 0.2
class Cancelled extends Error {}

/**
 * `choice`: { book (as book/read.js opens it), title, sounds, language, small }. The job has a `state`, which is 'download',
 * 'work', 'write', 'done', 'other' (the recording is of something else), 'offline', 'failed' or 'cancelled'; a `part` from
 * 0 to 1; when it is done the `made` book, and how many sentences were `said` of `all`.
 */
export function startJob(api, { book, title, sounds, language, small }) {
  const listeners = new Set()
  const job = {
    title, state: 'download', part: 0, since: 0, made: null, said: 0, all: 0,
    listen(run) {
      listeners.add(run)
      return () => listeners.delete(run)
    },
    cancel() {
      if (job.isOver()) return
      match?.close()
      say({ state: 'cancelled' })
    },
    isOver: () => !['download', 'work', 'write'].includes(job.state),
  }
  let match = null
  const say = (change) => {
    Object.assign(job, change)
    for (const run of [...listeners]) run(job)
  }
  const check = () => {
    if (job.state === 'cancelled') throw new Cancelled()
  }

  async function run() {
    const parts = await partsFor(api, language, check).catch((e) => {
      check()
      console.warn('TinyASR could not be downloaded:', e)
      say({ state: 'offline' })
    })
    if (!parts) return
    say({ state: 'work', since: Date.now() })
    const sentences = sentencesOf(book)
    match = startMatch(api, {
      sentences, parts,
      files: sounds.map(({ seconds }) => ({ seconds })),
      soundOf: (file, from, seconds) => samplesOf(sounds[file], from, from + seconds),
      tell: (part) => job.state === 'work' && say({ part: part * 0.94 }),
    })
    const answer = await match.done
    check()
    match.close()
    const first = answer?.found.findIndex(Boolean) ?? -1
    const between = first < 0 ? [] : answer.found.slice(first, answer.found.findLastIndex(Boolean) + 1)
    const said = between.filter(Boolean).length
    if (!said || said < ENOUGH * between.length) return say({ state: 'other' })
    say({ state: 'write', said, all: between.length })
    const bytes = await withSound(book, answer.found, {
      title,
      async cut(file, from, to) {
        check()
        if (small) return cutSmall(sounds[file], from, to)
        const { type, ending } = sounds[file]
        return { ...(await sounds[file].cut(from, to)), type, ending }
      },
      onPart: (part) => job.state === 'write' && say({ part: 0.94 + part * 0.05 }),
    })
    check()
    const { book: made } = await api.library.add(`${title}.epub`, bytes)
    say({ state: 'done', part: 1, made })
  }
  run().catch((e) => {
    if (job.state === 'cancelled') return
    console.warn('The book could not be made:', e)
    match?.close()
    say({ state: 'failed' })
  })
  return job
}

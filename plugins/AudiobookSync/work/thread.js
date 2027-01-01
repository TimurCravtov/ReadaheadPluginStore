// What takes long, on a thread of its own: listening, and finding each sentence. The sound comes from the page (open.js), as
// only that can decode it.
import { matchBook } from '../match/book.js'
import { openEars } from './ears.js'

let hear = null
let last = 0
const waiting = new Map()
const soundOf = (file, from, seconds) =>
  new Promise((done, fail) => {
    waiting.set(++last, { done, fail })
    postMessage({ sound: last, file, from, seconds })
  })

const tasks = {
  async open(parts) {
    hear = await openEars(parts)
  },
  hear: (sound) => hear(sound),
  async match({ sentences, files }) {
    const answer = await matchBook({ sentences, files, soundOf, hear, tell: (part, step) => postMessage({ part, step }) })
    return answer && { found: answer.found, files: answer.files }
  },
}

self.onmessage = async ({ data }) => {
  if (data.sound) {
    const { done, fail } = waiting.get(data.sound)
    waiting.delete(data.sound)
    return data.samples ? done(data.samples) : fail(new Error(data.error))
  }
  try {
    postMessage({ id: data.id, value: await tasks[data.task](data.given) })
  } catch (e) {
    console.warn(e)
    postMessage({ id: data.id, error: String(e?.message ?? e) })
  }
}

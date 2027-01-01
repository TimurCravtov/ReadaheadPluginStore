// Matches a recording with a book on threads of their own, so that the app goes on meanwhile.
import { hasManyLetters, matchByHearing } from '../match/hearing.js'

/** Threads that listen at the same time, where a language needs all of it to be listened to. */
const lanesOn = (api) => (api.app.mobile ? 2 : Math.max(1, Math.min(3, (navigator.hardwareConcurrency || 2) - 1)))

async function openThread(api, { soundOf, tell }) {
  const thread = await api.thread('work/thread.js')
  let last = 0
  const waiting = new Map()
  thread.onmessage = async ({ data }) => {
    if (data.sound) {
      try {
        const samples = await soundOf(data.file, data.from, data.seconds)
        thread.postMessage({ sound: data.sound, samples }, [samples.buffer])
      } catch (e) {
        thread.postMessage({ sound: data.sound, error: String(e?.message ?? e) })
      }
    } else if ('part' in data) tell(data.part, data.step)
    else {
      const { done, fail } = waiting.get(data.id)
      waiting.delete(data.id)
      if (data.error) fail(new Error(data.error))
      else done(data.value)
    }
  }
  const ask = (task, given, give = []) =>
    new Promise((done, fail) => {
      waiting.set(++last, { done, fail })
      thread.postMessage({ id: last, task, given }, give)
    })
  return { ask, close: () => thread.terminate() }
}

/**
 * Starts it: { done, close }. `parts` are what packs.js gives, `files` [{ seconds }], and `soundOf` and `tell` as in
 * match/book.js. `done` is never settled once it was closed.
 */
export function startMatch(api, { sentences, parts, files, soundOf, tell }) {
  const threads = []
  let closed = false
  const add = async () => {
    const thread = await openThread(api, { soundOf, tell })
    if (closed) return thread.close()
    threads.push(thread)
    await thread.ask('open', parts)
    return thread
  }
  async function match() {
    if (!hasManyLetters(sentences)) {
      const thread = await add()
      return thread.ask('match', { sentences: sentences.map(({ text, block, opens }) => ({ text, block, opens })), files })
    }
    await Promise.all(Array.from({ length: lanesOn(api) }, add))
    const free = [...threads]
    return matchByHearing({
      sentences, files, soundOf, tell,
      lanes: threads.length,
      stopped: () => closed,
      async hear(sound) {
        const thread = free.pop()
        try {
          return await thread.ask('hear', sound, [sound.buffer])
        } finally {
          free.push(thread)
        }
      },
    })
  }
  return {
    done: match().catch((e) => (closed ? new Promise(() => {}) : Promise.reject(e))),
    close() {
      closed = true
      for (const thread of threads) thread.close()
    },
  }
}

// Has photos worked on (tasks.js) on a thread of its own. Where there can be none it is done here.

/** Gives back { look, flat } of tasks.js, and `close`. */
export async function openPhotos(api) {
  let thread
  try {
    thread = await api.thread('photo/thread.js')
  } catch (e) {
    console.warn('There is no thread for the photos, so it is done in the page:', e)
    const { tasks } = await import('./tasks.js')
    return { ...tasks, close() {} }
  }
  let last = 0
  const waiting = new Map()
  thread.onmessage = ({ data: { id, value, error } }) => {
    const { done, fail } = waiting.get(id)
    waiting.delete(id)
    if (error) fail(new Error(error))
    else done(value)
  }
  const ask = (name) => (...args) =>
    new Promise((done, fail) => {
      waiting.set(++last, { done, fail })
      thread.postMessage({ id: last, name, args })
    })
  return {
    look: ask('look'),
    flat: ask('flat'),
    close() {
      thread.terminate()
      for (const { fail } of waiting.values()) fail(new Error('It was closed'))
      waiting.clear()
    },
  }
}

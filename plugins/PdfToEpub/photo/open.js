// Has photos worked on (tasks.js) on a thread of its own. Where there can be none it is done here.

/** Gives back the tasks of tasks.js, and `close`. */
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
  thread.onmessage = ({ data: { id, value, told, error } }) => {
    const one = waiting.get(id)
    if (!one) return
    if (told) {
      if (one.stopped()) thread.postMessage({ id, stop: true })
      else one.progress(told)
      return
    }
    waiting.delete(id)
    if (error) one.fail(new Error(error))
    else one.done(value)
  }
  const ask = (name, args, { progress = () => {}, stopped = () => false } = {}, give = []) =>
    new Promise((done, fail) => {
      waiting.set(++last, { done, fail, progress, stopped })
      thread.postMessage({ id: last, name, args }, give)
    })
  return {
    look: (bytes, how) => ask('look', [bytes, how]),
    glance: (picture, how) => ask('glance', [picture, how], {}, [picture]),
    flat: (bytes, place, isCover) => ask('flat', [bytes, place, isCover]),
    read: (bytes, how, tell) => ask('read', [bytes, how], tell),
    close() {
      thread.terminate()
      for (const { fail } of waiting.values()) fail(new Error('It was closed'))
      waiting.clear()
    },
  }
}

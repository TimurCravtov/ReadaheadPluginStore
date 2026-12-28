// The way from the page to what works on the PDF (run.js): on a thread of its own, or here where there can be none.

import { canvasOf } from '../read/canvas.js'

const TASKS = ['open', 'close', 'draw', 'view', 'lines', 'colors', 'font', 'known', 'finish', 'run', 'preview']

export async function worker(api) {
  const mobile = !!api.app?.mobile
  let thread
  try {
    thread = await api.thread('work/thread.js')
  } catch (e) {
    console.warn('There is no thread to work on, so it is done in the page:', e)
    const { runner } = await import('./run.js')
    return { ...runner({ mobile }), end() {} }
  }
  let last = 0
  const waiting = new Map()
  thread.onmessage = ({ data }) => {
    const one = waiting.get(data.id)
    if (!one) return
    if ('part' in data) {
      if (one.stopped?.()) thread.postMessage({ id: data.id, stop: true })
      else one.progress?.(data.part)
      return
    }
    waiting.delete(data.id)
    if (data.error !== undefined) one.fail(Object.assign(new Error(data.error), { isSaid: data.isSaid }))
    else one.done(shown(data.value))
  }
  const ask = (name, args, told) =>
    new Promise((done, fail) => {
      waiting.set(++last, { done, fail, ...told })
      thread.postMessage({ id: last, name, args, mobile })
    })
  return {
    ...Object.fromEntries(TASKS.map((name) => [name, (...args) => ask(name, args)])),
    run: (id, given, told) => ask('run', [id, given], told),
    end() {
      thread.terminate()
      for (const { fail } of waiting.values()) fail(new Error('It was closed'))
      waiting.clear()
    },
  }
}

const shown = (value) => (value instanceof ImageBitmap ? onCanvas(value) : value?.canvas instanceof ImageBitmap ? { ...value, canvas: onCanvas(value.canvas) } : value)
function onCanvas(bitmap) {
  const canvas = canvasOf(bitmap.width, bitmap.height)
  canvas.getContext('2d').drawImage(bitmap, 0, 0)
  bitmap.close()
  return canvas
}

// Runs on a thread of its own, and does what the page asks for (open.js): each thing it is sent has an `id`, and so has
// the answer.

import { runner } from './run.js'

// The page does it instead, where this is missing.
if (!globalThis.OffscreenCanvas || !globalThis.fonts) throw new Error('A thread cannot draw here')

let tasks = null
/** What is being done, by its id: whether to give up. */
const going = new Map()

const bitmapOf = (value) => (value instanceof OffscreenCanvas ? value.transferToImageBitmap() : value)

onmessage = async ({ data }) => {
  const { id, name, args = [] } = data
  if (data.stop) {
    if (going.has(id)) going.set(id, true)
    return
  }
  going.set(id, false)
  try {
    tasks ??= runner({ mobile: data.mobile })
    const told = { progress: (part) => postMessage({ id, part }), stopped: () => going.get(id) }
    let value = await tasks[name](...args, ...(name === 'run' ? [told] : []))
    if (value?.canvas) value = { ...value, canvas: bitmapOf(value.canvas) }
    value = bitmapOf(value)
    postMessage({ id, value }, value instanceof ImageBitmap ? [value] : value?.canvas ? [value.canvas] : [])
  } catch (e) {
    postMessage({ id, error: String(e?.message ?? e), isSaid: e?.constructor === Error })
  } finally {
    going.delete(id)
  }
}

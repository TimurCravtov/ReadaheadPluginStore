// Runs on a thread of its own, and does what the page asks for (open.js): each thing it is sent has an `id`, and so has
// the answer.

import { tasks } from './tasks.js'

// The page does it instead, where this is missing.
if (!globalThis.OffscreenCanvas || !new OffscreenCanvas(1, 1).getContext('2d')) throw new Error('A thread cannot draw here')

/** What is being done, by its id: whether to give up. */
const going = new Map()
/** What can be handed over rather than copied. */
const partsIn = (value) => [value?.bytes, value?.small, value?.photo, ...(value?.pages ?? []).flatMap((p) => [p.bytes, p.small])].filter(Boolean).map((bytes) => bytes.buffer)

onmessage = async ({ data: { id, name, args, stop } }) => {
  if (stop) {
    if (going.has(id)) going.set(id, true)
    return
  }
  going.set(id, false)
  try {
    const value = await tasks[name](...args, { progress: (told) => postMessage({ id, told }), stopped: () => going.get(id) })
    postMessage({ id, value }, partsIn(value))
  } catch (e) {
    postMessage({ id, error: String(e?.message ?? e) })
  } finally {
    going.delete(id)
  }
}

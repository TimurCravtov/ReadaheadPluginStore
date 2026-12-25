// Runs on a thread of its own, and does what the page asks for (open.js): each thing it is sent has an `id`, and so has
// the answer.

import { tasks } from './tasks.js'

// The page does it instead, where this is missing.
if (!globalThis.OffscreenCanvas || !new OffscreenCanvas(1, 1).getContext('2d')) throw new Error('A thread cannot draw here')

onmessage = async ({ data: { id, name, args } }) => {
  try {
    const value = await tasks[name](...args)
    postMessage({ id, value }, [value, value.photo && { bytes: value.photo }, ...(value.pages ?? [])].filter((v) => v?.bytes).map((v) => v.bytes.buffer))
  } catch (e) {
    postMessage({ id, error: String(e?.message ?? e) })
  }
}

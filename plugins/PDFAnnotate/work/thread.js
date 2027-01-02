// Runs on a thread of its own, as a large PDF takes a while to read and write: each thing it is sent has an `id`, and so has
// the answer.

import { fontBytes } from './font.js'
import { read, write } from './marks.js'

let isReady = null
/** The font of the words, for when they have to be drawn here. */
const withFont = async () => {
  if (!globalThis.FontFace || !globalThis.fonts) return
  globalThis.fonts.add(await new FontFace('PDF Annotate', (await fontBytes('sans')).slice()).load())
}

const TASKS = {
  read,
  async write(bytes, items) {
    await (isReady ??= withFont().catch(() => {}))
    return write(bytes, items)
  },
  font: async () => (await fontBytes('sans')).slice(),
}

onmessage = async ({ data: { id, name, args } }) => {
  try {
    const value = await TASKS[name](...args)
    postMessage({ id, value }, value instanceof Uint8Array ? [value.buffer] : [])
  } catch (e) {
    postMessage({ id, error: String(e?.message ?? e), kind: e?.kind })
  }
}

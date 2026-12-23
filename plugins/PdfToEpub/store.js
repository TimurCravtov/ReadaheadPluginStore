// What stays on this device: what is needed to read scans in a language, and the books that are being worked on, so that an
// hour of reading a scanned book is not lost when the app closes. It is one value of up to 5 MB, as JSON.

import { toBytes, toText } from './ocr/languages.js'

const MOST = 4_700_000

async function through(bytes, stream) {
  const out = new Blob([bytes]).stream().pipeThrough(stream)
  return new Uint8Array(await new Response(out).arrayBuffer())
}
const canPack = typeof CompressionStream !== 'undefined'
async function pack(value) {
  const bytes = new TextEncoder().encode(JSON.stringify(value))
  return canPack ? { z: toText(await through(bytes, new CompressionStream('deflate-raw'))) } : { b: toText(bytes) }
}
async function unpack(kept) {
  const bytes = kept.z ? await through(toBytes(kept.z), new DecompressionStream('deflate-raw')) : toBytes(kept.b)
  return JSON.parse(new TextDecoder().decode(bytes))
}

export async function storeOf(api) {
  let all = { models: {}, books: {} }
  const take = (value) => {
    all = { models: value?.models ?? {}, books: value?.books ?? {} }
  }
  take(await api.data.load())
  api.data.onChange(take)

  const sizeOf = (value) => JSON.stringify(value).length
  /** The oldest books go first when there is no more room, and then the languages. */
  async function save(newest) {
    while (sizeOf(all) > MOST) {
      const [old] = Object.entries(all.books)
        .filter(([id]) => id !== newest)
        .sort((a, b) => a[1].at - b[1].at)
      const language = Object.keys(all.models).find((name) => name !== newest)
      if (old) delete all.books[old[0]]
      else if (language && Object.keys(all.models).length > 1) delete all.models[language]
      else if (all.books[newest]) {
        // It alone is too large: it is not kept.
        delete all.books[newest]
        break
      } else break
    }
    await api.data.save(all)
  }

  return {
    models: () => all.models,
    async keepModel(name, model) {
      all.models[name] = model
      await save(name)
    },
    /** What was done with a book before, or null. */
    async book(id) {
      const kept = all.books[id]
      if (!kept) return null
      try {
        return await unpack(kept.work)
      } catch {
        return null
      }
    },
    /** Gives back whether there was room for it. */
    async keepBook(id, work) {
      const packed = await pack(work)
      all.books[id] = { at: Date.now(), work: packed }
      await save(id)
      return !!all.books[id]
    },
    async dropBook(id) {
      if (!all.books[id]) return
      delete all.books[id]
      await api.data.save(all)
    },
    hasBook: (id) => !!all.books[id],
  }
}

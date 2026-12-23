// The languages scans can be read in. What the network has learned of each is Tesseract's; it is downloaded once, the first
// time the language is needed, and kept on this device.

import { readerOf } from './network.js'
import { partsOf, readModel } from './model.js'

const FILES = 'https://cdn.jsdelivr.net/gh/tesseract-ocr/tessdata_fast@4.1.0/'

/** By the name Tesseract has for it: the name in the language, and how a book says that it is in it. */
export const LANGUAGES = {
  eng: ['English', 'en'],
  fra: ['Français', 'fr'],
  deu: ['Deutsch', 'de'],
  spa: ['Español', 'es'],
  ita: ['Italiano', 'it'],
  por: ['Português', 'pt'],
  nld: ['Nederlands', 'nl'],
  pol: ['Polski', 'pl'],
  ron: ['Română', 'ro'],
  rus: ['Русский', 'ru'],
  ukr: ['Українська', 'uk'],
}
export const codeOf = (language) => Object.keys(LANGUAGES).find((k) => LANGUAGES[k][1] === String(language ?? '').toLowerCase().slice(0, 2))

/** The parts of the file that are needed. They are a tenth of it, so only they are asked for. */
const NEEDED = [17, 21, 22]
async function download(api, name) {
  const url = `${FILES}${name}.traineddata`
  const range = async (from, to) => {
    const answer = await api.fetch(url, { headers: { Range: `bytes=${from}-${to - 1}` } })
    const bytes = answer.bytes()
    if (answer.status !== 206 || bytes.length !== to - from) throw new Error('The server gives only the whole file')
    return bytes
  }
  try {
    const head = await range(0, 256)
    const view = new DataView(head.buffer, head.byteOffset, head.length)
    const count = view.getUint32(0, true)
    if (count > 30) throw new Error('That is not the start of the file')
    const starts = Array.from({ length: count }, (_, i) => Number(view.getBigInt64(4 + i * 8, true)))
    const parts = await Promise.all(
      NEEDED.map((i) => {
        const end = Math.min(...starts.filter((s) => s > starts[i]))
        if (starts[i] < 0 || !Number.isFinite(end)) throw new Error('A part is not there')
        return range(starts[i], end)
      }),
    )
    return { network: parts[0], characters: parts[1], codes: parts[2] }
  } catch {
    const answer = await api.fetch(url)
    if (!answer.ok) throw new Error(`The server answered ${answer.status}`)
    return partsOf(answer.bytes())
  }
}

export function toText(bytes) {
  let text = ''
  for (let i = 0; i < bytes.length; i += 0x8000) text += String.fromCharCode(...bytes.subarray(i, i + 0x8000))
  return btoa(text)
}
export const toBytes = (text) => Uint8Array.from(atob(text), (c) => c.charCodeAt(0))

let ready = null
/** What reads a line in a language: { read, height } for scan.js. `store` keeps what was downloaded. */
export async function readerIn(api, store, name) {
  if (ready?.name === name) return ready
  let kept = store.models()[name]
  if (!kept) {
    const parts = await download(api, name)
    kept = Object.fromEntries(Object.entries(parts).map(([k, bytes]) => [k, toText(bytes)]))
    await store.keepModel(name, kept)
  }
  const model = readModel({ network: toBytes(kept.network), characters: toBytes(kept.characters), codes: toBytes(kept.codes) })
  ready = { name, read: readerOf(model), height: model.height }
  return ready
}

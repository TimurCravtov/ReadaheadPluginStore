// Opens an EPUB, which is a zip file, and writes it again. What is not changed is copied as it is packed.

const encoder = new TextEncoder()
const decoder = new TextDecoder()
const TABLE = new Uint32Array(256).map((_, n) => {
  for (let k = 0; k < 8; k++) n = n & 1 ? 0xedb88320 ^ (n >>> 1) : n >>> 1
  return n
})
function sumOf(bytes) {
  let c = 0xffffffff
  for (let i = 0; i < bytes.length; i++) c = TABLE[(c ^ bytes[i]) & 255] ^ (c >>> 8)
  return (c ^ 0xffffffff) >>> 0
}
const through = async (bytes, stream) => new Uint8Array(await new Response(new Blob([bytes]).stream().pipeThrough(stream)).arrayBuffer())

/** What is in a zip file: a Map of [name, { name, method, sum, size, packed }], where `packed` is part of `bytes`. */
export function openZip(bytes) {
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength)
  let end = bytes.length - 22
  while (end >= 0 && view.getUint32(end, true) !== 0x06054b50) end--
  if (end < 0) throw new Error('This is not a zip file')
  const files = new Map()
  let at = view.getUint32(end + 16, true)
  for (let n = view.getUint16(end + 10, true); n > 0; n--) {
    if (view.getUint32(at, true) !== 0x02014b50) throw new Error('The zip file is damaged')
    const [names, extra, note] = [28, 30, 32].map((i) => view.getUint16(at + i, true))
    const name = decoder.decode(bytes.subarray(at + 46, at + 46 + names))
    const from = view.getUint32(at + 42, true)
    const start = from + 30 + view.getUint16(from + 26, true) + view.getUint16(from + 28, true)
    if (!name.endsWith('/')) files.set(name, { name, method: view.getUint16(at + 10, true), sum: view.getUint32(at + 16, true), size: view.getUint32(at + 24, true), packed: bytes.subarray(start, start + view.getUint32(at + 20, true)) })
    at += 46 + names + extra + note
  }
  return files
}

export async function unpack({ name, method, packed }) {
  if (!method) return packed
  if (method !== 8) throw new Error(`${name} is packed in a way that is not known`)
  return through(packed, new DecompressionStream('deflate-raw'))
}

/** A file to put in: text is packed, and bytes, such as sound, are not. */
export async function packedOf(name, content) {
  const isText = typeof content === 'string'
  const bytes = isText ? encoder.encode(content) : content
  const packed = isText && name !== 'mimetype' ? await through(bytes, new CompressionStream('deflate-raw')) : bytes
  return { name, method: packed === bytes ? 0 : 8, sum: sumOf(bytes), size: bytes.length, packed }
}

/** The zip file with `files`, in their order. */
export function zipOf(files) {
  const now = new Date()
  const time = (now.getHours() << 11) | (now.getMinutes() << 5) | (now.getSeconds() >> 1)
  const date = ((now.getFullYear() - 1980) << 9) | ((now.getMonth() + 1) << 5) | now.getDate()
  const named = files.map((f) => ({ ...f, label: encoder.encode(f.name) }))
  const out = new Uint8Array(named.reduce((sum, f) => sum + 76 + 2 * f.label.length + f.packed.length, 22))
  const view = new DataView(out.buffer)
  let at = 0
  /** What the head before a file and its line in the list at the end have in common. */
  const about = (i, f) => {
    ;[20, 0x0800, f.method, time, date].forEach((v, k) => view.setUint16(i + k * 2, v, true))
    ;[f.sum, f.packed.length, f.size].forEach((v, k) => view.setUint32(i + 10 + k * 4, v, true))
    view.setUint16(i + 22, f.label.length, true)
  }
  for (const f of named) {
    f.at = at
    view.setUint32(at, 0x04034b50, true)
    about(at + 4, f)
    out.set(f.label, at + 30)
    out.set(f.packed, at + 30 + f.label.length)
    at += 30 + f.label.length + f.packed.length
  }
  const start = at
  for (const f of named) {
    view.setUint32(at, 0x02014b50, true)
    view.setUint16(at + 4, 20, true)
    about(at + 6, f)
    view.setUint32(at + 42, f.at, true)
    out.set(f.label, at + 46)
    at += 46 + f.label.length
  }
  view.setUint32(at, 0x06054b50, true)
  view.setUint16(at + 8, named.length, true)
  view.setUint16(at + 10, named.length, true)
  view.setUint32(at + 12, at - start, true)
  view.setUint32(at + 16, start, true)
  return out
}

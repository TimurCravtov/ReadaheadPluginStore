// Opens an EPUB, which is a zip file.

const decoder = new TextDecoder()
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

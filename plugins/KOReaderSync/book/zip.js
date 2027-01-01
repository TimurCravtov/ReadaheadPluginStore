// Reads single files out of an EPUB, which is a ZIP: a place in a book needs one chapter, not all of them.

/** @returns {{ sizes: Map<string, number>, read(name: string): Promise<Uint8Array> }} */
export function openZip(bytes) {
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength)
  let end = bytes.length - 22
  while (end >= 0 && view.getUint32(end, true) !== 0x06054b50) end--
  if (end < 0) throw new Error('This EPUB is damaged')

  const entries = new Map()
  let at = view.getUint32(end + 16, true)
  for (let left = view.getUint16(end + 10, true); left > 0 && at + 46 <= bytes.length; left--) {
    if (view.getUint32(at, true) !== 0x02014b50) break
    const nameLength = view.getUint16(at + 28, true)
    entries.set(new TextDecoder().decode(bytes.subarray(at + 46, at + 46 + nameLength)), {
      method: view.getUint16(at + 10, true),
      packed: view.getUint32(at + 20, true),
      size: view.getUint32(at + 24, true),
      from: view.getUint32(at + 42, true),
    })
    at += 46 + nameLength + view.getUint16(at + 30, true) + view.getUint16(at + 32, true)
  }

  return {
    sizes: new Map([...entries].map(([name, e]) => [name, e.size])),
    async read(name) {
      const entry = entries.get(name)
      if (!entry) throw new Error(`${name} is not in this EPUB`)
      const from = entry.from + 30 + view.getUint16(entry.from + 26, true) + view.getUint16(entry.from + 28, true)
      const packed = bytes.subarray(from, from + entry.packed)
      if (entry.method === 0) return packed
      if (entry.method !== 8) throw new Error(`${name} is packed in a way that cannot be read`)
      const stream = new Blob([packed]).stream().pipeThrough(new DecompressionStream('deflate-raw'))
      return new Uint8Array(await new Response(stream).arrayBuffer())
    },
  }
}

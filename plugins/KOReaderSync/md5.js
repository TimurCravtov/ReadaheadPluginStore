// MD5, which KOReader uses to tell books apart and as the key of an account. The browser has no MD5 of its own.

const TURNS = [7, 12, 17, 22, 5, 9, 14, 20, 4, 11, 16, 23, 6, 10, 15, 21]
const SINES = Array.from({ length: 64 }, (_, i) => Math.floor(Math.abs(Math.sin(i + 1)) * 2 ** 32) | 0)

/** The MD5 of bytes, or of a text in UTF-8, as 32 hex digits. */
export function md5(given) {
  const bytes = typeof given === 'string' ? new TextEncoder().encode(given) : given
  const padded = new Uint8Array((((bytes.length + 8) >> 6) + 1) * 64)
  padded.set(bytes)
  padded[bytes.length] = 0x80
  const view = new DataView(padded.buffer)
  view.setUint32(padded.length - 8, bytes.length * 8, true)
  view.setUint32(padded.length - 4, Math.floor(bytes.length / 2 ** 29), true)

  const sum = [0x67452301, 0xefcdab89 | 0, 0x98badcfe | 0, 0x10325476]
  for (let at = 0; at < padded.length; at += 64) {
    let [a, b, c, d] = sum
    for (let i = 0; i < 64; i++) {
      const round = i >> 4
      const mix = round === 0 ? (b & c) | (~b & d) : round === 1 ? (d & b) | (~d & c) : round === 2 ? b ^ c ^ d : c ^ (b | ~d)
      const word = round === 0 ? i : round === 1 ? (5 * i + 1) % 16 : round === 2 ? (3 * i + 5) % 16 : (7 * i) % 16
      const turned = (a + mix + SINES[i] + view.getInt32(at + word * 4, true)) | 0
      const by = TURNS[round * 4 + (i % 4)]
      ;[a, d, c, b] = [d, c, b, (b + ((turned << by) | (turned >>> (32 - by)))) | 0]
    }
    ;[a, b, c, d].forEach((x, i) => (sum[i] = (sum[i] + x) | 0))
  }
  const out = new DataView(new ArrayBuffer(16))
  sum.forEach((x, i) => out.setInt32(i * 4, x, true))
  return [...new Uint8Array(out.buffer)].map((x) => x.toString(16).padStart(2, '0')).join('')
}

/**
 * What KOReader calls a file: the MD5 of 1 KB from a few places in it (partialMD5 in its util.lua). The first place was
 * meant to be 256 there, but comes out as the start of the file.
 */
export function fileId(bytes) {
  const pieces = []
  for (let i = -1; i <= 10; i++) {
    const from = i < 0 ? 0 : 1024 * 4 ** i
    if (from >= bytes.length) break
    pieces.push(bytes.subarray(from, from + 1024))
  }
  const all = new Uint8Array(pieces.reduce((n, p) => n + p.length, 0))
  let at = 0
  for (const piece of pieces) {
    all.set(piece, at)
    at += piece.length
  }
  return md5(all)
}

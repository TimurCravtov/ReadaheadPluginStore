// Reads an MP3: when each of its frames is, so that a part of it can be taken out as it is.

const RATES = { 3: [44100, 48000, 32000], 2: [22050, 24000, 16000], 0: [11025, 12000, 8000] }
const KBITS = {
  first: [0, 32, 40, 48, 56, 64, 80, 96, 112, 128, 160, 192, 224, 256, 320],
  second: [0, 8, 16, 24, 32, 40, 48, 56, 64, 80, 96, 112, 128, 144, 160],
}
/** A frame may need what is in the few before it. */
const BEFORE = 12
const PIECE = 1 << 20

/** { size, samples, rate } of the frame whose first four bytes are at `i`, or null if there is none. */
function frameAt(bytes, i) {
  if (bytes[i] !== 0xff || (bytes[i + 1] & 0xe6) !== 0xe2) return null
  const version = (bytes[i + 1] >> 3) & 3
  const rate = RATES[version]?.[(bytes[i + 2] >> 2) & 3]
  const kbits = KBITS[version === 3 ? 'first' : 'second'][bytes[i + 2] >> 4]
  if (!rate || !kbits) return null
  const samples = version === 3 ? 1152 : 576
  return { rate, samples, size: Math.floor((samples / 8) * ((kbits * 1000) / rate)) + ((bytes[i + 2] >> 1) & 1) }
}

/** `onPart`: how much of the file has been gone through, from 0 to 1. null if it is not an MP3. */
export async function openMp3(file, onPart) {
  const head = new Uint8Array(await file.slice(0, 10).arrayBuffer())
  let at = 0
  // Its title and picture come first.
  if (head[0] === 0x49 && head[1] === 0x44 && head[2] === 0x33) at = 10 + ((head[6] << 21) | (head[7] << 14) | (head[8] << 7) | head[9]) + (head[5] & 16 ? 10 : 0)
  let offsets = new Float64Array(1 << 15)
  let count = 0
  let kind = null
  let lost = 0
  while (at < file.size - 4) {
    const bytes = new Uint8Array(await file.slice(at, at + PIECE).arrayBuffer())
    let i = 0
    while (i < bytes.length - 4) {
      const frame = frameAt(bytes, i)
      const next = frame && i + frame.size
      // Where it was lost, one frame has to be followed by another.
      const isFrame = frame && (!kind || frame.rate === kind.rate) && (!lost || next + 4 > bytes.length || frameAt(bytes, next))
      if (!isFrame) {
        i++
        if (++lost > 1 << 18 && !count) return null
        continue
      }
      if (next > bytes.length && at + bytes.length < file.size) break
      lost = 0
      kind ??= frame
      if (count === offsets.length) {
        const larger = new Float64Array(count * 2)
        larger.set(offsets)
        offsets = larger
      }
      offsets[count++] = at + i
      i = next
    }
    at += Math.max(1, i)
    onPart?.(at / file.size)
  }
  if (count < 20) return null
  const end = Math.min(file.size, at)
  const long = kind.samples / kind.rate
  const offset = (n) => (n < count ? offsets[Math.max(0, n)] : end)
  const part = (from, to) => file.slice(offset(from), offset(to))
  return {
    seconds: count * long,
    type: 'audio/mpeg',
    ending: 'mp3',
    /** Sound to decode: { bytes, skip }, where the first `skip` seconds come before `from`. */
    async piece(from, to) {
      const first = Math.floor(from / long)
      const start = Math.max(0, first - BEFORE)
      return { bytes: await part(start, Math.ceil(to / long) + 1).arrayBuffer(), skip: from - start * long }
    },
    /** A file of its own: { bytes, from }, where `from` is when it really begins. */
    async cut(from, to) {
      const start = Math.max(0, Math.floor(from / long))
      return { bytes: new Uint8Array(await part(start, Math.ceil(to / long)).arrayBuffer()), from: start * long }
    },
  }
}

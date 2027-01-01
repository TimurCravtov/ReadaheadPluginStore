// Makes the sound smaller: speech in Opus, which needs about a third of what an MP3 does. Written as an Ogg file.
import { samplesOf } from './open.js'

const RATE = 24000
const BITS = 24000
/** Seconds that are decoded at once. */
const PIECE = 60
/** Ogg counts Opus in so many a second, whatever it was made from. */
const COUNT = 48000
const KIND = { codec: 'opus', sampleRate: RATE, numberOfChannels: 1, bitrate: BITS, opus: { application: 'voip', signal: 'voice', complexity: 5 } }

/** Bytes for so many seconds, about. */
export const smallSize = (seconds) => (seconds * BITS * 1.04) / 8

/** Whether this device can make it, and play it. */
export async function canMakeSmall() {
  if (typeof AudioEncoder !== 'function' || !document.createElement('audio').canPlayType('audio/ogg; codecs=opus')) return false
  return AudioEncoder.isConfigSupported(KIND).then((r) => r.supported, () => false)
}

/** A part of a recording, as `cut` in mp3.js gives it. */
export async function cutSmall(sound, from, to) {
  const end = Math.min(to, sound.seconds)
  const packets = []
  let failed = null
  let skip = 312
  const encoder = new AudioEncoder({
    output(chunk, about) {
      const bytes = new Uint8Array(chunk.byteLength)
      chunk.copyTo(bytes)
      packets.push({ bytes, long: Math.round((chunk.duration * COUNT) / 1e6) })
      // It says itself how much at the beginning is not of the sound.
      const head = about?.decoderConfig?.description
      if (head) {
        const view = ArrayBuffer.isView(head) ? new DataView(head.buffer, head.byteOffset, head.byteLength) : new DataView(head)
        if (view.byteLength >= 12) skip = view.getUint16(10, true)
      }
    },
    error: (e) => (failed = e),
  })
  encoder.configure(KIND)
  let done = 0
  for (let at = from; at < end && !failed; at += PIECE) {
    const samples = await samplesOf(sound, at, Math.min(at + PIECE, end), RATE)
    const data = new AudioData({ format: 'f32', sampleRate: RATE, numberOfFrames: samples.length, numberOfChannels: 1, timestamp: Math.round((done / RATE) * 1e6), data: samples })
    encoder.encode(data)
    data.close()
    done += samples.length
  }
  if (!failed) await encoder.flush().catch((e) => (failed = e))
  if (encoder.state !== 'closed') encoder.close()
  if (failed) throw failed
  return { bytes: oggOf(packets, skip, Math.round((done / RATE) * COUNT)), from, type: 'audio/ogg', ending: 'ogg' }
}

// ---- The file

const TABLE = new Uint32Array(256).map((_, n) => {
  let c = n << 24
  for (let k = 0; k < 8; k++) c = c & 0x80000000 ? (c << 1) ^ 0x04c11db7 : c << 1
  return c
})
const ascii = (text) => Uint8Array.from(text, (c) => c.charCodeAt(0))

/** `packets`: [{ bytes, long }]; `skip`: what is not to be heard at the beginning; `length`: all that is, both at COUNT. */
function oggOf(packets, skip, length) {
  const pages = []
  function page(own, at, flags) {
    const sizes = own.flatMap((b) => [...Array(Math.floor(b.length / 255)).fill(255), b.length % 255])
    const out = new Uint8Array(27 + sizes.length + own.reduce((sum, b) => sum + b.length, 0))
    const view = new DataView(out.buffer)
    out.set(ascii('OggS'))
    out[5] = flags
    view.setBigUint64(6, BigInt(at), true)
    view.setUint32(14, 1, true)
    view.setUint32(18, pages.length, true)
    out[26] = sizes.length
    out.set(sizes, 27)
    let to = 27 + sizes.length
    for (const b of own) {
      out.set(b, to)
      to += b.length
    }
    let sum = 0
    for (const b of out) sum = (sum << 8) ^ TABLE[((sum >>> 24) ^ b) & 255]
    view.setUint32(22, sum >>> 0, true)
    pages.push(out)
  }
  const head = new Uint8Array(19)
  head.set(ascii('OpusHead'))
  head.set([1, 1], 8)
  new DataView(head.buffer).setUint16(10, skip, true)
  new DataView(head.buffer).setUint32(12, RATE, true)
  page([head], 0, 2)
  page([Uint8Array.from([...ascii('OpusTags'), 9, 0, 0, 0, ...ascii('Readahead'), 0, 0, 0, 0])], 0, 0)
  let at = 0
  for (let i = 0; i < packets.length; i += 50) {
    const own = packets.slice(i, i + 50)
    at += own.reduce((sum, p) => sum + p.long, 0)
    const isLast = i + 50 >= packets.length
    page(own.map((p) => p.bytes), isLast ? Math.min(at, skip + length) : at, isLast ? 4 : 0)
  }
  const out = new Uint8Array(pages.reduce((sum, p) => sum + p.length, 0))
  let to = 0
  for (const p of pages) {
    out.set(p, to)
    to += p.length
  }
  return out
}

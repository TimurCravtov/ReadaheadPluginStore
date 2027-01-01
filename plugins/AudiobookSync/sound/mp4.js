// Reads an M4A or M4B: when each piece of its AAC is, so that a part of it can be taken out as it is.

const RATES = [96000, 88200, 64000, 48000, 44100, 32000, 24000, 22050, 16000, 12000, 11025, 8000, 7350]
/** Pieces before the wanted one that the decoder needs. */
const BEFORE = 3

const nameAt = (view, at) => String.fromCharCode(view.getUint8(at), view.getUint8(at + 1), view.getUint8(at + 2), view.getUint8(at + 3))

/** The boxes from `at` to `end`: [{ name, from, to }], without their heads. */
function boxes(view, at, end) {
  const list = []
  while (at + 8 <= end) {
    let size = view.getUint32(at)
    let head = 8
    if (size === 1) {
      size = Number(view.getBigUint64(at + 8))
      head = 16
    } else if (!size) size = end - at
    if (size < head) break
    list.push({ name: nameAt(view, at + 4), from: at + head, to: Math.min(end, at + size) })
    at += size
  }
  return list
}
const inside = (view, box, ...path) => path.reduce((b, name) => b && boxes(view, b.from, b.to).find((x) => x.name === name), box)

/** What the decoder has to be told (AudioSpecificConfig), from the `esds` in a description of the sound. */
function configIn(view, from, to) {
  for (let i = from; i < to - 4; i++) {
    if (nameAt(view, i) !== 'esds') continue
    let at = i + 8
    const size = () => {
      let n = 0
      for (let b = 0x80; b & 0x80; ) {
        b = view.getUint8(at++)
        n = (n << 7) | (b & 0x7f)
      }
      return n
    }
    while (at < to) {
      const tag = view.getUint8(at++)
      const long = size()
      if (tag === 3) at += 3
      else if (tag === 4) at += 13
      else if (tag === 5) return new Uint8Array(view.buffer, view.byteOffset + at, long)
      else at += long
    }
  }
  return null
}

/** null if it is not one; rejected with a `reason` of 'protected' or 'kind' if it cannot be used. */
export async function openMp4(file) {
  // Where its table of contents is, which can be at the end.
  let moov = null
  for (let at = 0; at + 8 <= file.size && !moov; ) {
    const view = new DataView(await file.slice(at, at + 16).arrayBuffer())
    let size = view.getUint32(0)
    const name = nameAt(view, 4)
    if (!at && name !== 'ftyp') return null
    if (size === 1 && view.byteLength >= 16) size = Number(view.getBigUint64(8))
    if (!size) size = file.size - at
    if (size < 8) return null
    if (name === 'moov') moov = new DataView(await file.slice(at, at + size).arrayBuffer())
    at += size
  }
  if (!moov) return null
  const all = { from: 8, to: moov.byteLength }
  const track = boxes(moov, all.from, all.to).filter((b) => b.name === 'trak').find((b) => {
    const handler = inside(moov, b, 'mdia', 'hdlr')
    return handler && nameAt(moov, handler.from + 8) === 'soun'
  })
  if (!track) return null
  const mdhd = inside(moov, track, 'mdia', 'mdhd')
  const scale = moov.getUint32(mdhd.from + (moov.getUint8(mdhd.from) ? 20 : 12))
  const table = inside(moov, track, 'mdia', 'minf', 'stbl')
  const own = Object.fromEntries(boxes(moov, table.from, table.to).map((b) => [b.name, b]))
  const kind = nameAt(moov, own.stsd.from + 12)
  const fail = (reason) => Object.assign(new Error(`The sound is ${kind}`), { reason })
  if (['aavd', 'enca', 'drms', 'aaxc'].includes(kind)) throw fail('protected')
  const config = kind === 'mp4a' ? configIn(moov, own.stsd.from, own.stsd.to) : null
  if (!config) throw fail('kind')
  const object = config[0] >> 3
  // 2 is plain AAC; 5 and 29 are the same with an addition that a decoder finds by itself.
  if (![2, 5, 29].includes(object)) throw fail('kind')
  const rate = ((config[0] & 7) << 1) | (config[1] >> 7)
  const channels = (config[1] >> 3) & 15
  if (rate >= RATES.length || !channels) throw fail('kind')

  // ---- Where each piece is, how large and how long
  const count = moov.getUint32(own.stsz.from + 8)
  const same = moov.getUint32(own.stsz.from + 4)
  const sizeOf = (n) => same || moov.getUint32(own.stsz.from + 12 + n * 4)
  const long = moov.getUint32(own.stts.from + 12)
  const offsets = new Float64Array(count)
  const chunks = own.stco ?? own.co64
  const chunkAt = (c) => (own.stco ? moov.getUint32(chunks.from + 8 + c * 4) : Number(moov.getBigUint64(chunks.from + 8 + c * 8)))
  const runs = moov.getUint32(own.stsc.from + 4)
  const chunkCount = moov.getUint32(chunks.from + 4)
  for (let c = 0, run = 0, n = 0; c < chunkCount && n < count; c++) {
    while (run + 1 < runs && moov.getUint32(own.stsc.from + 8 + (run + 1) * 12) <= c + 1) run++
    let at = chunkAt(c)
    for (let k = moov.getUint32(own.stsc.from + 12 + run * 12); k > 0 && n < count; k--, n++) {
      offsets[n] = at
      at += sizeOf(n)
    }
  }
  const each = long / scale

  /** The pieces from `a` to `b`, each given to `put`. Those that lie together are read at once. */
  async function read(a, b, put) {
    while (a < b) {
      let to = a + 1
      while (to < b && offsets[to] >= offsets[to - 1] && offsets[to] - offsets[a] < 1 << 22 && offsets[to] - offsets[to - 1] - sizeOf(to - 1) < 65536) to++
      const bytes = new Uint8Array(await file.slice(offsets[a], offsets[to - 1] + sizeOf(to - 1)).arrayBuffer())
      for (let n = a; n < to; n++) put(bytes.subarray(offsets[n] - offsets[a], offsets[n] - offsets[a] + sizeOf(n)), n)
      a = to
    }
  }
  const sum = (a, b) => {
    let all = 0
    for (let n = a; n < b; n++) all += sizeOf(n)
    return all
  }

  return {
    seconds: count * each,
    type: 'audio/mp4',
    ending: 'm4a',
    /** As the decoder of a browser takes it: every piece with a head of its own (ADTS). */
    async piece(from, to) {
      const start = Math.max(0, Math.floor(from / each) - BEFORE)
      const end = Math.min(count, Math.ceil(to / each) + 1)
      const out = new Uint8Array(sum(start, end) + (end - start) * 7)
      let at = 0
      await read(start, end, (bytes) => {
        const size = bytes.length + 7
        out.set([0xff, 0xf1, (1 << 6) | (rate << 2) | (channels >> 2), ((channels & 3) << 6) | (size >> 11), (size >> 3) & 255, ((size & 7) << 5) | 31, 0xfc], at)
        out.set(bytes, at + 7)
        at += size
      })
      return { bytes: out.buffer, skip: from - start * each }
    },
    async cut(from, to) {
      const start = Math.max(0, Math.floor(from / each))
      const end = Math.min(count, Math.ceil(to / each))
      const sizes = Uint32Array.from({ length: end - start }, (_, i) => sizeOf(start + i))
      const head = headOf(new Uint8Array(moov.buffer, own.stsd.from - 8, own.stsd.to - own.stsd.from + 8), { scale, long, sizes })
      const out = new Uint8Array(head.length + sum(start, end))
      out.set(head)
      let at = head.length
      await read(start, end, (bytes) => {
        out.set(bytes, at)
        at += bytes.length
      })
      return { bytes: out, from: start * each }
    },
  }
}

// ---- A new file around pieces of the old one

const word = (n) => [(n >>> 24) & 255, (n >>> 16) & 255, (n >>> 8) & 255, n & 255]
const words = (...list) => list.flatMap(word)
const letters = (text) => [...text].map((c) => c.charCodeAt(0))
function box(name, ...parts) {
  const size = 8 + parts.reduce((all, p) => all + p.length, 0)
  const out = new Uint8Array(size)
  out.set([...word(size), ...letters(name)])
  let at = 8
  for (const part of parts) {
    out.set(part, at)
    at += part.length
  }
  return out
}
const UNTURNED = words(0x10000, 0, 0, 0, 0x10000, 0, 0, 0, 0x40000000)

/** Everything before the sound itself. `stsd`: the description of it, as it was. */
function headOf(stsd, { scale, long, sizes }) {
  const length = sizes.length * long
  const stsz = new Uint8Array(12 + sizes.length * 4)
  const view = new DataView(stsz.buffer)
  view.setUint32(8, sizes.length)
  sizes.forEach((size, i) => view.setUint32(12 + i * 4, size))
  const ftyp = box('ftyp', letters('M4A '), word(0), letters('M4A mp42isom'))
  const moovFor = (at) =>
    box('moov',
      box('mvhd', words(0, 0, 0, scale, length, 0x10000), [1, 0, 0, 0], words(0, 0), UNTURNED, words(0, 0, 0, 0, 0, 0, 2)),
      box('trak',
        box('tkhd', words(7, 0, 0, 1, 0, length, 0, 0, 0), [1, 0, 0, 0], UNTURNED, words(0, 0)),
        box('mdia',
          box('mdhd', words(0, 0, 0, scale, length, 0x55c40000)),
          box('hdlr', words(0, 0), letters('soun'), words(0, 0, 0), [0]),
          box('minf',
            box('smhd', words(0, 0)),
            box('dinf', box('dref', words(0, 1), box('url ', word(1)))),
            box('stbl', stsd, box('stts', words(0, 1, sizes.length, long)), box('stsc', words(0, 1, 1, sizes.length, 1)), box('stsz', stsz), box('stco', words(0, 1, at))),
          ),
        ),
      ),
    )
  const size = ftyp.length + moovFor(0).length + 8
  const sound = sizes.reduce((all, s) => all + s, 0)
  const head = new Uint8Array(size)
  head.set(ftyp)
  head.set(moovFor(size), ftyp.length)
  head.set([...word(sound + 8), ...letters('mdat')], size - 8)
  return head
}

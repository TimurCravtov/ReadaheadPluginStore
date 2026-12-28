// Pictures: from a file into a PDF, and out of a PDF as pixels.

import { decodePDFRawStream, PDFRawStream } from '../lib/pdf-lib.js'
import { bytesOf, canvasOf } from '../read/canvas.js'
import { arrayIn, dictIn, N, numberIn, PDFArray, PDFName, PDFStream, textIn } from './doc.js'

/** How a photo is turned, as the camera says it: 1 is upright. */
function turnOf(bytes) {
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength)
  for (let at = 2; at + 10 < bytes.length && bytes[at] === 0xff; at += 2 + view.getUint16(at + 2)) {
    if (bytes[at + 1] === 0xda) break
    if (bytes[at + 1] !== 0xe1 || view.getUint32(at + 4) !== 0x45786966) continue
    const start = at + 10
    const little = view.getUint16(start) === 0x4949
    const first = start + view.getUint32(start + 4, little)
    for (let i = 0; i < view.getUint16(first, little); i++) if (view.getUint16(first + 2 + i * 12, little) === 0x0112) return view.getUint16(first + 10 + i * 12, little)
  }
  return 1
}

/** A picture in any format the system knows, put into `doc`: { ref, width, height }. */
export async function pictureIn(doc, bytes) {
  const isJpeg = bytes[0] === 0xff && bytes[1] === 0xd8
  const isPng = bytes[0] === 0x89 && bytes[1] === 0x50
  if (isJpeg && turnOf(bytes) === 1) {
    const made = await doc.embedJpg(bytes).catch(() => null)
    if (made) return made
  }
  if (isPng) {
    const made = await doc.embedPng(bytes).catch(() => null)
    if (made) return made
  }
  const canvas = await canvasFrom(bytes)
  return isJpeg ? doc.embedJpg(await bytesOf(canvas, 'image/jpeg', 0.92)) : doc.embedPng(await bytesOf(canvas, 'image/png'))
}

export async function canvasFrom(bytes) {
  let bitmap
  try {
    bitmap = await createImageBitmap(new Blob([bytes]))
  } catch {
    throw new Error('This picture could not be read. Use a JPG, PNG, WebP or GIF')
  }
  const canvas = canvasOf(bitmap.width, bitmap.height)
  canvas.getContext('2d').drawImage(bitmap, 0, 0)
  bitmap.close()
  return canvas
}

/** How a picture in a PDF is packed, the last way first: 'DCTDecode' is a JPEG. */
export function packingOf(stream) {
  const f = stream.dict.lookup(N('Filter'))
  const names = f instanceof PDFName ? [f] : f instanceof PDFArray ? f.asArray() : []
  return names.map((n) => n.decodeText?.())
}

/** The pixels of a picture in a PDF, as a canvas, or null for the kinds that are left alone. `most`: pixels on its long side. */
export async function canvasOfPicture(stream, most = Infinity) {
  const { dict } = stream
  const [w, h] = [numberIn(dict, 'Width'), numberIn(dict, 'Height')]
  if (!w || !h || dict.lookup(N('ImageMask'))?.asBoolean?.() || !(stream instanceof PDFRawStream)) return null
  const by = Math.min(1, most / Math.max(w, h))
  const size = [Math.max(1, Math.round(w * by)), Math.max(1, Math.round(h * by))]
  const canvas = canvasOf(...size)
  const context = canvas.getContext('2d')
  context.imageSmoothingQuality = 'high'
  const space = spaceOf(dict)
  if (dict.has(N('Decode'))) return null
  const packing = packingOf(stream)
  if (packing.length === 1 && packing[0] === 'DCTDecode') {
    // Colours for a printing press are not what a browser takes them for.
    if (space?.count === 4 || !space) return null
    const bitmap = await createImageBitmap(new Blob([stream.getContents()], { type: 'image/jpeg' })).catch(() => null)
    if (!bitmap) return null
    context.drawImage(bitmap, 0, 0, ...size)
    bitmap.close()
    return canvas
  }
  if (packing.some((p) => !['FlateDecode', 'LZWDecode', 'ASCII85Decode', 'ASCIIHexDecode', 'RunLengthDecode'].includes(p)) || !space) return null
  const bits = numberIn(dict, 'BitsPerComponent') ?? 8
  if (![1, 2, 4, 8].includes(bits)) return null
  let data
  try {
    data = unfiltered(decodePDFRawStream(stream).decode(), stream, w, h, space.count, bits)
  } catch {
    return null
  }
  const row = Math.ceil((w * space.count * bits) / 8)
  if (data.length < row * h) return null
  const pixels = new ImageData(w, h)
  const top = 2 ** bits - 1
  const value = (y, i) => (bits === 8 ? data[y * row + i] : (data[y * row + ((i * bits) >> 3)] >> (8 - bits - ((i * bits) & 7))) & top)
  for (let y = 0, at = 0; y < h; y++)
    for (let x = 0; x < w; x++, at += 4) {
      const v = Array.from({ length: space.count }, (_, k) => value(y, x * space.count + k))
      const [r, g, b] = space.colors ? space.colors(v[0]) : space.count === 1 ? Array(3).fill((v[0] * 255) / top) : space.count === 3 ? v : [0, 1, 2].map((k) => 255 - Math.min(255, v[k] + v[3]))
      pixels.data[at] = r
      pixels.data[at + 1] = g
      pixels.data[at + 2] = b
      pixels.data[at + 3] = 255
    }
  if (by === 1) {
    context.putImageData(pixels, 0, 0)
    return canvas
  }
  const whole = canvasOf(w, h)
  whole.getContext('2d').putImageData(pixels, 0, 0)
  context.drawImage(whole, 0, 0, ...size)
  return canvas
}

/** pdf-lib unpacks, and leaves out what is done to each row before packing (PNG 9, TIFF 2). */
function unfiltered(data, stream, w, h, count, bits) {
  const given = stream.dict.lookup(N('DecodeParms'))
  const how = given instanceof PDFArray ? given.lookup(given.size() - 1) : given
  const kind = numberIn(how, 'Predictor') ?? 1
  if (kind < 2) return data
  const row = Math.ceil((w * count * bits) / 8)
  const back = Math.max(1, (count * bits) >> 3)
  if (data.length < row * h + (kind >= 10 ? h : 0)) return data
  const out = new Uint8Array(row * h)
  for (let y = 0; y < h; y++) {
    const from = kind >= 10 ? y * (row + 1) + 1 : y * row
    const type = kind >= 10 ? data[from - 1] : 1
    for (let i = 0; i < row; i++) {
      const left = i >= back ? out[y * row + i - back] : 0
      const up = y ? out[(y - 1) * row + i] : 0
      const corner = y && i >= back ? out[(y - 1) * row + i - back] : 0
      let add = 0
      if (type === 1) add = left
      else if (type === 2) add = up
      else if (type === 3) add = (left + up) >> 1
      else if (type === 4) {
        const p = left + up - corner
        const [a, b, c] = [Math.abs(p - left), Math.abs(p - up), Math.abs(p - corner)]
        add = a <= b && a <= c ? left : b <= c ? up : corner
      }
      out[y * row + i] = (data[from + i] + add) & 255
    }
  }
  return out
}

/** { count: numbers to a pixel, colors(index) } of a picture, or null when it is not one of the usual ones. */
function spaceOf(dict) {
  const read = (s) => {
    if (s instanceof PDFName) return { DeviceGray: { count: 1 }, DeviceRGB: { count: 3 }, DeviceCMYK: { count: 4 }, CalRGB: { count: 3 }, CalGray: { count: 1 } }[s.decodeText()] ?? null
    if (!(s instanceof PDFArray)) return null
    const kind = s.lookup(0)?.decodeText?.()
    if (kind === 'ICCBased') return { count: numberIn(s.lookup(1)?.dict, 'N') ?? 3 }
    if (kind === 'CalRGB' || kind === 'CalGray') return { count: kind === 'CalRGB' ? 3 : 1 }
    if (kind !== 'Indexed') return null
    const base = read(s.lookup(1))
    if (!base || base.colors || base.count === 4) return null
    const table = s.lookup(3)
    const bytes = table instanceof PDFStream ? decodePDFRawStream(table).decode() : table?.asBytes?.()
    if (!bytes) return null
    return { count: 1, colors: (i) => (base.count === 1 ? Array(3).fill(bytes[i]) : [bytes[i * 3], bytes[i * 3 + 1], bytes[i * 3 + 2]]) }
  }
  return read(dict.lookup(N('ColorSpace')))
}

/** How see-through a picture is, as another picture. */
export const maskOf = (stream) => dictIn(stream.dict, 'SMask') && stream.dict.lookup(N('SMask'))
export { arrayIn, textIn }

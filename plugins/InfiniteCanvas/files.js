// What goes out of a canvas and comes into it: pictures, Markdown, and the whole canvas in a file.
import { holds, touches } from './geometry.js'
import { sane, wordsOf } from './things.js'

const LARGEST = 1400
const ENOUGH = 260_000

/** A picture as a data: address, small enough to sync: { d, w, h }. */
export async function smaller(blob) {
  const from = URL.createObjectURL(blob)
  try {
    const img = new Image()
    img.src = from
    await img.decode()
    // One without a size of its own, as some SVG have none.
    const [w, h] = [img.naturalWidth || 600, img.naturalHeight || 600]
    for (let by = Math.min(1, LARGEST / Math.max(w, h)); ; by *= 0.75) {
      const canvas = document.createElement('canvas')
      canvas.width = Math.max(1, Math.round(w * by))
      canvas.height = Math.max(1, Math.round(h * by))
      const g = canvas.getContext('2d')
      g.drawImage(img, 0, 0, canvas.width, canvas.height)
      let d = canvas.toDataURL('image/webp', 0.82)
      if (!d.startsWith('data:image/webp')) {
        // A browser that cannot write WebP. JPEG has no see-through parts: they would be black.
        g.globalCompositeOperation = 'destination-over'
        g.fillStyle = '#fff'
        g.fillRect(0, 0, canvas.width, canvas.height)
        d = canvas.toDataURL('image/jpeg', 0.82)
      }
      if (d.length <= ENOUGH || Math.max(canvas.width, canvas.height) < 300) return { d, w, h }
    }
  } finally {
    URL.revokeObjectURL(from)
  }
}

/** A name a file can have. */
export const fileName = (book, name, ending) => `${`${book} - ${name}`.replace(/[\\/:*?"<>|#^[\]\s]+/g, ' ').trim().slice(0, 100)}.${ending}`

/** The canvas as words: each frame a heading, and what is on it below, in the order one reads. */
export function toMarkdown(title, name, things, boxOf) {
  const all = [...things].filter(([, x]) => x.t !== 'frame' && x.t !== 'ink' && x.t !== 'image').map(([id, x]) => ({ id, x, box: boxOf(id) }))
  const frames = [...things].filter(([, x]) => x.t === 'frame').map(([id, x]) => ({ x, box: boxOf(id) }))
  const reading = (list) => {
    // Things side by side are one row.
    const rows = []
    for (const one of list.sort((a, b) => a.box.y - b.box.y)) {
      const row = rows.find((r) => touches({ ...r[0].box, x: 0, w: 1 }, { ...one.box, x: 0, w: 1, h: Math.min(one.box.h, 30) }))
      if (row) row.push(one)
      else rows.push([one])
    }
    return rows.flatMap((row) => row.sort((a, b) => a.box.x - b.box.x))
  }
  const words = (list) => reading(list).filter(({ x }) => x.t !== 'line').map(({ x }) => wordsOf(x).trim()).filter(Boolean)
  const placed = new Set()
  const parts = reading(frames).map(({ x, box }) => {
    const inside = all.filter((one) => !placed.has(one) && holds(box, one.box))
    for (const one of inside) placed.add(one)
    return [`## ${x.s || '…'}`, ...words(inside)].join('\n\n')
  })
  const say = (id) => (things.get(id) ? wordsOf(things.get(id)).replace(/^> /, '').split('\n')[0].replace(/[*[\]]/g, '').trim().slice(0, 80) : '')
  const links = all.flatMap(({ x }) => {
    const [a, b] = x.t === 'line' ? [say(x.a.id), say(x.e.id)] : []
    return a && b ? [`- ${a} → ${b}${x.s ? ` (${x.s})` : ''}`] : []
  })
  return `${[`# ${title}: ${name}`, ...words(all.filter((one) => !placed.has(one))), ...parts, links.length ? `---\n\n${links.join('\n')}` : ''].filter(Boolean).join('\n\n')}\n`
}

/** The whole canvas, pictures and all, to open again elsewhere. */
export function toFile(name, things, picture) {
  const used = [...things.values()].flatMap((x) => (x.img ? [x.img] : []))
  return JSON.stringify({ readahead: 'canvas', version: 1, name, things: Object.fromEntries(things), pictures: Object.fromEntries(used.map((id) => [id, picture(id)])) })
}
/** Reads what `toFile` wrote: { name, things, pictures }, or null if it is something else. */
export function fromFile(text) {
  try {
    const { readahead, name, things, pictures } = JSON.parse(text)
    if (readahead !== 'canvas' || !things) return null
    const good = Object.entries(things).slice(0, 5000).map(([id, x]) => [id, sane(x)])
    return {
      name: String(name ?? '').slice(0, 80),
      things: Object.fromEntries(good.filter(([, x]) => x)),
      pictures: Object.fromEntries(Object.entries(pictures ?? {}).filter(([, d]) => typeof d === 'string' && /^data:image\/(webp|jpeg|png);base64,/.test(d))),
    }
  } catch {
    return null
  }
}

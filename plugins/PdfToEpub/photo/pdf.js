// Writes a PDF of pictures, one on each page: what the photos of a paper book become.

/** The longer side of a page, in points: nine inches. */
const LONG = 648

/** How large a page is in the PDF, in points, for a picture of `width` × `height` pixels. */
export const pointsOf = (width, height) => [width, height].map((v) => Number(((v * LONG) / Math.max(width, height)).toFixed(2)))

const hex = (text) => `<FEFF${[...Array(text.length).keys()].map((i) => text.charCodeAt(i).toString(16).padStart(4, '0')).join('')}>`

/** `pages` are [{ width, height, load }]: `load` gives back a promise of the JPEG, so not all have to be there at once. */
export async function pdfOfPhotos(pages, { title, progress = () => {} }) {
  const parts = []
  const places = []
  let length = 0
  const put = (part) => {
    const bytes = typeof part === 'string' ? new TextEncoder().encode(part) : part
    parts.push(bytes)
    length += bytes.length
  }
  const object = (number, ...content) => {
    places[number] = length
    put(`${number} 0 obj\n`)
    content.forEach(put)
    put('\nendobj\n')
  }
  put('%PDF-1.4\n%\u00e2\u00e3\n')
  object(1, '<< /Type /Catalog /Pages 2 0 R >>')
  object(2, `<< /Type /Pages /Count ${pages.length} /Kids [${pages.map((_, i) => `${4 + i * 3} 0 R`).join(' ')}] >>`)
  object(3, `<< /Title ${hex(title)} /Producer (Readahead) >>`)
  for (const [i, { width, height, load }] of pages.entries()) {
    const [w, h] = pointsOf(width, height)
    const n = 4 + i * 3
    const bytes = await load()
    const draw = `q ${w} 0 0 ${h} 0 0 cm /P Do Q`
    object(n, `<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${w} ${h}] /Resources << /XObject << /P ${n + 2} 0 R >> >> /Contents ${n + 1} 0 R >>`)
    object(n + 1, `<< /Length ${draw.length} >>\nstream\n${draw}\nendstream`)
    object(n + 2, `<< /Type /XObject /Subtype /Image /Width ${width} /Height ${height} /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length ${bytes.length} >>\nstream\n`, bytes, '\nendstream')
    progress((i + 1) / pages.length)
  }
  const start = length
  put(`xref\n0 ${places.length}\n0000000000 65535 f \n${places.slice(1).map((at) => `${String(at).padStart(10, '0')} 00000 n \n`).join('')}`)
  put(`trailer\n<< /Size ${places.length} /Root 1 0 R /Info 3 0 R >>\nstartxref\n${start}\n%%EOF\n`)
  const out = new Uint8Array(length)
  let at = 0
  for (const part of parts) {
    out.set(part, at)
    at += part.length
  }
  return out
}

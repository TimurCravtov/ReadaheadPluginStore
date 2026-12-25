// Book cover helper matching Readahead's generated fallback cover palette.

const hueOf = (title) => [...String(title || 'Book')].reduce((h, c) => (h * 31 + c.charCodeAt(0)) % 360, 7)
const coverCache = new Map()

export const faceOf = ({ el }, book) =>
  el('span', { class: 'bt-face' }, el('span', { class: 'bt-drawn', style: `--h: ${hueOf(book.title)}` }, el('span', {}, book.title)))

export async function showCover(api, face, id) {
  try {
    if (!coverCache.has(id)) {
      const blob = await api.library.cover(id)
      if (!blob) return
      coverCache.set(id, URL.createObjectURL(blob))
    }
    const img = api.el('img', { src: coverCache.get(id), alt: '' })
    await img.decode()
    face.append(img)
  } catch {
    // Keep the generated cover when unavailable.
  }
}

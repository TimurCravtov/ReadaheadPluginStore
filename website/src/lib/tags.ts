/** Tags that are not written as they are read. */
const NAMES: Record<string, string> = { 'menu-view': 'Library view', 'e-reader': 'E-reader', convert: 'Converting', pdf: 'PDF', epub: 'EPUB', ocr: 'OCR', '3d': '3D' }

/** A tag in words, as the app has it in English (src/lib/plugins/tags.ts there): `pixel-art` is Pixel art. */
export function tagName(tag: string): string {
  if (Object.hasOwn(NAMES, tag)) return NAMES[tag]!
  const words = tag.replaceAll('-', ' ')
  return words[0]!.toUpperCase() + words.slice(1)
}

// The notes on the disk: their names, where they went, and how they are read and written.
import { fill } from './note/template.js'
import { findPart } from './note/part.js'

const MOST = 200
const bytes = (text) => new TextEncoder().encode(text).length
/** A value in a file's name: nothing the system or a link in Obsidian gives a meaning to. */
const inName = (value) => value.replace(/[/\\]/g, '-').replace(/:\s+/g, ' - ').replace(/[:*?"<>|#^[\]\p{Cc}]/gu, '').replace(/\s+/g, ' ').trim()
function nameOf(part) {
  let name = part.replace(/[:*?"<>|\p{Cc}]/gu, '').replace(/^[.\s]+|[.\s]+$/g, '')
  if (/^(con|prn|aux|nul|com\d|lpt\d)$/i.test(name)) name += '_'
  while (bytes(name) > MOST) name = name.slice(0, -1).trimEnd()
  return name
}
/** The place of a note, from the template for it: always a .md file inside the vault. */
export function pathOf(template, values, options) {
  const parts = fill(template.replace(/\\/g, '/').replace(/\.md\s*$/i, ''), values, { ...options, clean: inName }).split('/').map(nameOf).filter(Boolean)
  return `${parts.slice(-12).join('/') || 'Readahead'}.md`
}
/** One that was typed, with .md at its end. It may be pasted with all the folders the vault is in. */
export function typedPath(text, vault = '') {
  const [path, root] = [text, vault].map((p) => p.trim().replace(/^"|"$/g, '').replace(/\\/g, '/'))
  const isWhole = root && path.toLowerCase().startsWith(`${root.toLowerCase().replace(/\/$/, '')}/`)
  return pathOf((isWhole ? path.slice(root.replace(/\/$/, '').length) : path).replace(/\{\{|\}\}/g, ''), {})
}

/** Every note in the vault: their paths. */
export async function notesIn(api, most = 5000) {
  const notes = []
  const folders = ['']
  while (folders.length && notes.length < most) {
    const some = folders.splice(0, 8)
    const lists = await Promise.all(some.map((f) => api.folder.list(f).catch(() => [])))
    lists.forEach((list, i) => {
      for (const { name, folder } of list) {
        const path = some[i] ? `${some[i]}/${name}` : name
        if (folder) path.split('/').length < 12 && folders.push(path)
        else if (/\.md$/i.test(name)) notes.push(path)
      }
    })
  }
  return notes
}

/** Where the note with this book's part is now, if the reader moved it or called it something else; null if nowhere. */
export async function findNote(api, book, was) {
  const name = was.split('/').at(-1)
  const all = await notesIn(api)
  const likely = all.filter((p) => p.endsWith(name))
  const rest = all.filter((p) => !p.endsWith(name))
  for (const list of [likely, rest]) {
    for (let i = 0; i < list.length; i += 8) {
      const some = list.slice(i, i + 8)
      const texts = await Promise.all(some.map((p) => api.folder.read(p).catch(() => null)))
      const at = texts.findIndex((text) => text && findPart(text, book))
      if (at >= 0) return some[at]
    }
  }
  return null
}

export class Trouble extends Error {
  constructor(why, path) {
    super(why)
    this.why = why
    this.path = path
  }
}

/** A note, with \n at the ends of its lines: { text, save(text) }, or null if there is none. */
export async function openNote(api, path) {
  const whole = await api.folder.read(path)
  if (whole == null) return null
  // Not UTF-8: what could not be read would be lost by writing it again.
  if (whole.includes('\ufffd')) throw new Trouble('letters', path)
  const mark = whole.startsWith('\ufeff') ? '\ufeff' : ''
  const ends = whole.includes('\r\n') ? '\r\n' : '\n'
  const text = whole.slice(mark.length).replace(/\r\n/g, '\n')
  return {
    text,
    async save(next) {
      if (next === text) return false
      // Obsidian may have written to it meanwhile.
      if ((await api.folder.read(path)) !== whole) throw new Trouble('busy', path)
      await api.folder.write(path, mark + (ends === '\n' ? next : next.replace(/\n/g, ends)))
      return true
    },
  }
}

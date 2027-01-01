// The properties at the top of a note, between two lines of ---.
import { fill, namesIn } from './template.js'

/** What changes as one reads: only these properties are written again in a note that is there. */
const LIVE = new Set(['status', 'progress', 'page', 'pages', 'last_read', 'reading_time', 'highlight_count', 'bookmark_count', 'character_count', 'today'])
const BLOCK = /^---[ \t]*\n([\s\S]*?\n)?---[ \t]*(?:\n|$)/
const LINE = /^([^\s#:][^:]*):(?:[ \t]+(.*))?$/

/** A value as YAML takes it: in quotes where it would be something else without. */
function safe(value) {
  if (!value || isQuoted(value) || /^\[(?!\[).*\]$/.test(value)) return value
  return /^[\s\-?:,[\]{}#&*!|>'"%@`]|: |:$| #|\s$|^(?:true|false|null|yes|no|on|off|~)$/i.test(value) ? JSON.stringify(value) : value
}
function isQuoted(value) {
  if (/^'(?:[^']|'')*'$/.test(value)) return true
  try {
    return typeof JSON.parse(value) === 'string'
  } catch {
    return false
  }
}
/** Each line of a template's properties by itself, so that a quote or a colon in a title does no harm. */
function propertiesOf(template, values, options) {
  return fill(template, values, options)
    .split('\n')
    .map((line) => {
      const [, key, value] = LINE.exec(line) ?? []
      return value ? `${key}: ${safe(value.trim())}` : line
    })
    .join('\n')
}

/** A new note from its template. */
export function newNote(template, values, options) {
  const top = BLOCK.exec(template)
  if (!top) return fill(template, values, options)
  return `---\n${propertiesOf(top[1] ?? '', values, options)}---\n${fill(template.slice(top[0].length), values, options)}`
}

/** `text` with the properties that change as one reads as they are now. Those the reader took out stay out. */
export function withProperties(text, template, values, options) {
  const [there, made] = [BLOCK.exec(text), BLOCK.exec(template)]
  if (!there?.[1] || !made?.[1]) return text
  const now = new Map()
  for (const line of made[1].split('\n')) {
    if (![...namesIn(line)].some((n) => LIVE.has(n))) continue
    const [, key, value] = LINE.exec(propertiesOf(line, values, options)) ?? []
    if (key && value !== undefined) now.set(key.trim(), value)
  }
  const lines = there[1].split('\n')
  const fresh = lines.map((line, i) => {
    const key = LINE.exec(line)?.[1].trim()
    // One with its value on the lines below it is the reader's own way of writing it.
    return now.has(key) && !/^\s+\S|^- /.test(lines[i + 1] ?? '') ? `${key}: ${now.get(key)}` : line
  })
  return `---\n${fresh.join('\n')}---${there[0].slice(there[0].lastIndexOf('---') + 3)}${text.slice(there[0].length)}`
}

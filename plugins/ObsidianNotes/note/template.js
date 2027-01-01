// The templates: {{name}} is a value, {{date:YYYY-MM-DD}} a date written in some way, {{name|filter:word}} a value that is
// changed first, {{#name}}…{{/name}} is only there when there is a value, and {{^name}}…{{/name}} when there is none.

const TAG = /\{\{\s*([#^/]?)\s*([a-z_]+)\s*(?::([^}|]*))?((?:\|[^}|]*)*)\}\}/gi
/** A line with nothing but the beginning or the end of a condition is no line of the note. */
const ALONE = /^[ \t]*(\{\{\s*[#^/]\s*[a-z_]+\s*\}\})[ \t]*(?:\r?\n|$)/gim

/** Text of somebody else's, such as a passage: what Markdown would take for something is shown as it is. */
export class Passage {
  constructor(text) {
    this.text = text
  }
}
const escaped = (text) =>
  text
    .replace(/[\\`*]|<(?=[a-z/!])|\[(?=\[)|(?<![\p{L}\p{N}])_|_(?![\p{L}\p{N}])|(?<![\p{L}\p{N}&])#(?=[\p{L}\p{N}_])|%(?=%)|=(?==)|~(?=~)/giu, '\\$&')
    .replace(/^(\s*)([-+>]|#+|\d+[.)])(?=\s)/gm, (_, space, mark) => `${space}${mark.length > 1 && /\d/.test(mark) ? `${mark.slice(0, -1)}\\${mark.at(-1)}` : `\\${mark}`}`)

const two = (n) => String(n).padStart(2, '0')
export function dateIn(date, format, language) {
  const name = (options) => new Intl.DateTimeFormat(language, options).format(date)
  const parts = {
    YYYY: () => date.getFullYear(), YY: () => two(date.getFullYear() % 100),
    MMMM: () => name({ month: 'long' }), MMM: () => name({ month: 'short' }), MM: () => two(date.getMonth() + 1), M: () => date.getMonth() + 1,
    DD: () => two(date.getDate()), D: () => date.getDate(), dddd: () => name({ weekday: 'long' }), ddd: () => name({ weekday: 'short' }),
    HH: () => two(date.getHours()), H: () => date.getHours(), hh: () => two(date.getHours() % 12 || 12), h: () => date.getHours() % 12 || 12,
    mm: () => two(date.getMinutes()), m: () => date.getMinutes(), ss: () => two(date.getSeconds()), A: () => (date.getHours() < 12 ? 'AM' : 'PM'),
  }
  return format.replace(/\[([^\]]*)\]|YYYY|YY|M{1,4}|DD?|d{3,4}|HH?|hh?|mm?|ss|A/g, (all, plain) => (plain !== undefined ? plain : String(parts[all]())))
}

const FILTERS = {
  upper: (v) => v.toUpperCase(),
  lower: (v) => v.toLowerCase(),
  /** As Obsidian allows in a tag: no spaces or signs. */
  tag: (v) => v.trim().replace(/\s+/g, '-').replace(/[^\p{L}\p{N}_/-]/gu, ''),
  link: (v) => (v ? `[[${v.replace(/[[\]|#^]/g, ' ').replace(/\s+/g, ' ').trim()}]]` : ''),
  line: (v) => v.replace(/\s+/g, ' ').trim(),
  short(v, most) {
    const n = Number(most) || 80
    return [...v].length > n ? `${[...v].slice(0, n).join('').trimEnd()}…` : v
  },
  or: (v, other) => v || other,
  raw: (v) => v,
}
export const FILTER_NAMES = Object.keys(FILTERS)

const isEmpty = (v) => v == null || v === '' || v === false || (Array.isArray(v) && !v.length) || (v instanceof Passage && !v.text)

function written(value, format, filters, { language, clean }) {
  const isPassage = value instanceof Passage
  let list = Array.isArray(value) ? value : [value]
  list = list.map((v) => (v == null || v === false ? '' : v instanceof Date ? dateIn(v, format?.trim() || 'YYYY-MM-DD', language) : v instanceof Passage ? v.text : String(v)))
  for (const [name, word] of filters) list = list.map((v) => (FILTERS[name] ? FILTERS[name](v, word) : v))
  const text = list.filter(Boolean).join(', ')
  return clean ? clean(text) : isPassage && !filters.some(([name]) => name === 'raw') ? escaped(text) : text
}

/** What a template is made of, as a tree: text, values and conditions. `wrong`: conditions that do not begin or end. */
function partsOf(template) {
  const source = template.replace(ALONE, '$1')
  const top = { inside: [] }
  const open = [top]
  const wrong = []
  let from = 0
  for (const tag of source.matchAll(TAG)) {
    const [all, sign, written, format, rest] = tag
    const name = written.toLowerCase()
    if (tag.index > from) open.at(-1).inside.push(source.slice(from, tag.index))
    from = tag.index + all.length
    if (sign === '#' || sign === '^') {
      const part = { name, when: sign === '#', inside: [], all }
      open.at(-1).inside.push(part)
      open.push(part)
    } else if (sign === '/') {
      if (open.length > 1 && open.at(-1).name === name) open.pop()
      else wrong.push(all)
    } else {
      const filters = rest.split('|').slice(1).map((f) => { const [n, ...word] = f.split(':'); return [n.trim().toLowerCase(), word.join(':')] })
      open.at(-1).inside.push({ name, format, filters, all, isValue: true })
    }
  }
  if (from < source.length) open.at(-1).inside.push(source.slice(from))
  for (const part of open.slice(1)) wrong.push(part.all)
  return { inside: top.inside, wrong }
}

/** The names a template asks for. */
export function namesIn(template) {
  const names = new Set()
  const look = (list) => list.forEach((p) => typeof p === 'string' || (names.add(p.name), p.inside && look(p.inside)))
  look(partsOf(template).inside)
  return names
}

/** What is not right in a template, as it was typed: names and filters there are none of, and conditions left open. */
export function wrongIn(template, known) {
  const { inside, wrong } = partsOf(template)
  const look = (list) => list.forEach((p) => {
    if (typeof p === 'string') return
    if (!known.has(p.name) || p.filters?.some(([name]) => !FILTERS[name])) wrong.push(p.all)
    if (p.inside) look(p.inside)
  })
  look(inside)
  return [...new Set(wrong)]
}

/** What comes before every line of a value with several: the > of a quote goes on, and the - of a list does not. */
const leadOf = (line) => /^(?:[ \t>]|[-*+] (?:\[.\] )?|\d+[.)] )*/.exec(line)[0].replace(/[^\s>]/g, ' ')

/** `template` with `values`. `clean` is done to every value, such as what a file name cannot have. */
export function fill(template, values, options = {}) {
  let out = ''
  const add = (list) => {
    for (const part of list) {
      if (typeof part === 'string') out += part
      else if (!part.isValue) {
        if (isEmpty(values[part.name]) !== part.when) add(part.inside)
      } else if (!(part.name in values)) out += part.all
      else {
        const text = written(values[part.name], part.format, part.filters, options)
        out += text.includes('\n') ? text.replace(/\n/g, `\n${leadOf(out.slice(out.lastIndexOf('\n') + 1))}`) : text
      }
    }
  }
  add(partsOf(template).inside)
  return out
}

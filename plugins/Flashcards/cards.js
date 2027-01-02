// What a card is, when it comes back, and how it is written for Anki. Nothing here draws or saves.
//
// A card is { kind: 'basic', front, back, context } or { kind: 'cloze', text, hide: [[start, end]], back }, with the `book` and
// `cfi` it is from, and `at`, when it was made. Once it was answered it has `first` and `last`, days it was answered on, `due`,
// the day it comes back, and how well it goes: `days` between the last two times (0: it is being learned), `ease`, `lapses`.

const DAY = 86_400_000
const two = (n) => String(n).padStart(2, '0')
/** The day on the reader's clock, as '2027-01-02'. */
export const dayOf = (at) => {
  const d = new Date(at)
  return `${d.getFullYear()}-${two(d.getMonth() + 1)}-${two(d.getDate())}`
}
// They are counted in UTC, so none of them has 23 hours.
const timeOf = (day) => Date.parse(`${day}T00:00:00Z`)
export const plusDays = (day, n) => new Date(timeOf(day) + n * DAY).toISOString().slice(0, 10)
export const daysFrom = (day, to) => Math.round((timeOf(to) - timeOf(day)) / DAY)

// ---- When it comes back. The way of SM-2, which Anki used for years: each good answer makes the wait longer, by how easy the
// card has been so far.
export const GRADES = ['again', 'hard', 'good', 'easy']
const EASE = 2.5
const LONGEST = 3650

/** The card after an answer. */
export function answered(card, grade, today) {
  const { days = 0, ease = EASE, lapses = 0 } = card
  const isKnown = days > 0
  // One that was still known after a longer wait than planned can wait longer yet.
  const late = isKnown ? Math.max(0, daysFrom(card.due, today)) : 0
  const hard = isKnown ? Math.max(days + 1, Math.round(days * 1.2)) : 1
  const good = isKnown ? Math.max(hard + 1, Math.round((days + late / 2) * ease)) : 2
  const easy = isKnown ? Math.max(good + 1, Math.round((days + late) * ease * 1.3)) : 4
  const next = Math.min(LONGEST, { again: 0, hard, good, easy }[grade])
  const change = isKnown ? { again: -0.2, hard: -0.15, good: 0, easy: 0.15 }[grade] : 0
  return {
    ...card,
    first: card.first ?? today,
    last: today,
    due: plusDays(today, next),
    days: next,
    ease: Math.max(1.3, Math.round((ease + change) * 100) / 100),
    lapses: lapses + (isKnown && grade === 'again' ? 1 : 0),
  }
}

/** What there is to do on a day: first what comes back, then the new ones, as many as are still allowed. */
export function queueOf(cards, today, newADay) {
  const back = cards.filter((c) => c.first && c.due <= today).sort((a, b) => a.due.localeCompare(b.due) || a.at - b.at)
  const begun = cards.filter((c) => c.first === today).length
  const fresh = cards.filter((c) => !c.first).sort((a, b) => a.at - b.at)
  return [...back, ...fresh.slice(0, Math.max(0, newADay - begun))]
}

/** The next day with something to do after today, and how much: { day, count }, or null. */
export function nextOf(cards, today, newADay) {
  const later = cards.filter((c) => c.first && c.due > today)
  const hasFresh = cards.some((c) => !c.first)
  const day = hasFresh ? plusDays(today, 1) : later.map((c) => c.due).sort()[0]
  return day ? { day, count: queueOf(cards, day, newADay).length } : null
}

// ---- Words in a text
const isLetter = (ch) => !!ch && /[\p{L}\p{N}\p{M}]/u.test(ch)

/** Where `word` is in a text, as [start, end], or null. A whole word if there is one: in some languages there are no spaces.
 *  `isWhole`: nothing else will do. */
export function findWord(text, word, isWhole = false) {
  if (!word) return null
  let part = null
  for (const m of text.matchAll(new RegExp(word.replace(/[.*+?^${}()|[\]\\]/g, '\\$&').replace(/\s+/g, '\\s+'), 'giu'))) {
    const at = [m.index, m.index + m[0].length]
    if (!isLetter(text[at[0] - 1]) && !isLetter(text[at[1]])) return at
    if (!isWhole) part ??= at
  }
  return part
}

const LONG = 320
const segmentsOf = (text, language, granularity) => {
  try {
    return [...new Intl.Segmenter(language || undefined, { granularity }).segment(text)]
  } catch {
    return null // an old device, or no such language
  }
}

/** The sentences of a text that have the word in them, each once. One that is very long is cut around the word. */
export function sentencesWith(text, word, language) {
  // What is on a page comes as one text. A single line break is only how the file was written, and where a paragraph ends there
  // may be nothing at all between its last word and the next one's first.
  const plain = text
    .replace(/\u00ad/g, '')
    .replace(/[^\S\n]+/g, ' ')
    .replace(/ ?\n ?(?!\s*\n)/g, (m, at, all) => (all[at - 1] === '\n' ? '\n' : ' '))
    .replace(/([\p{Ll}\p{N}][.!?…]["”’»)]*)(?=["“«„(—]?\p{Lu})/gu, '$1\n')
  const found = plain.split(/\n+/).flatMap((line) => segmentsOf(line, language, 'sentence')?.map((s) => s.segment) ?? line.match(/[^.!?…。！？]+[.!?…。！？]*["”’»)]*/g) ?? [])
  const isWhole = !!findWord(plain, word, true)
  return [...new Set(found.map((s) => s.trim()))].flatMap((s) => {
    const at = findWord(s, word, isWhole)
    if (!at || s.length <= word.length + 2) return []
    if (s.length <= LONG) return [s]
    const from = Math.max(0, s.lastIndexOf(' ', Math.max(0, at[0] - LONG / 2)) + 1)
    const to = s.indexOf(' ', at[1] + LONG / 2)
    return [`${from ? '…' : ''}${s.slice(from, to < 0 ? undefined : to)}${to < 0 ? '' : '…'}`]
  })
}

/** A text as [{ text, start, isWord }], for picking words from it. */
export function tokensOf(text, language) {
  const found = segmentsOf(text, language, 'word')
  if (found) return found.map((s) => ({ text: s.segment, start: s.index, isWord: !!s.isWordLike }))
  return [...text.matchAll(/[\p{L}\p{N}][\p{L}\p{N}\p{M}'’-]*|[^\p{L}\p{N}]+/gu)].map((m) => ({ text: m[0], start: m.index, isWord: isLetter(m[0][0]) }))
}

/** Hidden places in order, those with only a space between them made into one. */
export function joined(text, hide) {
  const out = []
  for (const [start, end] of [...hide].sort((a, b) => a[0] - b[0])) {
    const last = out.at(-1)
    if (last && !text.slice(last[1], start).trim()) last[1] = Math.max(last[1], end)
    else out.push([start, end])
  }
  return out
}

/** The hidden places after the text was edited: those the edit did not touch stay at their words. */
export function moved(before, after, hide) {
  let same = 0
  while (same < before.length && same < after.length && before[same] === after[same]) same++
  let tail = 0
  while (tail < before.length - same && tail < after.length - same && before.at(-1 - tail) === after.at(-1 - tail)) tail++
  const by = after.length - before.length
  return hide.flatMap(([start, end]) => (end <= same ? [[start, end]] : start >= before.length - tail ? [[start + by, end + by]] : []))
}

/** A text in pieces, [{ text, isMarked }]. */
export function piecesOf(text, places) {
  const out = []
  let at = 0
  for (const [start, end] of joined(text, places)) {
    if (start > at) out.push({ text: text.slice(at, start), isMarked: false })
    out.push({ text: text.slice(start, end), isMarked: true })
    at = end
  }
  if (at < text.length) out.push({ text: text.slice(at), isMarked: false })
  return out
}

/** The word of a card marked in its sentence. */
export const contextOf = (card) => piecesOf(card.context, [findWord(card.context, card.front)].filter(Boolean))

/** A card in one line. */
export const nameOf = (card) => (card.kind === 'cloze' ? piecesOf(card.text, card.hide).map((p) => (p.isMarked ? '[…]' : p.text)).join('') : card.front)

// ---- For Anki: a text file it can import, with the two sides as HTML. An id for each, so that the same card is not added twice.
const html = (text) => text.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/\r?\n/g, '<br>').replace(/\t/g, ' ')
const cell = (text) => `"${text.replace(/"/g, '""')}"`
const marked = (pieces, draw = (text) => `<b>${html(text)}</b>`) => pieces.map((p) => (p.isMarked ? draw(p.text) : html(p.text))).join('')

export function ankiOf(cards) {
  const rows = cards.map((c) => {
    const isCloze = c.kind === 'cloze'
    const pieces = isCloze ? piecesOf(c.text, c.hide) : []
    const front = isCloze ? marked(pieces, () => '<b>[…]</b>') : [html(c.front), c.context && `<i>${marked(contextOf(c))}</i>`].filter(Boolean).join('<br><br>')
    const from = c.book && [c.book.title, c.book.author].filter(Boolean).join(', ')
    const back = [isCloze && marked(pieces), c.back && html(c.back), from && `<small>${html(from)}</small>`].filter(Boolean).join('<br><br>')
    const tag = c.book?.title.replace(/:+/g, '').replace(/[\s"]+/g, '_')
    return [`readahead-${c.id}`, front, back, tag ? `Readahead::${tag}` : 'Readahead'].map(cell).join('\t')
  })
  return ['#separator:tab', '#html:true', '#deck:Readahead', '#guid column:1', '#tags column:4', ...rows, ''].join('\n')
}

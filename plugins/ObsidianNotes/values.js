// What can be put in the templates, and how each of a book's things is written with them.
import { shortOf } from './note/part.js'
import { fill, namesIn, Passage } from './note/template.js'

/** The names there are, for each template. */
export const NAMES = {
  book: ['title', 'author', 'series', 'series_index', 'tags', 'status', 'progress', 'page', 'pages', 'reading_time', 'last_read', 'added', 'today', 'publisher', 'published', 'language', 'isbn', 'format', 'folder', 'description', 'highlight_count', 'bookmark_count', 'character_count'],
  note: ['content'],
  content: ['highlights', 'bookmarks', 'characters'],
  contentShared: ['highlights', 'bookmarks', 'characters'],
  chapter: ['chapter'],
  highlight: ['text', 'note', 'chapter', 'page', 'place', 'color', 'style', 'created', 'number', 'id'],
  bookmark: ['name', 'label', 'excerpt', 'chapter', 'page', 'place', 'created', 'number', 'id'],
  character: ['name', 'aliases', 'about', 'quotes', 'place', 'created', 'number', 'id'],
}
export const namesFor = (which) => [...(NAMES[which] ?? []), ...NAMES.book.filter((n) => !NAMES[which]?.includes(n))]

export const defaultsIn = (t) => ({
  name: 'Books/{{title}}',
  note: `---
title: {{title}}
author: {{author}}
{{#series}}
series: {{series}}
{{/series}}
status: {{status}}
progress: {{progress}}
last_read: {{last_read}}
tags: [book{{#tags}}, {{tags|tag}}{{/tags}}]
---

# {{title}}

{{content}}
`,
  content: `{{#highlights}}
## ${t.parts.highlights}

{{highlights}}

{{/highlights}}
{{#bookmarks}}
## ${t.parts.bookmarks}

{{bookmarks}}

{{/bookmarks}}
{{#characters}}
## ${t.parts.characters}

{{characters}}
{{/characters}}`,
  contentShared: `## {{title}}

{{#author}}
*{{author}}*

{{/author}}
{{highlights}}`,
  chapter: '### {{chapter}}',
  highlight: `> {{text}}

{{#note}}
{{note}}

{{/note}}
^{{id}}`,
  bookmark: '- {{name|or:…}}{{#excerpt}}: {{excerpt|short:120}}{{/excerpt}}',
  character: '- **{{name}}**{{#about}}: {{about}}{{/about}}',
})

const percent = (p) => (p == null ? null : Math.round(p * 100))
const when = (ms) => (ms ? new Date(ms) : null)

/** The values of a book. `more`: { seconds, folder }. */
export function valuesOf(t, book, { highlights = [], bookmarks = [], characters = [] }, { seconds = 0, folder = '' } = {}) {
  const isRead = book.read ?? book.progress >= 0.995
  const minutes = Math.round(seconds / 60)
  return {
    title: book.title, author: book.author, series: book.series, series_index: book.seriesIndex, tags: book.tags,
    status: isRead ? t.status.read : book.progress > 0 || book.lastReadAt ? t.status.reading : t.status.unread,
    progress: String(isRead ? 100 : percent(book.progress)), page: book.page, pages: book.totalPages,
    reading_time: minutes ? (minutes < 60 ? `${minutes} min` : `${Math.floor(minutes / 60)} h ${minutes % 60} min`) : '',
    last_read: when(book.lastReadAt), added: when(book.addedAt), today: new Date(),
    publisher: book.publisher, published: book.published, language: book.language, isbn: book.isbn, format: book.format, folder,
    description: String(book.description ?? '').replace(/<[^>]+>/g, ' ').replace(/[ \t]+/g, ' ').trim(),
    highlight_count: String(highlights.length), bookmark_count: String(bookmarks.length), character_count: String(characters.length),
  }
}

const byPlace = (a, b) => (a.progress ?? 2) - (b.progress ?? 2) || a.createdAt - b.createdAt

/** A book's part of a note: { content, pieces }, where the pieces are the highlights, bookmarks and characters in it. */
export function contentOf(templates, which, values, { book, highlights, bookmarks, characters, chapters }, options) {
  const chapterOf = (section) => chapters?.[section] ?? ''
  const pageOf = (x) => (book.format === 'pdf' || book.format === 'cbz' ? x.section + 1 : null)
  const common = (x, i) => ({ place: x.progress == null ? '' : `${percent(x.progress)}%`, created: when(x.createdAt), number: String(i + 1) })
  const list = (things, template, own) =>
    [...things].sort(byPlace).map((x, i) => {
      const id = `ra-${shortOf(x.cfi && !x.aliases ? x.cfi : x.id)}`
      const mine = own(x)
      return { id, text: x.text ?? x.excerpt ?? x.name ?? '', chapter: mine.chapter, written: fill(template, { ...values, ...common(x, i), ...mine, id }, options).replace(/\n{3,}/g, '\n\n').trim() }
    })
  const marked = list(highlights, templates.highlight, (h) => ({ text: new Passage(h.text.trim()), note: h.note?.trim(), chapter: chapterOf(h.section), page: pageOf(h), color: h.color, style: h.style }))
  const places = list(bookmarks, templates.bookmark, (b) => ({ name: b.name, label: b.label, excerpt: new Passage(b.excerpt.trim()), chapter: chapterOf(b.section), page: pageOf(b) }))
  const people = list(characters, templates.character, (c) => ({ name: c.name, aliases: c.aliases, about: c.about?.trim(), quotes: c.quotes.map((q) => q.text.replace(/\s+/g, ' ').trim()) }))

  // A chapter's line comes before the first passage in it.
  let now = ''
  const passages = marked.flatMap((m) => {
    if (!m.chapter || m.chapter === now) return [m.written]
    now = m.chapter
    return [fill(templates.chapter, { ...values, chapter: m.chapter }, options).trim(), m.written]
  })
  const lines = (pieces) => pieces.map((p) => p.written).join(pieces.some((p) => p.written.includes('\n')) ? '\n\n' : '\n')
  const content = fill(templates[which], { ...values, highlights: passages.filter(Boolean).join('\n\n'), bookmarks: lines(places), characters: lines(people) }, options)
  // Bookmarks are no news for a note that only has the highlights.
  const shown = new Set(namesIn(templates[which]))
  const pieces = [...(shown.has('highlights') ? marked : []), ...(shown.has('bookmarks') ? places : []), ...(shown.has('characters') ? people : [])]
  return { content: content.replace(/\n{3,}/g, '\n\n').trim(), pieces: pieces.filter((p) => p.written) }
}

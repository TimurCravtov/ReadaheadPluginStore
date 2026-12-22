/** The highlights of a book as a Markdown file. */
export function toMarkdown(book, highlights) {
  const quote = (text) => text.split('\n').map((line) => `> ${line}`).join('\n')
  return [
    `# ${book.title}`,
    book.author && `*${book.author}*`,
    ...highlights.map((h) => [quote(h.text), h.note].filter(Boolean).join('\n\n')),
  ]
    .filter(Boolean)
    .join('\n\n')
    .concat('\n')
}

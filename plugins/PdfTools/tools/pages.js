// The numbers of pages as people write them: "1-3, 8, 12-", "odd", "even", "last".

/** The pages in `text`, from 0 and in the order they are written. Throws the part that is not understood. */
export function pagesIn(text, total) {
  const out = []
  const words = String(text ?? '').trim().toLowerCase()
  if (!words || words === 'all') return Array.from({ length: total }, (_, i) => i)
  for (const part of words.split(/[,;\s]+(?![-–])/).filter(Boolean)) {
    const clean = part.replace(/\s+/g, '').replace(/[–—]/g, '-').replace(/last/g, String(total))
    if (clean === 'odd' || clean === 'even') {
      for (let i = clean === 'odd' ? 0 : 1; i < total; i += 2) out.push(i)
      continue
    }
    const range = /^(\d*)-(\d*)$/.exec(clean)
    if (range && clean !== '-') {
      const from = Math.min(range[1] ? Number(range[1]) : 1, total)
      const to = Math.min(range[2] ? Number(range[2]) : total, total)
      for (let i = from; from <= to ? i <= to : i >= to; i += from <= to ? 1 : -1) if (i > 0) out.push(i - 1)
    } else if (/^\d+$/.test(clean)) {
      if (Number(clean) < 1 || Number(clean) > total) throw new Error(`There is no page ${part}: this PDF has ${total}`)
      out.push(Number(clean) - 1)
    } else throw new Error(`“${part}” is not a page. Write them like 1-3, 8, 12-`)
  }
  return [...new Set(out)]
}

/** The other way: [0, 1, 2, 7] is "1-3, 8". */
export function wordsFor(pages) {
  const out = []
  for (let i = 0; i < pages.length; i++) {
    const from = pages[i]
    while (pages[i + 1] === pages[i] + 1) i++
    out.push(pages[i] === from ? `${from + 1}` : `${from + 1}-${pages[i] + 1}`)
  }
  return out.join(', ')
}

/** Groups of pages, one for each part between semicolons or on each line: "1-3; 4-9". */
export const groupsIn = (text, total) => String(text ?? '').split(/[;\n]/).filter((t) => t.trim()).map((t) => pagesIn(t, total))

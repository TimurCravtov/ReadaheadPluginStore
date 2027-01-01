// What the hero is worth: a minute of reading is a point of experience, and a finished book is BOOK more.

const BOOK = 120
/** The experience that level `n` begins at: two hours for the second, and each one a little further than the last. */
const from = (n) => 60 * n * (n - 1)

export function levelOf(minutes, finished) {
  const xp = Math.floor(minutes) + finished * BOOK
  let level = 1
  while (from(level + 1) <= xp) level++
  return { level, xp: xp - from(level), next: from(level + 1) - from(level) }
}

const dayOf = (d) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`

/** Days read in a row. One without reading ends it only once it is over. */
export function streakOf(days, now = new Date()) {
  const read = new Set(days.filter((d) => d.seconds > 0).map((d) => d.date))
  const at = (ago) => dayOf(new Date(now.getFullYear(), now.getMonth(), now.getDate() - ago))
  const first = read.has(at(0)) ? 0 : 1
  let n = 0
  while (read.has(at(first + n))) n++
  return n
}

/** The minutes of each of the last seven days, today last. `days`: from api.stats. */
export function weekOf(days, now = new Date()) {
  const read = new Map(days.map((d) => [d.date, d.seconds / 60]))
  return Array.from({ length: 7 }, (_, i) => read.get(dayOf(new Date(now.getFullYear(), now.getMonth(), now.getDate() - 6 + i))) ?? 0)
}

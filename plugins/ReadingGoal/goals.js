// What counts towards the goals. Only numbers and dates are here: no words and no page.

export const MEASURES = ['minutes', 'pages', 'words']
/** What a goal starts from when none was set. */
export const USUAL = { minutes: 20, pages: 20, words: 5000 }
/** How far in a book counts as its end, as in the app. */
const END = 0.995
const DAY = 86_400_000

// ---- Days, as '2027-01-02'. They are counted in UTC, so none of them has 23 hours.
const two = (n) => String(n).padStart(2, '0')
/** The day on the reader's clock. */
export const dayOf = (at) => {
  const d = new Date(at)
  return `${d.getFullYear()}-${two(d.getMonth() + 1)}-${two(d.getDate())}`
}
export const timeOf = (day) => Date.parse(`${day}T00:00:00Z`)
export const plusDays = (day, n) => new Date(timeOf(day) + n * DAY).toISOString().slice(0, 10)
/** 0 is Monday. */
export const weekday = (day) => (new Date(timeOf(day)).getUTCDay() + 6) % 7

// ---- The goal of the day

/** What was read on a day, in the goal's measure. */
export const amountOf = (day, measure) => (!day ? 0 : measure === 'minutes' ? Math.floor(day.seconds / 60) : Math.round(day[measure]))

/** The goal on a day. `list`: every goal there was, as { from, measure, amount }, so that a new one leaves past days alone.
 *  Days before the first one go by it. null when there was none, or it was turned off. */
export function goalOn(list, day) {
  const goal = list.findLast((g) => g.from <= day) ?? list[0]
  return goal?.amount > 0 ? goal : null
}

/** The list with a goal that counts from `today` on. */
export const withGoal = (list, { measure, amount }, today) => [...list.filter((g) => g.from < today), { from: today, measure, amount }]

/** A day's goal and how much of it was read. */
export function dayAt(days, list, day) {
  const goal = goalOn(list, day)
  const done = goal ? amountOf(days.get(day), goal.measure) : 0
  return { day, goal, done, isMet: !!goal && done >= goal.amount }
}

/** Days in a row with the goal reached: up to now, and the most there were. Today breaks nothing until it is over. */
export function streaks(days, list, today) {
  const met = [...days.keys()].filter((d) => d <= today && dayAt(days, list, d).isMet).sort()
  let [run, best, last] = [0, 0, '']
  for (const day of met) {
    run = last && plusDays(last, 1) === day ? run + 1 : 1
    best = Math.max(best, run)
    last = day
  }
  return { now: last === today || last === plusDays(today, -1) ? run : 0, best }
}

/** The days of a calendar, as { day: 0 to 4 }: 4 is a day with the goal reached, and 1 to 3 are how near it came. */
export function levelsOf(days, list, from, to) {
  const levels = {}
  for (let day = from; day <= to; day = plusDays(day, 1)) {
    const { goal, done, isMet } = dayAt(days, list, day)
    if (done) levels[day] = isMet ? 4 : Math.min(3, Math.ceil((done / goal.amount) * 3))
  }
  return levels
}

// ---- The goal of the year

/**
 * The books finished in a year, the last one first, as { id, title, author, at }. The reading statistics say when the end
 * was reached. A book that was read without them, or marked as read, goes by when it was last opened. One that was read
 * again counts again in another year; a look at the last page of a finished book does not.
 */
export function finishedIn(year, books, sessions) {
  const here = new Map(books.map((b) => [b.id, b]))
  const ends = new Map()
  const began = new Map() // whether the book was read from its first half on since it was last finished
  for (const s of [...sessions].sort((a, b) => a.startedAt - b.startedAt)) {
    if (!ends.has(s.bookId)) ends.set(s.bookId, [])
    if (s.from < 0.5) began.set(s.bookId, true)
    const found = ends.get(s.bookId)
    if (s.to < END || (found.length && !began.get(s.bookId))) continue
    began.set(s.bookId, false)
    found.push({ id: s.bookId, title: here.get(s.bookId)?.title ?? s.title, author: here.get(s.bookId)?.author ?? s.author, at: s.endedAt })
  }
  for (const b of books) {
    // The reader said that it is not read.
    if (b.read === false) ends.delete(b.id)
    else if (!ends.get(b.id)?.length && (b.read || b.progress >= END) && b.lastReadAt) ends.set(b.id, [{ id: b.id, title: b.title, author: b.author, at: b.lastReadAt }])
  }
  return [...ends.values()]
    .flatMap((list) => list.filter((f) => new Date(f.at).getFullYear() === year).slice(-1))
    .sort((a, b) => b.at - a.at)
}

/** How many books ahead of an even pace (below 0: behind), in whole books. */
export function paceOf(done, goal, today) {
  const year = Number(today.slice(0, 4))
  const [start, end] = [Date.UTC(year, 0, 1), Date.UTC(year + 1, 0, 1)]
  const share = (timeOf(today) + DAY - start) / (end - start)
  return done - Math.floor(goal * share)
}

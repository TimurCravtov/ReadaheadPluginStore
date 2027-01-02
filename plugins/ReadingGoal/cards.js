// The goals as pictures to share. The app draws them (`api.shareCard`): here is what is on them.
import { dayOf, levelsOf, plusDays, weekday } from './goals.js'

/** The weeks on the calendar of the day's goal. */
const WEEKS = 18

export function cardsOf(t, goals) {
  const today = dayOf(Date.now())
  const year = Number(today.slice(0, 4))
  return [dayCard(t, goals, today), yearCard(t, goals, today, year)].filter(Boolean)
}

function dayCard(t, goals, today) {
  const { goal, done, isMet } = goals.today()
  if (!goal) return null
  const { now, best } = goals.streaks()
  const from = plusDays(today, -weekday(today) - (WEEKS - 1) * 7)
  const levels = levelsOf(goals.days(), goals.daily(), from, today)
  return {
    id: 'day',
    name: t.dailyGoal,
    title: isMet ? t.reached : t.dailyGoal,
    about: t.today,
    period: `${t.date(from)} – ${t.date(today)}`,
    main: { value: done, label: t.of[goal.measure](goal.amount) },
    facts: [
      { value: now, label: t.card.row },
      { value: best, label: t.card.best },
      { value: Object.values(levels).filter((l) => l === 4).length, label: t.card.met },
    ],
    chart: { kind: 'calendar', from, to: today, levels },
  }
}

function yearCard(t, goals, today, year) {
  const { goal, counted } = goals.year(year)
  if (!goal) return null
  const days = [...goals.days().values()].filter((d) => d.date.startsWith(`${year}-`) && d.seconds > 0)
  const sum = (key) => days.reduce((n, d) => n + d[key], 0)
  // Without reading statistics there are only the books.
  const facts = [
    { value: Math.round(sum('pages')), label: t.card.pages },
    { value: Math.floor(sum('seconds') / 3600), label: t.card.hours },
    { value: days.length, label: t.card.days },
  ].filter((f) => f.value)
  return {
    id: 'year',
    name: t.yearlyGoal,
    title: counted.length >= goal ? t.reached : t.yearlyGoal,
    about: t.booksIn(year),
    period: `${t.date(`${year}-01-01`)} – ${t.date(today)}`,
    main: { value: counted.length, label: t.of.books(goal) },
    facts,
    chart: { kind: 'goal', done: counted.length, of: goal },
  }
}

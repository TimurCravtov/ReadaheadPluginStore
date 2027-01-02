// A goal for the day and one for the year. goals.js counts, view.js has the page and the dialog, and the widgets are here.
import { dayAt, dayOf, finishedIn, paceOf, plusDays, streaks, withGoal } from './goals.js'
import { LOOK } from './look.js'
import { goalsDialog, goalsPage } from './view.js'
import { wordsIn } from './words.js'

/** The statistics change twice a minute while one reads, and the library at every page: they are read again after this. */
const SOON = 1500
let leave = () => {}

export default {
  async onload(api) {
    const t = wordsIn(api.app.language)
    document.head.append(api.el('style', {}, LOOK))

    // ---- What is known. In `api.items`: 'daily', every goal of the day there was; 'year:2027', how many books; and
    // 'out:2027:<book>', a book that the reader does not count.
    let [items, days, books, sessions] = [{}, new Map(), [], []]
    let round = 0
    /** false if it was begun again meanwhile: what comes back late is older than what is there. */
    async function read() {
      const mine = ++round
      const [kept, all, list, sat] = await Promise.all([api.items.all(), api.stats.days(), api.library.books(), api.stats.sessions()])
      if (mine !== round) return false
      ;[items, days, books, sessions] = [kept, new Map(all.map((d) => [d.date, d])), list, sat]
      return true
    }
    const today = () => dayOf(Date.now())
    const goals = {
      days: () => days,
      daily: () => items.daily?.list ?? [],
      yearly: (year) => items[`year:${year}`]?.books ?? 0,
      today: () => dayAt(days, goals.daily(), today()),
      streaks: () => streaks(days, goals.daily(), today()),
      /** `counted` and `out`: the finished books that count, and those the reader left out. */
      year(year) {
        const all = finishedIn(year, books, sessions)
        const isOut = (b) => !!items[`out:${year}:${b.id}`]
        const counted = all.filter((b) => !isOut(b))
        const goal = goals.yearly(year)
        return { goal, counted, out: all.filter(isOut), pace: paceOf(counted.length, goal, today()) }
      },
      async save({ daily, yearly }) {
        const now = goals.today().goal
        if ((now?.amount ?? 0) !== daily.amount || (now && now.measure !== daily.measure)) await api.items.set('daily', { list: withGoal(goals.daily(), daily, today()) })
        await api.items.set(`year:${today().slice(0, 4)}`, yearly ? { books: yearly } : null)
        await refresh()
      },
      async leaveOut(year, id, isOut) {
        await api.items.set(`out:${year}:${id}`, isOut || null)
        await refresh()
      },
    }

    // ---- The page and the dialog
    const setUp = () => goalsDialog(api, t, goals)
    const view = goalsPage(api, t, goals, setUp)
    const page = api.addPage({ id: 'goals', name: t.goals, icon: 'star', where: 'library', open: view.open, close: view.close })
    api.addCommand({ id: 'set', name: t.setGoals, icon: 'star', run: setUp })
    const show = () => page.show()

    // ---- The widgets
    const daily = api.addWidget({
      id: 'day',
      name: t.dailyGoal,
      icon: 'star',
      render() {
        const { goal, done, isMet } = goals.today()
        if (!goal) return goals.yearly(today().slice(0, 4)) ? null : { label: t.goals, title: t.noGoal, text: t.noGoalAbout, open: setUp }
        const { now } = goals.streaks()
        return {
          label: [isMet ? t.reached : t.dailyGoal, now > 1 && t.inARow(now)].filter(Boolean).join(' · '),
          title: t.doneOf[goal.measure](done, goal.amount),
          progress: Math.min(1, done / goal.amount),
          bars: [6, 5, 4, 3, 2, 1, 0].map((ago) => {
            const at = dayAt(days, goals.daily(), plusDays(today(), -ago))
            return { value: at.done, label: t.weekday(at.day) }
          }),
          open: show,
        }
      },
    })
    const yearly = api.addWidget({
      id: 'year',
      name: t.yearlyGoal,
      icon: 'book',
      render() {
        const year = Number(today().slice(0, 4))
        const { goal, counted, pace } = goals.year(year)
        if (!goal) return null
        return {
          label: `${t.booksIn(year)} · ${counted.length >= goal ? t.reached : t.pace(pace)}`,
          title: t.doneOf.books(counted.length, goal),
          progress: Math.min(1, counted.length / goal),
          open: show,
        }
      },
    })

    // ---- Keeping up
    let [timer, midnight, wasMet, hasRead] = [0, 0, null, false]
    async function refresh() {
      if (!(await read())) return
      const now = goals.today()
      // Said in the window with the book, when reading took the day over its goal, and not when a goal was made smaller.
      const isNew = hasRead && now.isMet && wasMet?.day === now.day && !wasMet.isMet
      wasMet = now
      hasRead = false
      view.draw()
      await Promise.all([daily.refresh(), yearly.refresh()])
      if (isNew && api.settings.get('tell') && (await api.reader.book())) api.notice(t.tell[now.goal.measure](now.goal.amount))
    }
    const soon = () => {
      clearTimeout(timer)
      timer = setTimeout(() => refresh().catch((e) => console.warn('Reading Goal:', e)), SOON)
    }
    api.on('stats', () => {
      hasRead = true
      soon()
    })
    api.on('library', () => soon())
    api.items.onChange(() => soon())
    // A new day begins while the app is open.
    let day = today()
    midnight = setInterval(() => day !== today() && ((day = today()), soon()), 60_000)
    leave = () => {
      clearTimeout(timer)
      clearInterval(midnight)
    }
    await refresh()
  },
  onunload: () => leave(),
}

// The page with the goals, and the dialog to set them.
import { cardsOf } from './cards.js'
import { choiceOf } from './choice.js'
import { dayAt, dayOf, MEASURES, plusDays, USUAL, weekday } from './goals.js'

const ROUND = 2 * Math.PI * 60

export function goalsPage(api, t, goals, setUp) {
  const { el } = api
  let box = null
  let month = ''

  function ring(share, ...inside) {
    const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg')
    svg.setAttribute('viewBox', '0 0 132 132')
    svg.setAttribute('aria-hidden', 'true')
    for (const name of ['all', 'done']) {
      if (name === 'done' && !share) continue
      const circle = document.createElementNS('http://www.w3.org/2000/svg', 'circle')
      for (const [key, value] of Object.entries({ class: name, cx: 66, cy: 66, r: 60 })) circle.setAttribute(key, value)
      if (name === 'done') Object.assign(circle.style, { strokeDasharray: ROUND, strokeDashoffset: ROUND * (1 - share) })
      svg.append(circle)
    }
    return el('div', { class: 'ring' }, svg, el('div', {}, inside))
  }

  function calendar() {
    const today = dayOf(Date.now())
    const first = `${month}-01`
    const next = plusDays(first, 31).slice(0, 7)
    const cells = []
    for (let day = first; day.startsWith(month); day = plusDays(day, 1)) {
      const { goal, done, isMet } = dayAt(goals.days(), goals.daily(), day)
      const share = goal ? Math.round(Math.min(1, done / goal.amount) * 45) : 0
      cells.push(
        el('div', {
          class: ['day', isMet && 'met', day > today && 'later', day === today && 'now'].filter(Boolean).join(' '),
          style: day === first ? { gridColumnStart: weekday(day) + 1 } : null,
          title: goal && day <= today ? `${t.date(day)}: ${t.doneOf[goal.measure](done, goal.amount)}` : t.date(day),
        }, Number(day.slice(8))),
      )
      cells.at(-1).style.setProperty('--share', `${share}%`)
    }
    const turn = (to) => () => ((month = to), draw())
    return [
      el('div', { class: 'head' },
        el('h3', { style: { flex: 1 } }, t.month(first)),
        el('button', { class: 'ghost nav', 'aria-label': t.earlier, title: t.earlier, onclick: turn(plusDays(first, -1).slice(0, 7)) }, '‹'),
        el('button', { class: 'ghost nav', 'aria-label': t.later, title: t.later, disabled: next > today.slice(0, 7), onclick: turn(next) }, '›'),
      ),
      el('div', { class: 'month' }, [0, 1, 2, 3, 4, 5, 6].map((n) => el('div', { class: 'week' }, t.weekday(plusDays('2024-01-01', n)))), cells),
    ]
  }

  /** Make a picture of a goal, in the app's own dialog for that. Readahead has it since 0.23. */
  function share(id) {
    if (!api.shareCard) return null
    const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg')
    for (const [key, value] of Object.entries({ viewBox: '0 0 24 24', width: 18, height: 18, fill: 'none', stroke: 'currentColor', 'stroke-width': 1.5, 'stroke-linecap': 'round', 'stroke-linejoin': 'round', 'aria-hidden': true })) svg.setAttribute(key, value)
    // The app's picture for it.
    for (const d of ['M6 5h12a2 2 0 0 1 2 2v10a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V7a2 2 0 0 1 2-2z', 'M7.4 10a1.6 1.6 0 1 0 3.2 0a1.6 1.6 0 1 0-3.2 0', 'M20 16l-4.5-4.5L7 19']) {
      const path = document.createElementNS('http://www.w3.org/2000/svg', 'path')
      path.setAttribute('d', d)
      svg.append(path)
    }
    return el('button', { class: 'ghost nav', title: t.share, 'aria-label': t.share, onclick: () => api.shareCard({ cards: cardsOf(t, goals), show: id }) }, svg)
  }

  /** On the first of the cards. */
  const change = () => el('button', { onclick: setUp }, t.change)

  function dayCard() {
    const { goal, done, isMet } = goals.today()
    if (!goal) return null
    const { now, best } = goals.streaks()
    return el('section', { class: 'card' },
      el('div', { class: 'head' }, el('h2', {}, t.today), share('day'), change()),
      el('div', { class: 'today' },
        ring(Math.min(1, done / goal.amount), el('strong', {}, t.number(done)), el('small', {}, t.of[goal.measure](goal.amount))),
        el('div', { class: 'says' },
          el('strong', {}, isMet ? t.reached : t.left[goal.measure](goal.amount - done)),
          el('span', {}, now ? t.inARow(now) : t.noRow),
          best > now && el('span', { class: 'ra-quiet' }, t.best(best)),
        ),
      ),
      calendar(),
    )
  }

  function yearCard() {
    const year = new Date().getFullYear()
    const { goal, counted, out, pace } = goals.year(year)
    if (!goal && !counted.length && !out.length) return null
    const row = (b, isOut) =>
      el('div', { class: `ra-row${isOut ? ' is-out' : ''}` },
        el('span', { class: 'what' }, el('span', { class: 'name' }, b.title), el('span', { class: 'by ra-quiet' }, [b.author, t.date(dayOf(b.at))].filter(Boolean).join(' · '))),
        el('button', { class: 'ghost', onclick: () => goals.leaveOut(year, b.id, !isOut) }, isOut ? t.count : t.leaveOut),
      )
    return el('section', { class: 'card' },
      el('div', { class: 'head' }, el('h2', {}, t.booksIn(year)), goal > 0 && share('year'), !goals.today().goal && change()),
      el('div', { class: 'year' },
        el('strong', {}, goal ? t.doneOf.books(counted.length, goal) : t.books(counted.length)),
        goal > 0 && el('div', { class: 'bar' }, el('i', { style: { width: `${Math.min(100, (counted.length / goal) * 100)}%` } })),
        goal > 0 && el('span', { class: 'ra-quiet' }, counted.length >= goal ? t.reached : t.pace(pace)),
      ),
      (counted.length > 0 || out.length > 0) && el('div', { class: 'books' }, counted.map((b) => row(b, false)), out.map((b) => row(b, true))),
    )
  }

  function draw() {
    if (!box) return
    const cards = [dayCard(), yearCard()].filter(Boolean)
    const top = box.scrollTop
    box.replaceChildren(
      ...(cards.length
        ? cards
        : [el('div', { class: 'ra-empty' }, el('p', {}, t.noGoalAbout), el('p', { style: { marginTop: '1rem' } }, el('button', { class: 'ra-main', onclick: setUp }, t.setGoals)))]),
    )
    box.scrollTop = top
  }

  return {
    open(element) {
      box = element
      box.classList.add('goals')
      month = dayOf(Date.now()).slice(0, 7)
      draw()
    },
    close: () => (box = null),
    draw,
  }
}

export function goalsDialog(api, t, goals) {
  const { el } = api
  api.openDialog({
    title: t.goals,
    width: 440,
    open(box, close) {
      const now = goals.today().goal
      const books = goals.yearly(new Date().getFullYear())
      const isFirst = !now && !books
      const wrong = el('p', { class: 'wrong', role: 'alert', hidden: true })
      const number = (value, label, most) => el('input', { type: 'number', min: 1, max: most, step: 1, inputmode: 'numeric', value, 'aria-label': label })
      /** A switch, and what it opens. */
      const part = (name, about, isOn, ...fields) => {
        const inside = el('div', { class: 'setting', hidden: !isOn }, fields, el('p', { class: 'ra-quiet' }, about))
        const toggle = el('input', { type: 'checkbox', role: 'switch', checked: isOn, onchange: () => (inside.hidden = !toggle.checked) })
        return { toggle, element: el('div', { class: 'setting' }, el('label', { class: 'line' }, el('span', {}, name), toggle), inside) }
      }

      const measure = choiceOf(api, t.measure, (m) => (amount.value = m === now?.measure ? now.amount : USUAL[m]))
      measure.set(MEASURES.map((m) => [m, t.measures[m]]), now?.measure ?? MEASURES[0])
      const amount = number(now?.amount ?? USUAL[measure.value], t.dailyGoal, 1_000_000)
      const yearly = number(books || 12, t.yearlyGoal, 10_000)
      const day = part(t.dailyGoal, t.dailyAbout, !!now || isFirst, el('div', { class: 'much' }, amount, measure.element))
      const year = part(t.yearlyGoal, t.yearlyAbout, !!books || isFirst, el('div', { class: 'much' }, yearly, el('span', {}, t.booksAYear)))

      const save = el('button', { class: 'ra-main', async onclick() {
        const used = [day.toggle.checked && amount, year.toggle.checked && yearly].filter(Boolean)
        const bad = used.find((field) => !field.value || !field.checkValidity())
        wrong.hidden = !bad
        if (bad) return void (wrong.textContent = t.wholeNumber(Number(bad.max)))
        save.disabled = true
        try {
          await goals.save({
            daily: { measure: measure.value, amount: day.toggle.checked ? Number(amount.value) : 0 },
            yearly: year.toggle.checked ? Number(yearly.value) : 0,
          })
          close()
        } catch (e) {
          save.disabled = false
          wrong.hidden = false
          wrong.textContent = String(e?.message ?? e)
        }
      } }, t.save)
      box.append(day.element, year.element, wrong, el('div', { class: 'ra-buttons' }, el('button', { onclick: close }, t.cancel), save))
    },
  })
}

// What is kept, all of it as items, so that it syncs and two devices that each add something end up with both:
//
//   b/<board>           a canvas: { book: { id, title, author }, name, at, paper }
//   e/<board>/<thing>   a thing on it (things.js)
//   p/<picture>         a picture, as a data: address
//
// Where one was looking, and which canvas of a book was open last, stays on the device (`api.data`).
import { newId, sane } from './things.js'

const WAIT = 500
const MOST_UNDO = 200
/** A picture without a use is thrown away only after this long: a sync may bring what uses it a little later. */
const UNUSED = 24 * 3600 * 1000
export const MOST = 5 * 1024 * 1024

export function storeOf(api, { failed }) {
  let all = {}
  let mine = { last: {}, views: {} }
  const listeners = new Set()
  const loading = (async () => {
    all = await api.items.all()
    mine = { ...mine, ...(await api.data.load()) }
  })()

  // ---- Writing: a little later, and only the last of each
  const due = new Map()
  let timer
  let writing = Promise.resolve()
  function keep(key, value) {
    if (value === null) delete all[key]
    else all[key] = value
    due.set(key, value)
    clearTimeout(timer)
    timer = setTimeout(flush, WAIT)
  }
  function flush() {
    clearTimeout(timer)
    const now = [...due]
    due.clear()
    writing = writing.then(async () => {
      // What goes makes room for what comes.
      for (const [key, value] of now.sort((a, b) => (a[1] === null ? 0 : 1) - (b[1] === null ? 0 : 1))) {
        try {
          await api.items.set(key, value)
        } catch (e) {
          console.warn(e)
          return failed(e)
        }
      }
    })
    return writing
  }

  let mineTimer
  const keepMine = () => {
    clearTimeout(mineTimer)
    mineTimer = setTimeout(() => api.data.save(mine), WAIT)
  }

  api.items.onChange(async (changed) => {
    const now = await api.items.all()
    // What was changed here and is not written yet stays.
    for (const [key, value] of due) value === null ? delete now[key] : (now[key] = value)
    all = now
    for (const f of listeners) f(changed)
  })

  const boards = () =>
    Object.entries(all)
      .filter(([key, b]) => key.startsWith('b/') && b?.book?.id)
      .map(([key, b]) => ({ id: key.slice(2), ...b }))
      .sort((a, b) => a.at - b.at)
  const thingsOf = (board) => {
    const start = `e/${board}/`
    return new Map(Object.entries(all).flatMap(([key, raw]) => {
      const thing = key.startsWith(start) && sane(raw)
      return thing ? [[key.slice(start.length), thing]] : []
    }))
  }

  return {
    ready: () => loading,
    flush,
    onChange: (f) => (listeners.add(f), () => listeners.delete(f)),
    boards,
    boardsOf: (book) => boards().filter((b) => b.book.id === book),
    thingsOf,
    /** Bytes that are used, of `MOST`. */
    used: () => Object.entries(all).reduce((sum, [key, value]) => sum + key.length + JSON.stringify(value).length + 50, 0),

    addBoard({ id, title, author }, name, paper = 'dots') {
      const board = newId()
      keep(`b/${board}`, { book: { id, title, author }, name, at: Date.now(), paper })
      return board
    },
    changeBoard(id, change) {
      if (all[`b/${id}`]) keep(`b/${id}`, { ...all[`b/${id}`], ...change })
    },
    removeBoard(id) {
      for (const key of Object.keys(all)) if (key === `b/${id}` || key.startsWith(`e/${id}/`)) keep(key, null)
    },
    putThing: (board, id, thing) => keep(`e/${board}/${id}`, thing),

    picture: (id) => (typeof all[`p/${id}`]?.d === 'string' && all[`p/${id}`].d.startsWith('data:image/') ? all[`p/${id}`].d : null),
    addPicture(d) {
      const id = newId()
      keep(`p/${id}`, { d, at: Date.now() })
      return id
    },
    /** Throw away the pictures nothing uses any more. */
    tidy() {
      const used = new Set(Object.entries(all).flatMap(([key, e]) => (key.startsWith('e/') && e?.img ? [e.img] : [])))
      for (const [key, p] of Object.entries(all)) if (key.startsWith('p/') && !used.has(key.slice(2)) && !(p?.at > Date.now() - UNUSED)) keep(key, null)
    },

    lastOf: (book) => mine.last[book],
    viewOf: (board) => mine.views[board],
    remember(book, board, view) {
      mine.last[book] = board
      if (view) mine.views[board] = view
      keepMine()
    },
  }
}

/**
 * One canvas while it is open: its things, and how to undo what was done. Change things with `set`, as often as needed
 * while something is dragged, then `commit`: that is one step to undo, and is kept.
 */
export function boardOf(store, id, changed) {
  let things = store.thingsOf(id)
  const done = []
  const undone = []
  /** How each thing was before the change that is being made. */
  let before = new Map()

  const put = (key, thing) => {
    if (thing) things.set(key, thing)
    else things.delete(key)
  }
  function apply(step, which) {
    for (const [key, change] of step) {
      put(key, change[which])
      store.putThing(id, key, change[which])
    }
    changed(new Set(step.keys()))
  }
  const same = (a, b) => JSON.stringify(a) === JSON.stringify(b)

  const board = {
    id,
    get things() {
      return things
    },
    get: (key) => things.get(key),
    /** Change some things: { id: what is new of it }, or null to remove it. */
    set(changes) {
      for (const [key, change] of Object.entries(changes)) {
        const was = things.get(key) ?? null
        if (!before.has(key)) before.set(key, was)
        put(key, change && { ...was, ...change })
      }
      changed(new Set(Object.keys(changes)))
    },
    commit() {
      const step = new Map()
      for (const [key, was] of before) {
        const now = things.has(key) ? sane(things.get(key)) : null
        if (now) things.set(key, now)
        if (!same(was, now)) step.set(key, { was, now })
      }
      before = new Map()
      if (!step.size) return
      for (const [key, { now }] of step) store.putThing(id, key, now)
      done.push(step)
      if (done.length > MOST_UNDO) done.shift()
      undone.length = 0
      changed(new Set())
    },
    /** Take back what was not committed. */
    cancel() {
      const keys = new Set(before.keys())
      for (const [key, was] of before) put(key, was)
      before = new Map()
      changed(keys)
    },
    canUndo: () => done.length > 0,
    canRedo: () => undone.length > 0,
    undo() {
      board.commit()
      const step = done.pop()
      if (step) (undone.push(step), apply(step, 'was'))
      return step ? [...step.keys()] : []
    },
    redo() {
      const step = undone.pop()
      if (step) (done.push(step), apply(step, 'now'))
      return step ? [...step.keys()] : []
    },
    /** A sync, or another window, changed something. What is being changed here right now stays. */
    refresh(keys) {
      const now = store.thingsOf(id)
      const mine = new Set()
      for (const key of keys.filter((k) => k.startsWith(`e/${id}/`)).map((k) => k.slice(`e/${id}/`.length)))
        if (!before.has(key)) (put(key, now.get(key)), mine.add(key))
      if (mine.size) changed(mine)
    },
    highest: () => Math.max(0, ...[...things.values()].map((x) => x.z)),
    lowest: () => Math.min(0, ...[...things.values()].map((x) => x.z)),
  }
  return board
}

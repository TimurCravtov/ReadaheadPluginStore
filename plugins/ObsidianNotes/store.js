// What the plugin keeps: how it is set up and which note is whose, which go to the reader's other devices, and the
// chapters of books, which can be read again.
import { defaultsIn } from './values.js'

/** As long as nothing was chosen. `mode`: 'each' book has a note, or all are in one, 'shared'. */
const FIRST = { mode: 'each', file: 'Readahead.md', auto: true, since: 0, templates: {} }

export async function openStore(api, t) {
  let items = await api.items.all()
  let data = (await api.data.load()) ?? {}
  const defaults = defaultsIn(t)
  const offs = [api.items.onChange(async () => (items = await api.items.all())), api.data.onChange((value) => (data = value ?? {}))]
  const set = async (key, value) => {
    if (JSON.stringify(items[key]) === JSON.stringify(value)) return
    items = { ...items, [key]: value }
    await api.items.set(key, value)
  }
  return {
    defaults,
    setup: () => ({ ...FIRST, ...items.setup }),
    templates: () => ({ ...defaults, ...items.setup?.templates }),
    saveSetup: (setup) => set('setup', setup),
    /** { own, path, mode, sent }: the note the reader chose for this book, and where its part was written and with what. */
    book: (id) => items[`book:${id}`] ?? {},
    /** A book with a part in this note, if there is one. */
    bookIn: (path) => Object.keys(items).find((k) => k.startsWith('book:') && items[k].path === path)?.slice(5),
    saveBook: (id, about) => set(`book:${id}`, about),
    chapters: (id) => data.chapters?.[id],
    async saveChapters(id, list) {
      data = { ...data, chapters: { ...data.chapters, [id]: list } }
      await api.data.save(data)
    },
    close: () => offs.forEach((off) => off()),
  }
}

// Flashcards from words and highlights. cards.js counts, edit.js has the dialog with a card, page.js the page.
import { dayOf, daysFrom, findWord, nextOf, queueOf, sentencesWith } from './cards.js'
import { cardDialog } from './edit.js'
import { LOOK } from './look.js'
import { cardsPage } from './page.js'
import { clean } from './wiktionary.js'
import { wordsIn } from './words.js'

const ICON = 'copy'
const LONGEST = 2000
let leave = () => {}

export default {
  async onload(api) {
    const t = wordsIn(api.app.language)
    document.head.append(api.el('style', {}, LOOK))

    // ---- The cards, each an item of its own so that they sync
    let cards = new Map()
    const read = async () => (cards = new Map(Object.entries(await api.items.all()).map(([id, card]) => [id, { ...card, id }])))
    const store = {
      /** The newest first. */
      all: () => [...cards.values()].sort((a, b) => b.at - a.at),
      get: (id) => cards.get(id),
      async save({ id = crypto.randomUUID(), at = Date.now(), ...card }) {
        await api.items.set(id, { ...card, at })
        cards.set(id, { ...card, id, at })
        changed()
      },
      async remove(id) {
        await api.items.remove(id)
        cards.delete(id)
        changed()
      },
    }

    // ---- The button over selected words
    api.addSelectionAction({
      id: 'card',
      name: t.card,
      icon: ICON,
      async run({ bookId, cfi, text: selected }) {
        const text = selected.replace(/\u00ad/g, '').replace(/\s+/g, ' ').trim()
        if (!text) return
        if (text.length > LONGEST) return api.notice(t.tooLong)
        const [found, page] = await Promise.all([api.library.book(bookId).catch(() => null), api.reader.text().catch(() => '')])
        const book = found && { id: found.id, title: found.title, author: found.author }
        const language = found?.language
        const word = clean(text)
        if (word && word.length <= 80 && word.split(' ').length <= 6) {
          const sentences = sentencesWith(page, word, language)
          const context = sentences[0] ?? ''
          const at = findWord(context, word)
          cardDialog(api, t, store, { card: { kind: 'basic', front: word, context, text: context, hide: at ? [at] : [], book, cfi }, sentences, language, isWord: true, tell: true })
        } else cardDialog(api, t, store, { card: { kind: 'cloze', back: text, text, book, cfi }, language, tell: true })
      },
    })

    // ---- The page and the widget
    const view = cardsPage(api, t, store)
    const page = api.addPage({ id: 'cards', name: t.cards, icon: ICON, where: 'library', open: view.open, close: view.close })
    api.addCommand({ id: 'review', name: t.reviewCards, icon: ICON, run: () => page.show('review') })
    const widget = api.addWidget({
      id: 'due',
      name: t.cards,
      icon: ICON,
      render() {
        if (!cards.size) return null
        const today = dayOf(Date.now())
        const newADay = api.settings.get('newADay')
        const count = queueOf(store.all(), today, newADay).length
        const next = nextOf(store.all(), today, newADay)
        return {
          label: t.cards,
          title: count ? t.toReview(count) : t.done,
          text: !count && next ? t.next(next.count, daysFrom(today, next.day)) : undefined,
          open: () => page.show(count ? 'review' : undefined),
        }
      },
    })

    // ---- Keeping up
    function changed() {
      view.changed()
      widget.refresh()
    }
    api.items.onChange(() => read().then(changed))
    api.settings.onChange(changed)
    // A new day begins while the app is open.
    let day = dayOf(Date.now())
    const midnight = setInterval(() => day !== dayOf(Date.now()) && ((day = dayOf(Date.now())), changed()), 60_000)
    leave = () => clearInterval(midnight)
    await read()
    await widget.refresh()
  },
  onunload: () => leave(),
}

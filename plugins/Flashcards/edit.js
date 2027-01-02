// The dialog with a card, a new one or one there is.
import { joined, moved, tokensOf } from './cards.js'
import { choiceOf } from './choice.js'
import { clean, lookUp, pageOf, textOf } from './wiktionary.js'

const LONGEST = 2000
/** Of one definition. */
const WIDEST = 180

/** A definition as it fits on a card: without the finer meanings listed under it. */
const shortOf = (definition) => {
  const text = textOf(definition.text).split(' • ')[0]
  return text.length <= WIDEST ? text : `${text.slice(0, text.lastIndexOf(' ', WIDEST))}…`
}

/** What a word means, in a few lines, or null. That of "whales" is that it is more than one whale, and what a whale is. */
async function meaningOf(api, word, languages) {
  const found = await lookUp(api, word, languages)
  if (!found) return null
  const lines = (f) => f.groups[0].senses.slice(0, 2).map((s) => `${s.part}: ${s.definitions.slice(0, 2).map(shortOf).join('; ').replace(/\.;/g, ';')}`)
  const first = found.groups[0].senses[0].definitions[0]
  const base = first.form && first.text.findLast((p) => p.link)?.link
  const more = base && base !== found.word ? await lookUp(api, base, languages).catch(() => null) : null
  return { word: found.word, text: (more ? [shortOf(first), '', more.word, ...lines(more)] : lines(found)).join('\n') }
}

/**
 * `card` has what is known: `front`, `back` and `context` for one with two sides, `text` and `hide` for one with hidden words,
 * and both while it is not decided. With an `id` it is changed. `sentences`: others that can be its context. `language`: of
 * the book. `isWord`: its meaning can be looked up. `tell`: say that it was saved, where the cards are not in sight.
 */
export function cardDialog(api, t, store, { card, sentences = [], language, isWord, tell }) {
  const { el, app } = api
  const isNew = !card.id
  const draft = { front: '', back: '', context: '', text: '', hide: [], ...card }
  let isOpen = true
  api.openDialog({
    title: isNew ? t.newCard : t.editCard,
    width: 520,
    open(box, close) {
      const wrong = el('p', { class: 'wrong', role: 'alert', hidden: true })
      const field = (name, control, ...more) => el('div', { class: 'ra-field' }, el('div', { class: 'label' }, el('span', { class: 'ra-field-label' }, name), more), control)
      const area = (label, value, rows, oninput) => el('textarea', { rows, maxlength: LONGEST, 'aria-label': label, oninput }, value)

      // ---- Two sides
      const front = el('input', { type: 'text', maxlength: 500, 'aria-label': t.front, value: draft.front, autocomplete: 'off' })
      const back = area(t.back, draft.back, 4)
      const context = area(t.sentence, draft.context, 2)
      const source = el('p', { class: 'ra-quiet', role: 'status', hidden: true })
      const say = (...what) => {
        source.hidden = !what.length
        source.replaceChildren(...what)
      }
      const look = el('button', { type: 'button', class: 'link', onclick: () => fillIn() }, t.lookUp)
      async function fillIn() {
        const word = clean(front.value)
        if (!word) return front.focus()
        const was = back.value
        look.disabled = true
        say(t.looking)
        try {
          const found = await meaningOf(api, word, [...new Set([(language ?? '').slice(0, 2).toLowerCase(), app.language, 'en'])].filter(Boolean))
          if (!isOpen) return
          if (!found) return say(t.nothing)
          // What the reader wrote meanwhile stays.
          if (back.value === was) back.value = found.text
          say(t.from, ' ', el('a', { href: pageOf(found.word) }, 'Wiktionary'))
        } catch (e) {
          console.warn(e)
          if (isOpen) say(t.failed)
        } finally {
          look.disabled = false
        }
      }
      let which = 0
      const another = sentences.length > 1 && el('button', { type: 'button', class: 'link', onclick: () => (context.value = sentences[++which % sentences.length]) }, t.another)
      const basic = el('div', { class: 'side' }, field(t.front, front), field(t.back, back, look), source, field(t.sentence, context, another))

      // ---- Hidden words
      const words = el('div', { class: 'words', role: 'group', 'aria-label': t.press })
      let { text, hide } = draft
      const isHidden = (at) => hide.some(([start, end]) => start <= at && at < end)
      function drawWords() {
        words.replaceChildren(
          ...tokensOf(text, language).map(({ text: word, start, isWord: canHide }) => {
            if (!canHide) return document.createTextNode(word)
            const end = start + word.length
            const button = el('button', { type: 'button', class: 'word', 'aria-pressed': String(isHidden(start)), onclick() {
              // Out of a longer hidden place only this word is taken.
              hide = isHidden(start)
                ? hide.flatMap(([from, to]) => (from <= start && start < to ? [[from, start], [end, to]].filter(([a, b]) => text.slice(a, b).trim()) : [[from, to]]))
                : [...hide, [start, end]]
              button.setAttribute('aria-pressed', String(isHidden(start)))
              wrong.hidden = true
            } }, word)
            return button
          }),
        )
        words.hidden = !text.trim()
      }
      const whole = area(t.text, text, 4, () => {
        hide = moved(text, whole.value, hide)
        text = whole.value
        drawWords()
      })
      const note = area(t.note, isNew ? (draft.note ?? '') : draft.kind === 'cloze' ? draft.back : '', 2)
      const cloze = el('div', { class: 'side' }, field(t.text, whole), el('p', { class: 'ra-quiet' }, t.press), words, field(t.note, note))
      drawWords()

      const kind = choiceOf(api, t.kind, (k) => ((wrong.hidden = true), show(k)))
      const show = (k) => ((basic.hidden = k !== 'basic'), (cloze.hidden = k !== 'cloze'))
      kind.set([['basic', t.twoSides], ['cloze', t.hidden]], draft.kind)
      show(draft.kind)

      // ---- The foot
      const fail = (message, where) => {
        wrong.textContent = message
        wrong.hidden = false
        where?.focus()
      }
      const save = el('button', { class: 'ra-main', async onclick() {
        const isCloze = kind.value === 'cloze'
        if (isCloze && !text.trim()) return fail(t.needText, whole)
        if (isCloze && !hide.length) return fail(t.needHidden)
        if (!isCloze && !front.value.trim()) return fail(t.needFront, front)
        if (!isCloze && !back.value.trim()) return fail(t.needBack, back)
        save.disabled = true
        try {
          // All but the sides is as it is now: it may have been answered on another device meanwhile.
          const { front: _f, back: _b, context: _c, text: _t, hide: _h, note: _n, kind: _k, ...rest } = store.get(card.id) ?? card
          await store.save({
            ...rest,
            kind: kind.value,
            ...(isCloze ? { text, hide: joined(text, hide), back: note.value.trim() } : { front: front.value.trim(), back: back.value.trim(), context: context.value.trim() }),
          })
          close()
          if (tell) api.notice(t.saved)
        } catch (e) {
          save.disabled = false
          fail(String(e?.message ?? e))
        }
      } }, t.save)
      const remove = !isNew && el('button', { class: 'ra-danger', async onclick() {
        if (!remove.dataset.sure) {
          remove.dataset.sure = 'yes'
          return void (remove.textContent = t.sure)
        }
        await store.remove(card.id)
        close()
      } }, t.remove)
      box.append(kind.element, basic, cloze, wrong, el('div', { class: 'ra-buttons foot' }, remove, el('button', { onclick: close }, t.cancel), save))
      if (isWord && api.settings.get('lookUp')) fillIn()
      else if (isNew && !draft.front && !draft.text && !app.mobile) front.focus()
    },
    close: () => (isOpen = false),
  })
}

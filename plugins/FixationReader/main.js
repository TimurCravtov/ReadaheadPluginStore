// Bolds the start of every word, so the eye has something to land on.
// The app does the drawing: this only says which letters.

// A word starts with a letter. Digits, dashes and quotes are left alone.
const WORD = /\p{L}[\p{L}\p{M}'’-]*/gu

/** How many letters of a word to bold: one for a short word, else a share of it. */
const lengthOf = (word, share) => (word.length <= 3 ? 1 : Math.ceil((word.length * share) / 100))

/** Accents written as marks of their own belong to the letter before them. */
const MARK = /\p{M}/u

export default {
  onload(api) {
    const { settings } = api
    let words = null

    const draw = () => {
      words?.remove()
      words = null
      if (!settings.get('on')) return
      words = api.reader.decorate({
        id: 'words',
        styles: { start: { bold: settings.get('strength') }, rest: { color: 'muted' } },
        find(text) {
          const share = settings.get('share')
          const fade = settings.get('rest')
          const found = []
          for (const { 0: word, index } of text.matchAll(WORD)) {
            let end = lengthOf(word, share)
            while (MARK.test(word[end] ?? '')) end++
            found.push([index, index + end, 'start'])
            if (fade && end < word.length) found.push([index + end, index + word.length, 'rest'])
          }
          return found
        },
      })
    }

    api.addCommand({
      id: 'toggle',
      name: 'Toggle bold word starts',
      icon: 'font',
      hotkey: 'Ctrl+Shift+B',
      where: 'book',
      run: () => settings.set('on', !settings.get('on')),
    })
    settings.onChange((changed) => {
      // How bold is part of the style, so it needs a new one. The rest is only where it goes.
      if (changed.includes('on') || changed.includes('strength')) draw()
      else words?.refresh()
    })
    draw()
  },
}

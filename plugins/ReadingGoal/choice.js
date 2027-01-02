/** A few ways side by side, one of which is chosen: { element, value, set(options, value) } with options [[value, name]].
 *  `onPick(value)` is told what the reader picks. */
export function choiceOf(api, label, onPick = () => {}) {
  const { el } = api
  const element = el('div', { class: 'choice', role: 'radiogroup', 'aria-label': label })
  const choice = {
    element,
    value: null,
    set(options, value) {
      const buttons = options.map(([v, name]) => el('button', { type: 'button', role: 'radio', onclick: () => (mark(v), onPick(v)) }, name))
      const mark = (v) => {
        choice.value = v
        buttons.forEach((b, i) => b.setAttribute('aria-checked', String(options[i][0] === v)))
      }
      element.replaceChildren(...buttons)
      mark(value)
    },
  }
  return choice
}

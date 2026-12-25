// A line at the bottom that says what was done, with a button to undo it.

/** Gives back what takes it away. */
export function toast(api, root, message, label, onPress, ms) {
  root.querySelector(':scope > .toast')?.remove()
  const box = api.el('div', { class: 'toast', role: 'status' }, api.el('span', {}, message), api.el('button', { onclick: () => (end(), onPress()) }, label))
  const timer = setTimeout(end, ms)
  function end() {
    clearTimeout(timer)
    box.remove()
  }
  root.append(box)
  return end
}

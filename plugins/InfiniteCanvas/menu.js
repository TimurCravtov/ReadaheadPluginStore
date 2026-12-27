// The small menus of the canvas: one at a time, beside the button that opened it or where one pressed.
import { icon } from './icons.js'

export function menusIn(root, el) {
  let open = null
  function close() {
    if (!open) return false
    open.node.remove()
    open.by?.classList.remove('on')
    open = null
    return true
  }
  addEventListener('blur', close)

  /** A line of a menu. `keys`: what does the same on the keyboard. */
  function item({ name, icon: picture, keys, on, danger, run, stays }) {
    return el(
      'button',
      {
        class: `item${on ? ' on' : ''}${danger ? ' danger' : ''}`,
        onclick(e) {
          if (!stays) close()
          run(e)
        },
      },
      picture && icon(picture, 17),
      el('span', {}, name),
      on && icon('check', 15),
      keys && el('kbd', {}, keys),
    )
  }

  /** `at`: a button, or a place { x, y }. The same button again closes it. */
  function show(at, ...inside) {
    const by = at instanceof Element ? at : null
    const again = by && open?.by === by
    close()
    if (again) return
    const node = el('div', { class: 'menu appear', role: 'menu' }, ...inside)
    root.append(node)
    const whole = root.getBoundingClientRect()
    const place = by ? by.getBoundingClientRect() : { left: at.x, right: at.x, top: at.y, bottom: at.y }
    const [w, h] = [node.offsetWidth, node.offsetHeight]
    const left = Math.min(Math.max(8, place.left - whole.left), whole.width - w - 8)
    // Under it, or over it where there is more room.
    const under = place.bottom - whole.top + 6
    const top = under + h <= whole.height - 8 ? under : Math.max(8, place.top - whole.top - h - 6)
    Object.assign(node.style, { left: `${left}px`, top: `${top}px` })
    by?.classList.add('on')
    open = { node, by }
    node.querySelector('input')?.select()
  }
  root.addEventListener('pointerdown', (e) => open && !open.node.contains(e.target) && !open.by?.contains(e.target) && close(), true)
  return { show, close, item, line: () => el('hr'), title: (words) => el('div', { class: 'title' }, words), stop: () => (close(), removeEventListener('blur', close)) }
}

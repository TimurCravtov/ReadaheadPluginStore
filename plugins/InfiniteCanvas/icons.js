// The pictures on the buttons, as the app's: thin round lines on a grid of 24.
const PATHS = {
  select: ['M5.5 4.5l13 6.3-5.6 1.9-2.3 5.6z'],
  hand: ['M8 12.5V6.7a1.4 1.4 0 0 1 2.8 0v4.6M10.8 11V5.2a1.4 1.4 0 0 1 2.8 0V11M13.6 11.2V6.4a1.4 1.4 0 0 1 2.8 0v6.8c0 4-1.9 6.3-5.2 6.3-2.6 0-3.8-1.2-5-3.3l-1.7-3a1.3 1.3 0 0 1 2.2-1.4L8 13.5'],
  note: ['M5 5h14v9l-5 5H5z', 'M19 14h-5v5'],
  text: ['M5.5 7.5V5.5h13v2M12 5.5v13M9.5 18.5h5'],
  shape: ['M4.5 4.5h9v9h-9z', 'M13.5 9.2a5.3 5.3 0 1 1-4.3 4.3'],
  line: ['M5 18.5c7 0 6-12 13-12', 'M15 3.7l3.2 2.8-3 3'],
  pen: ['M4.5 19.5l1-4L16 5a1.9 1.9 0 0 1 3 3L8.5 18.5z', 'M14 7l3 3'],
  marker: ['M8.5 13.5l7-8.5 4 3.3-7 8.5-4.3.7z', 'M8.2 17.5l-2.7 2h5'],
  eraser: ['M8.5 18.5l-4-4a1.5 1.5 0 0 1 0-2.1l7.4-7.4a1.5 1.5 0 0 1 2.1 0l4.5 4.5a1.5 1.5 0 0 1 0 2.1l-6.9 6.9z', 'M8.2 8.8l6.6 6.6M11.5 18.5h8'],
  list: ['M4.5 6.5l1.3 1.3L8 5.5M4.5 16l1.3 1.3L8 15', 'M11.5 7h8M11.5 16.5h8'],
  frame: ['M7.5 3.5v17M16.5 3.5v17M3.5 7.5h17M3.5 16.5h17'],
  image: ['M4 5.5h16v13H4z', 'M4 15.5l4.5-4.5 4 4 2.5-2.5 5 5', 'M15.5 9a.5.5 0 1 0 0 .01'],
  book: ['M12 7c-1.8-1.3-4.3-1.8-8-1.8v12.3c3.7 0 6.2.5 8 1.8 1.8-1.3 4.3-1.8 8-1.8V5.2c-3.7 0-6.2.5-8 1.8z', 'M12 7v12.3'],
  undo: ['M8.5 5 4.5 9l4 4', 'M4.5 9h9.5a5 5 0 0 1 0 10h-4'],
  redo: ['M15.5 5l4 4-4 4', 'M19.5 9H10a5 5 0 0 0 0 10h4'],
  plus: ['M12 5.5v13M5.5 12h13'],
  minus: ['M5.5 12h13'],
  fit: ['M4.5 9V4.5H9M15 4.5h4.5V9M19.5 15v4.5H15M9 19.5H4.5V15'],
  more: ['M6 12h.01M12 12h.01M18 12h.01'],
  down: ['M7.5 10l4.5 4.5 4.5-4.5'],
  trash: ['M5 7h14M10 4h4M7 7l.8 11.2A2 2 0 0 0 9.8 20h4.4a2 2 0 0 0 2-1.8L17 7'],
  copy: ['M8.5 8.5h11v11h-11z', 'M15.5 5.5v-1h-11v11h1'],
  lock: ['M6.5 11h11v8.5h-11z', 'M9 11V8a3 3 0 0 1 6 0v3'],
  unlock: ['M6.5 11h11v8.5h-11z', 'M9 11V8a3 3 0 0 1 5.8-1'],
  bold: ['M8 5.5h4.7a3.2 3.2 0 0 1 0 6.4H8zM8 11.9h5.5a3.3 3.3 0 0 1 0 6.6H8z'],
  italic: ['M10.5 5.5h6M7.5 18.5h6M13.5 5.5l-3 13'],
  left: ['M4.5 6.5h15M4.5 12h9M4.5 17.5h12'],
  center: ['M4.5 6.5h15M7.5 12h9M6 17.5h12'],
  right: ['M4.5 6.5h15M10.5 12h9M7.5 17.5h12'],
  size: ['M3.5 18.5l5-13 5 13M5.2 14h6.6', 'M15 18.5l2.7-7 2.8 7M15.9 16.3h3.7'],
  go: ['M13 5h6v6M19 5l-9 9', 'M16.5 13.5v5.5H5V7.5h5.5'],
  person: ['M12 11.5a3.6 3.6 0 1 0 0-7.2 3.6 3.6 0 0 0 0 7.2z', 'M5 19.5c.6-3.6 3.3-5.5 7-5.5s6.4 1.9 7 5.5'],
  check: ['M5.5 12.5l4.3 4.3 8.7-9.3'],
  close: ['M6.5 6.5l11 11M17.5 6.5l-11 11'],
  turn: ['M19 12a7 7 0 1 1-2.2-5.1', 'M17.5 3.5v4h-4'],
  curve: ['M5 18.5c7 0 7-13 14-13'],
  elbow: ['M5 18.5h7v-13h7'],
  straight: ['M5 18.5l14-13'],
  heads0: ['M4.5 12h15'],
  heads1: ['M4.5 12h15M15 7.5l4.5 4.5-4.5 4.5'],
  heads2: ['M4.5 12h15M15 7.5l4.5 4.5-4.5 4.5M9 7.5 4.5 12 9 16.5'],
  dash: ['M4 12h3.5M10.3 12h3.5M16.5 12H20'],
  soft: ['M5 5h14v14H5z', 'M5 12l7-7M5 19 19 5M12 19l7-7'],
  solid: ['M5 5h14v14H5z', 'M8 8h8v8H8zM10 10h4v4h-4z'],
  none: ['M5 5h14v14H5z'],
}

export function svg(tag, attributes, ...children) {
  const node = document.createElementNS('http://www.w3.org/2000/svg', tag)
  for (const [name, value] of Object.entries(attributes)) if (value != null) node.setAttribute(name, value)
  node.append(...children)
  return node
}

/** A picture out of paths of one's own. */
export const drawn = (paths, size = 19, width = 1.5) =>
  svg(
    'svg',
    { viewBox: '0 0 24 24', width: size, height: size, fill: 'none', stroke: 'currentColor', 'stroke-width': width, 'stroke-linecap': 'round', 'stroke-linejoin': 'round', 'aria-hidden': 'true' },
    ...paths.map((d) => svg('path', { d })),
  )
export const icon = (name, size) => drawn(PATHS[name], size, name === 'more' ? 2.6 : 1.5)

// The pictures on the buttons, as the app's: thin round lines on a grid of 24. Most are those of the infinite canvas.
const PATHS = {
  select: ['M5.5 4.5l13 6.3-5.6 1.9-2.3 5.6z'],
  pen: ['M4.5 19.5l1-4L16 5a1.9 1.9 0 0 1 3 3L8.5 18.5z', 'M14 7l3 3'],
  marker: ['M8.5 13.5l7-8.5 4 3.3-7 8.5-4.3.7z', 'M8.2 17.5l-2.7 2h5'],
  eraser: ['M8.5 18.5l-4-4a1.5 1.5 0 0 1 0-2.1l7.4-7.4a1.5 1.5 0 0 1 2.1 0l4.5 4.5a1.5 1.5 0 0 1 0 2.1l-6.9 6.9z', 'M8.2 8.8l6.6 6.6M11.5 18.5h8'],
  text: ['M5.5 7.5V5.5h13v2M12 5.5v13M9.5 18.5h5'],
  arrow: ['M5.5 18.5l13-13', 'M10 5.5h8.5V14'],
  line: ['M5.5 18.5l13-13'],
  rect: ['M4.5 6h15v12h-15z'],
  oval: ['M12 5.5c4.4 0 8 2.9 8 6.5s-3.6 6.5-8 6.5-8-2.9-8-6.5 3.6-6.5 8-6.5z'],
  undo: ['M8.5 5 4.5 9l4 4', 'M4.5 9h9.5a5 5 0 0 1 0 10h-4'],
  redo: ['M15.5 5l4 4-4 4', 'M19.5 9H10a5 5 0 0 0 0 10h4'],
  trash: ['M5 7h14M10 4h4M7 7l.8 11.2A2 2 0 0 0 9.8 20h4.4a2 2 0 0 0 2-1.8L17 7'],
  check: ['M5.5 12.5l4.3 4.3 8.7-9.3'],
  left: ['M14.5 6l-6 6 6 6'],
  right: ['M9.5 6l6 6-6 6'],
}

export function svg(tag, attributes, ...children) {
  const node = document.createElementNS('http://www.w3.org/2000/svg', tag)
  for (const [name, value] of Object.entries(attributes)) if (value != null) node.setAttribute(name, value)
  node.append(...children)
  return node
}
export const icon = (name, size = 19) =>
  svg(
    'svg',
    { viewBox: '0 0 24 24', width: size, height: size, fill: 'none', stroke: 'currentColor', 'stroke-width': 1.5, 'stroke-linecap': 'round', 'stroke-linejoin': 'round', 'aria-hidden': 'true' },
    ...PATHS[name].map((d) => svg('path', { d })),
  )

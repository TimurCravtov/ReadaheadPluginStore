// The few pictures the plugin draws itself, as the app's: thin round lines on a grid of 24.
const PATHS = {
  mic: ['M12 3.5a3 3 0 0 1 3 3v5a3 3 0 0 1-6 0v-5a3 3 0 0 1 3-3z', 'M5.5 11.5a6.5 6.5 0 0 0 13 0M12 18v2.8'],
  play: ['M8 5.5v13a1 1 0 0 0 1.5.9l10-6.5a1 1 0 0 0 0-1.8l-10-6.5A1 1 0 0 0 8 5.5z'],
  pause: ['M8.5 5.5v13M15.5 5.5v13'],
  download: ['M12 4v11M7.5 10.8 12 15.3l4.5-4.5M5 19.5h14'],
  trash: ['M5 7h14M10 4h4M7 7l.8 11.2A2 2 0 0 0 9.8 20h4.4a2 2 0 0 0 2-1.8L17 7', 'M10 11v5M14 11v5'],
}

const make = (tag, attributes) => {
  const node = document.createElementNS('http://www.w3.org/2000/svg', tag)
  for (const [name, value] of Object.entries(attributes)) node.setAttribute(name, value)
  return node
}

export function icon(name, size = 18) {
  const svg = make('svg', {
    viewBox: '0 0 24 24', width: size, height: size, fill: 'none', stroke: 'currentColor', 'stroke-width': 1.5, 'stroke-linecap': 'round', 'stroke-linejoin': 'round', 'aria-hidden': 'true',
  })
  svg.append(...PATHS[name].map((d) => make('path', { d })))
  return svg
}

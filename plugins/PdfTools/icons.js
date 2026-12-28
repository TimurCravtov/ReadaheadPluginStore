// The pictures on the plugin's buttons, as the app's own: thin round lines on a grid of 24.
const PATHS = {
  book: ['M5 5.5A1.5 1.5 0 0 1 6.5 4H18a1 1 0 0 1 1 1v14a1 1 0 0 1-1 1H6.5A1.5 1.5 0 0 1 5 18.5z', 'M5 17.5A1.5 1.5 0 0 1 6.5 16H19'],
  pdf: ['M6.5 4h7.5l4.5 4.5V19a1.5 1.5 0 0 1-1.5 1.5H6.5A1.5 1.5 0 0 1 5 19V5.5A1.5 1.5 0 0 1 6.5 4z', 'M14 4v4.5h4.5', 'M8.5 13h7M8.5 16h5'],
  grid: ['M5 4.5h4.5V11H5zM14.5 4.5H19V11h-4.5zM5 14.5h4.5v5H5zM14.5 14.5H19v5h-4.5z'],
  page: ['M7 4h10a1 1 0 0 1 1 1v14a1 1 0 0 1-1 1H7a1 1 0 0 1-1-1V5a1 1 0 0 1 1-1z'],
  clock: ['M12 4a8 8 0 1 1 0 16 8 8 0 0 1 0-16z', 'M12 7.5V12l3 2'],
  less: ['M5.5 12h13'],
  plus: ['M12 5.5v13M5.5 12h13'],
  close: ['M6.5 6.5l11 11M17.5 6.5l-11 11'],
  check: ['M5 12.5l4.5 4.5L19 7.5'],
  search: ['M10.5 4.5a6 6 0 1 1 0 12 6 6 0 0 1 0-12z', 'M15 15l5 5'],
  folder: ['M4 7a1.5 1.5 0 0 1 1.5-1.5h4l2 2.5h7A1.5 1.5 0 0 1 20 9.5V17a1.5 1.5 0 0 1-1.5 1.5h-13A1.5 1.5 0 0 1 4 17z'],
  before: ['M14.5 6l-6 6 6 6'],
  after: ['M9.5 6l6 6-6 6'],
  up: ['M6.5 14.5l5.5-5.5 5.5 5.5'],
  down: ['M6.5 9.5l5.5 5.5 5.5-5.5'],
  undo: ['M8.5 5 4.5 9l4 4', 'M4.5 9H14a5.5 5.5 0 0 1 0 11h-3'],
  redo: ['M15.5 5l4 4-4 4', 'M19.5 9H10a5.5 5.5 0 0 0 0 11h3'],
  closer: ['M10.5 4.5a6 6 0 1 1 0 12 6 6 0 0 1 0-12z', 'M15 15l5 5M8 10.5h5M10.5 8v5'],
  further: ['M10.5 4.5a6 6 0 1 1 0 12 6 6 0 0 1 0-12z', 'M15 15l5 5M8 10.5h5'],
  trash: ['M5 7h14M10 4h4M7 7l.8 11.2A2 2 0 0 0 9.8 20h4.4a2 2 0 0 0 2-1.8L17 7', 'M10 11v5M14 11v5'],
  order: ['M8 5v13.5M5 15.5l3 3 3-3', 'M16 19V5.5M13 8.5l3-3 3 3'],
  turn: ['M19.5 12a7.5 7.5 0 1 1-2.4-5.5', 'M19.8 3.6v4h-4'],
  out: ['M7 4h10v7M7 4v16h4', 'M14 17h6'],
  copy: ['M9 8h9.5v12H9z', 'M6 16H5V4h9.5v1'],
  blank: ['M6.5 4h11v16h-11z', 'M12 9.5v5M9.5 12h5'],
  half: ['M6 4h12v16H6z', 'M12 4v16M14.5 8h1.5M14.5 12h1.5'],
  join: ['M5 4.5h8v9H5z', 'M11 10.5h8v9h-8z'],
  split: ['M6 4h12v6H6zM6 14h12v6H6z', 'M3.5 12h17'],
  swap: ['M5 8.5h13M15 5.5l3 3-3 3', 'M19 15.5H6M9 12.5l-3 3 3 3'],
  crop: ['M7 3v12a2 2 0 0 0 2 2h12', 'M3 7h12a2 2 0 0 1 2 2v12'],
  margins: ['M4.5 4.5h15v15h-15z', 'M8 8h8v8H8z'],
  size: ['M5 11V5h6M19 13v6h-6', 'M5 5l14 14'],
  sheets: ['M4.5 5h15v14h-15z', 'M12 5v14M4.5 12h15'],
  booklet: ['M12 6.5C10 5 7.5 4.5 4 4.8v13.4c3.5-.3 6 .2 8 1.8 2-1.6 4.5-2.1 8-1.8V4.8c-3.5-.3-6 .2-8 1.7z', 'M12 6.5V20'],
  long: ['M8 3.5h8v17H8z', 'M10.5 9h3M10.5 14h3'],
  mirror: ['M12 3.5v17', 'M9 7l-5 10h5zM15 7l5 10h-5z'],
  text: ['M5.5 7V5h13v2', 'M12 5v14M9.5 19h5'],
  edit: ['M5 19l1-4L15.8 5.2a1.5 1.5 0 0 1 2.1 0l.9.9a1.5 1.5 0 0 1 0 2.1L9 18z', 'M14 7l3 3'],
  picture: ['M5.5 4.5h13a1.5 1.5 0 0 1 1.5 1.5v12a1.5 1.5 0 0 1-1.5 1.5h-13A1.5 1.5 0 0 1 4 18V6a1.5 1.5 0 0 1 1.5-1.5z', 'M4.5 17l4.5-4.5 3.5 3.5 2.5-2.5 4.5 4.5', 'M15 8.7v.1'],
  ink: ['M4 17c3-9 5-11 6.5-9.5S7 16 9 16.5s4-6 6-5.5-1 5 1 5.5 2.5-1 4-2.5'],
  shapes: ['M4.5 11h8v8h-8z', 'M15 4.5a4.5 4.5 0 1 1 0 9'],
  erase: ['M8.5 19 4 14.5l9-9a1.5 1.5 0 0 1 2.1 0l3.4 3.4a1.5 1.5 0 0 1 0 2.1L10.5 19z', 'M8.5 10l5.5 5.5M10 19h9'],
  stamp: ['M9.5 13c0-3-1.5-3.5-1.5-5.5a4 4 0 0 1 8 0c0 2-1.5 2.5-1.5 5.5', 'M5.5 17v-2A1.5 1.5 0 0 1 7 13.5h10a1.5 1.5 0 0 1 1.5 1.5v2zM5.5 20h13'],
  qr: ['M5 5h5v5H5zM14 5h5v5h-5zM5 14h5v5H5z', 'M14 14h2v2M19 14v5h-5M17.5 17v0'],
  water: ['M12 4c3 4 5 6.5 5 9.5a5 5 0 0 1-10 0C7 10.5 9 8 12 4z'],
  numbers: ['M6.5 4h11v16h-11z', 'M11 14l1.5-1v4M11 17h3'],
  head: ['M6 4h12v16H6z', 'M8.5 7.5h7M8.5 16.5h7'],
  link: ['M10 14a3.5 3.5 0 0 0 5 0l3-3a3.5 3.5 0 0 0-5-5l-1 1', 'M14 10a3.5 3.5 0 0 0-5 0l-3 3a3.5 3.5 0 0 0 5 5l1-1'],
  list: ['M9 6.5h10.5M9 12h10.5M9 17.5h10.5M5 6.5v0M5 12v0M5 17.5v0'],
  marker: ['M9 14l-1.5-1.5 8.3-8.3a1.4 1.4 0 0 1 2 0l2 2a1.4 1.4 0 0 1 0 2L11.5 16.5 10 15', 'M7.5 12.5 6 17l4.5-1.5M4 20.5h16'],
  under: ['M7 4.5v6a5 5 0 0 0 10 0v-6', 'M6 19.5h12'],
  strike: ['M4.5 12h15', 'M16 7.5c-.5-2-2-3-4-3-2.5 0-4 1.3-4 3.3 0 1.7 1.2 2.7 3 3.2M8 16.5c.5 2 2 3 4 3 2.5 0 4-1.3 4-3.3'],
  wave: ['M4 18c1.3-2 2.7-2 4 0s2.7 2 4 0 2.7-2 4 0 2.7 2 4 0', 'M8 13l4-8.5 4 8.5M9.5 10h5'],
  note: ['M5 5h14v10l-4 4H5z', 'M15 19v-4h4M8 9h8M8 12h5'],
  compare: ['M4.5 5h6v14h-6zM13.5 5h6v14h-6z', 'M6.5 9h2M15.5 9h2M15.5 12h2'],
  black: ['M5 8h14v8H5z', 'M8 12h8'],
  sign: ['M4 16c2.5-7 4.5-10.5 6-9.5S8 15 9.5 15.5s3-4 4.5-3.5.5 3 2 3 2-1 3-2', 'M4 20h16'],
  form: ['M5 5h14v5H5zM5 14h4v4H5z', 'M12.5 16H19M8 7.5v0'],
  lock: ['M6.5 11h11v8.5h-11z', 'M8.5 11V8a3.5 3.5 0 0 1 7 0v3M12 14.5v2'],
  scan: ['M4 8V5.5A1.5 1.5 0 0 1 5.5 4H8M16 4h2.5A1.5 1.5 0 0 1 20 5.5V8M20 16v2.5a1.5 1.5 0 0 1-1.5 1.5H16M8 20H5.5A1.5 1.5 0 0 1 4 18.5V16', 'M8 9.5h8M8 12.5h8M8 15.5h5'],
  straight: ['M7 5.5l11.5 2-2 11.5L5 17z', 'M3.5 20.5h17'],
  clean: ['M12 4v3M12 17v3M4 12h3M17 12h3M6.5 6.5l2 2M15.5 15.5l2 2M17.5 6.5l-2 2M8.5 15.5l-2 2'],
  moon: ['M19 14.5A7.5 7.5 0 0 1 9.5 5a7.5 7.5 0 1 0 9.5 9.5z'],
  tint: ['M12 4a8 8 0 1 0 0 16c1.5 0 2-1 1.5-2.2-.6-1.4.2-2.8 2-2.8H18a2 2 0 0 0 2-2.2C19.6 7.5 16 4 12 4z', 'M8 11v0M11 7.8v0M15.5 9v0'],
  table: ['M4.5 5.5h15v13h-15z', 'M4.5 10h15M4.5 14.2h15M10 5.5v13'],
  lines: ['M6 4h12v16H6z', 'M8.5 9h7M8.5 12h7M8.5 15h7'],
  small: ['M9.5 4.5v5h-5M14.5 4.5v5h5M9.5 19.5v-5h-5M14.5 19.5v-5h5'],
  info: ['M12 4a8 8 0 1 1 0 16 8 8 0 0 1 0-16z', 'M12 11v5M12 8v0'],
  clip: ['M18.5 11.5l-6.8 6.8a4 4 0 0 1-5.7-5.7l7.5-7.5a2.7 2.7 0 0 1 3.8 3.8L10 16.2a1.3 1.3 0 0 1-1.9-1.9l6.2-6.2'],
  fix: ['M14.5 6.5a4 4 0 0 1 5-1l-2.7 2.7 1.5 1.5L21 7a4 4 0 0 1-5.3 5L8 19.5a2 2 0 0 1-2.9-2.9L12.7 9a4 4 0 0 1 1.8-2.5z'],
}

/** What each tool has for a picture. */
const OF = {
  order: 'order', rotate: 'turn', remove: 'trash', extract: 'out', duplicate: 'copy', blank: 'blank', blankBetween: 'blank', removeBlank: 'erase', reverse: 'order', oddEven: 'half',
  merge: 'join', insertFrom: 'join', replace: 'swap', interleave: 'swap', split: 'split', splitAt: 'split', splitChapters: 'split', splitSize: 'split', splitBlank: 'split',
  crop: 'crop', trim: 'crop', uncrop: 'crop', margins: 'margins', resize: 'size', scale: 'size', sheets: 'sheets', booklet: 'booklet', halves: 'half', poster: 'grid', upright: 'turn', oneLong: 'long', mirror: 'mirror',
  text: 'text', editText: 'edit', replaceWords: 'swap', picture: 'picture', draw: 'ink', shapes: 'shapes', cover: 'erase', stamp: 'stamp', qr: 'qr', watermark: 'water', watermarkPicture: 'water', numbers: 'numbers', headFoot: 'head', bates: 'numbers', background: 'tint', letterhead: 'copy', frame: 'margins', link: 'link', autoLinks: 'link', contentsPage: 'list',
  highlight: 'marker', underline: 'under', strike: 'strike', squiggle: 'wave', markWords: 'marker', note: 'note', marksList: 'list', compare: 'compare', bakeMarks: 'check', removeMarks: 'erase', redact: 'black', redactWords: 'black',
  sign: 'sign', initials: 'sign', fill: 'form', addFields: 'form', flattenForm: 'check', formData: 'table', clearForm: 'erase', removeForm: 'trash',
  ocr: 'scan', ocrText: 'scan', straighten: 'straight', whiten: 'clean', grey: 'tint', invert: 'moon', tint: 'tint', asPictures: 'picture',
  fromPictures: 'picture', fromText: 'text', fromTable: 'table', paper: 'lines', toText: 'text', toMarkdown: 'head', tables: 'table', toPictures: 'picture', pullPictures: 'picture', linksList: 'link',
  compress: 'small', protect: 'lock', unlock: 'lock', about: 'info', clean: 'clean', contentsFind: 'list', contentsEdit: 'list', contentsRemove: 'trash', labels: 'numbers', opening: 'book', attach: 'clip', report: 'info', repair: 'fix',
}
export const iconOf = (tool, size) => icon(OF[tool] ?? 'pdf', size)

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

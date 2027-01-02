// Ink on paper: lines where the app has shades, and black where it has a color. Nothing moves, fades, blurs or casts a shadow,
// as each of those leaves traces on an e-ink screen. --bg, --fg and --muted are the app's own, set from papers.js.
// The app's own rules are more exact than a theme can be, hence the !important. What is not named here keeps the app's shape.
import { PAPERS } from './papers.js'

/** What api.setTheme takes. */
export function themeFor({ paper, gray, thick }) {
  const { light, dark } = PAPERS[paper] ?? PAPERS.white
  return { light, dark, css: `${STILL}${BARS}${BOXES}${CONTROLS}${LIBRARY}${gray ? GRAY : ''}${thick ? THICK : ''}` }
}

/** White on black. */
const INVERTED = 'color: var(--bg) !important; background: var(--fg) !important;'
/** In parts: with `border` whole, a browser forgets the rest of it when one part is given again. */
const line = (width = '1px', color = 'var(--fg)') =>
  `border-width: ${width} !important; border-style: solid !important; border-color: ${color} !important; box-shadow: none !important;`
const all = (list, state = '') => list.map((b) => b + state).join(', ')

const STILL = `
:root { --danger: var(--fg) !important; }
*, *::before, *::after { animation: none !important; transition: none !important; scroll-behavior: auto !important; text-shadow: none !important; backdrop-filter: none !important; }
body { background: var(--bg) !important; }
::selection { ${INVERTED} }
`

// ---- The top of the window, the tabs, and the bar under a book
const BARS = `
.shell, .shell.overlay { background: var(--bg) !important; box-shadow: none !important; }
.shell .divider, .shell.overlay.reveal { border-bottom: 1px solid var(--fg) !important; }
.shell .ghost, .shell .add-outline, .shell .controls button { border-radius: 4px !important; }
.shell .ghost, .shell .add-outline { color: var(--fg) !important; }
.shell .ghost.on, .shell .ghost.open { ${INVERTED} }
.tabs > .strip > .tab { border-radius: 4px !important; color: var(--fg) !important; background: var(--bg) !important; ${line('1px', 'var(--muted)')} }
.tabs > .strip > .tab.active, .ghost-tab { ${INVERTED} ${line()} }
.ghost-tab { border-radius: 4px !important; }

.controls[role='toolbar'] { background: var(--bg) !important; border-top: 1px solid var(--fg) !important; box-shadow: none !important; }
.controls[role='toolbar'] .book-title, .controls[role='toolbar'] .book-author, .controls[role='toolbar'] .num, .controls[role='toolbar'] .hist button, .controls[role='toolbar'] .aa { color: var(--fg) !important; }
.controls[role='toolbar'] .hist button, .controls[role='toolbar'] .aa { border-radius: 4px !important; }
.controls[role='toolbar'] .aa.active { ${INVERTED} }
.controls[role='toolbar'] .track { background: var(--muted) !important; height: 2px !important; }
.controls[role='toolbar'] .fill { background: var(--fg) !important; height: 6px !important; margin-top: -2px !important; border-radius: 0 !important; }
.controls[role='toolbar'] .thumb { background: var(--fg) !important; box-shadow: 0 0 0 2px var(--bg) !important; }
.controls[role='toolbar'].slim .nums { background: var(--bg) !important; border-radius: 4px !important; ${line()} }

.toolbar[role='toolbar'], .aloud .pill, .bar[role='toolbar'], .toast[role='status'], .notice[role='status'] { color: var(--fg) !important; background: var(--bg) !important; ${line('2px')} }
.toast[role='status'], .notice[role='status'] { border-radius: 6px !important; }
.aloud > *::before { box-shadow: none !important; }
.toolbar[role='toolbar'] .color { box-shadow: inset 0 0 0 1px var(--fg) !important; }
.toolbar[role='toolbar'] .color.current { box-shadow: 0 0 0 2px var(--bg), 0 0 0 4px var(--fg) !important; }
`

// ---- Dialogs, menus and side panels. What is behind one stays as it is, so that only the box itself has to be drawn.
const BOXES = `
.backdrop, .scrim { background: transparent !important; }
.dialog[role='dialog'], .card[role='dialog'], .palette[role='dialog'], .dialog[role='alertdialog'], .sheet[role='dialog'] { background: var(--bg) !important; border-radius: 6px !important; ${line('2px')} outline: 8px solid var(--bg) !important; }
.dialog[role='dialog'] > header { border-bottom: 1px solid var(--fg) !important; }
.dialog[role='dialog'] > header + .body { padding-top: 0.9rem !important; }
html.mobile .dialog[role='dialog']:not(.compact) { border-width: 0 !important; border-radius: 0 !important; }
html.mobile .dialog[role='dialog'].compact, .sheet[role='dialog'] { border-radius: 6px 6px 0 0 !important; }
.sheet .handle { background: var(--fg) !important; }

.popover[role='menu'], .select .list[role='listbox'], .search > .list { background: var(--bg) !important; border-radius: 6px !important; ${line('2px')} }
.popover[role='menu'] button, .select .list[role='listbox'] button, .palette .list button { border-radius: 3px !important; }
.popover[role='menu'] hr { border-top: 1px solid var(--fg) !important; }
.palette .list button.at, .select .list[role='listbox'] button[aria-selected='true'] { ${INVERTED} }
.palette .list button.at *, .select .list[role='listbox'] button[aria-selected='true'] * { color: inherit !important; }
.search > .list mark { ${INVERTED} border-radius: 0 !important; }
aside.panel, aside[aria-label]:not(.panel), .note[role='region'] { background: var(--bg) !important; border-color: var(--fg) !important; box-shadow: none !important; }
.panel:not(.page, aside) { background: var(--bg) !important; border-radius: 6px !important; ${line('2px')} }
`

// ---- Buttons are outlined, what is chosen or matters most is black
const PLAIN = ['.dialog .cancel', '.dialog .buttons button', '.panel .card .small', '.panel .add button:not(.link)', '.panel .fs', '.panel .align', '.panel .font', '.panel .layout', '.panel .palette', '.panel .line button', ".tags[role='group'] button", '.chip .act', '.select .value', '.book .actions .more', '.rh-stats-button', '.panel .actions button:not(.primary)']
const MAIN = ['.dialog .action', '.dialog .buttons .confirm', '.book .actions .read', '.panel .get', '.fn-pill', '.panel .primary', '.cta', '.run-btn', '.dialog .go', '.naming .ok', '.aloud .pill button.main']
const CHOSEN = [".home button.on[aria-pressed='true']", '.panel .line button.on', ".panel .line button[aria-pressed='true']", '.panel .font.active', '.panel .align.active', '.panel .layout.active', '.panel .palette.active', ".tags[role='group'] button.on", '.panel .tabs button.active']
/** Where the app writes white on its accent color, which is white itself on black paper. */
const ON_ACCENT = ['.card .pin', '.picked .tick', '.tick.on', '.drag-ghost > .count', '.area b', '.shell .add-outline:hover']
const CONTROLS = `
${all(PLAIN)} { color: var(--fg) !important; background: var(--bg) !important; border-radius: 4px !important; ${line()} filter: none !important; }
${all(MAIN)} { ${INVERTED} border-radius: 4px !important; ${line()} filter: none !important; }
.aloud .pill button.main { border-radius: 50% !important; }
${all(CHOSEN)} { ${INVERTED} }
${all([...MAIN, ...CHOSEN], ' *')} { color: inherit !important; }
.book .actions .read svg { fill: currentColor !important; }
:is(.card, .tile, .folder):not(.picked) .tick { background: var(--bg) !important; border-color: var(--fg) !important; box-shadow: none !important; }
${all(ON_ACCENT)} { color: var(--bg) !important; }
@media (hover: hover) {
  ${all([...PLAIN, '.shell .ghost', '.shell .controls button', ".popover[role='menu'] button", ".select .list[role='listbox'] button", '.icon-btn'], ':hover:not(:disabled)')} { color: var(--fg) !important; background: var(--bg) !important; outline: 2px solid var(--fg) !important; outline-offset: -2px; }
  ${all([...CHOSEN, '.shell .ghost.on', '.shell .ghost.open', '.palette .list button.at', ".select .list[role='listbox'] button[aria-selected='true']"], ':hover:not(:disabled)')} { ${INVERTED} }
}
button:focus-visible { outline: 2px solid var(--fg) !important; outline-offset: 2px !important; }
.link, .panel .link { color: var(--fg) !important; text-decoration: underline !important; text-underline-offset: 2px; }

label.search, .dialog .filled, .css .code-box, .panel .address { background: var(--bg) !important; border-radius: 4px !important; ${line()} }
label.search:focus-within, .dialog .filled:focus, .dialog .filled:focus-within, .panel .address:focus { outline: 1px solid var(--fg) !important; }
::placeholder { color: var(--muted) !important; opacity: 1 !important; }

input[type='checkbox'][role='switch'] { background: var(--bg) !important; box-shadow: inset 0 0 0 1.5px var(--fg) !important; }
input[type='checkbox'][role='switch']::before { background: var(--fg) !important; box-shadow: none !important; }
input[type='checkbox'][role='switch']:checked { background: var(--fg) !important; }
input[type='checkbox'][role='switch']:checked::before { background: var(--bg) !important; }
input[type='range'] { accent-color: var(--fg); }
.rail::before { background: var(--muted) !important; height: 2px !important; margin-top: -1px !important; }
.rail i { background: var(--fg) !important; }
html.mobile input[type='range']::-webkit-slider-thumb { box-shadow: none !important; }

.panel .tabs { border-bottom: 1px solid var(--fg) !important; }
.panel .tabs button { border-radius: 4px !important; color: var(--fg) !important; }
.panel .tabs button .ic { background: none !important; color: inherit !important; }
.panel .tabs button.active { color: var(--bg) !important; }
.panel .body section, .rh-stats-card, .panel .body .card, .panel .body li:has(.get, .here) { background: var(--bg) !important; border-radius: 6px !important; ${line()} }
.panel .body section section, .panel .body .card, .panel .body li:has(.get, .here) { border-color: var(--muted) !important; }
.rh-stats-card { --rh-stats-hue: var(--fg) !important; --rh-stats-level-0: var(--bg) !important; }
.rh-stats-cell { box-shadow: inset 0 0 0 1px color-mix(in srgb, var(--muted) 60%, var(--bg)) !important; }

html:not(.mobile) ::-webkit-scrollbar { width: 10px; height: 10px; }
html:not(.mobile) ::-webkit-scrollbar-track, html:not(.mobile) ::-webkit-scrollbar-corner { background: var(--bg); }
html:not(.mobile) ::-webkit-scrollbar-thumb { background: var(--fg); border: 3px solid var(--bg); border-radius: 0; }
`

// ---- The library. Progress is a black bar in an outline.
const LIBRARY = `
.chip, .folders .folder { background: var(--bg) !important; border-radius: 6px !important; ${line()} }
.chip, .chip * { --hue: var(--fg) !important; }
.chip .cover.icon { background: none !important; border-radius: 4px !important; ${line()} }
.chip .track, .book .progress { box-sizing: border-box !important; height: 8px !important; background: var(--bg) !important; border-radius: 0 !important; ${line()} }
.chip .done, .book .progress div, .card .line div, .card .cover .bar div { background: var(--fg) !important; border-radius: 0 !important; }
.card .line { height: 4px !important; background: none !important; border-radius: 0 !important; border-bottom: 1px solid var(--fg) !important; }
.card .cover .bar { height: 6px !important; background: var(--bg) !important; border-top: 1px solid var(--fg) !important; }
.chip .bars i, .chip .weeks i, .rh-stats-cell, .rh-stats-bar { border-radius: 0 !important; }
.card .cover, .tile .box, .book .cover, .chip .cover:not(.icon) { border-radius: 3px !important; box-shadow: 0 0 0 1px var(--fg) !important; }
@media (hover: hover) { .card .cover:hover, .tile .box:hover { transform: none !important; box-shadow: 0 0 0 3px var(--fg) !important; } }
.card .badge, .book .expand { ${INVERTED} }
.card .format, .placeholder small { opacity: 1 !important; }
.card .status.done, .card .status.new { color: var(--fg) !important; font-weight: 700; }
.card .tags span, .book .chips li { color: var(--fg) !important; background: var(--bg) !important; border-radius: 3px !important; ${line('1px', 'var(--muted)')} }
.add-tile .plate { border-color: var(--fg) !important; }
`

const GRAY = `
:is(.card, .tile, .book, .chip) img, .cover img { filter: grayscale(1) contrast(1.1) !important; }
.card .placeholder, .book .placeholder { color: var(--fg) !important; background: var(--bg) !important; }
`

const THICK = `
body { -webkit-text-stroke: 0.3px currentColor; }
`

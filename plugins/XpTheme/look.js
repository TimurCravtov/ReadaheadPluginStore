// Where the colors go. The app's own rules are more exact than a theme can be, hence the !important. What is not named here
// keeps the app's shape, in the scheme's colors.
import { SCHEMES } from './schemes.js'

const varsOf = ({ app, ...colors }) =>
  Object.entries({ ...colors, 'app-fg': app.fg, 'app-muted': app.muted, 'app-accent': app.accent })
    .map(([name, value]) => `--xp-${name}: ${value};`)
    .join(' ')

/** What api.setTheme takes. */
export function themeFor({ scheme, hills, font }) {
  const { light, dark } = SCHEMES[scheme] ?? SCHEMES.blue
  return {
    light: light.app,
    dark: dark.app,
    css: `html[data-mode='light'] { ${varsOf(light)} }
html[data-mode='dark'] { ${varsOf(dark)} }
${font ? FONT : ''}${WINDOW}${BARS}${BOXES}${CONTROLS}${LIBRARY}${hills ? HILLS : ''}`,
  }
}

const FONT = `
:root { font-family: Tahoma, Verdana, 'DejaVu Sans', Geneva, system-ui, sans-serif !important; }
`

// ---- The title bar, and the tabs in it as the buttons of a taskbar
const WINDOW = `
.shell, .shell.overlay { background: var(--xp-title) !important; color: var(--xp-bar-ink) !important; }
.shell.overlay.reveal { box-shadow: 0 3px 10px var(--xp-shade) !important; }
.shell .divider { border-bottom: none !important; }
.shell .title, .shell .app, .shell .bar-back, .shell .bar-title, .shell .brand, .shell .brand span { color: var(--xp-bar-ink) !important; }
.shell .title, .shell .app { font-weight: 700; }
html:root .shell .title, html:root .shell .app, html:root .shell .bar-title { text-shadow: 1px 1px 1px color-mix(in srgb, var(--xp-frame) 70%, transparent); }

.shell .ghost, .shell .split-button button { color: var(--xp-bar-ink) !important; border-radius: 3px !important; }
.shell .ghost:hover:not(:disabled) { background: rgb(255 255 255 / 0.22) !important; box-shadow: inset 0 0 0 1px rgb(255 255 255 / 0.35); }
.shell .ghost.on, .shell .ghost.open, .shell .ghost:active:not(:disabled) { background: rgb(0 0 0 / 0.22) !important; box-shadow: inset 1px 1px 2px rgb(0 0 0 / 0.4), inset 0 0 0 1px rgb(255 255 255 / 0.18); }
.shell .actions button:not(.add-outline) { color: var(--xp-bar-ink) !important; }
.shell .bar-count { color: inherit !important; opacity: 0.8; }
.shell .add-outline {
  color: #fff !important; border: 1px solid #fff !important; border-radius: 4px !important; background: var(--xp-start) !important;
}
.shell .add-outline:hover { filter: brightness(1.12); }

.shell .controls { align-items: center; gap: 3px !important; padding: 0 6px !important; }
.shell .controls button {
  width: 27px !important; height: 27px !important; color: #fff !important; border: 1px solid #fff !important; border-radius: 4px !important;
  background: radial-gradient(circle at 90% 90%, #0054e9 0%, #2263d5 55%, #4479e4 70%, #a3bbec 90%, #ffffff 100%) !important;
}
.shell .controls .close { background: radial-gradient(circle at 90% 90%, #cc4600 0%, #dc6527 55%, #cd7546 70%, #ffccb2 90%, #ffffff 100%) !important; }
.shell .controls button:hover { filter: brightness(1.14); }
.shell .controls button:active { filter: brightness(0.82); }

.tabs > .strip > .tab {
  color: var(--xp-bar-ink) !important; border-radius: 3px !important; background: var(--xp-tab) !important;
  box-shadow: inset 0 0 0 1px rgb(0 0 0 / 0.16), inset 1px 1px 0 rgb(255 255 255 / 0.25);
}
.tabs > .strip > .tab:hover { filter: brightness(1.1); }
.tabs > .strip > .tab.active, .tabs > .strip > .tab.shown { background: var(--xp-tab-on) !important; box-shadow: inset 1px 1px 3px rgb(0 0 0 / 0.55); }
.tabs > .strip > .tab .shut { border-radius: 3px !important; }
.ghost-tab { color: var(--xp-bar-ink) !important; border-radius: 3px !important; background: var(--xp-tab) !important; }
`

// ---- Under a book: the taskbar, with a start button and a tray
const BARS = `
.controls[role='toolbar'] {
  color: var(--xp-bar-ink) !important; background: var(--xp-bar) !important; border-top: none !important; backdrop-filter: none !important;
  box-shadow: 0 -2px 8px var(--xp-shade) !important;
}
.controls[role='toolbar'] .book-title, .controls[role='toolbar'] .book-author, .controls[role='toolbar'] .num, .controls[role='toolbar'] .hist button { color: var(--xp-bar-ink) !important; }
.controls[role='toolbar'] .hist button { border-radius: 3px !important; }
.controls[role='toolbar'] .hist button:hover:not(:disabled) { background: rgb(255 255 255 / 0.2) !important; }
html:not(.mobile) .controls[role='toolbar']:not(.narrow) .nums {
  display: flex !important; align-items: center; gap: 0.6rem; align-self: stretch; height: 30px; padding: 0 0.7rem; background: var(--xp-tray);
  box-shadow: inset 1px 1px 1px rgb(0 0 0 / 0.3);
}
.controls[role='toolbar'] .track { background: rgb(255 255 255 / 0.4) !important; }
.controls[role='toolbar'] .fill { background: var(--xp-block) !important; }
.controls[role='toolbar'] .thumb { background: var(--xp-button) !important; border: 1px solid var(--xp-button-edge) !important; border-radius: 3px !important; }
.controls[role='toolbar'] .aa {
  color: #fff !important; border-radius: 4px 9px 9px 4px !important; background: var(--xp-start) !important;
  box-shadow: inset 0 -2px 3px rgb(0 0 0 / 0.3), inset 0 1px 1px rgb(255 255 255 / 0.35), 1px 1px 3px rgb(0 0 0 / 0.4) !important;
}
.controls[role='toolbar'] .aa:hover { filter: brightness(1.12); }
.controls[role='toolbar'] .aa.active { filter: brightness(0.82); }

.toolbar[role='toolbar'], .aloud .pill, .bar[role='toolbar'] {
  color: var(--xp-ink) !important; background: var(--xp-face) !important; border: 1px solid var(--xp-line) !important; border-radius: 4px !important;
  box-shadow: inset 1px 1px 0 rgb(255 255 255 / 0.35), 3px 3px 6px var(--xp-shade) !important;
}
.aloud > *::before { display: none !important; }
.toast[role='status'], .notice[role='status'] {
  color: #000 !important; background: #ffffe1 !important; border-radius: 7px !important;
  box-shadow: 0 0 0 1px #000, 3px 3px 5px var(--xp-shade) !important;
}
.toast[role='status'] .tick, .toast[role='status'] button { color: #00309c !important; }
`

// ---- Windows, menus and side panels
const BOXES = `
.backdrop, .scrim { background: rgb(0 0 0 / 0.3) !important; }
.dialog[role='dialog'], .card[role='dialog'], .palette[role='dialog'], .dialog[role='alertdialog'] {
  color: var(--fg) !important; background: var(--xp-face) !important; border: 3px solid var(--xp-frame) !important; border-radius: 8px 8px 0 0 !important;
  box-shadow: 4px 4px 14px var(--xp-shade) !important;
}
.dialog[role='dialog'] > header, .card[role='dialog'] > header {
  min-height: 34px !important; padding: 0.25rem 0.35rem 0.25rem 0.7rem !important; color: var(--xp-bar-ink) !important; background: var(--xp-title) !important;
}
.dialog[role='dialog'] > header h2, .dialog[role='dialog'] > header .icon, .dialog[role='dialog'] > header .tool, .card[role='dialog'] > header > * { color: var(--xp-bar-ink) !important; }
.dialog[role='dialog'] > header h2 { font-size: 0.95rem !important; font-weight: 700 !important; }
.dialog[role='dialog'] > header .icon:last-child, .card[role='dialog'] > header .ghost.nav:last-child {
  width: 25px !important; height: 25px !important; color: #fff !important; border: 1px solid #fff !important; border-radius: 4px !important;
  background: radial-gradient(circle at 90% 90%, #cc4600 0%, #dc6527 55%, #cd7546 70%, #ffccb2 90%, #ffffff 100%) !important;
}
.dialog[role='dialog'] > header .icon:last-child:hover { filter: brightness(1.14); }
.dialog[role='dialog'] > .body { padding-top: 0.9rem !important; }
.dialog[role='alertdialog'] { padding-top: 0 !important; overflow: hidden; }
.dialog[role='alertdialog'] h2 {
  margin: 0 -1.3rem 0.9rem !important; padding: 0.45rem 0.8rem !important; font-size: 0.95rem !important; font-weight: 700 !important; color: var(--xp-bar-ink) !important; background: var(--xp-title);
}
.dialog[role='alertdialog'] p { color: var(--fg) !important; }
html.mobile .dialog[role='dialog']:not(.compact) { border: none !important; border-radius: 0 !important; }
html.mobile .dialog[role='dialog'] > header { min-height: 52px !important; }
html.mobile .dialog[role='dialog'] > header .icon:last-child { width: 34px !important; height: 34px !important; }

.popover[role='menu'], .select .list[role='listbox'], .search > .list {
  background: var(--xp-well) !important; border: 1px solid var(--xp-line) !important; border-radius: 0 !important; padding: 2px !important;
  box-shadow: 3px 3px 4px var(--xp-shade) !important;
}
.popover[role='menu'] button, .select .list[role='listbox'] button, .palette .list button { border-radius: 0 !important; }
@media (hover: hover) {
  .popover[role='menu'] button:not(.align, .tile):hover, .select .list[role='listbox'] button:hover, .palette .list button.at {
    color: #fff !important; background: var(--xp-pick) !important;
  }
  .popover[role='menu'] button:not(.align, .tile):hover *, .palette .list button.at * { color: #fff !important; }
}

aside.panel, aside[aria-label]:not(.panel), .note[role='region'] { background: var(--xp-well) !important; border-color: var(--xp-line) !important; }
.panel:not(.page, aside) { background: var(--xp-face) !important; border: 2px solid var(--xp-frame) !important; border-radius: 6px 6px 0 0 !important; box-shadow: 3px 3px 12px var(--xp-shade) !important; }
`

// ---- Buttons, fields, ticks, tabs and sliders
const BUTTONS = `.dialog .cancel, .dialog .action, .dialog .buttons button, .panel .fs, .panel .align, .panel .font, .panel .layout, .panel .palette, .rh-stats-button, .fn-pill, .tags[role='group'] button, .chip .act, .select .value, .panel .card .small, .panel .get, .panel .line button, .panel .add button:not(.link), .book .actions button`
const states = (state) => BUTTONS.split(', ').map((b) => b + state).join(', ')
const CONTROLS = `
${BUTTONS} {
  color: var(--xp-ink) !important; background: var(--xp-button) !important; border: 1px solid var(--xp-button-edge) !important; border-radius: 3px !important; box-shadow: none !important;
}
${states(':hover:not(:disabled)')} { filter: none !important; box-shadow: var(--xp-warm) !important; }
${states(':active:not(:disabled)')} { background: var(--xp-pressed) !important; box-shadow: none !important; }
.dialog .action, .dialog .buttons .confirm { font-weight: 700 !important; box-shadow: inset 0 0 0 1px #98b8ea, inset 0 0 0 2px #cee7ff !important; }
html[data-mode='dark'] .dialog .action, html[data-mode='dark'] .dialog .buttons .confirm { box-shadow: inset 0 0 0 1px #5d86c8 !important; }
.dialog .buttons .danger { color: var(--danger) !important; }
.panel .line button.on, .panel .line button[aria-pressed='true'], .panel .font.active, .panel .align.active, .panel .layout.active, .panel .palette.active, .tags[role='group'] button.on {
  color: #fff !important; background: var(--xp-pick) !important; box-shadow: inset 1px 1px 2px rgb(0 0 0 / 0.35) !important;
}
.select .value { padding-inline: 0.7rem !important; }
button:focus-visible { outline: 1px dotted currentColor !important; outline-offset: -4px !important; }

label.search, .dialog .filled, .css .code-box, .panel .address {
  color: var(--fg) !important; background: var(--xp-well) !important; border: 1px solid var(--xp-field) !important; border-radius: 0 !important; box-shadow: none !important;
}
label.search:focus-within, .dialog .filled:focus, .dialog .filled:focus-within, .panel .address:focus { border-color: var(--xp-orange) !important; }

input[type='checkbox'][role='switch'] {
  --w: 17px !important; --h: 17px !important; border: 1px solid var(--xp-button-edge) !important; border-radius: 0 !important;
  background: linear-gradient(135deg, color-mix(in srgb, var(--xp-ink) 14%, var(--xp-well)), var(--xp-well)) !important;
}
input[type='checkbox'][role='switch']:hover { box-shadow: var(--xp-warm); }
input[type='checkbox'][role='switch']::before { content: '✔' !important; inset: 0 !important; width: auto !important; height: auto !important; font: 700 15px/15px system-ui, sans-serif; text-align: center; color: var(--xp-tick); background: none !important; box-shadow: none !important; transform: none !important; opacity: 0; }
input[type='checkbox'][role='switch']:checked::before { opacity: 1; }
html.mobile input[type='checkbox'][role='switch'] { --w: 26px !important; --h: 26px !important; }
html.mobile input[type='checkbox'][role='switch']::before { font-size: 22px; line-height: 24px; }

.panel .tabs { background: var(--xp-face) !important; border-bottom: 1px solid var(--xp-line) !important; gap: 2px !important; padding-bottom: 0 !important; }
.panel .tabs button {
  color: var(--xp-ink) !important; border: 1px solid var(--xp-line) !important; border-bottom: none !important; border-radius: 3px 3px 0 0 !important; background: var(--xp-button) !important;
}
.panel .tabs button .ic { background: none !important; color: inherit !important; }
.panel .tabs button:hover, .panel .tabs button.active { box-shadow: inset 0 3px 0 var(--xp-orange) !important; }
.panel .tabs button.active { background: var(--xp-well) !important; }
.panel .body section, .rh-stats-card {
  background: var(--xp-pane) !important; border: 1px solid var(--xp-pane-edge) !important; border-radius: 4px !important; box-shadow: none !important;
}
.panel .body section h3, .rh-stats-heading { color: var(--xp-head) !important; font-weight: 700 !important; }
.panel .body .card, .panel .body li:has(.get, .here) { background: var(--xp-well) !important; border: 1px solid var(--xp-pane-edge) !important; border-radius: 3px !important; }
.panel .swatch { border-radius: 2px !important; }

input[type='range'] { accent-color: var(--xp-tick); }
html.mobile input[type='range']::-webkit-slider-runnable-track { height: 4px !important; border-radius: 2px !important; background: var(--xp-well) !important; box-shadow: inset 0 0 0 1px var(--xp-line) !important; }
html.mobile input[type='range']::-webkit-slider-thumb { width: 18px !important; margin-top: -11px !important; border: 1px solid var(--xp-line) !important; border-radius: 3px 3px 9px 9px !important; background: linear-gradient(180deg, var(--xp-tick) 4px, transparent 4px), var(--xp-button) !important; }

html:not(.mobile) ::-webkit-scrollbar { width: 16px; height: 16px; }
html:not(.mobile) ::-webkit-scrollbar-track, html:not(.mobile) ::-webkit-scrollbar-corner { background: color-mix(in srgb, var(--xp-face) 45%, var(--xp-well)); }
html:not(.mobile) ::-webkit-scrollbar-thumb { background: var(--xp-thumb); border: 1px solid var(--xp-well); border-radius: 3px; box-shadow: inset 0 0 0 1px var(--xp-thumb-edge); }
html:not(.mobile) ::-webkit-scrollbar-thumb:hover { filter: brightness(1.06); background: var(--xp-thumb-edge); }
`

// ---- The library: widgets as the blue boxes at the side of a folder, progress in green blocks
const LIBRARY = `
.chip, .folders .folder { background: var(--xp-pane) !important; border: 1px solid var(--xp-pane-edge) !important; border-radius: 5px 5px 0 0 !important; }
.chip .eyebrow { color: var(--xp-head) !important; font-weight: 700; }
.chip .cover.icon, .chip .act { border-radius: 3px !important; }
.chip .track, .card .line, .card .cover .bar {
  height: 10px !important; padding: 2px; border: 1px solid var(--xp-line); border-radius: 3px !important; background: var(--xp-well) !important; box-sizing: border-box;
}
.card .cover .bar { border-width: 1px 0 0; border-radius: 0 !important; }
.chip .done, .card .line div, .card .cover .bar div { border-radius: 0 !important; background: repeating-linear-gradient(90deg, var(--xp-block) 0 6px, transparent 6px 8px) !important; }
.card .cover, .tile .box, .chip .cover:not(.icon) { border-radius: 2px !important; box-shadow: 0 0 0 1px var(--xp-line), 2px 2px 4px var(--xp-shade) !important; }
@media (hover: hover) {
  .card .cover:hover, .tile .box:hover { transform: none !important; box-shadow: 0 0 0 2px var(--xp-pick), 2px 2px 4px var(--xp-shade) !important; }
  .card .title:hover, .tile .name:hover { color: #fff !important; background: var(--xp-pick) !important; }
}
.card .title, .tile .name { border-radius: 0 !important; }
.card.list, .tiles.list .tile { border-radius: 0 !important; }
.add-tile .plate { border-radius: 3px !important; }
`

// ---- A hill under the sky, behind the books only: the other pages have much to read. Drawn here, of gradients. What is
// written straight on it is white with a shadow, as the names of icons were; what has a ground of its own keeps its colors.
const ON_HILL = '.home:has(article[data-book], .chip):not(:has(.rh-stats-card, .panel.page, section.book))'
const GROUNDS = ['.chip', '.search', '.popover', '.dialog', '.toast', '.select .value', '.select .list', ".bar[role='toolbar']", '.folders .folder']
const HILLS = `
${ON_HILL} {
  --fg: #fff; --muted: #fff; --accent: #fff; color: #fff; text-shadow: 1px 1px 2px rgb(0 0 0 / 0.95), 0 0 4px rgb(0 0 0 / 0.45);
  background:
    radial-gradient(70% 34% at 22% 104%, var(--xp-near) 0 40%, var(--xp-near-2) 99%, transparent 100%),
    radial-gradient(95% 30% at 88% 106%, var(--xp-far) 0 60%, var(--xp-near-2) 99%, transparent 100%),
    radial-gradient(16% 5% at 22% 20%, var(--xp-cloud), transparent 100%),
    radial-gradient(11% 4% at 30% 23%, var(--xp-cloud), transparent 100%),
    radial-gradient(20% 5% at 74% 32%, var(--xp-cloud), transparent 100%),
    radial-gradient(12% 4% at 64% 29%, var(--xp-cloud), transparent 100%),
    var(--xp-sky) !important;
}
${ON_HILL} :is(${GROUNDS.join(', ')}) { --fg: var(--xp-app-fg); --muted: var(--xp-app-muted); --accent: var(--xp-app-accent); color: var(--fg); text-shadow: none; }
${ON_HILL} .card .row > svg, ${ON_HILL} .card .icon-btn svg, ${ON_HILL} .view > svg, ${ON_HILL} .add-tile svg { filter: drop-shadow(1px 1px 1px rgb(0 0 0 / 0.7)); }
${ON_HILL} .status { color: #fff !important; }
${ON_HILL} .card .cover, ${ON_HILL} .tile .box { text-shadow: none; }
`

// Where the colors go. Everything is in one color and one kind of letter: what matters is turned inside out, as terminals do.
// The app's own rules are more exact than a theme can be, hence the !important. What is not named here keeps the app's shape.
import { SCHEMES } from './schemes.js'

const varsOf = ({ app, raised, line, bar }) => `--t-bg: ${app.bg}; --t-fg: ${app.fg}; --t-hot: ${app.accent}; --t-raised: ${raised}; --t-line: ${line}; --t-bar: ${bar};`

/** What api.setTheme takes. */
export function themeFor({ scheme, covers, glow, lines }) {
  const { light, dark, tint } = SCHEMES[scheme] ?? SCHEMES.green
  return {
    light: light.app,
    dark: dark.app,
    css: `html[data-mode='light'] { ${varsOf(light)} }
html[data-mode='dark'] { ${varsOf(dark)} }
${LETTERS}${SCREEN}${BARS}${BOXES}${CONTROLS}${LIBRARY}${covers ? coversIn(tint) : ''}${glow ? GLOW : ''}${lines ? LINES : ''}`,
  }
}

/** Turned inside out. */
const INSIDE_OUT = 'color: var(--t-bg) !important; background: var(--t-hot) !important; text-shadow: none !important;'
/** In parts: with `border` whole, a browser forgets the rest of it when one part is given again. */
const boxed = (color = 'var(--t-line)', style = 'solid') =>
  `border-width: 1px !important; border-style: ${style} !important; border-color: ${color} !important; border-radius: 0 !important; box-shadow: none !important;`
const SQUARE = boxed()
const LIT = boxed('var(--t-hot)')

const LETTERS = `
:root { font-family: 'Cascadia Mono', 'Cascadia Code', Consolas, 'SF Mono', Menlo, 'Roboto Mono', 'DejaVu Sans Mono', monospace !important; }
.card .placeholder, .book .placeholder { font-family: inherit !important; }
`

// ---- The top of the window: a prompt, and the tabs as the windows of a multiplexer
const SCREEN = `
.shell, .shell.overlay { background: var(--t-bg) !important; box-shadow: none !important; }
.shell .divider { border-bottom: 1px solid var(--t-line) !important; }
.shell.overlay.reveal { border-bottom: 1px solid var(--t-line) !important; }
.shell .ghost, .shell .add-outline, .shell .controls button, .tabs > .strip > .tab, .tabs > .strip > .tab .shut { border-radius: 0 !important; }
.shell .ghost:hover:not(:disabled), .shell .ghost.on, .shell .ghost.open, .shell .add-outline:hover, .shell .controls button:hover { ${INSIDE_OUT} }
.shell .controls .close:hover { color: #fff !important; background: var(--danger) !important; }
.shell .title:not(:empty)::before, .shell .bar-title::before { content: '~/'; color: var(--muted); }
.home .brand::after { content: ''; width: 0.7rem; height: 1.3rem; margin-left: -0.4rem; background: var(--t-hot); animation: t-blink 1.1s steps(1) infinite; }
@keyframes t-blink { 50% { opacity: 0; } }

.tabs > .strip > .tab { color: var(--muted) !important; background: none !important; }
.tabs > .strip > .tab:hover, .tabs > .strip > .tab.shown { color: var(--t-hot) !important; background: var(--t-raised) !important; }
.tabs > .strip > .tab.active { ${INSIDE_OUT} }
.ghost-tab { ${INSIDE_OUT} border-radius: 0 !important; box-shadow: none !important; }
`

// ---- Under a book: the status line
const BARS = `
.controls[role='toolbar'] { ${INSIDE_OUT} border-top: none !important; box-shadow: none !important; backdrop-filter: none !important; }
.controls[role='toolbar'] .book-title, .controls[role='toolbar'] .book-author, .controls[role='toolbar'] .num, .controls[role='toolbar'] .hist button, .controls[role='toolbar'] .aa { color: var(--t-bg) !important; font-weight: 700; }
.controls[role='toolbar'] .hist button, .controls[role='toolbar'] .aa { border-radius: 0 !important; }
.controls[role='toolbar'] .hist button:hover:not(:disabled), .controls[role='toolbar'] .aa:hover, .controls[role='toolbar'] .aa.active { color: var(--t-hot) !important; background: var(--t-bg) !important; }
.controls[role='toolbar'] .track { border-radius: 0 !important; background: color-mix(in srgb, var(--t-bg) 30%, transparent) !important; }
.controls[role='toolbar'] .fill { border-radius: 0 !important; background: var(--t-bg) !important; }
.controls[role='toolbar'] .thumb { border-radius: 0 !important; background: var(--t-bg) !important; border-color: var(--t-bg) !important; box-shadow: none !important; }
html.mobile .controls[role='toolbar'].slim .nums { border-radius: 0 !important; }

.toolbar[role='toolbar'], .aloud .pill, .bar[role='toolbar'], .toast[role='status'], .notice[role='status'] { color: var(--t-fg) !important; background: var(--t-raised) !important; ${LIT} }
.aloud > *::before { display: none !important; }
.notice[role='status']::before { content: '$ '; color: var(--muted); }
`

// ---- Dialogs, menus and side panels: boxes of one line
const BOXES = `
.backdrop, .scrim { background: color-mix(in srgb, var(--t-bg) 72%, transparent) !important; }
.dialog[role='dialog'], .card[role='dialog'], .palette[role='dialog'], .dialog[role='alertdialog'] { background: var(--t-bg) !important; ${LIT} }
.dialog[role='dialog'] > header, .card[role='dialog'] > header { min-height: 38px !important; padding-block: 0.3rem !important; ${INSIDE_OUT} }
.dialog[role='dialog'] > header h2, .dialog[role='dialog'] > header .icon, .dialog[role='dialog'] > header .tool, .card[role='dialog'] > header > * { color: var(--t-bg) !important; border-radius: 0 !important; }
.dialog[role='dialog'] > header h2 { font-size: 0.95rem !important; font-weight: 700 !important; }
.dialog[role='dialog'] > header .icon:hover, .dialog[role='dialog'] > header .tool:hover, .card[role='dialog'] > header .ghost:hover { color: var(--t-hot) !important; background: var(--t-bg) !important; }
.dialog[role='dialog'] > .body { padding-top: 0.9rem !important; }
.dialog[role='alertdialog'] h2::before { content: '! '; color: var(--danger); }
html.mobile .dialog[role='dialog']:not(.compact) { border: none !important; }

.popover[role='menu'], .select .list[role='listbox'], .search > .list { background: var(--t-bg) !important; ${LIT} padding: 3px !important; }
.popover[role='menu'] button, .select .list[role='listbox'] button, .palette .list button { border-radius: 0 !important; }
@media (hover: hover) {
  .popover[role='menu'] button:not(.align, .tile):hover, .select .list[role='listbox'] button:hover, .palette .list button.at { ${INSIDE_OUT} }
  .popover[role='menu'] button:not(.align, .tile):hover *, .palette .list button.at * { color: inherit !important; }
}
aside.panel, aside[aria-label]:not(.panel), .note[role='region'] { background: var(--t-bg) !important; border-color: var(--t-line) !important; box-shadow: none !important; }
.panel:not(.page, aside) { background: var(--t-bg) !important; ${LIT} }
`

// ---- Buttons in brackets, ticks as [x], and the rest
const WORDED = ['.dialog .cancel', '.dialog .action', '.dialog .buttons button', '.panel .card .small', '.panel .get', '.panel .add button:not(.link)', '.book .actions .read', '.rh-stats-button']
const BOXED = ['.panel .fs', '.panel .align', '.panel .font', '.panel .layout', '.panel .palette', '.panel .line button', ".tags[role='group'] button", '.fn-pill', '.chip .act', '.select .value', '.book .actions .more']
const all = (list, state = '') => list.map((b) => b + state).join(', ')
const CHOSEN = [".panel .line button.on", ".panel .line button[aria-pressed='true']", '.panel .font.active', '.panel .align.active', '.panel .layout.active', '.panel .palette.active', ".tags[role='group'] button.on"]
const CONTROLS = `
${all([...WORDED, ...BOXED])} { color: var(--t-fg) !important; background: var(--t-bg) !important; filter: none !important; }
${all(BOXED)} { ${SQUARE} }
${all(WORDED)} { ${boxed('transparent')} font-weight: 400 !important; }
${all(WORDED, '::before')} { content: '['; color: var(--muted); margin-right: 0.35em; }
${all(WORDED, '::after')} { content: ']'; color: var(--muted); margin-left: 0.35em; }
.dialog .action, .dialog .buttons .confirm, .book .actions .read { color: var(--t-hot) !important; font-weight: 700 !important; }
.dialog .buttons .danger, .panel .card .small.danger:hover { color: var(--danger) !important; }
${all([...WORDED, ...BOXED], ':hover:not(:disabled)')}, ${all(CHOSEN)} { ${INSIDE_OUT} }
${all(WORDED, ':hover:not(:disabled)::before')}, ${all(WORDED, ':hover:not(:disabled)::after')}, ${all([...WORDED, ...BOXED], ':hover:not(:disabled) svg')}, .panel .active.active:is(.align, .layout, .font, .palette) * { color: inherit !important; }
.select .value { padding-inline: 0.7rem !important; }
.find button, .toast button { border-radius: 0 !important; }
.card .pin, .picked .tick, .tick.on, .drag-ghost > .count, .area b, .panel .primary, .cta, .run-btn, .dialog .go, .naming .ok, .aloud .pill button.main { color: var(--t-bg) !important; }
button:focus-visible { outline: 1px dashed var(--t-hot) !important; outline-offset: 2px !important; }

label.search, .dialog .filled, .css .code-box, .panel .address { background: var(--t-bg) !important; ${SQUARE} }
label.search:focus-within, .dialog .filled:focus, .dialog .filled:focus-within, .panel .address:focus { border-color: var(--t-hot) !important; }
input, textarea { caret-color: var(--t-hot); }

input[type='checkbox'][role='switch'] { width: 3.4ch !important; height: 1.5em !important; font: 700 1.05rem/1.5 inherit; font-family: inherit !important; border-radius: 0 !important; background: none !important; }
input[type='checkbox'][role='switch']::before {
  content: '[ ]' !important; inset: 0 !important; width: auto !important; height: auto !important; line-height: 1.5; white-space: pre; text-align: center; color: var(--muted);
  background: none !important; box-shadow: none !important; border-radius: 0 !important; transform: none !important;
}
input[type='checkbox'][role='switch']:checked::before { content: '[x]' !important; color: var(--t-hot); }
html.mobile input[type='checkbox'][role='switch'] { font-size: 1.35rem; }

.panel .tabs { border-bottom: 1px solid var(--t-line) !important; }
.panel .tabs button { border-radius: 0 !important; }
.panel .tabs button .ic { border-radius: 0 !important; background: none !important; color: inherit !important; }
.panel .tabs button:hover { color: var(--t-hot) !important; }
.panel .tabs button.active { ${INSIDE_OUT} }
.panel .tabs button.active * { color: inherit !important; }
.panel .body section, .rh-stats-card { background: var(--t-bg) !important; ${SQUARE} }
.panel .body .card, .panel .body li:has(.get, .here) { background: none !important; ${boxed('var(--t-line)', 'dashed')} }
.panel .body section h3, .rh-stats-heading { color: var(--t-hot) !important; font-weight: 700 !important; }
.panel .body section h3::before, .rh-stats-heading::before, .book > h3::before, .book .desc h3::before { content: '# '; color: var(--muted); }
.panel .swatch, .panel .theme { border-radius: 0 !important; }
.rh-stats-card { --rh-stats-hue: var(--t-hot) !important; }
.rh-stats-cell, .rh-stats-bar { border-radius: 0 !important; }

input[type='range'] { accent-color: var(--t-hot); }
html.mobile input[type='range']::-webkit-slider-runnable-track { height: 2px !important; border-radius: 0 !important; background: var(--t-line) !important; }
html.mobile input[type='range']::-webkit-slider-thumb { width: 14px !important; margin-top: -12px !important; border-radius: 0 !important; background: var(--t-hot) !important; box-shadow: none !important; }

html:not(.mobile) ::-webkit-scrollbar { width: 12px; height: 12px; }
html:not(.mobile) ::-webkit-scrollbar-track, html:not(.mobile) ::-webkit-scrollbar-corner { background: var(--t-bg); }
html:not(.mobile) ::-webkit-scrollbar-thumb { background: var(--t-line); border: 3px solid var(--t-bg); border-radius: 0; }
html:not(.mobile) ::-webkit-scrollbar-thumb:hover { background: var(--t-hot); }
`

// ---- The library: progress in blocks, and by day the striped paper of a printer, with its holes
const BLOCKS = 'repeating-linear-gradient(90deg, var(--t-hot) 0 6px, transparent 6px 8px)'
const LIBRARY = `
.chip { --hue: var(--t-hot) !important; background: var(--t-bg) !important; ${SQUARE} }
.chip * { --hue: var(--t-hot) !important; }
.folders .folder { background: var(--t-bg) !important; ${SQUARE} }
.chip:has(button.open):hover, .folders .folder:hover { border-color: var(--t-hot) !important; }
.chip .eyebrow::before { content: '> '; }
.chip .cover.icon { ${SQUARE} background: none !important; }
.chip .bars i, .chip .weeks i { border-radius: 0 !important; }
.chip .track, .card .line, .book .progress { height: 8px !important; border-radius: 0 !important; background: repeating-linear-gradient(90deg, var(--t-line) 0 6px, transparent 6px 8px) !important; }
.chip .done, .card .line div, .book .progress div { border-radius: 0 !important; background: ${BLOCKS} !important; }
.card .cover .bar { height: 6px !important; background: var(--t-bg) !important; }
.card .cover .bar div { background: ${BLOCKS} !important; }
.card .cover, .tile .box, .book .cover, .chip .cover:not(.icon) { border-radius: 0 !important; box-shadow: 0 0 0 1px var(--t-line) !important; }
@media (hover: hover) {
  .card .cover:hover, .tile .box:hover { transform: none !important; box-shadow: 0 0 0 2px var(--t-hot) !important; }
  .card .title:hover, .tile .name:hover { ${INSIDE_OUT} }
}
.card .title, .tile .name, .card.list, .tiles.list .tile { border-radius: 0 !important; }
.card .status.done { color: var(--t-hot) !important; }
.card .tags span, .book .chips li { border-radius: 0 !important; }
.add-tile .plate { border-radius: 0 !important; border-style: dashed !important; }
html[data-mode='light']:not(.mobile) .home {
  background:
    radial-gradient(circle, var(--t-line) 0 3.5px, transparent 4.5px) 0 0 / 24px 28px repeat-y local,
    radial-gradient(circle, var(--t-line) 0 3.5px, transparent 4.5px) 100% 0 / 24px 28px repeat-y local,
    repeating-linear-gradient(180deg, var(--t-bar) 0 28px, var(--t-bg) 28px 56px) local !important;
}
`

const coversIn = (tint) => `
html[data-mode='dark'] :is(.card .cover, .tile .box, .book .cover, .chip .cover) :is(img, .placeholder) { filter: ${tint}; transition: filter 200ms ease; }
@media (hover: hover) { html[data-mode='dark'] :is(.card .cover, .tile .box, .book .cover, .chip):hover :is(img, .placeholder) { filter: none; } }
`

const GLOW = `
html[data-mode='dark'] body { text-shadow: 0 0 7px color-mix(in srgb, var(--t-hot) 42%, transparent); }
html[data-mode='dark'] .placeholder { text-shadow: none; }
`

const LINES = `
html[data-mode='dark'] body:not(:has(.stage))::after {
  content: ''; position: fixed; inset: 0; z-index: 9999; pointer-events: none;
  background: repeating-linear-gradient(180deg, rgb(0 0 0 / 0.1) 0 1px, transparent 1px 3px), radial-gradient(ellipse at center, transparent 62%, rgb(0 0 0 / 0.28));
}
`

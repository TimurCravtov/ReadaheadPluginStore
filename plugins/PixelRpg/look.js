import { TALL } from './scene.js'

// The app's own library page, out of pixels: the same places and the colours of the theme. --px is the size of a pixel.

/** A box with its corners cut in steps. */
const steps = (n) => {
  const at = (i) => (i ? `calc(${i} * var(--px))` : '0px')
  const end = (i) => (i ? `calc(100% - ${i} * var(--px))` : '100%')
  const corner = Array.from({ length: n }, (_, i) => [[i, n - i], [i + 1, n - i]]).flat()
  const ways = [
    corner.map(([x, y]) => [at(x), at(y)]),
    [...corner].reverse().map(([x, y]) => [end(x), at(y)]),
    corner.map(([x, y]) => [end(x), end(y)]),
    [...corner].reverse().map(([x, y]) => [at(x), end(y)]),
  ]
  return `clip-path: polygon(${ways.flat().map((p) => p.join(' ')).join(', ')});`
}

export const LOOK = `
  .pix { --px: 3px; --box: color-mix(in srgb, var(--fg) 8%, var(--bg)); position: absolute; inset: 0; overflow: hidden auto; padding: 1.5rem 2rem 3rem; background: var(--bg); font-family: Pixelify, ui-monospace, monospace; font-size: 1rem; line-height: 1.3; }
  /* The land is behind the first things on the page, and goes up with them. The pattern is under all of it. */
  .pix { background-size: 288px 288px; background-attachment: local; image-rendering: pixelated; padding-top: 138px; }
  .pix.plain { padding-top: 1.5rem; }
  .pix > * { position: relative; }
  .pix > .scene { position: absolute; top: 0; left: 0; right: 0; height: ${TALL * 3}px; overflow: hidden; pointer-events: none; }
  .pix .scene canvas { height: 100%; width: auto; }
  .pix button { min-height: 0; padding: 0; border: 0; border-radius: 0; color: inherit; font: inherit; text-align: left; }
  .pix button:focus-visible, .pix select:focus-visible { outline: var(--px) solid var(--accent); outline-offset: 0; }
  .pix canvas { display: block; image-rendering: pixelated; }
  .pix .sign { display: block; flex-shrink: 0; width: calc(var(--w) * var(--dot, 2px)); height: auto; }

  .pix .widgets { display: grid; grid-template-columns: repeat(auto-fit, minmax(min(100%, 22rem), 1fr)); gap: 0.8rem; margin-bottom: 1.1rem; }
  .pix .widget { display: flex; align-items: center; gap: 0.9rem; width: 100%; min-width: 0; height: 88px; padding: 0 0.9rem 0 0.7rem; background: var(--box); ${steps(3)} }
  .pix button.widget:hover { background: color-mix(in srgb, var(--fg) 13%, var(--bg)); }
  .pix .widget .what { flex: 1; min-width: 0; }
  .pix .widget .what > * { display: block; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
  .pix small { font-size: 0.86rem; color: var(--muted); }
  .pix strong { font-size: 1.08rem; font-weight: 600; }
  .pix .widget .mini { flex-shrink: 0; width: 44px; height: 66px; ${steps(1)} }
  .pix .mini > * { width: 100%; height: 100%; object-fit: cover; }
  .pix .portrait { flex-shrink: 0; display: grid; place-items: end center; width: 60px; height: 69px; background: color-mix(in srgb, #3b82f6 26%, var(--bg)); ${steps(2)} }
  .pix .portrait canvas { width: 48px; height: 69px; }
  .pix .go { flex-shrink: 0; display: grid; place-items: center; width: 42px; height: 42px; padding-left: 3px; color: var(--accent); background: color-mix(in srgb, var(--accent) 22%, var(--bg)); --dot: 2.5px; ${steps(3)} }
  .pix .widget .line { display: flex; align-items: center; gap: 0.6rem; margin-top: 0.3rem; overflow: visible; }

  /* Progress is a row of blocks. */
  .pix .blocks { flex: 1; height: calc(2 * var(--px)); --of: color-mix(in srgb, var(--fg) 20%, var(--bg)); --on: var(--accent); background: linear-gradient(90deg, var(--on) var(--part), var(--of) 0); mask: repeating-linear-gradient(90deg, #000 0 calc(3 * var(--px)), #0000 0 calc(4 * var(--px))); }
  .pix .hero .blocks { --on: #3fae62; }
  .pix .week { flex-shrink: 0; display: flex; align-items: flex-end; gap: var(--px); height: 48px; color: #3b82f6; }
  .pix .week i { width: calc(3 * var(--px)); height: calc(var(--n) * 2 * var(--px)); background: repeating-linear-gradient(0deg, currentColor 0 calc(1.5 * var(--px)), #0000 0 calc(2 * var(--px))); }

  .pix .controls { display: flex; align-items: center; justify-content: space-between; gap: 0.8rem; margin-bottom: 1.1rem; }
  .pix .find { flex: 0 1 20rem; min-width: 0; display: flex; align-items: center; gap: 0.7rem; height: 38px; padding-left: 0.9rem; color: var(--muted); background: var(--box); ${steps(3)} }
  .pix .find input { flex: 1; min-width: 0; height: 100%; padding: 0 0.9rem 0 0; border: 0; border-radius: 0; background: none; color: var(--fg); font: inherit; }
  .pix .find:focus-within { background: color-mix(in srgb, var(--fg) 15%, var(--bg)); }
  .pix .find input::-webkit-search-cancel-button { display: none; }
  .pix .sort { width: auto; max-width: 55%; height: 38px; padding: 0 0.4rem; border: 0; border-radius: 0; background: none; color: var(--fg); font: inherit; font-weight: 600; text-align: right; text-overflow: ellipsis; cursor: pointer; }
  .pix .sort option { font-weight: 400; background: var(--bg); }
  .pix .path { display: flex; align-items: center; gap: 0.7rem; max-width: 100%; margin-bottom: 1rem; }
  .pix .path:hover { color: var(--accent); }
  .pix .path span { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; font-weight: 600; }

  .pix .books { display: grid; grid-template-columns: repeat(auto-fill, minmax(144px, 1fr)); gap: 1.5rem 1rem; }
  .pix .card { min-width: 0; display: flex; flex-direction: column; content-visibility: auto; contain-intrinsic-size: auto 290px; }
  .pix .cover { position: relative; display: block; width: 100%; aspect-ratio: 2 / 3; margin-bottom: 0.6rem; background: var(--box); overflow: hidden; ${steps(2)} }
  .pix .cover > :is(canvas:not(.star, .ribbon), img) { width: 100%; height: 100%; object-fit: cover; }
  /* Lit in a step from the top and left, dark on the other sides, as the boxes of old games. */
  .pix .cover::after { content: ''; position: absolute; inset: 0; pointer-events: none; box-shadow: inset var(--px) var(--px) 0 rgb(255 255 255 / 0.2), inset calc(-1 * var(--px)) calc(-1 * var(--px)) 0 rgb(0 0 0 / 0.34); }
  @media (hover: hover) { .pix .cover:hover { translate: 0 calc(-1 * var(--px)); } .pix .cover:hover::after { background: rgb(255 255 255 / 0.1); } }
  .pix .cover:active::after { background: rgb(255 255 255 / 0.2); }
  .pix .cover .star { position: absolute; z-index: 1; top: 9px; right: 9px; width: 33px; height: 33px; }
  .pix .cover .ribbon { position: absolute; z-index: 1; top: 0; right: 15px; width: 21px; height: 30px; }
  .pix .streak { display: flex; align-items: center; gap: 0.3rem; color: #e8813a; font-weight: 600; }
  .pix .flame { width: 14px; height: 20px; }
  .pix .line strong { min-width: 0; overflow: hidden; text-overflow: ellipsis; }
  .pix .cover .name { position: absolute; inset: 12% 10% auto 19%; display: -webkit-box; -webkit-box-orient: vertical; -webkit-line-clamp: 6; overflow: hidden; overflow-wrap: anywhere; color: #f6e3b0; font-weight: 600; text-align: center; }
  .pix .cover .blocks { position: absolute; left: calc(2 * var(--px)); right: calc(2 * var(--px)); bottom: calc(2 * var(--px)); --of: #16130f; filter: drop-shadow(0 0 0 #16130f); }
  .pix .cover .back { position: absolute; left: var(--px); right: var(--px); bottom: var(--px); height: calc(4 * var(--px)); background: rgb(12 10 8 / 0.72); }
  .pix .title { max-width: 100%; font-weight: 600; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
  .pix .title:hover { color: var(--accent); }
  .pix .author { font-size: 0.9rem; color: var(--muted); overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
  .pix .row { display: flex; align-items: center; gap: 0.5rem; height: 26px; margin-top: 0.1rem; font-size: 0.86rem; color: var(--muted); }
  .pix .row .status { flex: 1; display: flex; align-items: center; gap: 0.35rem; white-space: nowrap; }
  .pix .row .new { color: var(--accent); }
  .pix .row .done { color: #3fae62; }
  .pix .row .format { font-size: 0.78rem; }
  .pix .row .more { display: grid; place-items: center; width: 28px; height: 26px; }
  .pix .row .more:hover { color: var(--fg); background: var(--box); }
  .pix .folder .inside { position: absolute; inset: 9%; display: grid; grid-template-columns: 1fr 1fr; gap: calc(2 * var(--px)); align-content: start; }
  .pix .folder .inside canvas, .pix .folder .inside img { width: 100%; height: auto; aspect-ratio: 2 / 3; object-fit: cover; }
  .pix .folder .cover { background: color-mix(in srgb, var(--fg) 11%, var(--bg)); }
  .pix .nothing { grid-column: 1 / -1; padding: 3rem 1rem; text-align: center; color: var(--muted); }

  .pix-menu { position: fixed; z-index: 5; min-width: 10rem; padding: calc(3 * var(--px)); --px: 3px; background: color-mix(in srgb, var(--fg) 88%, var(--bg)); font-family: Pixelify, ui-monospace, monospace; font-size: 1rem; ${steps(2)} }
  .pix-menu > div { padding: calc(2 * var(--px)) 0; background: color-mix(in srgb, var(--fg) 9%, var(--bg)); }
  .pix-menu button { display: block; width: 100%; min-height: 0; padding: 0.35rem 1rem 0.35rem 1.7rem; position: relative; border: 0; border-radius: 0; color: var(--fg); font: inherit; text-align: left; outline: none; }
  .pix-menu button:is(:hover, :focus) { color: var(--fg); background: color-mix(in srgb, var(--fg) 12%, var(--bg)); }
  /* The hand of the menus of old games, as an arrow. */
  .pix-menu:not(:hover) button:focus::before, .pix-menu button:hover::before { content: ''; position: absolute; left: 0.7rem; top: calc(50% - 6px); width: 6px; height: 12px; background: var(--accent); clip-path: polygon(0 0, 50% 0, 50% 25%, 100% 25%, 100% 75%, 50% 75%, 50% 100%, 0 100%); }

  html.mobile .pix .widgets { gap: 0.7rem; }
  html.mobile .pix .find, html.mobile .pix .sort { height: 44px; }
  html.mobile .pix .books { grid-template-columns: repeat(auto-fill, minmax(136px, 1fr)); }
  html.mobile .pix .row { height: 32px; }
  html.mobile .pix .row .more { width: 44px; height: 44px; margin-right: -8px; }
  html.mobile .pix-menu button { min-height: 44px; }
  @media (max-width: 30rem) { .pix .week { display: none; } }
`

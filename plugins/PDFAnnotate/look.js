// The bar is the app's own floating one (reader/AloudPill.svelte), with the same sizes, line and shadow.
export const LOOK = `
  .ra-layer { outline: none; user-select: none; -webkit-user-select: none; cursor: crosshair; }
  .ra-layer.on-select { cursor: default; } .ra-layer.on-text { cursor: text; } .ra-layer.on-eraser { cursor: cell; } .ra-layer.pans { cursor: grabbing; }
  .ra-layer.on-select .item { cursor: move; }
  .sheets, .sheet, .sheet > svg { position: absolute; }
  .sheets { inset: 0; }
  .sheet { overflow: hidden; }
  .sheet > svg { overflow: visible; }
  .sheets.inverted { filter: invert(0.93) hue-rotate(180deg); }
  .item path { fill: none; stroke-linecap: round; stroke-linejoin: round; }
  .item .hit { stroke: transparent; pointer-events: stroke; }
  .item text { white-space: pre; font-family: 'PDF Annotate', sans-serif; }
  .item rect { fill: transparent; }
  .around { fill: none; stroke: var(--accent); stroke-dasharray: 4 3; vector-effect: non-scaling-stroke; pointer-events: none; }
  .typing {
    position: absolute; z-index: 1; margin: 0; padding: 0; min-height: 0; border: none; border-radius: 2px; resize: none; overflow: hidden; outline: 1.5px dashed var(--accent); outline-offset: 4px;
    font-family: 'PDF Annotate', sans-serif; white-space: pre-wrap; overflow-wrap: break-word; background: none; user-select: text; -webkit-user-select: text;
  }
  .typing::placeholder { color: inherit; opacity: 0.4; }

  .tools {
    position: absolute; z-index: 2; left: 0; right: 0; bottom: 20px; margin: 0 auto; width: max-content; max-width: calc(100% - 1rem);
    display: flex; flex-direction: column; align-items: center; gap: 10px; font-size: 0.85rem; cursor: default; pointer-events: none;
    --surface: var(--bg); --edge: color-mix(in srgb, var(--fg) 12%, var(--bg));
  }
  html.mobile .tools { bottom: max(16px, env(safe-area-inset-bottom)); --surface: color-mix(in srgb, var(--fg) 5%, var(--bg)); --edge: var(--surface); }
  .pill, .options {
    pointer-events: auto; max-width: 100%; background: var(--surface); color: var(--fg); border: 1px solid var(--edge);
    box-shadow: 0 5px 18px rgb(0 0 0 / 0.2), 0 1px 4px rgb(0 0 0 / 0.12); animation: rise 200ms cubic-bezier(0.2, 0.8, 0.2, 1);
  }
  .pill { display: flex; align-items: center; gap: 0.1rem; padding: 6px 0.45rem; border-radius: 999px; }
  @keyframes rise { from { opacity: 0; translate: 0 12px; } }
  .tools button { display: grid; place-items: center; flex: 0 1 auto; min-width: 0; width: 36px; height: 36px; min-height: 0; padding: 0; border: none; border-radius: 999px; background: none; color: inherit; }
  .tools button:hover { background: color-mix(in srgb, var(--fg) 8%, transparent); color: inherit; }
  .tools button:focus-visible { outline: 2px solid var(--accent); outline-offset: -2px; }
  .tools button[aria-pressed='true'], .tools button[aria-checked='true'] { color: var(--accent); background: color-mix(in srgb, var(--accent) 16%, transparent); }
  .tools hr { flex-shrink: 0; width: 1px; height: 20px; margin: 0 0.3rem; border: none; background: color-mix(in srgb, var(--muted) 30%, transparent); }
  .tools button.main { display: flex; flex-shrink: 0; align-items: center; justify-content: center; gap: 0.35rem; width: auto; height: 36px; margin-left: 0.3rem; padding: 0 1rem 0 0.75rem; background: var(--accent); color: #fff; font-weight: 600; }
  .tools button.main:hover { background: color-mix(in srgb, var(--accent) 85%, #000); color: #fff; }

  .options { display: flex; flex-direction: column; gap: 6px; padding: 8px 10px; border-radius: 20px; }
  .options > div { display: flex; align-items: center; justify-content: center; gap: 4px; }
  .options .colors { gap: 9px; padding: 4px 2px; }
  .tools .color { flex-shrink: 0; width: 24px; height: 24px; background: var(--c); box-shadow: 0 0 0 1px color-mix(in srgb, var(--muted) 45%, transparent); transition: transform 100ms ease; }
  .tools .color:hover { background: var(--c); transform: scale(1.15); }
  .tools .color[aria-checked='true'] { background: var(--c); box-shadow: 0 0 0 2px var(--surface), 0 0 0 4px var(--c); }
  .dot { width: 20px; height: 20px; border-radius: 50%; background: var(--c); box-shadow: inset 0 0 0 1px rgb(0 0 0 / 0.15), 0 0 0 1.5px var(--surface), 0 0 0 2.5px color-mix(in srgb, var(--muted) 45%, transparent); }
  .inverts { filter: invert(0.93) hue-rotate(180deg); }
  .wide { display: block; width: 20px; border-radius: 9px; background: currentColor; }
  .turn {
    position: absolute; z-index: 1; top: 50%; translate: 0 -50%; display: grid; place-items: center; width: 40px; height: 40px; padding: 0; border: none; border-radius: 50%;
    background: color-mix(in srgb, var(--bg) 82%, transparent); color: var(--fg); box-shadow: 0 2px 10px rgb(0 0 0 / 0.18); cursor: pointer;
  }
  .turn:hover { background: var(--bg); color: var(--accent); }
  .turn.before { left: 10px; } .turn.after { right: 10px; }
  .busy .pill { pointer-events: none; } .busy .pill > :not(.main) { opacity: 0.4; }

  @media (max-width: 560px) {
    .tools .pill { gap: 0; padding-inline: 0.3rem; }
    .tools .pill hr { margin: 0 0.1rem; }
    .tools .pill button { height: 44px; }
    .tools .pill button.main { width: 44px; margin-left: 0.15rem; padding: 0; }
    .tools .main span { display: none; }
    .tools .options .color { width: 28px; height: 28px; }
    .tools .options button:not(.color) { width: 44px; height: 40px; }
  }
`

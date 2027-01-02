export const LOOK = `
  .find { display: flex; flex-wrap: wrap; align-items: flex-end; gap: 0.6rem; }
  .find .ra-field { flex: 1 1 180px; min-width: 0; }
  .state { min-height: 7rem; display: grid; place-items: center; align-content: center; gap: 0.7rem; text-align: center; color: var(--muted); }
  .found { display: flex; flex-direction: column; margin: 0 -0.7rem; }
  .found .ra-row { padding: 0.6rem 0.7rem; }
  .found .name { display: block; font-weight: 600; }
  .found .by { display: block; }
  .changes { display: flex; flex-direction: column; margin: 0 -0.7rem; }
  .change { display: flex; align-items: flex-start; gap: 0.75rem; padding: 0.55rem 0.7rem; border-radius: 10px; cursor: pointer; }
  .change:hover { background: color-mix(in srgb, var(--fg) 5%, transparent); }
  .change > span { flex: 1; min-width: 0; overflow-wrap: anywhere; }
  .change .what { display: block; font-size: 0.78rem; font-weight: 600; color: var(--muted); }
  .change .now { display: block; white-space: pre-line; }
  .change .was { display: block; color: var(--muted); font-size: 0.84rem; text-decoration: line-through; }
  .change .long { display: -webkit-box; -webkit-box-orient: vertical; -webkit-line-clamp: 4; overflow: hidden; }
  .tick { appearance: none; flex-shrink: 0; display: grid; place-items: center; width: 1.25rem; height: 1.25rem; margin: 0.1rem 0 0; border: 1.5px solid color-mix(in srgb, var(--muted) 70%, transparent); border-radius: 6px; cursor: pointer; }
  .tick:checked { border-color: var(--accent); background: var(--accent); }
  .tick:checked::before { content: ''; width: 0.32rem; height: 0.62rem; margin-top: -0.14rem; border: solid var(--bg); border-width: 0 2px 2px 0; rotate: 45deg; }
  .tick:focus-visible { outline: 2px solid var(--accent); outline-offset: 2px; }
  .wrong { color: var(--danger); font-size: 0.84rem; overflow-wrap: anywhere; }
  .foot { position: sticky; z-index: 4; bottom: 0; display: flex; align-items: center; justify-content: flex-end; gap: 0.5rem; margin: 0 -1.25rem -1.25rem; padding: 0.8rem 1.25rem; border-top: 1px solid color-mix(in srgb, var(--fg) 10%, transparent); background: var(--bg); }
  .foot > .first { margin-right: auto; }
  .ra-page > .foot { bottom: -3rem; margin: 0; padding: 0.8rem 0 1rem; }
  .head { display: flex; flex-wrap: wrap; align-items: center; gap: 0.6rem; }
  .head > :first-child { flex: 1; min-width: 12rem; }
  .bar { height: 6px; overflow: hidden; border-radius: 999px; background: color-mix(in srgb, var(--fg) 11%, transparent); }
  .bar i { display: block; height: 100%; border-radius: 999px; background: var(--accent); transition: width 300ms ease; }
  .card { display: flex; flex-direction: column; gap: 0.3rem; padding: 0.9rem 1.1rem; border-radius: 14px; background: color-mix(in srgb, var(--fg) 4.5%, transparent); }
  .card h3 { overflow-wrap: anywhere; }
  .unsure { display: flex; flex-direction: column; margin: 0 -0.7rem; }
  .picking { position: relative; flex: 1; min-width: 0; }
  .picker { display: flex; align-items: center; gap: 0.6rem; width: 100%; padding: 0.5rem 0.75rem; border: 1px solid transparent; border-radius: 10px; font-weight: 400; text-align: left; color: var(--fg); background: color-mix(in srgb, var(--fg) 6%, transparent); }
  .picker:hover { color: var(--fg); background: color-mix(in srgb, var(--fg) 9%, transparent); }
  .picker.is-empty .chosen { color: var(--muted); }
  .picker::after { content: ''; flex-shrink: 0; width: 7px; height: 7px; margin: -4px 3px 0 0; border: solid var(--muted); border-width: 0 1.5px 1.5px 0; rotate: 45deg; }
  .picker[aria-expanded='true']::after { margin-top: 4px; rotate: 225deg; }
  .chosen { flex: 1; min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
  .list { position: absolute; z-index: 5; top: calc(100% + 6px); left: 0; right: 0; display: flex; flex-direction: column; gap: 0.35rem; padding: 0.35rem; border: 1px solid color-mix(in srgb, var(--fg) 12%, transparent); border-radius: 12px; background: color-mix(in srgb, var(--fg) 5%, var(--bg)); box-shadow: 0 10px 30px rgb(0 0 0 / 0.28); }
  .list.above { top: auto; bottom: calc(100% + 6px); }
  .list input { flex-shrink: 0; }
  .list[hidden], .list [hidden] { display: none; }
  .list input { width: 100%; }
  .list > p { padding: 0.3rem 0.6rem 0.5rem; }
  .rows { min-height: 0; overflow-y: auto; overscroll-behavior: contain; }
  .row { display: flex; align-items: center; gap: 0.7rem; width: 100%; padding: 0.4rem 0.6rem; border: none; border-radius: 8px; font-weight: 400; text-align: left; color: var(--fg); background: none; content-visibility: auto; contain-intrinsic-size: auto 36px; }
  .row:hover, .row:focus-visible { color: var(--fg); background: color-mix(in srgb, var(--fg) 8%, transparent); }
  .row[aria-selected='true'] { color: var(--accent); background: color-mix(in srgb, var(--accent) 12%, transparent); }
  .row .of { min-width: 0; }
  .row .name, .row .by { display: block; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
  .row .by { font-size: 0.8rem; color: var(--muted); }
`

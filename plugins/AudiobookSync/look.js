export const LOOK = `
  .note { font-size: 0.84rem; color: var(--muted); }
  .note:empty { display: none; }
  .warn { padding: 0.55rem 0.75rem; border-radius: 10px; font-size: 0.85rem; color: var(--fg); background: color-mix(in srgb, var(--accent) 10%, transparent); }
  .pick { display: flex; align-items: flex-start; gap: 0.5rem; }
  .pick > button { flex-shrink: 0; }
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
  .face { flex-shrink: 0; display: grid; place-items: center; width: 28px; height: 42px; overflow: hidden; border-radius: 4px; color: var(--muted); background: color-mix(in srgb, var(--fg) 10%, transparent); }
  .face img { width: 100%; height: 100%; object-fit: cover; }
  .choice { display: flex; gap: 0.25rem; padding: 0.25rem; border-radius: 10px; background: color-mix(in srgb, var(--fg) 6%, transparent); }
  .choice button { flex: 1; border: none; border-radius: 8px; padding: 0.45rem 0.6rem; font-weight: 500; color: var(--muted); background: transparent; }
  .choice button:hover { color: var(--fg); }
  .choice button[aria-checked='true'] { color: var(--fg); background: var(--bg); box-shadow: 0 1px 3px rgb(0 0 0 / 0.14); }
  /* As high as with everything in it, so that the dialog does not grow while it is filled in, and a list has room. */
  .form { display: flex; flex-direction: column; gap: 0.8rem; min-height: 537px; }
  .form > .ra-buttons { margin-top: auto; }
  .given { font-weight: 600; overflow-wrap: anywhere; }
  .add { align-self: flex-start; background: color-mix(in srgb, var(--fg) 6%, transparent); }
  .sounds { max-height: 220px; margin: 0; padding: 0; overflow-y: auto; list-style: none; }
  .sounds[hidden], .more[hidden], .more > [hidden] { display: none; }
  .sounds li { display: flex; align-items: center; gap: 0.6rem; padding: 0.1rem 0; }
  .sounds .of { flex: 1; min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
  .sounds button { border: none; padding: 0.3rem 0.6rem; }
  .more { display: flex; flex-direction: column; gap: 0.8rem; }
  .bar-of { display: block; height: 4px; border-radius: 2px; overflow: hidden; background: color-mix(in srgb, var(--fg) 12%, transparent); }
  .bar-of b { display: block; height: 100%; background: var(--accent); transition: width 200ms ease; }
`

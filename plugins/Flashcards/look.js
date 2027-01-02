export const LOOK = `
  .card { display: flex; flex-wrap: wrap; align-items: center; gap: 0.8rem 1rem; padding: 1.1rem 1.2rem; border-radius: 16px; background: color-mix(in srgb, var(--fg) 4.5%, transparent); }
  .says { flex: 1; min-width: 180px; display: flex; flex-direction: column; gap: 0.2rem; }
  .says strong { font-size: 1.1rem; font-weight: 600; }
  .head { display: flex; align-items: center; gap: 0.75rem; min-height: 30px; }
  .head h2, .head > .head { flex: 1; min-width: 0; }
  .head > .ghost:first-child { margin-left: -0.7rem; }
  .ways { display: flex; flex-wrap: wrap; gap: 0.5rem; }
  .ra-empty .ways { justify-content: center; margin-top: 1.1rem; }
  .ra-empty { max-width: 30rem; }
  .rows-of { display: flex; flex-direction: column; margin: 0 -0.7rem; }
  .rows-of > p, .rows-of > .link { margin: 0.5rem 0.7rem; }
  .rows-of .ra-row { align-items: center; font-weight: 400; }
  .rows-of button:not(.ra-row) { flex-shrink: 0; }
  .name { display: block; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; font-weight: 600; }
  .by { display: block; }
  .quote { display: -webkit-box; -webkit-box-orient: vertical; -webkit-line-clamp: 3; line-clamp: 3; overflow: hidden; }
  .ra-chip { flex-shrink: 0; }
  .link { border: none; padding: 0; min-height: 0; color: var(--accent); font-size: 0.85rem; align-self: flex-start; }
  .link:hover { text-decoration: underline; }

  .face { flex-direction: column; flex-wrap: nowrap; justify-content: center; gap: 1rem; min-height: min(23rem, 52vh); padding: 2rem 1.4rem; text-align: center; overflow-wrap: anywhere; user-select: text; -webkit-user-select: text; }
  .front { font-size: 1.6rem; font-weight: 650; line-height: 1.3; }
  .passage { max-width: 34rem; font: 1.1rem/1.65 Georgia, 'Times New Roman', serif; white-space: pre-line; }
  .front + .passage { color: var(--muted); font-size: 1rem; }
  mark { color: var(--accent); background: none; font-weight: 700; }
  .gap { display: inline-block; min-width: 3.5rem; padding: 0 0.6rem; border-radius: 6px; color: var(--accent); line-height: 1.3; background: color-mix(in srgb, var(--accent) 16%, transparent); }
  .answer { align-self: stretch; max-width: 34rem; margin: 0 auto; padding-top: 1rem; border-top: 1px solid color-mix(in srgb, var(--fg) 12%, transparent); white-space: pre-line; min-width: min(100%, 18rem); }
  .answer.lines { text-align: start; }
  .of { display: flex; flex-wrap: wrap; align-items: center; justify-content: center; gap: 0.3rem 0.9rem; }
  .face .link { align-self: center; }
  .grades { position: sticky; bottom: 0; display: flex; gap: 0.5rem; padding: 0.6rem 0; background: var(--bg); }
  .grades button { flex: 1; min-width: 0; min-height: 52px; padding: 0.4rem 0.3rem; border-radius: 12px; font-weight: 600; }
  .grades span, .grades small { display: block; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
  .grades small { font-weight: 400; font-size: 0.75rem; opacity: 0.8; }

  .side { display: flex; flex-direction: column; gap: 0.7rem; }
  .label { display: flex; align-items: baseline; justify-content: space-between; gap: 0.75rem; }
  .side textarea { min-height: 0; field-sizing: content; max-height: 14rem; }
  .words { padding: 0.5rem 0.7rem; border: 1px dashed color-mix(in srgb, var(--muted) 50%, transparent); border-radius: 10px; line-height: 2; white-space: pre-wrap; overflow-wrap: anywhere; }
  .word { display: inline; min-height: 0; padding: 0.12rem 0.1rem; margin: 0 -0.1rem; border: none; border-radius: 5px; line-height: inherit; }
  .word:hover { color: var(--fg); background: color-mix(in srgb, var(--fg) 10%, transparent); }
  .word[aria-pressed='true'] { color: var(--bg); background: var(--accent); }
  html.mobile .words { line-height: 2.3; }
  .wrong { color: var(--danger); font-size: 0.84rem; }
  .foot > .ra-danger { margin-right: auto; }

  .choice { display: flex; gap: 0.25rem; padding: 0.25rem; border-radius: 10px; background: color-mix(in srgb, var(--fg) 6%, transparent); }
  .choice button { flex: 1; border: none; border-radius: 8px; padding: 0.45rem 0.6rem; font-weight: 500; color: var(--muted); background: transparent; }
  .choice button:hover { color: var(--fg); }
  .choice button[aria-checked='true'] { color: var(--fg); background: var(--bg); box-shadow: 0 1px 3px rgb(0 0 0 / 0.14); }

  .picking { position: relative; min-width: 0; }
  .picker { display: flex; align-items: center; gap: 0.6rem; width: 100%; padding: 0.5rem 0.75rem; border: 1px solid transparent; border-radius: 10px; font-weight: 400; text-align: left; color: var(--fg); background: color-mix(in srgb, var(--fg) 6%, transparent); }
  .picker:hover { color: var(--fg); background: color-mix(in srgb, var(--fg) 9%, transparent); }
  .picker.is-empty .chosen { color: var(--muted); }
  .picker::after { content: ''; flex-shrink: 0; width: 7px; height: 7px; margin: -4px 3px 0 0; border: solid var(--muted); border-width: 0 1.5px 1.5px 0; rotate: 45deg; }
  .picker[aria-expanded='true']::after { margin-top: 4px; rotate: 225deg; }
  .chosen { flex: 1; min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
  .list { position: absolute; z-index: 5; top: calc(100% + 6px); left: 0; right: 0; display: flex; flex-direction: column; gap: 0.35rem; padding: 0.35rem; border: 1px solid color-mix(in srgb, var(--fg) 12%, transparent); border-radius: 12px; background: color-mix(in srgb, var(--fg) 5%, var(--bg)); box-shadow: 0 10px 30px rgb(0 0 0 / 0.28); }
  .list.above { top: auto; bottom: calc(100% + 6px); }
  .list input { flex-shrink: 0; width: 100%; }
  .list > p { padding: 0.3rem 0.6rem 0.5rem; }
  .rows { min-height: 0; overflow-y: auto; overscroll-behavior: contain; }
  .row { display: flex; align-items: center; gap: 0.7rem; width: 100%; padding: 0.4rem 0.6rem; border: none; border-radius: 8px; font-weight: 400; text-align: left; color: var(--fg); background: none; content-visibility: auto; contain-intrinsic-size: auto 36px; }
  .row:hover, .row:focus-visible { color: var(--fg); background: color-mix(in srgb, var(--fg) 8%, transparent); }
  .row[aria-selected='true'] { color: var(--accent); background: color-mix(in srgb, var(--accent) 12%, transparent); }
  .row .of { display: block; min-width: 0; }
  .row .name { font-weight: 400; }
  .row .by { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; font-size: 0.8rem; color: var(--muted); }
`

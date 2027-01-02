export const LOOK = `
  .goals { gap: 1.1rem; }
  .card { display: flex; flex-direction: column; gap: 1rem; padding: 1.1rem 1.2rem; border-radius: 16px; background: color-mix(in srgb, var(--fg) 4.5%, transparent); }
  .head { display: flex; align-items: center; gap: 0.75rem; min-height: 30px; }
  .head h2 { flex: 1; min-width: 0; }
  .head .nav svg { display: block; }
  .today { display: flex; flex-wrap: wrap; align-items: center; gap: 1rem 1.4rem; }
  .ring { position: relative; flex-shrink: 0; width: 132px; height: 132px; display: grid; place-items: center; text-align: center; }
  .ring svg { position: absolute; inset: 0; rotate: -90deg; }
  .ring circle { fill: none; stroke: color-mix(in srgb, var(--fg) 11%, transparent); stroke-width: 9; }
  .ring .done { stroke: var(--accent); stroke-linecap: round; transition: stroke-dashoffset 500ms ease; }
  .ring strong { display: block; font-size: 1.7rem; line-height: 1.15; font-variant-numeric: tabular-nums; }
  .ring small { display: block; max-width: 96px; color: var(--muted); font-size: 0.76rem; }
  .says { flex: 1; min-width: 180px; display: flex; flex-direction: column; gap: 0.35rem; }
  .says strong, .year strong { font-size: 1.1rem; font-weight: 600; }
  .month { display: grid; grid-template-columns: repeat(7, minmax(0, 1fr)); gap: 5px; max-width: 420px; text-align: center; font-size: 0.8rem; font-variant-numeric: tabular-nums; }
  .month .week { padding-bottom: 0.15rem; color: var(--muted); font-size: 0.72rem; }
  .month .day { --share: 0%; display: grid; place-items: center; height: 34px; border-radius: 9px; background: color-mix(in srgb, var(--accent) var(--share), color-mix(in srgb, var(--fg) 5%, transparent)); }
  .month .met { color: var(--bg); background: var(--accent); font-weight: 600; }
  .month .later { color: var(--muted); background: none; }
  .month .now { outline: 2px solid color-mix(in srgb, var(--accent) 70%, transparent); outline-offset: 1px; }
  .year { display: flex; flex-direction: column; gap: 0.5rem; }
  .bar { height: 8px; overflow: hidden; border-radius: 999px; background: color-mix(in srgb, var(--fg) 11%, transparent); }
  .bar i { display: block; height: 100%; border-radius: 999px; background: var(--accent); }
  .books { display: flex; flex-direction: column; margin: 0 -0.7rem; }
  .books .ra-row { min-height: 44px; }
  .books .is-out .what { opacity: 0.55; }
  .books .name, .books .by { display: block; }
  .books button { flex-shrink: 0; }
  .setting { display: flex; flex-direction: column; gap: 0.6rem; }
  .line { display: flex; align-items: center; gap: 0.75rem; }
  .line > :first-child { flex: 1; min-width: 0; font-weight: 600; }
  .much { display: grid; grid-template-columns: 7rem minmax(0, 1fr); gap: 0.6rem; align-items: center; }
  .choice { display: flex; gap: 0.25rem; padding: 0.25rem; border-radius: 10px; background: color-mix(in srgb, var(--fg) 6%, transparent); }
  .choice button { flex: 1; border: none; border-radius: 8px; padding: 0.45rem 0.6rem; font-weight: 500; color: var(--muted); background: transparent; }
  .choice button:hover { color: var(--fg); }
  .choice button[aria-checked='true'] { color: var(--fg); background: var(--bg); box-shadow: 0 1px 3px rgb(0 0 0 / 0.14); }
  @media (max-width: 400px) { .much:has(.choice) { grid-template-columns: minmax(0, 1fr); } }
  .wrong { color: var(--danger); font-size: 0.84rem; }
`

export const LOOK = `
  .words { padding-left: 0.7rem; border-left: 2px solid var(--accent); overflow-wrap: anywhere; display: -webkit-box; -webkit-box-orient: vertical; -webkit-line-clamp: 3; overflow: hidden; }
  .recorder { display: flex; flex-direction: column; justify-content: center; gap: 0.7rem; min-height: 5.6rem; }
  .recorder > p { text-align: center; }
  .record { display: inline-flex; align-items: center; gap: 0.5rem; align-self: center; padding: 0.6rem 1.3rem; border-radius: 999px; }
  .time { font-variant-numeric: tabular-nums; }
  .going { display: flex; align-items: center; gap: 0.8rem; }
  .meter { flex: 1; min-width: 0; height: 2.4rem; display: flex; align-items: center; justify-content: space-between; }
  .meter i { width: 3px; height: 8%; border-radius: 2px; background: var(--accent); }
  .away { margin-right: auto; }
  .notes { display: flex; flex-direction: column; gap: 0.35rem; }
  .notes:empty { display: none; }
  .note { padding: 0.6rem 0.75rem; border-radius: 12px; background: color-mix(in srgb, var(--fg) 4.5%, transparent); }
  .player { display: flex; align-items: center; gap: 0.7rem; }
  /* As the app's own sliders, with what was played in colour. */
  .player input { --at: 0%; appearance: none; -webkit-appearance: none; flex: 1; min-width: 0; height: 28px; margin: 0; background: none; cursor: pointer; }
  .player input::-webkit-slider-runnable-track { height: 5px; border-radius: 3px; background: linear-gradient(to right, var(--accent) var(--at), color-mix(in srgb, var(--fg) 14%, transparent) var(--at)); }
  .player input::-webkit-slider-thumb { appearance: none; -webkit-appearance: none; width: 15px; height: 15px; margin-top: -5px; border-radius: 50%; background: var(--accent); }
  .play { flex-shrink: 0; display: grid; place-items: center; width: 36px; height: 36px; padding: 0; border: none; border-radius: 50%; color: var(--accent); background: color-mix(in srgb, var(--accent) 15%, transparent); }
  .play:hover { background: color-mix(in srgb, var(--accent) 26%, transparent); }
  html.mobile .play { width: 44px; height: 44px; }
  .under { display: flex; align-items: center; gap: 0.15rem; }
  .under .ra-quiet { margin-right: auto; }
  .small { padding: 0 0.5rem; color: var(--muted); }
  .remove.sure, .remove.sure:hover { color: var(--danger); }
  .place { display: block; width: 100%; min-height: 0; margin-bottom: 0.45rem; padding: 0; border: none; text-align: left; }
  .place:hover .words { color: var(--accent); }
  section { display: flex; flex-direction: column; gap: 0.5rem; }
`

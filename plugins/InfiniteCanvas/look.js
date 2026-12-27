// The colors of things are mixed with the theme's own, so that a canvas made in a light theme reads well in a dark one.
export const LOOK = `
  .canvas { position: fixed; inset: 0; overflow: hidden; background: var(--bg); user-select: none; -webkit-user-select: none;
    --card: color-mix(in srgb, var(--fg) 5%, var(--bg)); --edge: color-mix(in srgb, var(--fg) 14%, transparent);
    --lift: 0 6px 22px rgb(0 0 0 / 0.16), 0 0 0 1px var(--edge); }
  .stage { position: absolute; inset: 0; overflow: hidden; touch-action: none; outline: none; cursor: default; }
  .stage[data-tool='hand'], .stage.space { cursor: grab; }
  .stage.panning, .stage.panning * { cursor: grabbing !important; }
  .stage[data-tool='note'], .stage[data-tool='text'], .stage[data-tool='shape'], .stage[data-tool='list'], .stage[data-tool='frame'], .stage[data-tool='line'], .stage[data-tool='pen'], .stage[data-tool='marker'], .stage[data-tool='eraser'] { cursor: crosshair; }
  .stage.dots { background-image: radial-gradient(circle at center, color-mix(in srgb, var(--fg) 20%, transparent) 1.1px, transparent 1.3px); }
  .stage.grid { background-image: linear-gradient(to right, color-mix(in srgb, var(--fg) 8%, transparent) 1px, transparent 1px), linear-gradient(to bottom, color-mix(in srgb, var(--fg) 8%, transparent) 1px, transparent 1px); }
  .stage.lines { background-image: linear-gradient(to bottom, color-mix(in srgb, var(--fg) 10%, transparent) 1px, transparent 1px); }
  .world { position: absolute; left: 0; top: 0; width: 0; height: 0; transform-origin: 0 0; }

  .c-plain { --c: var(--fg); } .c-yellow { --c: #e2b007; } .c-orange { --c: #e8833a; } .c-red { --c: #dc4c4c; } .c-pink { --c: #dd5fa0; }
  .c-purple { --c: #9266d9; } .c-blue { --c: #3f86d8; } .c-green { --c: #45a35c; } .c-gray { --c: #85847e; }

  /* ---- Things */
  .thing { position: absolute; left: 0; top: 0; }
  .stage[data-tool='select'] .thing { cursor: move; }
  .thing.line, .thing.ink, .thing.frame { pointer-events: none; }
  .thing svg { overflow: visible; }
  .words { white-space: pre-wrap; overflow-wrap: anywhere; line-height: 1.35; min-height: 1.35em; outline: none; }
  .words[contenteditable] { cursor: text; user-select: text; -webkit-user-select: text; }
  .words:empty::before { content: attr(data-hint); color: color-mix(in srgb, currentColor 40%, transparent); }
  .thing:not(.editing) .words:empty::before { visibility: hidden; }

  /* Words with Markdown or math in them (rich.js). */
  .thing .md { white-space: normal; }
  .md :is(p, ul, ol, blockquote, pre, table) { margin: 0.45em 0; }
  .md :is(h1, h2, h3, h4, h5, h6) { margin: 0.6em 0 0.3em; line-height: 1.25; font-weight: 700; font-size: 1em; }
  .md h1 { font-size: 1.5em; }
  .md h2 { font-size: 1.28em; }
  .md h3 { font-size: 1.12em; }
  .md > :first-child { margin-top: 0; }
  .md > :last-child { margin-bottom: 0; }
  .md :is(ul, ol, blockquote, pre, table) { text-align: left; }
  .md :is(ul, ol) { padding-left: 1.4em; }
  .md li > :is(ul, ol) { margin: 0; }
  .md li > p { margin: 0.2em 0; }
  .md .to-do { list-style: none; margin-left: -1.2em; }
  .md blockquote { padding-left: 0.7em; border-left: 3px solid color-mix(in srgb, currentColor 30%, transparent); }
  .md code { padding: 0.05em 0.3em; border-radius: 4px; font: 0.9em ui-monospace, 'Cascadia Mono', Consolas, monospace; background: color-mix(in srgb, currentColor 11%, transparent); }
  .md pre { padding: 0.5em 0.7em; border-radius: 6px; white-space: pre-wrap; background: color-mix(in srgb, currentColor 8%, transparent); }
  .md pre code { padding: 0; background: none; }
  .md hr { margin: 0.7em 0; border: none; border-top: 1px solid color-mix(in srgb, currentColor 30%, transparent); }
  .md table { border-collapse: collapse; }
  .md :is(th, td) { padding: 0.2em 0.6em; border: 1px solid color-mix(in srgb, currentColor 28%, transparent); }
  .md a { color: inherit; text-decoration: underline; text-underline-offset: 2px; cursor: pointer; }
  .md .math.display { display: block; margin: 0.45em 0; }
  .md .katex-display { margin: 0; }
  .md .katex svg { overflow: hidden; }
  /* In the middle of a card, a list stays a list and is in the middle as a whole. */
  :is(.note, .shape):not([data-side='left'], [data-side='right']) .md > :is(ul, ol, table, blockquote) { width: fit-content; max-width: 100%; margin-inline: auto; }

  .note { display: flex; flex-direction: column; justify-content: center; padding: 16px; border-radius: 4px 4px 18px 4px; text-align: center;
    background: color-mix(in srgb, var(--c) 30%, var(--bg)); box-shadow: 0 1px 2px rgb(0 0 0 / 0.14), 0 7px 16px -6px rgb(0 0 0 / 0.22); }
  .note.c-plain { background: var(--card); }
  .thing.text { padding: 2px 4px; color: color-mix(in srgb, var(--c) 78%, var(--fg)); }
  .shape { display: flex; flex-direction: column; justify-content: center; padding: 14px 18px; text-align: center; }
  .shape.ellipse, .shape.diamond, .shape.hexagon, .shape.star { padding: 14px 20%; }
  .shape.triangle { padding: 32% 22% 10px; }
  .shape > svg { position: absolute; inset: 0; width: 100%; height: 100%; }
  .shape > svg path { stroke: var(--c); stroke-width: 2; stroke-linejoin: round; fill: color-mix(in srgb, var(--c) 17%, var(--bg)); }
  .shape.solid > svg path { fill: var(--c); }
  .shape.none > svg path { fill: transparent; }
  .shape .words { position: relative; }
  .shape.solid .words { color: #fff; }
  .shape.solid.c-plain .words, .shape.solid.c-yellow .words { color: var(--bg); }
  .shape.solid.c-yellow .words { color: #1d1d1b; }

  .list, .quote, .person { border-radius: 12px; background: color-mix(in srgb, var(--c) 6%, var(--bg)); box-shadow: 0 0 0 1px color-mix(in srgb, var(--c) 28%, transparent), 0 5px 16px -6px rgb(0 0 0 / 0.2); }
  .list { padding: 12px 14px; }
  .list > .words { margin-bottom: 6px; font-weight: 650; }
  .task { display: flex; align-items: flex-start; gap: 0.55em; padding: 0.17em 0; }
  .task .words { flex: 1; min-width: 0; }
  .task.done .words { color: var(--muted); text-decoration: line-through; }
  .tick { flex-shrink: 0; display: grid; place-items: center; width: 1.15em; height: 1.15em; min-height: 0; margin-top: 0.1em; padding: 0; border: 1.5px solid color-mix(in srgb, var(--c) 45%, transparent); border-radius: 0.32em; font-size: inherit; color: transparent; }
  .task.done .tick { border-color: transparent; background: var(--accent); color: #fff; }
  .add-task { min-height: 0; margin-top: 2px; padding: 0.15em 0; border: none; font-size: inherit; color: var(--muted); }

  .quote { padding: 14px 16px 12px 20px; }
  .quote::before { content: ''; position: absolute; left: 8px; top: 13px; bottom: 13px; width: 3.5px; border-radius: 2px; background: var(--c); }
  .quote .words { font-family: Georgia, 'Times New Roman', serif; line-height: 1.5; }
  .quote .aside, .person .aside { margin-top: 8px; font-size: 0.87em; line-height: 1.4; white-space: pre-wrap; overflow-wrap: anywhere; color: color-mix(in srgb, var(--fg) 78%, transparent); }
  .from { display: flex; align-items: center; gap: 0.4em; margin-top: 8px; font-size: 12px; color: var(--muted); }
  .from span { flex: 1; min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
  .go { flex-shrink: 0; display: grid; place-items: center; width: 26px; height: 26px; min-height: 0; margin: -5px -6px -5px 0; padding: 0; border: none; border-radius: 7px; color: var(--muted); }
  .go:hover { background: color-mix(in srgb, var(--fg) 9%, transparent); color: var(--accent); }
  .person { padding: 14px 16px; }
  .person .top { display: flex; align-items: center; gap: 10px; }
  .person .face { flex-shrink: 0; display: grid; place-items: center; width: 36px; height: 36px; border-radius: 50%; font-weight: 650; background: color-mix(in srgb, var(--c) 18%, transparent); }
  .person .words { flex: 1; min-width: 0; font-weight: 650; }

  .frame > .field { position: absolute; inset: 0; border: 1.5px solid color-mix(in srgb, var(--c) 55%, transparent); border-radius: 10px; background: color-mix(in srgb, var(--c) 5%, transparent); }
  .frame > .words { position: absolute; left: 0; bottom: 100%; max-width: 100%; margin-bottom: 5px; padding: 2px 9px; border-radius: 7px; font-weight: 600; background: color-mix(in srgb, var(--c) 17%, var(--bg)); pointer-events: auto; }
  .thing.frame:not(.editing) > .words:empty::before { visibility: visible; }
  .frame > svg { position: absolute; inset: 0; width: 100%; height: 100%; }
  .frame > svg path { fill: none; stroke: transparent; stroke-width: 12; pointer-events: stroke; }

  .image img { display: block; width: 100%; height: 100%; border-radius: 6px; object-fit: fill; pointer-events: none; }
  .image .gone { display: grid; place-items: center; width: 100%; height: 100%; border: 1px dashed var(--edge); border-radius: 6px; color: var(--muted); }
  .ink > svg, .line > svg { position: absolute; left: 0; top: 0; width: 1px; height: 1px; }
  .ink path, .line path { fill: none; stroke: var(--c); stroke-linecap: round; stroke-linejoin: round; }
  .ink.marker path { opacity: 0.38; }
  .ink path.hit, .line path.hit { stroke: transparent; opacity: 1; pointer-events: stroke; }
  .line .dash { stroke-dasharray: 7 7; }
  .line > .words { position: absolute; transform: translate(-50%, -50%); width: max-content; max-width: 220px; padding: 2px 8px; border-radius: 7px; text-align: center; background: var(--bg); pointer-events: auto; }
  .line:not(.editing) > .words:empty { display: none; }

  /* ---- What is chosen, over the things, in sizes of the screen */
  .over { position: absolute; inset: 0; overflow: hidden; pointer-events: none; }
  .box { position: absolute; left: 0; top: 0; border: 1.5px solid var(--accent); border-radius: 2px; }
  .box.each { border-width: 1px; opacity: 0.55; }
  .box.locked { border-style: dashed; }
  .box.target { border-width: 2.5px; border-radius: 6px; }
  .pick { position: absolute; border: 1px solid var(--accent); background: color-mix(in srgb, var(--accent) 9%, transparent); }
  .guide { position: absolute; background: var(--accent); opacity: 0.75; }
  .grip { position: absolute; width: 11px; height: 11px; margin: -5.5px 0 0 -5.5px; border: 1.5px solid var(--accent); border-radius: 3px; background: var(--bg); pointer-events: auto; touch-action: none; }
  .grip::after { content: ''; position: absolute; inset: -7px; }
  .grip.side { opacity: 0; }
  .grip.end { width: 14px; height: 14px; margin: -7px 0 0 -7px; border-radius: 50%; cursor: move; }
  .turn, .link { position: absolute; display: grid; place-items: center; width: 24px; height: 24px; margin: -12px 0 0 -12px; border-radius: 50%; color: var(--accent); background: var(--bg); box-shadow: var(--lift); pointer-events: auto; touch-action: none; }
  .turn { cursor: grab; }
  .link { cursor: crosshair; opacity: 0.8; }
  .link:hover { color: #fff; background: var(--accent); opacity: 1; }
  html.mobile .grip { width: 15px; height: 15px; margin: -7.5px 0 0 -7.5px; }
  html.mobile .grip::after { inset: -12px; }
  html.mobile .turn, html.mobile .link { width: 30px; height: 30px; margin: -15px 0 0 -15px; }

  /* ---- Bars */
  .bar { position: absolute; z-index: 5; display: flex; align-items: center; gap: 2px; padding: 4px; border-radius: 13px; background: color-mix(in srgb, var(--fg) 3%, var(--bg)); box-shadow: var(--lift); }
  .bar button, .menu .choices button { flex-shrink: 0; display: inline-flex; align-items: center; justify-content: center; gap: 0.3rem; min-width: 36px; height: 36px; min-height: 0; padding: 0 0.45rem; border: none; border-radius: 9px; font-size: 0.85rem; }
  .bar button:hover:not(:disabled), .menu .choices button:hover { background: color-mix(in srgb, var(--fg) 9%, transparent); color: var(--fg); }
  .bar button.on, .menu .choices button.on { background: color-mix(in srgb, var(--accent) 16%, transparent); color: var(--accent); }
  .bar button:disabled { opacity: 0.32; }
  .bar hr { flex-shrink: 0; align-self: stretch; width: 1px; margin: 6px 3px; border: none; background: var(--edge); }
  .bar .small { min-width: 18px; margin-left: -8px; padding: 0; color: var(--muted); }
  .dot { width: 18px; height: 18px; border-radius: 50%; background: var(--c); box-shadow: inset 0 0 0 1px rgb(0 0 0 / 0.14); }
  .tools { left: 50%; bottom: 14px; max-width: calc(100% - 20px); transform: translateX(-50%); overflow-x: auto; scrollbar-width: none; }
  .tools::-webkit-scrollbar, .chosen::-webkit-scrollbar { display: none; }
  .boards { left: 12px; top: 12px; max-width: calc(100% - 130px); }
  .boards > button:first-child { min-width: 0; flex-shrink: 1; font-weight: 600; }
  .boards > button:first-child span { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
  .extra { right: 12px; top: 12px; }
  .zoom { right: 12px; bottom: 14px; }
  .zoom .level { min-width: 52px; font-variant-numeric: tabular-nums; }
  .chosen { max-width: calc(100% - 20px); overflow-x: auto; scrollbar-width: none; z-index: 6; }
  @media (max-width: 1020px) { .zoom { bottom: 66px; } }
  @media (max-width: 560px) { .zoom button:not(.fit) { display: none; } .bar.zoom { bottom: 70px; } }
  html.mobile .bar button { min-width: 42px; height: 42px; }
  html.mobile .bar .small { min-width: 22px; }

  .menu { position: absolute; z-index: 20; min-width: 200px; max-width: min(320px, calc(100% - 16px)); max-height: calc(100% - 16px); overflow-y: auto; padding: 5px; border-radius: 13px; background: color-mix(in srgb, var(--fg) 3%, var(--bg)); box-shadow: 0 12px 34px rgb(0 0 0 / 0.26), 0 0 0 1px var(--edge); }
  .menu .item { display: flex; align-items: center; gap: 0.6rem; width: 100%; min-height: 34px; padding: 0.3rem 0.65rem; border: none; border-radius: 9px; font-size: 0.86rem; text-align: left; }
  .menu .item:hover { background: color-mix(in srgb, var(--fg) 8%, transparent); color: var(--fg); }
  .menu .item.danger { color: var(--danger); }
  .menu .item.on { color: var(--accent); }
  .menu .item svg { flex-shrink: 0; color: var(--muted); }
  .menu .item span { flex: 1; min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
  .menu .item kbd { color: var(--muted); font: inherit; font-size: 0.75rem; }
  .menu hr { margin: 5px 8px; border: none; border-top: 1px solid var(--edge); }
  .menu .title { padding: 0.4rem 0.65rem 0.15rem; font-size: 0.75rem; font-weight: 600; color: var(--muted); }
  .menu .choices { display: flex; flex-wrap: wrap; gap: 2px; padding: 3px; }
  .menu input { margin: 4px 0; }
  .menu .ra-quiet { padding: 0.3rem 0.65rem; }
  html.mobile .menu .item { min-height: 44px; font-size: 0.95rem; }

  /* ---- What is in the book */
  .shelf { position: absolute; z-index: 8; top: 0; right: 0; bottom: 0; width: 310px; display: flex; flex-direction: column; background: var(--bg); border-left: 1px solid var(--edge); box-shadow: -10px 0 30px rgb(0 0 0 / 0.12); }
  .shelf header { display: flex; align-items: center; gap: 4px; padding: 10px 8px 6px 14px; }
  .shelf header h2 { flex: 1; }
  .shelf .tabs { display: flex; gap: 4px; padding: 0 12px 8px; }
  .shelf .tabs button { min-height: 0; padding: 0.3rem 0.8rem; border: none; border-radius: 999px; font-size: 0.82rem; background: color-mix(in srgb, var(--fg) 7%, transparent); }
  .shelf .tabs button.on { background: color-mix(in srgb, var(--accent) 16%, transparent); color: var(--accent); }
  .shelf .find { padding: 0 12px 8px; }
  .shelf .all { flex: 1; min-height: 0; overflow-y: auto; padding: 0 12px 12px; display: flex; flex-direction: column; gap: 7px; }
  .shelf .from-book { position: relative; flex-shrink: 0; display: block; width: 100%; min-height: 0; padding: 9px 30px 9px 15px; border: none; border-radius: 10px; font-size: 0.84rem; text-align: left; background: color-mix(in srgb, var(--fg) 5%, transparent); cursor: grab; }
  .shelf .from-book:hover { color: var(--fg); background: color-mix(in srgb, var(--fg) 9%, transparent); }
  .shelf .from-book::before { content: ''; position: absolute; left: 6px; top: 9px; bottom: 9px; width: 3px; border-radius: 2px; background: var(--c); }
  .shelf .from-book > span { display: -webkit-box; -webkit-box-orient: vertical; -webkit-line-clamp: 4; overflow: hidden; overflow-wrap: anywhere; }
  .shelf .from-book > svg { position: absolute; right: 8px; top: 9px; color: var(--accent); }
  .shelf footer { display: flex; gap: 6px; padding: 8px 12px 12px; border-top: 1px solid var(--edge); }
  .shelf footer button { flex: 1; font-size: 0.82rem; padding: 0.4rem 0.5rem; }
  .ghost-card { position: fixed; z-index: 30; width: 220px; max-height: 110px; overflow: hidden; padding: 9px 12px; border-radius: 10px; font-size: 0.82rem; background: var(--bg); box-shadow: 0 12px 30px rgb(0 0 0 / 0.3), 0 0 0 1px var(--accent); pointer-events: none; opacity: 0.92; }
  @media (max-width: 640px) { .shelf { top: auto; left: 0; width: auto; height: 52%; border-left: none; border-top: 1px solid var(--edge); border-radius: 18px 18px 0 0; box-shadow: 0 -10px 30px rgb(0 0 0 / 0.18); } }

  .first { position: absolute; left: 50%; top: 46%; width: min(420px, calc(100% - 40px)); transform: translate(-50%, -50%); text-align: center; color: var(--muted); pointer-events: none; }
  .first h2 { margin-bottom: 0.4rem; color: var(--fg); }

  /* ---- Every canvas, in the library */
  .every { display: grid; grid-template-columns: repeat(auto-fill, minmax(210px, 1fr)); gap: 12px; }
  .one { display: flex; flex-direction: column; align-items: stretch; gap: 0.5rem; min-width: 0; height: auto; padding: 10px; border: none; border-radius: 14px; text-align: left; background: color-mix(in srgb, var(--fg) 4.5%, transparent); }
  .one:hover { color: var(--fg); background: color-mix(in srgb, var(--fg) 8%, transparent); }
  .one svg { display: block; width: 100%; height: 120px; border-radius: 9px; background: var(--bg); }
  .one svg rect { fill: color-mix(in srgb, var(--c) 45%, var(--bg)); }
  .one > span { min-width: 0; }
  .one strong, .one small { display: block; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
  .one small { color: var(--muted); }
  .appear { animation: appear 200ms cubic-bezier(0.2, 0.8, 0.2, 1); }
  @keyframes appear { from { opacity: 0; translate: 0 6px; } }
`

export const LOOK = `
  /* What the app's own screens are made of: a round field to search in, covers, grey cards, and round buttons. */
  .find { flex: 0 1 320px; display: flex; align-items: center; gap: 0.5rem; height: 36px; padding: 0 0.9rem; border-radius: 999px; color: var(--muted); background: color-mix(in srgb, var(--fg) 7%, transparent); border: 1px solid transparent; transition: border-color 120ms ease, background-color 120ms ease; }
  .find:focus-within { border-color: color-mix(in srgb, var(--fg) 22%, transparent); background: transparent; }
  .find svg { flex-shrink: 0; }
  .find input[type='search'] { width: 100%; min-width: 0; padding: 0; border: none; border-radius: 0; background: none; font-size: 0.85rem; }
  .pick-top > input[type='search'] { height: 36px; border-radius: 999px; padding-inline: 0.9rem; font-size: 0.85rem; }
  .face { flex-shrink: 0; display: grid; place-items: center; overflow: hidden; border-radius: 10px; color: var(--muted); background: color-mix(in srgb, var(--fg) 6%, transparent); box-shadow: 0 1px 2px rgb(0 0 0 / 0.12), 0 6px 18px rgb(0 0 0 / 0.08); transition: transform 160ms ease, box-shadow 160ms ease; }
  .face img { width: 100%; height: 100%; object-fit: contain; background: #fff; }
  .tool { display: flex; align-items: center; gap: 0.65rem; width: 100%; min-height: 34px; padding: 0.3rem 0.6rem; border: none; border-radius: 8px; text-align: left; font-size: 0.88rem; }
  .tool svg { flex-shrink: 0; color: var(--muted); }
  .tool span { min-width: 0; }
  .tool b { display: block; font-weight: 400; }
  .tool small { display: block; font-size: 0.78rem; color: var(--muted); }
  .tool:hover { color: var(--fg); background: color-mix(in srgb, var(--fg) 8%, transparent); }
  .tool:hover svg { color: var(--fg); }
  .tool.long { align-items: flex-start; padding-block: 0.45rem; }
  .tool.long b { font-weight: 600; }
  .tool.long svg { margin-top: 0.1rem; }
  .cards { min-width: 0; display: flex; flex-direction: column; gap: 0.7rem; }
  .cards section, .panel-body > * { border-radius: 14px; background: color-mix(in srgb, var(--fg) 4.5%, transparent); }
  .cards h2 { font-size: 0.95rem; font-weight: 600; }
  .groups button { border: none; color: var(--muted); font-weight: 500; }
  .groups button:hover { color: var(--fg); }

  /* The first page */
  .ra-page.holds { display: block; padding: 0; overflow: hidden; }
  .ra-page.home { padding: 0.5rem max(2rem, calc(50% - 700px)) 3rem; gap: 1.3rem; }
  .home-top { display: flex; align-items: center; justify-content: space-between; gap: 0.8rem; }
  .every { border-radius: 999px; }
  .shelf { display: flex; gap: 1.1rem; overflow-x: auto; min-height: 232px; margin: -6px -6px 0; padding: 6px 6px 0.6rem; scrollbar-width: thin; }
  .one { flex: 0 0 122px; min-width: 0; display: flex; flex-direction: column; align-items: stretch; gap: 0.1rem; padding: 0; border: none; text-align: left; }
  .one .face { width: 122px; aspect-ratio: 2 / 3; margin-bottom: 0.5rem; }
  .one b, .one small { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
  .one b { font-size: 0.9rem; font-weight: 600; }
  .one small { font-size: 0.8rem; color: var(--muted); }
  .one:hover { color: var(--fg); }
  @media (hover: hover) { .one:hover b { color: var(--accent); } .one:not(.new):hover .face { transform: translateY(-3px); box-shadow: 0 2px 4px rgb(0 0 0 / 0.14), 0 12px 28px rgb(0 0 0 / 0.14); } }
  .one.new .face { background: transparent; box-shadow: inset 0 0 0 1.5px color-mix(in srgb, var(--muted) 60%, transparent); color: var(--fg); }
  .one.new:hover .face { box-shadow: inset 0 0 0 1.5px var(--accent); color: var(--accent); }
  .home .index { display: grid; grid-template-columns: 168px minmax(0, 1fr); gap: 1.5rem; align-items: start; }
  .home .groups { position: sticky; top: 0.4rem; display: flex; flex-direction: column; gap: 1px; margin-left: -0.6rem; }
  .home .groups button { display: flex; align-items: center; gap: 0.65rem; min-height: 0; padding: 0.42rem 0.7rem; border-radius: 9px; text-align: left; font-size: 0.88rem; white-space: nowrap; }
  .home .groups .ic { display: grid; }
  .home .groups button.active { color: var(--fg); font-weight: 600; background: color-mix(in srgb, var(--accent) 14%, transparent); }
  .home .groups button.active svg { color: var(--accent); }
  .home .cards section { scroll-margin-top: 0.4rem; padding: 0.9rem 0.6rem 0.7rem; }
  .home .cards h2 { padding: 0 0.6rem 0.45rem; }
  .home .tools { display: grid; grid-template-columns: repeat(auto-fill, minmax(205px, 1fr)); gap: 1px 0.4rem; }

  /* The desk, as the reader is: a bar above and one below, the page between them, and a card that floats beside it. */
  .ra-page.desk { --line: color-mix(in srgb, var(--fg) 9%, transparent); display: grid; grid-template: 'top top' auto 'stage panel' minmax(0, 1fr) 'low low' auto / minmax(0, 1fr) 372px; padding: 0; gap: 0; overflow: hidden; }
  .top, .low { z-index: 3; display: flex; align-items: center; gap: 0.25rem; min-height: 45px; padding: 0.25rem 0.75rem; background: var(--bg); }
  .top { grid-area: top; border-bottom: 1px solid var(--line); box-shadow: 0 2px 14px rgb(0 0 0 / 0.06); }
  .low { grid-area: low; min-height: 41px; border-top: 1px solid var(--line); box-shadow: 0 -2px 14px rgb(0 0 0 / 0.06); font-size: 0.85rem; }
  .top .gap { flex: 1; }
  .top .all { padding-left: 0.3rem; font-size: 0.92rem; }
  .views[aria-pressed='true'] { color: var(--accent); background: color-mix(in srgb, var(--accent) 16%, transparent); }
  .zoom, .where { display: flex; align-items: center; }
  .top .percent { min-width: 3.4rem; justify-content: center; padding: 0; color: var(--muted); font-variant-numeric: tabular-nums; }
  .top .live { display: flex; align-items: center; gap: 0.45rem; margin-left: 0.7rem; padding: 0.35rem 0.9rem; border-radius: 999px; font-weight: 600; }
  .top .live[hidden] { display: none; }
  .top .live i { width: 8px; height: 8px; border-radius: 50%; background: var(--muted); }
  .top .live[aria-pressed='true'] { color: var(--accent); border-color: var(--accent); }
  .top .live[aria-pressed='true'] i { background: var(--accent); }
  .top .live + .save { margin-left: 0.4rem; }
  .looks button:hover:not([aria-pressed='true']) { color: var(--fg); border-color: color-mix(in srgb, var(--muted) 45%, transparent); }
  .top .save { margin-left: 0.7rem; padding: 0.35rem 1.1rem; border-radius: 999px; }
  .who { min-width: 0; display: flex; flex-direction: column; }
  .low .who { flex-direction: row; flex: 1 1 0; min-width: 0; display: flex; align-items: baseline; gap: 0.6rem; margin-left: 0.3rem; white-space: nowrap; }
  .low h1 { flex: 0 1 auto; overflow: hidden; text-overflow: ellipsis; font-size: 0.85rem; font-weight: 400; }
  .low p { flex: 0 1 auto; min-width: 0; overflow: hidden; text-overflow: ellipsis; font-size: 0.78rem; }
  .where { flex: 1 1 0; gap: 1rem; justify-content: flex-end; }
  .desk input[type='range'] { appearance: none; height: 24px; margin: 0; background: none; cursor: pointer; }
  .through { flex: 0 1 460px; min-width: 60px; }
  .desk input[type='range']::-webkit-slider-runnable-track { height: 4px; border-radius: 2px; background: color-mix(in srgb, var(--fg) 16%, transparent); }
  .desk input[type='range']::-webkit-slider-thumb { appearance: none; width: 12px; height: 12px; margin-top: -4px; border: none; border-radius: 50%; background: var(--accent); }
  .desk input[type='range']::-moz-range-track { height: 4px; border-radius: 2px; background: color-mix(in srgb, var(--fg) 16%, transparent); }
  .desk input[type='range']::-moz-range-thumb { width: 12px; height: 12px; border: none; border-radius: 50%; background: var(--accent); }
  .of { display: flex; align-items: center; gap: 0.3rem; color: var(--muted); font-variant-numeric: tabular-nums; white-space: nowrap; }
  .desk input.number { width: 2.5rem; height: 26px; padding: 0; border-radius: 7px; text-align: center; font-size: 0.85rem; color: inherit; background: none; }
  .desk input.number:hover, .desk input.number:focus { color: var(--fg); background: color-mix(in srgb, var(--fg) 7%, transparent); }
  .stage { grid-area: stage; position: relative; min-width: 0; min-height: 0; display: flex; }
  .stage > * { flex: 1; min-width: 0; min-height: 0; }
  .empty { display: flex; flex-direction: column; align-items: center; justify-content: center; gap: 0.7rem; color: var(--muted); }
  .sheet { position: relative; display: flex; flex-direction: column; }
  .room { flex: 1; min-height: 0; overflow: auto; padding: 16px; outline: none; display: flex; }
  .holder { position: relative; flex-shrink: 0; margin: auto; background: #fff; box-shadow: 0 0 0 1px rgb(0 0 0 / 0.05), 0 1px 2px rgb(0 0 0 / 0.1), 0 6px 18px rgb(0 0 0 / 0.08); }
  .picture { position: absolute; inset: 0; color: #555; }
  .picture canvas { display: block; width: 100%; height: 100%; }
  .badge { margin-right: 0.4rem; padding: 0.1rem 0.6rem; border-radius: 999px; font-size: 0.75rem; color: var(--accent); background: color-mix(in srgb, var(--accent) 14%, transparent); }
  .layer-hint { position: absolute; left: 50%; bottom: 18px; translate: -50% 0; max-width: 92%; padding: 0.4rem 1rem; border-radius: 999px; font-size: 0.85rem; color: var(--bg); background: color-mix(in srgb, var(--fg) 88%, transparent); pointer-events: none; }

  .grid { overflow-y: auto; display: grid; grid-auto-rows: max-content; grid-template-columns: repeat(auto-fill, minmax(136px, 1fr)); align-content: start; gap: 0.6rem; padding: 1.1rem; }
  .leaf { display: flex; flex-direction: column; align-items: center; gap: 0.5rem; padding: 0.4rem; border: none; border-radius: 10px; font-size: 0.8rem; color: var(--muted); touch-action: pan-y; }
  .leaf .small { flex-shrink: 0; display: grid; place-items: center; width: 100%; height: 164px; }
  .leaf canvas { max-width: 100%; max-height: 158px; border-radius: 6px; background: #fff; box-shadow: 0 1px 2px rgb(0 0 0 / 0.14), 0 5px 14px rgb(0 0 0 / 0.1); outline: 3px solid transparent; outline-offset: 2px; transition: transform 160ms ease, box-shadow 160ms ease, outline-color 140ms ease; }
  .leaf:hover { color: var(--fg); }
  @media (hover: hover) { .leaf:hover canvas { transform: translateY(-3px); box-shadow: 0 2px 4px rgb(0 0 0 / 0.14), 0 10px 24px rgb(0 0 0 / 0.14); } }
  .leaf[aria-selected='true'] { color: var(--accent); font-weight: 600; }
  .leaf[aria-selected='true'] canvas { outline-color: var(--accent); }
  .sorts .leaf { cursor: grab; }
  .leaf.moving { cursor: grabbing; }
  .leaf.moving canvas { opacity: 0.6; outline-color: color-mix(in srgb, var(--accent) 50%, transparent); }

  /* The card beside the page, as the reader's settings are */
  .panel { grid-area: panel; min-height: 0; margin: 0.75rem 0.75rem 0.75rem 0; display: flex; flex-direction: column; overflow: hidden; border-radius: 14px; background: var(--bg); border: 1px solid color-mix(in srgb, var(--muted) 30%, transparent); box-shadow: 0 14px 40px rgb(0 0 0 / 0.14); font-size: 0.85rem; }
  .panel .groups { position: relative; flex-shrink: 0; display: grid; grid-template-columns: repeat(5, 1fr); gap: 3px 2px; padding: 0.45rem 0.4rem 0.4rem; border-bottom: 1px solid color-mix(in srgb, var(--muted) 18%, transparent); }
  .panel .groups button { min-width: 0; display: flex; flex-direction: column; align-items: center; gap: 3px; padding: 0.2rem 0 0.15rem; font-size: 0.7rem; font-weight: 600; }
  .panel .groups .ic { display: grid; place-items: center; width: 44px; height: 26px; border-radius: 13px; transition: background 220ms ease, color 220ms ease; }
  .panel .groups button:hover .ic { background: color-mix(in srgb, var(--fg) 7%, transparent); }
  .panel .groups button.active { color: var(--fg); }
  .panel .groups button.active .ic { color: var(--accent); background: color-mix(in srgb, var(--accent) 16%, transparent); }
  .panel-find { flex-shrink: 0; display: flex; padding: 0.7rem 0.7rem 0; }
  .panel-find .find { flex: 1; }
  .panel > .cards { flex: 1; min-height: 0; overflow-y: auto; gap: 0.6rem; padding: 0.7rem; }
  .panel .cards section { flex-shrink: 0; padding: 0.7rem 0.3rem 0.35rem; }
  .panel .cards h2 { padding: 0 0.6rem 0.3rem; font-size: 0.85rem; color: var(--muted); }
  .panel .tools { display: flex; flex-direction: column; }
  .panel-in { flex: 1; min-height: 0; overflow-y: auto; display: flex; flex-direction: column; gap: 0.7rem; padding: 0.6rem 0.7rem 0.9rem; }
  .panel-top { display: flex; align-items: flex-start; gap: 0.2rem; }
  .panel-top > div { padding-top: 0.3rem; }
  .panel-top > div:first-child { padding-left: 0.4rem; }
  .panel-top h2 { font-size: 0.95rem; font-weight: 600; }
  .panel-body { display: flex; flex-direction: column; gap: 0.6rem; }
  .panel-body > * { padding: 0.8rem 0.85rem; }
  .panel-body > p { background: none; padding-block: 0.1rem; }
  .panel-body > :not(p):not(:has(input, select, textarea, button, p)) { display: none; }
  .panel-foot { flex-shrink: 0; display: flex; flex-direction: column; gap: 0.55rem; padding: 0.6rem 0.7rem; border-top: 1px solid color-mix(in srgb, var(--muted) 18%, transparent); }
  .acts { display: flex; justify-content: flex-end; align-items: center; gap: 0.4rem; }
  .acts .ghost { margin-right: auto; color: var(--muted); }
  .apply { min-width: 7rem; padding: 0.45rem 1.2rem; border-radius: 999px; }
  .acts > button:not(.ghost):not(.apply) { border-radius: 999px; }
  .trouble { padding: 0.5rem 0.7rem; border-radius: 10px; font-size: 0.82rem; color: var(--danger); background: color-mix(in srgb, var(--danger) 10%, transparent); }
  .progress { display: flex; align-items: center; gap: 0.6rem; }
  .bar-of { flex: 1; height: 4px; border-radius: 2px; overflow: hidden; background: color-mix(in srgb, var(--fg) 12%, transparent); }
  .bar-of b { display: block; height: 100%; background: var(--accent); transition: width 200ms ease; }
  .panel-body :is(input[type='text'], input[type='number'], input[type='password'], input:not([type]), select, textarea) { min-height: 34px; padding: 0.35rem 0.6rem; border-radius: 8px; font-size: 0.85rem; background: var(--bg); border-color: color-mix(in srgb, var(--muted) 40%, transparent); }
  .panel-body :is(input, select, textarea):focus { border-color: var(--accent); }

  .fields { display: grid; grid-template-columns: 1fr 1fr; gap: 0.8rem 0.7rem; }
  .fields > * { grid-column: 1 / -1; min-width: 0; }
  .fields > .half { grid-column: auto; }
  .fields textarea { min-height: 3.4rem; }
  .short input { width: 8rem; }
  .ra-field-label { display: flex; justify-content: space-between; }
  .ra-field-label output { font-variant-numeric: tabular-nums; font-weight: 500; }
  .switch { display: flex; align-items: center; justify-content: space-between; gap: 0.8rem; cursor: pointer; }
  .with-unit { position: relative; display: block; }
  .with-unit i { position: absolute; right: 0.7rem; top: 50%; translate: 0 -50%; font-style: normal; font-size: 0.8rem; color: var(--muted); pointer-events: none; }
  .with-unit input { appearance: textfield; }
  .with-unit input::-webkit-inner-spin-button { display: none; }
  /* One of a few: as the app's own, a tint for each and a ring around the one chosen. */
  .choices { display: grid; grid-auto-flow: column; grid-auto-columns: minmax(0, auto); gap: 0.3rem; }
  .choices button { min-width: 0; min-height: 0; padding: 0.38rem 0.4rem; border: 1px solid transparent; border-radius: 10px; font-size: 0.82rem; white-space: nowrap; background: color-mix(in srgb, var(--fg) 7%, transparent); transition: border-color 200ms ease, color 200ms ease, transform 120ms ease; }
  .choices button:hover { color: var(--accent); }
  .choices button:active { transform: scale(0.96); }
  .choices button[aria-checked='true'] { color: var(--accent); border-color: var(--accent); }
  .colors { display: flex; align-items: center; gap: 0.4rem; flex-wrap: wrap; min-height: 34px; }
  .colors input[type='color'] { appearance: none; width: 34px; height: 30px; padding: 0; border: 1px solid color-mix(in srgb, var(--fg) 20%, transparent); border-radius: 8px; overflow: hidden; background: none; cursor: pointer; }
  .colors input::-webkit-color-swatch-wrapper { padding: 0; }
  .colors input::-webkit-color-swatch { border: none; }
  .hex { font-size: 0.82rem; color: var(--muted); font-variant-numeric: tabular-nums; }
  .hex:empty { display: none; }
  .dot { width: 22px; height: 22px; min-height: 0; padding: 0; border-radius: 50%; border: 1px solid color-mix(in srgb, var(--fg) 22%, transparent); }
  .dot[aria-pressed='true'] { outline: 2px solid var(--accent); outline-offset: 2px; }
  .offered { display: flex; flex-direction: column; gap: 0.4rem; }
  .offers { display: flex; flex-wrap: wrap; gap: 0.3rem; }
  .offers button { min-height: 0; border: none; font-size: 0.78rem; padding: 0.15rem 0.6rem; }
  .ticks { display: flex; flex-direction: column; gap: 0.35rem; }
  .tick { display: flex; align-items: center; gap: 0.5rem; }
  .tick input { accent-color: var(--accent); width: 1rem; height: 1rem; }
  input[type='password'] { width: 100%; padding: 0.5rem 0.65rem; border-radius: 10px; font: inherit; color: var(--fg); background: color-mix(in srgb, var(--fg) 6%, transparent); border: 1px solid transparent; outline: none; }
  input[aria-invalid] { border-color: var(--danger) !important; }
  .files { list-style: none; margin: 0; padding: 0; display: flex; flex-direction: column; gap: 0.25rem; }
  .files li { display: flex; align-items: center; gap: 0.1rem; padding: 0.15rem 0.2rem 0.15rem 0.65rem; border-radius: 8px; background: color-mix(in srgb, var(--fg) 6%, transparent); }
  .files li span { flex: 1; min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; font-size: 0.85rem; }
  .files .nav { width: 28px; height: 28px; min-height: 0; }
  .from { display: flex; gap: 0.4rem; }
  .from button, .sign-slot button, .pick-top button { display: inline-flex; align-items: center; justify-content: center; gap: 0.4rem; white-space: nowrap; }
  .from button { flex: 1; }
  .sign-slot { display: flex; flex-wrap: wrap; align-items: center; gap: 0.5rem; }
  .my-sign { flex: 1 0 100%; display: grid; place-items: center; height: 96px; padding: 0.6rem; border-radius: 10px; background: #fff; font-size: 2rem; }
  .my-sign > * { max-width: 100%; max-height: 76px; }

  .looks { display: flex; gap: 6px; }
  .looks button { flex: 1; font-family: Georgia, 'Times New Roman', serif; font-size: 1.02rem; }
  .looks .is-bold { font-weight: 700; }
  .looks .is-italic { font-style: italic; }
  .looks [aria-pressed='true'] { color: var(--accent); border-color: var(--accent); background: color-mix(in srgb, var(--accent) 12%, transparent); }

  /* What is put on the page */
  .layer { position: absolute; inset: 0; user-select: none; -webkit-user-select: none; }
  .layer[data-mode=''] { pointer-events: none; }
  .layer[data-mode='box'], .layer[data-mode='ink'] { cursor: crosshair; touch-action: none; }
  .layer[data-mode='words'] { cursor: text; touch-action: none; }
  .layer[data-mode='text'] { cursor: text; }
  .layer[data-mode='crop'] { overflow: hidden; touch-action: none; }
  .item { position: absolute; touch-action: none; cursor: move; outline: none; color: #1a1a1a; }
  .item .fills { position: absolute; inset: 0; width: 100%; height: 100%; pointer-events: none; }
  .item .over { overflow: visible; }
  .item.chosen { box-shadow: 0 0 0 1.5px var(--accent); }
  .item:hover:not(.chosen) { box-shadow: 0 0 0 1px color-mix(in srgb, var(--accent) 50%, transparent); }
  .is-ink { cursor: pointer; }
  .is-ink.marker { mix-blend-mode: multiply; }
  .is-link { background: rgb(37 99 201 / 0.14); box-shadow: 0 0 0 1px rgb(37 99 201 / 0.6); }
  .is-addFields { background: rgb(37 99 201 / 0.1); box-shadow: 0 0 0 1px rgb(37 99 201 / 0.6); }
  .is-cover { box-shadow: 0 0 0 1px rgb(0 0 0 / 0.3); }
  .said { position: absolute; inset: 0; display: flex; align-items: center; padding: 0 4px; overflow: hidden; font-size: 12px; line-height: 1.1; color: #2563c9; white-space: nowrap; }
  .stamp { position: absolute; inset: 0; display: flex; flex-direction: column; align-items: center; justify-content: center; border-style: solid; opacity: 0.9; line-height: 1.05; font-family: 'pdf-bold', sans-serif; }
  .stamp small { font-family: 'pdf-sans', sans-serif; }
  .signed { position: absolute; left: 0; bottom: 0; line-height: 1.25; white-space: nowrap; }
  .typed { min-width: 6px; line-height: 1.25; white-space: pre-wrap; overflow-wrap: anywhere; text-rendering: geometricPrecision; font-weight: 400; outline: none; cursor: text; user-select: text; -webkit-user-select: text; }
  .typed b { font-weight: 700; }
  .is-lines { cursor: text; isolation: isolate; }
  .under { position: absolute; z-index: -1; pointer-events: none; }
  .line { position: absolute; min-height: 0; padding: 0; border: none; border-radius: 2px; }
  .line[hidden] { display: none; }
  .line:hover, .line:focus-visible { background: color-mix(in srgb, var(--accent) 12%, transparent); box-shadow: 0 0 0 1px var(--accent); }
  .marked i { position: absolute; }
  .as-highlight i { background: var(--of); mix-blend-mode: multiply; border-radius: 1px; }
  .as-highlight { mix-blend-mode: multiply; }
  .as-underline i { border-bottom: 1.5px solid var(--of); }
  .as-strike i { background: linear-gradient(var(--of), var(--of)) 0 54% / 100% 1.5px no-repeat; }
  .as-squiggle i { background: radial-gradient(circle at 50% -2px, transparent 3px, var(--of) 3px 4px, transparent 4.5px) 0 100% / 7px 4px repeat-x; }
  .as-redact i { background: var(--of); }
  .marked.chosen i { outline: 1.5px solid var(--accent); }
  .grip { position: absolute; width: 22px; height: 22px; margin: -11px; touch-action: none; }
  .grip::after { content: ''; position: absolute; inset: 6px; border-radius: 50%; background: #fff; box-shadow: 0 0 0 1.5px var(--accent); }
  .grip[data-side*='n'] { top: 0; } .grip[data-side*='s'] { top: 100%; } .grip[data-side*='w'] { left: 0; } .grip[data-side*='e'] { left: 100%; }
  .grip[data-side='nw'], .grip[data-side='se'] { cursor: nwse-resize; } .grip[data-side='ne'], .grip[data-side='sw'] { cursor: nesw-resize; }
  .grip.moves { left: -2px; top: 50%; cursor: move; }
  .grip.widens { left: calc(100% + 2px); top: 50%; cursor: ew-resize; }
  .grip.widens::after { inset: 3px 8px; border-radius: 4px; }
  .away { position: absolute; left: 100%; top: 0; translate: 6px -26px; z-index: 2; display: grid; place-items: center; width: 22px; height: 22px; min-height: 0; padding: 0; border: none; border-radius: 50%; color: #fff; background: #333; cursor: pointer; }
  .away:hover { color: #fff; background: var(--danger); }
  html.mobile .grip { width: 40px; height: 40px; margin: -20px; }
  html.mobile .grip::after { inset: 13px; }
  html.mobile .away { width: 32px; height: 32px; translate: 4px -38px; }
  .cut { position: absolute; cursor: move; outline: 1.5px solid #fff; box-shadow: 0 0 0 3px var(--accent), 0 0 0 9999px rgb(0 0 0 / 0.42); }
  .cut i { position: absolute; width: 26px; height: 26px; margin: -13px; }
  .cut i::after { content: ''; position: absolute; inset: 7px; border-radius: 50%; background: #fff; box-shadow: 0 0 0 1.5px var(--accent); }
  .cut i[data-side*='n'] { top: 0; } .cut i[data-side*='s'] { top: 100%; } .cut i[data-side*='w'] { left: 0; } .cut i[data-side*='e'] { left: 100%; }
  .cut i[data-side='n'], .cut i[data-side='s'] { left: 50%; cursor: ns-resize; } .cut i[data-side='e'], .cut i[data-side='w'] { top: 50%; cursor: ew-resize; }
  .cut i[data-side='nw'], .cut i[data-side='se'] { cursor: nwse-resize; } .cut i[data-side='ne'], .cut i[data-side='sw'] { cursor: nesw-resize; }

  /* Dialogs */
  .ra-dialog form { display: flex; flex-direction: column; gap: 0.8rem; }
  .pick-top { display: flex; align-items: center; justify-content: space-between; gap: 0.7rem; }
  .picks { display: flex; flex-direction: column; max-height: 430px; overflow-y: auto; }
  .pick { flex-shrink: 0; flex-direction: row-reverse; }
  .pick .face { flex: 0 0 34px !important; width: 34px; height: 48px; border-radius: 5px; box-shadow: 0 1px 3px rgb(0 0 0 / 0.16); }
  .pick .who b { font-weight: 500; }
  .pad-box { position: relative; border-radius: 12px; overflow: hidden; background: #fff; box-shadow: 0 0 0 1px color-mix(in srgb, var(--fg) 14%, transparent); }
  .pad { display: block; width: 100%; aspect-ratio: 1040 / 380; touch-action: none; cursor: crosshair; }
  .base { position: absolute; left: 8%; right: 8%; bottom: 24%; border-bottom: 1.5px solid #ccd; pointer-events: none; }
  .pad-foot { display: flex; align-items: center; justify-content: space-between; min-height: 34px; }
  .written { display: flex; flex-direction: column; gap: 0.6rem; }
  .sample { height: 84px; overflow: hidden; background: #fff; font-size: 2.4rem; line-height: 1.2; white-space: nowrap; }
  .sample[aria-pressed='true'] { border-color: var(--accent); box-shadow: 0 0 0 1px var(--accent); }
  .mades { display: flex; flex-direction: column; gap: 0.9rem; max-height: 480px; overflow-y: auto; }
  .made .who { flex: 1 1 200px; }
  .made .who b { overflow-wrap: anywhere; }
  .made-top { display: flex; align-items: center; flex-wrap: wrap; gap: 0.4rem; }
  .made .words { margin-top: 0.5rem; font-family: ui-monospace, Consolas, monospace; font-size: 0.78rem; white-space: pre-wrap; }
  .state { display: inline-flex; align-items: center; gap: 0.3rem; font-size: 0.78rem; color: var(--accent); }
  .state:empty { display: none; }
  .saved { display: flex; align-items: center; gap: 0.6rem; padding: 0.6rem 0; }
  .saved svg { flex-shrink: 0; color: var(--accent); }
  .waits { margin: auto; display: flex; flex-direction: column; align-items: center; gap: 0.9rem; color: var(--muted); }
  .waits i { width: 26px; height: 26px; border-radius: 50%; border: 2.5px solid color-mix(in srgb, var(--fg) 14%, transparent); border-top-color: var(--accent); animation: turns 800ms linear infinite; }
  @keyframes turns { to { rotate: 1turn; } }

  /* On a phone the groups go along the top, and what a tool asks for comes up from below the page. */
  html.mobile .find { height: 46px; }
  html.mobile .find input[type='search'] { font-size: 1rem; }
  html.mobile .tool { min-height: 44px; }
  @media (max-width: 760px) {
    .ra-page.home { padding: 0.5rem 1rem 2.5rem; gap: 1rem; }
    .home-top .find { flex: 1; }
    .home .index { display: block; }
    .home .groups { top: -0.5rem; z-index: 2; flex-direction: row; gap: 0.3rem; margin: 0 -1rem; padding: 0.5rem 1rem; overflow-x: auto; scrollbar-width: none; background: var(--bg); }
    .home .groups button { flex-shrink: 0; min-height: 38px; padding: 0.3rem 0.85rem; border-radius: 999px; background: color-mix(in srgb, var(--fg) 6%, transparent); }
    .home .cards section { scroll-margin-top: 3.4rem; }
    .home .tools { grid-template-columns: repeat(auto-fill, minmax(150px, 1fr)); }
    .home .cards .tool { font-size: 0.88rem; line-height: 1.25; }
    .ra-page.desk { grid-template: 'top' auto 'stage' minmax(0, 1fr) 'low' auto 'panel' minmax(0, 44%) / minmax(0, 1fr); }
    .desk .low[hidden] + .panel { grid-row: low / panel; }
    .panel .groups { display: flex; overflow-x: auto; scrollbar-width: none; }
    .panel .groups button { flex: 0 0 54px; }
    .panel { margin: 0; border-width: 0; border-radius: 18px 18px 0 0; box-shadow: 0 -4px 24px rgb(0 0 0 / 0.16); z-index: 4; }
    .low { box-shadow: none; min-height: 44px; padding-block: 0; }
    .low .who { display: none; }
    .top { padding-inline: 0.3rem 0.7rem; }
    .top .all span { display: none; }
    .room { padding: 10px; }
  }
`

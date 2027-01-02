<div align="center">

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="assets/plugins-lockup-dark.svg">
  <img src="assets/plugins-lockup-light.svg" alt="Readahead plugins" width="520">
</picture>

**Plugins that make Readahead yours**

[![plugins](https://img.shields.io/badge/see%20them%20all-plugins.readaheadnow.com-a4202a?style=flat-square)](https://plugins.readaheadnow.com/)
[![release](https://img.shields.io/github/v/release/TimurCravtov/Readahead?style=flat-square&color=a4202a&logo=github&logoColor=white&label=readahead)](https://github.com/TimurCravtov/Readahead/releases/latest)
[![written in](https://img.shields.io/badge/written%20in-plain%20JavaScript-2d2d2d?style=flat-square)](#plugin-format)
[![new plugins](https://img.shields.io/badge/new%20plugins-welcome-2d2d2d?style=flat-square)](#contributing)

Small programs that add to your ebook reader · the code of each one is read before it gets in
<br>**[See and search the plugins](https://plugins.readaheadnow.com/)** · [Make your own](#plugin-format) · [Try Readahead](https://online.readaheadnow.com) · [Download it](https://github.com/TimurCravtov/Readahead/releases/latest) · [Website](https://readaheadnow.com/)

</div>

## Contents

- [About](#about)
- [Plugins](#plugins)
- [Layout](#layout)
- [Plugin format](#plugin-format)
- [What a plugin can do](#what-a-plugin-can-do)
- [Trying your plugin](#trying-your-plugin)
- [How it runs](#how-it-runs)
- [Plugin README](#plugin-readme)
- [Permissions](#permissions)
- [UI classes](#ui-classes)
- [Data types](#data-types)
- [Rules](#rules)
- [Verified plugins](#verified-plugins)
- [Contributing](#contributing)
  - [Adding a plugin](#adding-a-plugin)
  - [Updating or removing one](#updating-or-removing-one)
  - [What is checked](#what-is-checked)
  - [Not accepted, or taken out](#not-accepted-or-taken-out)
  - [When the API lacks something](#when-the-api-lacks-something)
  - [Issues](#issues)

## About

This repository is the plugin store for [Readahead](https://github.com/TimurCravtov/Readahead), an ebook reader for computers and phones. [Try it live](https://online.readaheadnow.com) or [download it](https://github.com/TimurCravtov/Readahead/releases/latest).

## Plugins

They are on [the store's website](https://plugins.readaheadnow.com/) too, with their banners, what each may do, and a search. It is made from this folder: a plugin that is merged shows up there by itself.

| Plugin | What it does |
| --- | --- |
| [BookTranslator](plugins/BookTranslator) | Translates EPUB, FB2, TXT, and Markdown books offline on your device into a new EPUB. |
| [Dictionary](plugins/Dictionary) | Looks up a word while you read, and keeps the ones worth remembering. |
| [DiscordPresence](plugins/DiscordPresence) | Shows the book you are reading on your Discord profile. |
| [EInkTheme](plugins/EInkTheme) | Makes the whole app clear on an e-ink screen: black on white, and nothing that moves. |
| [FixationReader](plugins/FixationReader) | Bolds the first letters of every word, like bionic reading. |
| [Flashcards](plugins/Flashcards) | Makes flashcards from words and highlights, asks you them when it is time, and saves them for Anki. |
| [InfiniteCanvas](plugins/InfiniteCanvas) | An endless canvas for each book, for notes, arrows, drawings and pictures next to your highlights. |
| [KOReaderSync](plugins/KOReaderSync) | Keeps your place in a book the same here and in KOReader on your e-reader. |
| [Library3D](plugins/Library3D) | Your library as a cozy room to walk around in, with a fire, rain and a cat. |
| [MetadataEnricher](plugins/MetadataEnricher) | Fills in the author, series, date and description your books lack, from Open Library. |
| [ObsidianNotes](plugins/ObsidianNotes) | Puts your highlights and notes into your Obsidian vault, in a format of your own, and keeps them up to date. |
| [PDFAnnotate](plugins/PDFAnnotate) | Write, draw and highlight on the pages of a PDF while you read, and save it in the PDF. |
| [PdfToEpub](plugins/PdfToEpub) | Makes a PDF into an EPUB that flows, reads scanned pages, saves them as a searchable PDF, and cuts pictures out of them. |
| [PdfTools](plugins/PdfTools) | 103 tools for PDFs: join, split, crop, sign, fill in, highlight, black out, change the text, read scans, make smaller, lock and convert. |
| [PixelRpg](plugins/PixelRpg) | Your library page in pixels, like an old RPG, with a hero who levels up as you read. |
| [ReadingGoal](plugins/ReadingGoal) | A goal for each day, in minutes, pages or words, and one for the year, in books. |
| [TerminalTheme](plugins/TerminalTheme) | Makes the whole app look like a terminal, in green, amber or white. |
| [VoiceNotes](plugins/VoiceNotes) | Records a voice note on a sentence, and plays it back where you left it. |
| [XpTheme](plugins/XpTheme) | Makes the whole app look like a computer of 2001, in blue, olive green or silver. |

## Layout

Every plugin lives in its own folder under `plugins/`:

```
plugins/
  MyPlugin/
    manifest.json
    main.js
    README.md
    banner.png
```

The folder name is the plugin's name in PascalCase: `FixationReader`, not `fixation-reader` or `fixationReader`. It must match the `id` in `manifest.json`.

All four files are required.

### Banner

`banner.png` is the picture shown for the plugin in the store and in Readahead's plugin list.

- It must be 16:9, and 1280 by 720 pixels is the size to use. Anything smaller than 640 by 360 is rejected.
- It must be a PNG, and no larger than 500 KB.
- It should show the plugin's name, and not use the Readahead logo as if it were the plugin's own.

## Plugin format

A plugin is plain JavaScript, with nothing to build. `manifest.json` names it and lists what it may use:

```json
{
  "id": "MyPlugin",
  "name": "My plugin",
  "version": "1.0.0",
  "minAppVersion": "0.22.0",
  "author": "Your name",
  "authorUrl": "https://example.com",
  "tags": ["notes", "highlights"],
  "permissions": ["highlights:read"],
  "settings": [
    { "key": "color", "name": "Color", "type": "color", "default": "#4fb866" }
  ]
}
```

`author`, `authorUrl`, `tags`, `settings` and `minAppVersion` can be left out. Still, set `minAppVersion` to the oldest version of Readahead the plugin works in, such as the one you tried it with: the store then tells readers with an older one to update Readahead first. Plugins exist since 0.16.0. `author` is who looks after the plugin, not a list of everyone who worked on it: GitHub's history has that. `authorUrl` is your website, or your page on GitHub or anywhere else: the name in Readahead leads there. It must start with `https://`. Readahead draws the settings and keeps their values. A setting is a `toggle`, `text`, `number` (with `min`, `max` and `step`), `select` (with `options`) or `color`. A `text` with `"secret": true` is for a key or a password: it is shown as dots, but is kept in the app's database as it is, not encrypted.

`tags` say what the plugin is about, so that readers can find it: Readahead and the store's website show them, and a press on one leaves only the plugins that have it. There can be up to 10, or none. These are recommended; use another if none of them fits, in small letters and with `-` for a space, no longer than 30 characters:

| Tags | For a plugin that |
| --- | --- |
| `menu-view` | shows the library another way |
| `sync`, `e-reader` | keeps things the same in another app or on another device |
| `reading`, `accessibility` | changes how the pages look or read |
| `theme` | changes how the whole app looks |
| `notes`, `highlights`, `drawing` | helps to write, mark or draw |
| `dictionary`, `words`, `translation`, `learning` | explains, collects or translates words |
| `audio` | records or plays sound |
| `pdf`, `epub`, `comics` | is for books of one format |
| `convert`, `tools`, `ocr` | changes files, or reads scanned pages |
| `import`, `export` | brings books or notes in, or takes them out |
| `statistics`, `goals` | is about how much one reads |
| `social` | shares something with others |
| `offline` | does on the device what usually needs the network |
| `3d`, `pixel-art`, `fun` | is there to look good or to play |

A plugin that only waits for a click can say `"onDemand": true`. It is then started when something it added is first used, not with the app, and hears no events before that.

`main.js` exports an object with `onload` and, if there is something to put away, `onunload`:

```js
export default {
  onload(api) {
    api.addCommand({ id: 'hello', name: 'Say hello', run: () => api.notice('Hello') })
  },
}
```

It can import other files of its own: `import { toMarkdown } from './markdown.js'`.

[`readahead.d.ts`](readahead.d.ts) describes the whole API, and [SamplePlugin](examples/SamplePlugin) uses most of it. The API may still change.

## What a plugin can do

| Where | With |
| --- | --- |
| The words of the open book: bold, color, background, underline | `api.reader.decorate` |
| The look of the pages, with CSS | `api.reader.style` |
| A button over selected words | `api.addSelectionAction` |
| The menu of a book in the library (⋯ or a right click) | `api.addBookAction` |
| The menu of the library's + button: another way to add books. Since Readahead 0.20. | `api.addSource` |
| A dialog | `api.openDialog` |
| A panel at the side | `api.addPanel` |
| A see-through layer over the pages of a PDF or comic, to draw on. Since Readahead 0.23. | `api.addPageLayer`, with `reader:draw` |
| A page with the whole window, and a button for it in the library's title bar | `api.addPage` |
| That page in a tab, among the books or beside one | `openTab` of what `api.addPage` gives |
| Another way to show the whole library, in place of the shelf | `api.addLibraryView` |
| A widget at the top of the library, beside Continue reading | `api.addWidget` |
| A small picture at the end of words in a book, and a button under them in the lists of notes | `api.addSigns` |
| The list of commands (Ctrl+P), with a hotkey the reader can change | `api.addCommand` |
| The settings over an open book, in the Plugins tab | `settings` in the manifest, and commands |
| Books, highlights, bookmarks and characters | `api.library`, `api.highlights`, `api.bookmarks`, `api.characters` |
| Opening a book, at a place in it | `api.library.open` |
| The reader's folders, and the app's dialog with a book's details | `api.library.folders` and `api.library.show` |
| The cover and the file of a book, and adding a book | `api.library.cover`, `api.library.file` and `api.library.add` |
| Changing a book's title, author and details, and not its file. Since Readahead 0.23. | `api.library.edit`, with `library:edit` |
| Changing a book's file, and giving the first one back | `api.library.replace` and `api.library.restore` |
| Knowing when a book opens, a page turns or a highlight changes | `api.on` |
| The microphone, while the plugin is on screen | `api.microphone.record` |
| A website | `api.fetch`, with `network:<domain>` |
| The reader's Discord profile, on a computer. Not in Readahead 0.20 and older. | `api.discord` |
| Files in one folder | `api.folder`, with `fs:folder` |
| A server of the reader's own | `api.server` for its address, with `server:own`, and `api.fetch` |
| A picture or video of numbers the plugin counts, to share. Since Readahead 0.23. | `api.shareCard` |
| Another look for the whole app, by day and by night. Since Readahead 0.23. | `api.setTheme`, with `app:theme` |
| A text or sound file, saved where the reader picks | `api.saveFile` |
| Things that sync to the reader's other devices | `api.items` |
| Things for this device only | `api.data` |

`api.fetch` has no cookies and no sign-in window, so a plugin for a website needs one with an API and a key the reader can paste into a `secret` setting.

### What it keeps

`api.items` keeps things one by one, each under a key: a saved word, a card, a goal. They sync with the reader's library, and two devices that each add one end up with both. `api.data` keeps one value, on this device only: use it for what can be lost, such as what was looked up last. Settings sync too, except a `secret` one.

```js
await api.items.set('petrichor', { gloss: 'the smell of rain', at: Date.now() })
const all = await api.items.all() // { petrichor: { ... } }
```

## Trying your plugin

1. In Readahead on a computer, open Settings → Plugins and turn on developer mode.
2. Press **Load a folder** and pick your plugin's folder.
3. Save a file, and the plugin starts again by itself.

What goes wrong is shown on the plugin's card there.

A `.zip` of the folder can be added too, or the link to its folder on GitHub, which are the ways on a phone and in the [web version](https://online.readaheadnow.com). `api.folder` cannot be used in the web version or on an iPhone, and on Android only since Readahead 0.23: check `api.app.folders`, and use `api.saveFile` where it is false.

On a phone, a plugin that is stuck stops the whole app, so do long work in parts. Buttons get the size of a finger there unless you give them one.

In the web version:

- `api.fetch` reaches only websites that let web pages read them (CORS), and follows no redirects.
- Files that `import` each other in a circle do not work, nor `import()` with a name put together by the code.
- Use `api.asset('picture.png')` for the address of a file of your own.

## How it runs

- Each plugin runs in a sandboxed frame of its own. It cannot see the app's page, its files or other plugins: `api` is all it has.
- It has no network but `api.fetch`, and no `localStorage`: use `api.items` or `api.data`.
- HTML as text (`innerHTML`) is off. Use `api.el`, or the DOM.
- To have the keyboard in a field when a panel, page or dialog opens, give the field `autofocus`. `focus()` works once the frame has the keyboard, which is a moment later.
- It runs once in every window, and a book can have a window of its own. Listen to `api.items.onChange` and `api.data.onChange`, so one window does not undo what another saved, and do what needs doing only once when `api.app.window` is `'library'`.
- Timers may be slowed to about once a second while none of the plugin is on screen.
- Work that takes longer than a moment belongs on a thread of its own: `const worker = await api.thread('work.js')` runs one of your files there. On a phone the whole app waits for what a plugin does in its page. The thread is as shut in as the page, and has no `api`: use `postMessage`. It can fail to start on some systems, so have a way to do without.
- A plugin that gets stuck, or tries to leave its page, is stopped.

## Plugin README

Every plugin must have a `README.md` with exactly these two sections, in this order:

1. **Short description**: one or two sentences saying what the plugin does. Readahead shows this in the plugin list. It can have links, as `[words](https://example.com)`.
2. **Longer description**: the full story: what it does, how to use it, which permissions it asks for and why, and anything it sends over the network.

```md
## Short description

Exports your highlights to a folder of Markdown files.

## Longer description

Every time you make a highlight, this plugin adds it to a file named after the
book, in a folder you pick. ...

Permissions: `highlights:read`, `fs:folder`. It does not use the network.
```

A plugin without both sections is not reviewed. The short description can have 400 characters, which is as much as Readahead shows.

## Permissions

A plugin lists what it needs in `manifest.json`, and Readahead shows the list before it installs. A plugin can only use what it asked for. A new version that asks for more does not run until the reader agrees.

<details>
<summary><b>Reader</b></summary>

| Permission | Lets the plugin |
| --- | --- |
| `reader:content` | Read the text of the open book, and change how its pages look, such as bolding or coloring words. It does not change the words. |
| `reader:selection` | Add a button over selected words, and get those words when it is pressed. |
| `reader:draw` | Draw over the pages of the open PDF or comic, while the reader has that turned on. It does not read or change them. Since Readahead 0.23. |

</details>

<details>
<summary><b>The app</b></summary>

| Permission | Lets the plugin |
| --- | --- |
| `app:theme` | Change how the whole app looks: its colors, and its buttons, bars and menus. It does not see what is on screen, and is left out while Readahead asks you about a plugin. Since Readahead 0.23. |

</details>

<details>
<summary><b>Library</b></summary>

| Permission | Lets the plugin |
| --- | --- |
| `library:read` | See the books: title, author, details, tags, progress and reading position. Add to a book's menu. |
| `library:files` | Read the files of the books, with everything in them. |
| `library:add` | Add books to the library, and change the file of one, which Readahead asks about first. It cannot remove one. |
| `library:edit` | Change what the library says about a book: title, author, series, description and other details. The book's file stays as it is. Since Readahead 0.23. |

</details>

<details>
<summary><b>Highlights and notes</b></summary>

| Permission | Lets the plugin |
| --- | --- |
| `highlights:read` | Read the highlights and notes in any book. |
| `highlights:write` | Add, change or delete highlights and notes, and show a sign at words in a book. |

</details>

<details>
<summary><b>Bookmarks</b></summary>

| Permission | Lets the plugin |
| --- | --- |
| `bookmarks:read` | Read the bookmarks in any book. |
| `bookmarks:write` | Add, rename or delete bookmarks. |

</details>

<details>
<summary><b>Characters</b></summary>

| Permission | Lets the plugin |
| --- | --- |
| `characters:read` | Read the characters, their aliases, notes and quotes. |
| `characters:write` | Add, change or delete characters. |

</details>

<details>
<summary><b>Reading statistics</b></summary>

| Permission | Lets the plugin |
| --- | --- |
| `stats:read` | See the reading statistics: when, how long and how far each book was read. Since Readahead 0.20. |

</details>

<details>
<summary><b>Files and network</b></summary>

| Permission | Lets the plugin |
| --- | --- |
| `fs:folder` | Read and write text files in one folder the reader picks, such as a notes vault. |
| `network:<domain>` | Talk to one named website, such as `network:api.example.com`. One entry per domain. |
| `server:own` | Talk to one server of the reader's own, whose address they type in the app's dialog. It may be at home, without https. Since Readahead 0.22. |

</details>

<details>
<summary><b>Microphone</b></summary>

| Permission | Lets the plugin |
| --- | --- |
| `microphone` | Record, while its dialog, panel or page is open. Readahead shows a red dot beside the title, and lets go of the microphone when it closes. The system asks the reader too, the first time. |

</details>

<details>
<summary><b>Discord</b></summary>

| Permission | Lets the plugin |
| --- | --- |
| `discord` | Show two lines of text, a time and a picture on the reader's Discord profile, on a computer with Discord's app. The picture is from a website the plugin has `network:<domain>` for. It learns nothing from Discord, and cannot add links or buttons. Not in Readahead 0.20 and older. |

</details>

## UI classes

Readahead is drawn with HTML and CSS. A plugin that adds UI should reuse these, so it looks like the rest of the app and follows the reader's theme.

Most of the app's own class names (`.field`, `.chip`, `.row` and so on) are local to one screen, so a plugin cannot rely on them. Only what is defined in the app's global stylesheet is shared. That is what the first list covers.

<details>
<summary><b>Colors and theme</b></summary>

| Name | Meaning |
| --- | --- |
| `--bg` | The page background. |
| `--fg` | The text color. |
| `--muted` | Quiet text and borders. |
| `--accent` | The red accent, for the active and hovered. |
| `html[data-theme]` | The current theme, such as `book`. Without it the app follows the system light or dark setting. |
| `html.mobile` | Set on a phone. Controls get bigger there. |
| `html.no-motion` | Set when the reader turned animations off. A plugin should not animate then. |

Mix colors from these, for example `color-mix(in srgb, var(--fg) 10%, transparent)`, and never fix a color by hand. Then your plugin works in every theme.

</details>

<details>
<summary><b>Controls</b></summary>

| Selector | What it is |
| --- | --- |
| `button` | The standard button: an outline in `--muted` that turns `--accent` on hover. |
| `button.ghost` | A borderless button for toolbars and rows. It gets a faint background on hover. |
| `button.ghost.nav` | A square icon-only ghost button. On a phone it is 44 by 44 pixels. |
| `input[type="checkbox"][role="switch"]` | An on/off switch: a pill with a sliding knob. It is set apart by `role="switch"`. |
| `input[type="range"]` | A slider. On a phone it is larger, and moves on a sideways drag. |

</details>

<details>
<summary><b>Plugin classes</b></summary>

A plugin's panels and dialogs also have a few ready-made classes. They copy patterns the app uses in its own screens.

| Class | For |
| --- | --- |
| `ra-field` | A label and its input, stacked. |
| `ra-field-label` | The small caption above an input. |
| `ra-row` | A line in a list. |
| `ra-chip` | A small rounded tag. |
| `ra-empty` | The text shown when a list has nothing in it. |
| `ra-danger` | A button that deletes or removes something. |
| `ra-quiet` | Less important text. |
| `ra-buttons` | The row of buttons at the foot of a dialog. |
| `ra-main` | The main button among them. |

</details>

## Data types

These are the main things in Readahead that a plugin will see. The fields match the app's own types.

<details>
<summary><b>Book</b></summary>

| Field | Meaning |
| --- | --- |
| `id` | The book's id. |
| `title`, `author` | As in the file. |
| `format` | The file format, such as `epub` or `pdf`. |
| `addedAt`, `lastReadAt` | When it was added and last opened. |
| `location` | The last reading position, as a CFI. |
| `progress` | From 0 to 1 through the book. |
| `page`, `totalPages` | For books with fixed pages, or `null`. |
| `read` | Marked read or unread by the reader, or `null` if never. |
| `tags` | The reader's tags. |
| `series`, `seriesIndex`, `publisher`, `language`, `published`, `isbn`, `description` | As in the file, or empty. |
| `folder` | The id of the folder it is in, or `null`. |

</details>

<details>
<summary><b>Highlight</b></summary>

| Field | Meaning |
| --- | --- |
| `cfi` | The address of the selected passage. It is unique within a book. |
| `section` | The chapter the passage is in. |
| `color`, `style` | How it looks: `highlight` or `underline`. |
| `text` | The highlighted text. |
| `progress` | From 0 to 1 through the book where it starts, or `null`. |
| `note` | The reader's own words on it, if any. |
| `createdAt` | When it was made. |

</details>

<details>
<summary><b>Bookmark</b></summary>

| Field | Meaning |
| --- | --- |
| `cfi` | The address of the page's first character. It is unique within a book. |
| `name` | Starts as the chapter title, and the reader can rename it. |
| `section`, `label` | The chapter and its title when the bookmark was made. |
| `excerpt` | The first words on the page. |
| `progress` | From 0 to 1 through the book. |
| `createdAt` | When it was made. |

</details>

<details>
<summary><b>Character</b></summary>

| Field | Meaning |
| --- | --- |
| `id` | The character's id. |
| `name` | The character's name. |
| `aliases` | Other names they go by. |
| `about` | Who they are, in the reader's words. |
| `quotes` | Passages added to them. Each has a `cfi`, the `text` and a `progress`. |
| `cfi`, `progress` | Where in the book they were added from, or `null`. |
| `createdAt`, `updatedAt` | When it was made and last changed. |

</details>

## Rules

What a plugin has to be to get into the store, and stay there:

- **It does something for the reader.** A plugin that is only there to advertise its author, a product, a website or a channel is not accepted. Neither is one that does so little that the link is the point of it.
- **Links stay in their place.** Your website goes in `authorUrl`, and in the README where it helps to understand the plugin. Inside the plugin there are no ads, banners, pop-ups or requests for reviews, follows or money.
- **It is honest.** The name, banner and description say what it does. What it sends over the network, and to whom, is in the README. If it needs an account or costs money somewhere, the short description says so.
- **It asks for no more than it needs,** and the README says why for each permission.
- **It is readable.** The code is as you wrote it, not minified or put together from text while it runs.
- **`Readahead` is not your name.** That author is for the plugins made by Readahead itself, which are marked **Official** in the app. Use your own name or the one you go by.

## Verified plugins

The store only lists plugins that have been reviewed. A verified plugin is signed, so Readahead can tell that its files have not changed since the review. A new version needs a new review.

Signing is not there yet. Readahead lists what is in `plugins/` on the main branch of this repository, and runs it without developer mode, so everything here has to be read before it is merged. Raise `version` in `manifest.json` with every change: that is how Readahead knows there is an update.

Plugins from anywhere else are added from a folder, a `.zip` or a GitHub link in developer mode, which is off by default.

## Contributing

Anyone can add a plugin. You open a pull request, a check looks at its format in a minute, and then a person reads the code, tries it and says whether it goes in.

Plugins need a Readahead newer than 0.15.0.

If you are not sure your idea fits, [ask first](https://github.com/TimurCravtov/ReadaheadPluginStore/issues/new?template=plugin_idea.yml). It costs you nothing, and someone may be at work on the same.

### Branches

The name of the branch says what the pull request does:

| To | Name the branch | It changes only |
| --- | --- | --- |
| Add a plugin | `plugin-add/MyPlugin` | `plugins/MyPlugin/`, and a new row under [Plugins](#plugins) |
| Update one | `plugin-update/MyPlugin` | `plugins/MyPlugin/`, and its row if that has to change |
| Remove one | `plugin-remove/MyPlugin` | The same two, both deleted |

`MyPlugin` is the name of the plugin's folder, written the same way. One pull request is for one plugin. For anything else, such as a mistake in this README, name the branch as you like and leave `plugins/` alone.

### Adding a plugin

1. Fork this repository and make the branch:

   ```sh
   git switch -c plugin-add/MyPlugin
   ```

2. Make the folder `plugins/MyPlugin/`. You can start from a copy of [SamplePlugin](examples/SamplePlugin), which uses most of the API.

3. Put the four files in it:

   | File | What it has to be |
   | --- | --- |
   | `manifest.json` | The [format](#plugin-format) above. `id` is the folder's name, `version` is `1.0.0`, and `author` is you, or left out. |
   | `main.js` | Plain JavaScript, as you wrote it, with `export default { onload(api) {} }`. It can load other `.js` files of the plugin. |
   | `README.md` | The [two sections](#plugin-readme), with a reason for every permission. |
   | `banner.png` | A [16:9 PNG](#banner) of 1280 by 720 pixels, up to 500 KB. |

   Pictures, fonts and other files of its own can go beside them: at most 200 files and 10 MB together.

4. [Try it](#trying-your-plugin) in Readahead, in a light and a dark theme, and on a phone if you can.

5. Add a row for it to the table under [Plugins](#plugins).

6. Run the check. It needs [Node.js](https://nodejs.org) 22.18 or newer, and nothing to install:

   ```sh
   npm run check -- plugins/MyPlugin
   ```

7. Open the pull request, and fill in what it asks.

### Updating or removing one

Raise `version` in `manifest.json` with every change: the last number for a fix, the middle one for something new, and the first one when it works differently from before. Readahead shows an update only when the number is higher. If the new version asks for more permissions, it does not run until the reader agrees, so ask for them only when you need them.

Anyone can improve any plugin. If it is not yours, say so: whoever looks after it is asked before the change goes in.

If nobody looks after a plugin any more, you can take it over. Say so in the pull request, and change `author` to your name in it. If the author does not answer, the store decides.

To take your own plugin out, delete its folder and its row. People who have it keep it, and get no more updates.

### What is checked

The check runs by itself on every pull request, and says what to fix. It reads the code and never runs it. It looks at:

- the name of the branch, and that nothing else is changed;
- the four files, their names and sizes, and that there are no programs or archives among them;
- the manifest, by the same rules as Readahead;
- the version, and that the id and the name are not taken;
- the banner's format, size and shape;
- the README's two sections, and that every permission is in it;
- that the code can be read, is not minified, and loads only files that are there.

Then a person looks at what no check can tell: whether the plugin is useful, does what it says, looks right in Readahead, is safe, and keeps to the [rules](#rules). They may ask for changes. A green check means the format is right, not that the plugin is accepted.

### Not accepted, or taken out

A plugin is not accepted, or is taken out of the store later, when:

- **It is an ad,** or is there mostly to lead to a product, a website or a channel, or to ask for money.
- **It is there already.** Readahead itself or a plugin in the store does the same. A person decides this, not the check. If yours does it better, say how, or offer the change to the plugin that is there.
- **It is not good enough:** it breaks, it slows reading down, it looks out of place, it does too little to be worth installing, or it was clearly never tried.
- **It is not safe or not honest:** it does something it does not say, sends more than it has to, hides its code, or goes around the limits of plugins.
- **It is not yours to share:** it uses code, pictures or a name without permission.
- **It is left behind:** it no longer works with Readahead, and nobody fixes it or [takes it over](#updating-or-removing-one).

You are told why in the pull request, and can fix it and ask again. For a plugin that is in the store, its author hears first, in an issue, and gets time to fix it. One that harms readers is taken out at once.

A plugin that was taken out stays with the people who have it, until they remove it.

If you see a plugin in the store that should not be there, [report it](https://github.com/TimurCravtov/ReadaheadPluginStore/issues/new?template=plugin_report.yml).

### When the API lacks something

Some plugins need something that plugins cannot do yet. Don't work around it: that breaks with the next version, and is not accepted.

[Ask for it here](https://github.com/TimurCravtov/ReadaheadPluginStore/issues/new?template=api_needed.yml), in this repository and not in Readahead's. Say what the plugin is, what it needs and what for. A request with a real plugin behind it is the easiest to say yes to. What is added goes into [`readahead.d.ts`](readahead.d.ts).

If your plugin makes sense without it, add it now and update it later.

### Issues

| For | Use |
| --- | --- |
| A plugin you would like to have, or to make | [Plugin idea](https://github.com/TimurCravtov/ReadaheadPluginStore/issues/new?template=plugin_idea.yml) |
| A plugin that does not work | [A plugin is broken](https://github.com/TimurCravtov/ReadaheadPluginStore/issues/new?template=plugin_broken.yml) |
| Something your plugin needs from Readahead | [The plugin API lacks something](https://github.com/TimurCravtov/ReadaheadPluginStore/issues/new?template=api_needed.yml) |
| A plugin that should not be in the store | [Report a plugin](https://github.com/TimurCravtov/ReadaheadPluginStore/issues/new?template=plugin_report.yml) |
| This README, the sample or the check | [Something else about the store](https://github.com/TimurCravtov/ReadaheadPluginStore/issues/new?template=store_problem.yml) |
| Readahead itself | [Readahead's own issues](https://github.com/TimurCravtov/Readahead/issues/new/choose) |

### The website

It is an [Astro](https://astro.build) site in [`website`](website), published to GitHub Pages when it or a plugin changes on `main`. See it on your computer with `npm install && npm run dev` in that folder. Its address and links are in `website/site.config.mjs`.

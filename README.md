<div align="center">

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="assets/logo-lockup-dark.png">
  <img src="assets/logo-lockup-light.png" alt="Readahead: an open book with two watching eyes" height="72">
</picture>

# Plugin Store

**Plugins that make Readahead yours**

[![readahead](https://img.shields.io/badge/for-Readahead-a4202a?style=flat-square)](https://github.com/TimurCravtov/Readahead)
[![release](https://img.shields.io/github/v/release/TimurCravtov/Readahead?style=flat-square&color=a4202a&logo=github&logoColor=white&label=readahead)](https://github.com/TimurCravtov/Readahead/releases/latest)
[![plugins](https://img.shields.io/badge/plugins-plain%20JavaScript-2d2d2d?style=flat-square)](#plugin-format)
[![status](https://img.shields.io/badge/status-in%20design-2d2d2d?style=flat-square)](#contributing)

[Try Readahead](https://readahead.someshelf.com) · [Download](https://github.com/TimurCravtov/Readahead/releases/latest) · [Website](https://timurcravtov.github.io/Readahead/)

</div>

## Contents

- [About](#about)
- [Plugins](#plugins)
- [Layout](#layout)
- [Plugin format](#plugin-format)
- [Plugin README](#plugin-readme)
- [Permissions](#permissions)
- [UI classes](#ui-classes)
- [Data types](#data-types)
- [Verified plugins](#verified-plugins)
- [Contributing](#contributing)

## About

This repository is the plugin store for [Readahead](https://github.com/TimurCravtov/Readahead), an ebook reader for Windows and Android. [Try it live](https://readahead.someshelf.com) or [download it](https://github.com/TimurCravtov/Readahead/releases/latest).

## Plugins

| Plugin | What it does |
| --- | --- |
| [FixationReader](plugins/FixationReader) | Bolds the first letters of every word, like bionic reading. |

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

A plugin is plain JavaScript. `manifest.json` names it and lists what it may use:

```json
{
  "id": "MyPlugin",
  "name": "MyPlugin",
  "version": "1.0.0",
  "permissions": ["highlights:read"]
}
```

`main.js` exports an object with `onload` and `onunload`:

```js
export default {
  onload(api) {},
  onunload() {},
}
```

The plugin API is still being designed and may change.

## Plugin README

Every plugin must have a `README.md` with exactly these two sections, in this order:

1. **Short description**: one or two sentences saying what the plugin does. Readahead shows this in the plugin list.
2. **Longer description**: the full story: what it does, how to use it, which permissions it asks for and why, and anything it sends over the network.

```md
## Short description

Exports your highlights to a folder of Markdown files.

## Longer description

Every time you make a highlight, this plugin adds it to a file named after the
book, in a folder you pick. ...

Permissions: `highlights:read`, `fs:folder`. It does not use the network.
```

A plugin without both sections is not reviewed.

## Permissions

A plugin lists what it needs in `manifest.json`, and Readahead shows the list before it installs. A plugin can only use what it asked for. The names below are a draft.

<details>
<summary><b>Reader</b></summary>

| Permission | Lets the plugin |
| --- | --- |
| `reader:content` | Change how the pages of the open book look, such as bolding or coloring words. It does not change the words. |

</details>

<details>
<summary><b>Library</b></summary>

| Permission | Lets the plugin |
| --- | --- |
| `library:read` | See the books: title, author, format, progress and reading position. |

</details>

<details>
<summary><b>Highlights and notes</b></summary>

| Permission | Lets the plugin |
| --- | --- |
| `highlights:read` | Read the highlights and notes in any book. |
| `highlights:write` | Add, change or delete highlights and notes. |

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
<summary><b>Files and network</b></summary>

| Permission | Lets the plugin |
| --- | --- |
| `fs:folder` | Write files in one folder the reader picks, such as a notes vault. |
| `network:<domain>` | Talk to one named website, such as `network:api.example.com`. One entry per domain. |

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
<summary><b>Plugin classes (proposed)</b></summary>

Plugins will also get a few ready-made classes with an `ra-` prefix, so they do not clash with the app. They copy patterns the app already uses in its screens. This list is a draft.

| Class | For |
| --- | --- |
| `ra-field` | A label and its input, stacked. |
| `ra-field-label` | The small caption above an input. |
| `ra-row` | A line in a list. |
| `ra-chip` | A small rounded tag. |
| `ra-empty` | The text shown when a list has nothing in it. |
| `ra-danger` | A button that deletes or removes something. |
| `ra-quiet` | Less important text. |

</details>

## Data types

These are the main things in Readahead that a plugin will see. The fields match the app's own types, and the list will grow with the plugin API.

<details>
<summary><b>Book</b></summary>

| Field | Meaning |
| --- | --- |
| `id` | The book's id. |
| `title`, `author` | As in the file. |
| `format` | The file format, such as `epub` or `pdf`. |
| `coverPath` | Where the cover is, or `null`. |
| `addedAt`, `lastReadAt` | When it was added and last opened. |
| `location` | The last reading position, as a CFI. |
| `progress` | From 0 to 1 through the book. |
| `page`, `totalPages` | For books with fixed pages, or `null`. |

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

## Verified plugins

The store only lists plugins that have been reviewed. A verified plugin is signed, so Readahead can tell that its files have not changed since the review. A new version needs a new review.

Developers will also be able to import an unsigned plugin as a `.zip` through a developer mode in Readahead. It is off by default.

## Contributing

Plugins are not accepted yet. The plugin system is still being built in Readahead.

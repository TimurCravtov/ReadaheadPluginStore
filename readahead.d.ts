// The plugin API of Readahead, for your editor. In main.js:
//   /** @type {import('../../readahead').Plugin} */
//   export default { onload(api) {} }
// Everything that asks the app for something gives back a promise. It is rejected, saying why, when the plugin has no
// permission for it (named here in brackets) or was given something it cannot use.

export interface Plugin {
  /** The plugin was turned on, or a window opened: it runs once in every window of the app. */
  onload(api: Api): void | Promise<void>
  /** It is being turned off. What was added through `api` goes by itself. */
  onunload?(): void | Promise<void>
}

export interface Api {
  manifest: Manifest
  app: {
    version: string
    /** The language of the app, such as 'en'. */
    language: string
    platform: 'windows' | 'macos' | 'linux' | 'android' | 'ios' | 'web'
    mobile: boolean
    /** Whether `api.folder` can be used: on a computer, and on Android since Readahead 0.23. Not on an iPhone or in the web version. */
    folders: boolean
    /** Whether `api.server` can be used: not in the web version. Since Readahead 0.22. */
    servers: boolean
    /** A book can have a window of its own. Do what needs doing only once (a sync at the start) in 'library'. */
    window: 'library' | 'book'
  }

  /** Make an element: `api.el('button', { class: 'ghost', onclick: save }, 'Save')`. HTML as text is not accepted. */
  el(tag: string, attributes?: Record<string, unknown> | null, ...children: unknown[]): HTMLElement

  /** The address of one of the plugin's own files, for a picture, a sound or a font. */
  asset(path: string): string

  /**
   * Run one of the plugin's own files on a thread of its own, for work that takes long: what a plugin does in its page, the
   * whole app waits for on a phone. Gives back the Worker, once the file has run. It has no page and no `api`: send it what
   * it needs with `postMessage`. The path has to be written in the call. At most 4 at a time; `terminate()` ends one. It
   * fails where threads do not work, so be ready to do the work in the page.
   */
  thread(path: string): Promise<Worker>

  // ---- Places in the app

  /** A command, in the list that Ctrl+P opens and in the settings over a book. */
  addCommand(command: {
    id: string
    name: string
    /** The name of one of the app's icons. */
    icon?: string
    /**
     * Such as 'Ctrl+Shift+B'. It needs Ctrl or Alt, and cannot be one the app uses. Since Readahead 0.23 the reader can set
     * others, in Settings → Plugins, so do not write the keys anywhere yourself.
     */
    hotkey?: string
    /** 'book': only while a book is open. 'library': only while none is. */
    where?: 'book' | 'library'
    run(): unknown
  }): Added
  /**
   * A line in the menu of a book in the library: its ⋯ button, or a right click. `formats`: only for books of these,
   * such as ['pdf']. [library:read]
   */
  addBookAction(action: { id: string; name: string; icon?: string; formats?: string[]; run(book: Book): unknown }): Added
  /**
   * A line in the menu of the library's + button, beside "Import files": another way to get books. `about` says what it
   * is for, in a few words. Have `run` show a dialog or a page to pick from, and add the book with `api.library.add`.
   * Since Readahead 0.20: look whether `api.addSource` is there, or set `minAppVersion`.
   */
  addSource(source: { id: string; name: string; about?: string; icon?: string; run(): unknown }): Added
  /** A button over selected words. On a phone it is a line in the list behind the menu's arrow, so give it a clear name. [reader:selection] */
  addSelectionAction(action: { id: string; name: string; icon?: string; run(selection: Selection): unknown }): Added
  /**
   * A see-through layer over the pages of the open PDF or comic, to draw on. `open` gets an empty element as large as the
   * reader, and where the pages are. While it is shown every press goes to it and none to the book, so show it only when the
   * reader asks, and give them a way out (Esc hides it too, unless you `preventDefault` it). The wheel scrolls and zooms the
   * pages as usual. `show` fails where there are no pages, as in an EPUB. Since Readahead 0.23: look whether
   * `api.addPageLayer` is there, or set `minAppVersion`. [reader:draw]
   */
  addPageLayer(layer: {
    id: string
    name: string
    icon?: string
    open(element: HTMLElement, layer: PageLayer): unknown
    close?(): unknown
  }): Added & { show(): Promise<void>; hide(): Promise<void> }
  /** A panel at the side. `open` gets an empty element to fill each time it is shown. */
  addPanel(panel: {
    id: string
    name: string
    icon?: string
    open(element: HTMLElement): unknown
    close?(): unknown
  }): Added & { show(): Promise<void>; hide(): Promise<void> }
  /**
   * A page with the whole window to itself, under the app's title bar, which has the way back. It has a button in the
   * library's title bar on a computer, and is in the list of commands. `open` gets an empty element to fill, and what
   * `show` was given.
   *
   * It can be in tabs too, among those of the books. `openTab` opens one, or goes to it if there is one with this `key`
   * (letters, digits, - and _), and gives false where there are no tabs or the reader has them turned off: use `show`
   * then. `given` is kept with the tab, also over a restart, so it is small and can be JSON. `beside`: next to what is on
   * screen, not in its place. In a tab `open` gets `{ tab: key }` as well. A plugin has one frame, so one of its tabs shows
   * at a time: `close` is called when another one takes over, and `open` when it is gone back to. Since Readahead 0.20:
   * look whether `openTab` is there.
   */
  addPage(page: {
    id: string
    name: string
    icon?: string
    /** Where it is offered. `show` works anywhere. */
    where?: 'book' | 'library'
    open(element: HTMLElement, given: any, where: { tab?: string }): unknown
    close?(): unknown
  }): Added & {
    show(given?: unknown): Promise<void>
    hide(): Promise<void>
    openTab(tab: { key: string; title: string; given?: unknown; beside?: boolean }): Promise<boolean>
    renameTab(key: string, title: string): Promise<void>
    closeTab(key: string): Promise<void>
  }
  /**
   * Another way to show the library, in place of the usual shelf: it gets all the room under the title bar. The reader
   * goes from one to the other with the buttons beside the usual ones, and the app remembers which it was. The first time
   * yours is there it is shown at once. `close` is called when another is chosen, and when a book is opened. Since
   * Readahead 0.18: look whether `api.addLibraryView` is there, or set `minAppVersion`.
   */
  addLibraryView(view: {
    id: string
    name: string
    icon?: string
    open(element: HTMLElement): unknown
    close?(): unknown
  }): Added
  /**
   * A widget at the top of the library. The app draws it from what `render` gives back; null hides it. The reader can
   * hide it too, and choose the order. It is drawn again each time the library is shown, and when you call `refresh`.
   */
  addWidget(widget: { id: string; name: string; icon?: string; render(): Widget | null | Promise<Widget | null> }): Added & { refresh(): Promise<void> }
  /**
   * What the plugin has at words in books, such as a recording. The app shows `icon` at the end of the words, highlighted
   * or not, and a button with the name and `label` in the menu over them and in the lists of notes. `list` gives back
   * every place, in all books (up to 5000). It is asked at the start, and when you call `refresh`: do that after each
   * change. The app remembers them, so they show while the plugin is not running (`onDemand`), and it is started when a
   * sync has changed its `api.items`. [highlights:write]
   */
  addSigns(signs: {
    id: string
    name: string
    /** The name of one of the app's icons. */
    icon?: string
    list(): SignPlace[] | Promise<SignPlace[]>
    /** One was pressed. */
    open(place: { bookId: string; cfi: string }): unknown
  }): Added & { refresh(): Promise<void> }
  /** A dialog over the app, as tall as what is in it. `open` gets an empty element to fill, and a way to close it. */
  openDialog(dialog: {
    title: string
    /** From 280 to 900 pixels; 440 if left out. */
    width?: number
    open(element: HTMLElement, close: () => void): unknown
    close?(): unknown
  }): { close(): void }
  /**
   * Save a file where the reader picks: text as .md, .txt, .csv, .json or .xml, and a sound's bytes, up to 20 MB, as
   * .webm, .ogg, .m4a, .aac, .mp3 or .wav. It needs no permission, as nothing is written without them. false if they
   * would rather not.
   */
  saveFile(name: string, content: string | Uint8Array<ArrayBuffer>): Promise<boolean>
  /**
   * Show numbers as a picture to save or share, in the app's own dialog for its statistics, with its colours and sizes, and
   * as a video. The reader goes from one card to another with buttons; `show` is the id of the first one. Since Readahead
   * 0.23: look whether `api.shareCard` is there.
   */
  shareCard(share: { cards: ShareCard[]; show?: string }): Promise<void>
  /**
   * Give the app another look, in place of what it gave before; null for the app's own. The colors take the place of those
   * of the reader's theme, in books too: `light` while that is a light one, `dark` while it is dark. Leave one out to keep
   * the reader's. `css` is for the rest of the app, up to 100 000 characters. It cannot load anything: no url(), @import,
   * @font-face or backslashes. `html[data-mode='dark']` in it is a dark app, and `html.mobile` a phone. The names of the
   * app's classes can change with any version, so a theme should still be fine when a rule finds nothing. Give a
   * border with a variable in parts (`border-width`, `border-style`, `border-color`) if another rule part follows it.
   *
   * The app keeps the theme until the plugin is turned off, so it is there before the plugin is. It is not used while the app asks the
   * reader whether to trust a plugin, nor while a theme that was turned on later is there. Since Readahead 0.23: look whether `api.setTheme` is there. [app:theme]
   */
  setTheme(theme: { light?: ThemeColors; dark?: ThemeColors; css?: string } | null): Promise<void>
  /** A line at the foot of the window for a few seconds. */
  notice(message: string): Promise<void>

  // ---- What it keeps

  /** The settings named in manifest.json. The app draws them; they can be changed while a book is open. */
  settings: {
    get(key: string): string | number | boolean
    set(key: string, value: string | number | boolean): Promise<void>
    /** Gets the keys that changed. Gives back a way to stop listening. */
    onChange(handler: (changed: string[]) => unknown): () => void
  }
  /**
   * Things kept one by one, each under a key of up to 200 characters, 5 MB in all. They sync to the reader's other
   * devices, where the last change of each counts: use one item for each thing the reader would not want to lose.
   */
  items: {
    /** Every item, by its key. */
    all(): Promise<Record<string, any>>
    /** Anything that can be JSON; null removes it. */
    set(key: string, value: unknown): Promise<void>
    remove(key: string): Promise<void>
    /** Gets the keys that were changed by a sync or in another window. Gives back a way to stop listening. */
    onChange(handler: (changed: string[]) => unknown): () => void
  }
  /** One value, anything that can be JSON, up to 5 MB. It stays on this device. */
  data: {
    load(): Promise<any>
    save(value: unknown): Promise<void>
    /** The same plugin saved something in another window: take it over, or the next `save` here undoes it. */
    onChange(handler: (value: any) => unknown): () => void
  }
  /**
   * Binary files kept on this device only (such as downloaded offline models), up to 64 MB per file and 512 MB in all.
   * They do not sync, and are removed when the plugin is uninstalled. Look whether `api.cache` is there, or set
   * `minAppVersion`.
   */
  cache: {
    /** Every stored file, with its key and size in bytes. */
    list(): Promise<{ key: string; size: number }[]>
    /** The bytes stored under `key`, or null if there is none. */
    get(key: string): Promise<Uint8Array<ArrayBuffer> | null>
    /** Store bytes under `key`, replacing any existing value. */
    set(key: string, bytes: Uint8Array<ArrayBuffer>): Promise<void>
    /** Remove `key`, if it exists. */
    remove(key: string): Promise<void>
    /**
     * Download an `https://` URL directly into the cache without holding base64 in memory. Enforces `network:<domain>`
     * on the URL and every redirect, and checks `sha256` (64 hex chars) when given.
     */
    fetch(key: string, url: string, options?: { sha256?: string }): Promise<{ key: string; size: number }>
  }

  // ---- The library

  on<E extends keyof Events>(event: E, handler: (detail: Events[E]) => unknown): () => void

  /** [library:read] */
  library: {
    books(): Promise<Book[]>
    book(id: string): Promise<Book>
    /** The reader's folders. `parent` is the folder one is in, or null. Since Readahead 0.18. */
    folders(): Promise<{ id: string; name: string; parent: string | null }[]>
    /** Show the app's own dialog with a book's details. Since Readahead 0.18. */
    show(id: string): Promise<void>
    /** Ask the reader to remove a book from the library, in the app's own dialog. false if they would rather not. */
    remove(id: string): Promise<boolean>
    /** The picture on its cover, or null if it has none. Show it with URL.createObjectURL. */
    cover(id: string): Promise<Blob | null>
    /** Open it where it was left, or at a place in it. */
    open(id: string, cfi?: string): Promise<void>
    /** The book's file, as it is. [library:files] */
    file(id: string): Promise<Uint8Array<ArrayBuffer>>
    /**
     * Add a book. `name` ends in its format, such as 'Dune.epub'; its title, author and cover are read from the file.
     * `isNew` is false if the very same file was in the library already. [library:add]
     */
    add(name: string, bytes: Uint8Array<ArrayBuffer>): Promise<{ book: Book; isNew: boolean }>
    /**
     * Change what the library says about a book. Only what is named changes, and '' empties it (not the title). The book's
     * file stays as it is. It syncs, and the reader's own rules for edited books run on it. Gives back the book as it is
     * then. Since Readahead 0.23: look whether `api.library.edit` is there, or set `minAppVersion`. [library:edit]
     */
    edit(id: string, details: Partial<Pick<Book, 'title' | 'author' | 'series' | 'seriesIndex' | 'publisher' | 'language' | 'published' | 'isbn' | 'description'>>): Promise<Book>
    /**
     * Put another file in a book's place, of the same format: its title, notes and place stay, and where it is open it is
     * shown anew at the same page. Before the first change to a book the app asks the reader; false if they would rather
     * not. The app keeps the file the book came with. Not there in Readahead 0.20 and older: look whether
     * `api.library.replace` is. [library:add]
     */
    replace(id: string, bytes: Uint8Array<ArrayBuffer>): Promise<boolean>
    /** Give a book back the file it came with. Since the same version as `replace`. [library:add] */
    restore(id: string): Promise<boolean>
  }
  /** [highlights:read, highlights:write] */
  highlights: {
    list(bookId: string): Promise<Highlight[]>
    /** Adds it, or replaces the one at the same `cfi`. */
    save(bookId: string, highlight: Partial<Highlight> & Pick<Highlight, 'cfi' | 'section' | 'text'>): Promise<void>
    remove(bookId: string, cfi: string): Promise<void>
  }
  /** [bookmarks:read, bookmarks:write] */
  bookmarks: {
    list(bookId: string): Promise<Bookmark[]>
    save(bookId: string, bookmark: Partial<Bookmark> & Pick<Bookmark, 'cfi' | 'section' | 'name'>): Promise<void>
    remove(bookId: string, cfi: string): Promise<void>
  }
  /** [characters:read, characters:write] */
  characters: {
    list(bookId: string): Promise<Character[]>
    /** Without an `id` it adds one. What is left out stays as it was. */
    save(bookId: string, character: Partial<Character>): Promise<Character>
    remove(bookId: string, id: string): Promise<void>
  }
  /**
   * What the reader has read, and when. Books they left out of their statistics are not here. Since Readahead 0.20: look
   * whether `api.stats` is there, or set `minAppVersion`. [stats:read]
   */
  stats: {
    /** Every sitting with a book, oldest first. */
    sessions(which?: StatsFilter): Promise<ReadingSession[]>
    /** The same added up for each day something was read on, in order. One over midnight is split between its days. */
    days(which?: StatsFilter): Promise<ReadingDay[]>
  }

  // ---- The open book

  reader: {
    /** null when no book is open. [library:read] */
    book(): Promise<Book | null>
    /** [library:read] */
    position(): Promise<Position | null>
    goTo(cfi: string): Promise<void>
    next(): Promise<void>
    previous(): Promise<void>
    /** The words on the page. [reader:content] */
    text(): Promise<string>
    /**
     * Mark words in the book. `find` is given its text a paragraph at a time and says where the style goes, as
     * `[start, end]` or `[start, end, 'name of a style']`. The pages themselves do not change, so highlights, search
     * and page numbers stay right. [reader:content]
     */
    decorate(
      decoration: { id: string; find(text: string, block: { tag: string }): [number, number, string?][] } & (
        | { style: DecorationStyle }
        | { styles: Record<string, DecorationStyle> }
      ),
    ): Added & { refresh(): Promise<void> }
    /** CSS for the book's pages, in place of what it gave before; '' for none. It cannot load anything. [reader:content] */
    style(css: string): Promise<void>
  }

  // ---- The microphone

  /** [microphone] */
  microphone: {
    /**
     * Start recording, in mono. Only while a dialog, panel or page of the plugin's is open: the app shows a red dot beside
     * its title, and lets go of the microphone when it closes. What was recorded until then can still be had with `stop`,
     * in the `close` of the dialog. One recording at a time.
     * Rejected with a `reason` when there is none to be had: 'denied' by the reader or the system, 'missing', or
     * 'unavailable' on this device.
     */
    record(options?: {
      /** 'opus' is small. 'aac' plays on older devices too, but takes 96 kbit/s or more on some. The other one if this device lacks it. */
      format?: 'opus' | 'aac'
      /** In bits a second, 8000 to 256000; 32000 if left out. */
      bitrate?: number
      /** true if left out. */
      noiseReduction?: boolean
      /** End it by itself after so many seconds, up to 3600; 300 if left out. */
      most?: number
    }): Promise<Recording>
  }

  // ---- Outside the app

  /** Ask a website, over https only. [network:<domain>, one for each] */
  fetch(url: string, options?: { method?: string; headers?: Record<string, string> | Headers; body?: string }): Promise<Answer>
  /**
   * The reader's Discord profile, through the Discord app on the same computer: not on a phone or in the web version, where
   * `set` is rejected. Without Discord running nothing is shown, and it is once Discord starts. It goes away with `clear`,
   * and when the plugin or the window is closed. Not there in Readahead 0.20 and older. [discord]
   */
  discord: {
    /**
     * `details` is the first line and `state` the one under it, each cut at 128 characters. `since`: count the time from
     * then, in milliseconds as from Date.now(). `image`: the https address of a picture, up to 256 characters, from a
     * website the plugin has `network:<domain>` for; Readahead's logo if left out. Discord fetches it. It takes the place of what was there. Discord takes a change every few
     * seconds, so of many at once the last is shown.
     */
    set(what: { details: string; state?: string; since?: number; image?: string }): Promise<void>
    clear(): Promise<void>
  }
  /**
   * A server of the reader's own, which `api.fetch` can then reach at its address and below it: also one at home, on
   * http:// or another port. Only the reader types the address, in the app's own dialog. Since Readahead 0.22. [server:own]
   */
  server: {
    /** With a / at the end. null if there is none. */
    address(): Promise<string | null>
    /** Ask for it. Gives the one there is afterwards: the old one if the reader changed nothing, null for none. */
    choose(): Promise<string | null>
  }
  /** Text files in the one folder the reader picks, where `api.app.folders` is true. [fs:folder] */
  folder: {
    /** For showing it to the reader. null until one is picked. */
    path(): Promise<string | null>
    /** Ask for one. null if the reader would rather not. */
    choose(): Promise<string | null>
    list(path?: string): Promise<{ name: string; folder: boolean }[]>
    /** null if there is no such file. */
    read(path: string): Promise<string | null>
    write(path: string, content: string): Promise<void>
  }
}

export interface Recording {
  /** What is being recorded, such as 'audio/webm;codecs=opus'. */
  type: string
  /** For a clock and a meter: `size` is in bytes, `level` from 0 to 1. `over`: it has ended by itself, so take it with `stop`. */
  now(): Promise<{ seconds: number; size: number; level: number; over: boolean }>
  pause(): Promise<void>
  resume(): Promise<void>
  /** End it, and get what was recorded: once. */
  stop(): Promise<{ bytes: Uint8Array<ArrayBuffer>; type: string; seconds: number }>
  /** End it and throw it away. */
  cancel(): Promise<void>
}

export interface Added {
  remove(): void
}

export interface SignPlace {
  bookId: string
  /** The words, as in a `Selection` or a `Highlight`. */
  cfi: string
  section: number
  /** Up to 60 characters after the name, such as '0:12'. */
  label?: string
}

export interface Widget {
  /** The id of a book: its cover is shown, and a click opens it if there is no `open`. */
  book?: string
  /** The name of one of the app's icons, in place of a cover. */
  icon?: string
  /** The small line on top; the widget's name if left out. */
  label?: string
  title?: string
  text?: string
  /** A bar from 0 to 1. */
  progress?: number
  /** Up to 4 numbers with a word under each. */
  stats?: { value: string | number; label: string }[]
  /** Up to 31 columns, such as pages a day. */
  bars?: { value: number; label: string }[]
  /** Up to 3 round buttons. */
  buttons?: { name: string; icon: string; run(): unknown }[]
  /** What a click on the widget does. */
  open?(): unknown
}

export interface Events {
  /** The library was read again: a book was added, removed, read or synced. [library:read] */
  library: null
  /** [library:read] */
  'book-open': Book
  /** [library:read] */
  'book-close': Book
  /** The reader moved in the book. [library:read] */
  page: Position
  /** Another chapter came on screen. [reader:content] */
  section: { section: number }
  /** The highlights of a book changed. [highlights:read] */
  highlights: { bookId: string }
  /** [bookmarks:read] */
  bookmarks: { bookId: string }
  /** [characters:read] */
  characters: { bookId: string }
  /** The statistics changed: something was read (about twice a minute while reading), deleted or synced. [stats:read] */
  stats: null
}

/** A colour is '#rrggbb', or one of the theme's: 'fg', 'accent', 'muted', 'accent-soft'. */
export interface DecorationStyle {
  /** true, or how bold: 0.5 is half as much. */
  bold?: boolean | number
  color?: string
  background?: string
  underline?: boolean | 'solid' | 'dotted' | 'dashed' | 'wavy' | 'double'
  underlineColor?: string
  strike?: boolean
}

export interface Answer {
  /** Where it ended up, after redirects. */
  url: string
  status: number
  ok: boolean
  headers: Headers
  bytes(): Uint8Array
  text(): string
  json(): any
}

export interface Book {
  id: string
  title: string
  author: string
  /** 'epub', 'pdf' and so on. */
  format: string
  /** In milliseconds, as from Date.now(). */
  addedAt: number
  lastReadAt: number | null
  /** The last reading position, as a CFI. */
  location: string | null
  /** From 0 to 1. */
  progress: number
  page: number | null
  totalPages: number | null
  /** Marked read or unread by the reader; null if never, when `progress` decides. */
  read: boolean | null
  tags: string[]
  series: string
  seriesIndex: string
  publisher: string
  language: string
  published: string
  /** As in the file: not every book has a real ISBN here. */
  isbn: string
  description: string
  /** The id of the folder it is in, or null. Since Readahead 0.18. */
  folder: string | null
}

export interface Position {
  cfi: string
  progress: number
  chapter: string
  page: number | null
  pages: number | null
}

/** What a layer over the pages knows of them, and can do. Places are in pixels, from the top left of the layer. */
export interface PageLayer {
  /** The pages on screen. `index` is from 0, `scale` is the pixels to a point of the PDF, and `shown` the part that is not cut off. */
  readonly pages: { index: number; x: number; y: number; width: number; height: number; scale: number; shown: { x: number; y: number; width: number; height: number } }[]
  /** The pages are shown dark, so what you draw has to be inverted to look as it will in the file. */
  readonly inverted: boolean
  /** The pages are under each other. If not, turn them with `api.reader.next` and `previous`. */
  readonly scrolls: boolean
  /** Another number each time the book is opened anew, as after `api.library.replace`. */
  readonly opened: number
  /** Called when any of the above changes, as often as the screen is drawn. Gives back what stops it. */
  onMove(run: () => unknown): () => void
  scrollBy(dx: number, dy: number): Promise<void>
  /** Make the pages `ratio` times as large, around a place. */
  zoomBy(ratio: number, around: { x: number; y: number }): Promise<void>
  /** Leave these annotations of the PDF out of its pages until the layer closes, to draw them yourself. Ids as in pdf.js: '12R'. */
  hideMarks(ids: string[]): Promise<void>
}

/** For `api.setTheme`, each as #rrggbb: what is behind everything, the words, the quieter words, and what stands out. */
export interface ThemeColors {
  bg: string
  fg: string
  muted: string
  accent: string
}

/** A picture for `api.shareCard`. Numbers are whole, and count up in a video. */
export interface ShareCard {
  id: string
  /** On its button, when there are more. Without it, the title. */
  name?: string
  title: string
  /** Under the title, such as 'Today'. */
  about?: string
  /** At the foot, such as the days it is of. */
  period?: string
  /** The large number, and what it is. */
  main: { value: number; label: string }
  /** Up to three more. */
  facts?: { value: number; label: string }[]
  chart:
    /** Days as squares, up to a year of them: `levels` has how full each is, 0 to 4, by day ('2027-01-31'). */
    | { kind: 'calendar'; from: string; to: string; levels: Record<string, number> }
    /** A square for each thing to do, and `done` of them filled. */
    | { kind: 'goal'; done: number; of: number }
}

export interface Selection {
  bookId: string
  text: string
  cfi: string
  section: number
  progress: number | null
}

export interface Highlight {
  /** The address of the passage. Unique within a book. */
  cfi: string
  section: number
  color: 'yellow' | 'green' | 'blue' | 'pink' | 'purple'
  style: 'highlight' | 'underline' | 'squiggly'
  text: string
  progress: number | null
  note: string
  createdAt: number
}

export interface Bookmark {
  cfi: string
  name: string
  section: number
  label: string
  excerpt: string
  progress: number
  createdAt: number
}

export interface Character {
  id: string
  name: string
  aliases: string[]
  about: string
  quotes: { cfi: string; text: string; progress: number | null }[]
  cfi: string | null
  progress: number | null
  createdAt: number
  updatedAt: number
}

export interface StatsFilter {
  /** Only of this book. */
  bookId?: string
  /** Only sessions that began from this time on, and before that one, in milliseconds. */
  since?: number
  until?: number
}

export interface ReadingSession {
  id: string
  bookId: string
  /** As it was called then: the book may be gone from the library. */
  title: string
  author: string
  /** 'listen' when it was read aloud. */
  mode: 'read' | 'listen'
  /** In milliseconds, as from Date.now(). */
  startedAt: number
  endedAt: number
  /** Time spent reading: pauses are left out. */
  seconds: number
  words: number
  pages: number
  /** Where in the book it began and ended, from 0 to 1. */
  from: number
  to: number
  /** Minutes the reader's clock was ahead of UTC then. */
  offset: number
}

export interface ReadingDay {
  /** Such as '2026-12-27', by the reader's clock. */
  date: string
  seconds: number
  words: number
  pages: number
  sessions: number
  /** The ids of the books read. */
  books: string[]
}

export interface Manifest {
  /** The folder's name too, in PascalCase. */
  id: string
  name: string
  /** Such as 1.0.0. */
  version: string
  author?: string
  /** Your website: it must start with https://. */
  authorUrl?: string
  /** What the plugin is about, to find it by: up to 10, in small letters and with `-` for a space. The README has a list. */
  tags?: string[]
  minAppVersion?: string
  /**
   * Start the plugin only when something it adds is first used. Until then it is shown what it added the last time, and
   * the plugin hears no events. For one that only waits for a click.
   */
  onDemand?: boolean
  permissions: string[]
  settings?: Setting[]
}

export type Setting = { key: string; name: string; description?: string } & (
  | { type: 'toggle'; default?: boolean }
  /** `secret`: a key or a password, shown as dots. It is kept in the app's database as it is, not encrypted. */
  | { type: 'text'; default?: string; secret?: boolean }
  | { type: 'number'; default: number; min: number; max: number; step?: number }
  | { type: 'select'; default: string; options: { value: string; name: string }[] }
  | { type: 'color'; default: string }
)

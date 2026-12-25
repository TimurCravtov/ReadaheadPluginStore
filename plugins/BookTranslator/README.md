## Short description

Translates EPUB, FB2, TXT, and Markdown books offline on your device into a new EPUB, with support for English, Russian, German, French, Romanian, and 17 more languages.

## Longer description

Pick **Translate book** from any book's ⋯ menu, open the **Book Translator** page from your library, or run **Translate this book** while reading. Choose the target language, wait while the book translates on a background thread, and save the finished EPUB to your library. Your original book is never modified.

**Offline neural translation.** Translation runs entirely on your device in pure JavaScript (no cloud translation API and no WebAssembly), using [Mozilla Firefox Translations](https://github.com/mozilla/firefox-translations-models) (Bergamot/Marian) quantized neural models under the Mozilla Public License 2.0. Language packs (~17–21 MB per direction in compact mode, or ~31–35 MB in higher-quality mode) are downloaded once and cached locally on your device, or imported from local `.bin` and `.spm` files for completely air-gapped use. Once a language pair is on your device, all translation works 100% offline and no book text ever leaves your device.

**Languages.** Works well across English (`en`), Russian (`ru`), German (`de`), French (`fr`), and Romanian (`ro`), plus Spanish, Italian, Portuguese, Ukrainian, Polish, Dutch, Czech, Turkish, Bulgarian, Hungarian, Greek, Swedish, Finnish, Danish, Slovak, Slovenian, and Croatian. Non-English pairs (such as Russian to German or French to Romanian) automatically pivot through English offline using two cached models.

**Formats and layout.** EPUB books are translated in place so their original styles, cover, images, footnotes, links, and table of contents stay intact. FB2 (including UTF-8 and Windows-1251), FBZ, TXT, and Markdown books are converted into clean EPUB 3 books with chapters, covers, and images preserved. Enable **Bilingual edition** to keep each original paragraph above its translation.

**Background progress.** You can pause and resume at any time or press **Continue in background** to read another book while translation finishes; progress stays visible in the library widget.

**Settings.** Default target language, model size (compact vs higher quality), decoding accuracy (greedy vs beam 2), and bilingual mode by default.

**Permissions.** `library:read`, to list your books, covers, and titles, and to open a translated book. `library:files`, to read the book file you choose to translate. `library:add`, to save the finished translated EPUB to your library. `network:firefox-settings-attachments.cdn.mozilla.net`, used solely to download Mozilla's official MPL-2.0 translation models once into your device's local cache (`api.cache`) with SHA-256 verification; no book text or metadata is ever sent over the network.

Built on the [Mozilla Firefox Translations](https://github.com/mozilla/firefox-translations-models) models and [Marian NMT](https://github.com/browsermt/marian-dev) architecture. See `NOTICE.md` for full licensing details.

# What this plugin is built on

**pdf-lib** 2.11.1, the fork by Cantoo Scribe, copyright Andrew Dillon and its contributors, under the MIT License. It writes the PDFs. `lib/pdf-lib.js` is the `@cantoo/pdf-lib` package made into one file with esbuild, with these changes: what reads SVG pictures from HTML is left out, and long lines are broken into shorter ones. It has in it parts of **culori** and **fflate** (MIT License) and **tslib** (0BSD). All four licenses are in `lib/LICENSE`.

**pdf.js** 5.4.624, copyright Mozilla Foundation, under the Apache License 2.0 (`pdfjs/LICENSE`). It is in `pdfjs/`, from the `pdfjs-dist` package, with these changes:

- `pdf.js` and `worker.js`: the longest lines are broken into shorter ones.
- `pdf.js`: what was unpacked for a page is kept after it is drawn as for a printer, until `cleanup()` is called.
- `pdf.js`: each open PDF counts its own pages. The package counts those of the PDF that was opened last, which is wrong when two are open.
- `pdf.js` and `worker.js`: what makes web workers, loads code from an address, or runs code made from text is taken out. A plugin can do none of these, and pdf.js works without.
- `worker.js`: pictures in JPEG 2000 are decoded by `jpx.js`, because a plugin has no WebAssembly.
- `jpx.js` is the decoder that pdf.js 3.11.174 had (`src/core/jpx.js` and `src/core/arithmetic_decoder.js`), as a module of its own.

- `cmaps.js` has the character tables of the package (`cmaps/*.bcmap`), one after the other by name, packed with deflate and written as base64. They are Adobe's: `pdfjs/LICENSE-cmaps`.

**Tesseract**, copyright its authors, under the Apache License 2.0. Its code is not in here: `ocr/model.js` and `ocr/network.js` are written for this plugin, and do what its line reader does (`src/lstm`).

What it has learned of each language is in `ocr/trained/`, from the files of [tessdata_fast](https://github.com/tesseract-ocr/tessdata_fast/tree/4.1.0) 4.1.0. Of each `.traineddata` file these are parts 17, 21 and 22 (the network, its characters and their codes), one after the other, packed with deflate and written as base64.

**Fonts**, under the SIL Open Font License 1.1 (`fonts/OFL.txt`): `sans`, `bold`, `serif` and `mono` are PT Sans, PT Serif and PT Mono by ParaType, and so are the files with `bold` and `italic` in their names, `hand` is Caveat by its authors, and `script` is Marck Script by Denis Masharov and Marck Fogel. Only their Latin and Cyrillic letters are kept, and they have other names inside, as the license asks of a changed font. They are packed with deflate and written as base64.

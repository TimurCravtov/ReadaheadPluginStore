# What this plugin is built on

**pdf.js** 5.4.624, copyright Mozilla Foundation, under the Apache License 2.0 (`pdfjs/LICENSE`). It is in `pdfjs/`, from the `pdfjs-dist` package, with these changes:

- `pdf.js` and `worker.js`: the longest lines are broken into shorter ones.
- `pdf.js`: what was unpacked for a page is kept after it is drawn as for a printer, until `cleanup()` is called.
- `pdf.js` and `worker.js`: what makes web workers, loads code from an address, or runs code made from text is taken out. A plugin can do none of these, and pdf.js works without.
- `worker.js`: pictures in JPEG 2000 are decoded by `jpx.js`, because a plugin has no WebAssembly.
- `jpx.js` is the decoder that pdf.js 3.11.174 had (`src/core/jpx.js` and `src/core/arithmetic_decoder.js`), as a module of its own.

**Tesseract**, copyright its authors, under the Apache License 2.0. Its code is not in here: `ocr/model.js` and `ocr/network.js` are written for this plugin, and do what its line reader does (`src/lstm`). The trained files (`tessdata_fast` 4.1.0) are downloaded when they are needed.

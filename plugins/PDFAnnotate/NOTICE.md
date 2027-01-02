# What this plugin is built on

**pdf-lib** 2.11.1, the fork by Cantoo Scribe, copyright Andrew Dillon and its contributors, under the MIT License. It writes the PDFs. `lib/pdf-lib.js` is the same file as in PdfTools: the `@cantoo/pdf-lib` package made into one file with esbuild, without what reads SVG pictures from HTML, and with long lines broken into shorter ones. It has in it parts of **culori** and **fflate** (MIT License) and **tslib** (0BSD). All four licenses are in `lib/LICENSE`.

**PT Sans** by ParaType, under the SIL Open Font License 1.1 (`fonts/OFL.txt`), is the font of the text. Only its Latin and Cyrillic letters are kept, and it has another name inside, as the license asks of a changed font. It is packed with deflate and written as base64.

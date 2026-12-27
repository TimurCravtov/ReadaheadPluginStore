# What this plugin is built on

**KaTeX** 0.19.2, copyright Khan Academy and other contributors, under the MIT License (`katex/LICENSE`). It draws the math. `katex/katex.js` is `dist/katex.mjs` of the `katex` package as it is, and `katex/fonts/` are its fonts. `katex/look.js` is its `dist/katex.css` as a module, with only the WOFF2 fonts named.

**marked** 18.4.0, copyright MarkedJS and Christopher Jeffrey, under the MIT License (`marked/LICENSE`). It reads the Markdown. The package has it only minified, so `marked/marked.js` is made from its source files (`src/`) with rolldown, as one readable file with nothing but the `Marked` class.

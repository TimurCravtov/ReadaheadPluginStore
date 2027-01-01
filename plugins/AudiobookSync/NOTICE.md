# TinyASR

To find its place in a book, this plugin uses [TinyASR](https://github.com/dkaraush/tinyasr), a speech recognizer made by Telegram, under the **Apache License 2.0**: <https://www.apache.org/licenses/LICENSE-2.0>.

Nothing of it is in this folder. Its program (`tinyasr.wasm`) and its language packs are downloaded from its repository, all of one version, when they are first needed. `packs.js` has the SHA-256 of each file, and a file that differs is not used.

TinyASR comes with [Silero VAD](https://github.com/snakers4/silero-vad), which tells speech from silence, under the **MIT License**.

# XML

`book/xml.js` is the one of the Book Translator plugin.

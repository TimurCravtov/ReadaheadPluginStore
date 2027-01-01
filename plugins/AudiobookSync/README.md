## Short description

Puts an audiobook into its e-book: the book then reads itself aloud in the narrator's voice, and marks each sentence as you hear it.

## Longer description

Do you have a book as an EPUB and as an audiobook? This plugin makes one book of the two. Read on the sofa, listen on the way to work, and go on reading where you stopped listening: there is only one place to remember.

Pick **Add an audiobook** from the ⋯ menu of a book, from the plugins menu, or from the library's **+** button. Choose the recordings, which can be one file or many, and press **Make the book**. The result is a new book in your library, and the one you picked stays as it is. Open it and press **Read aloud** to hear it. Notes and highlights stay with the old book.

**What can be used.** EPUBs that are not protected against copying, and MP3, M4A and M4B files with AAC sound. Files are put in order by their names. The recording has to be of the same text: the same translation, unabridged. Parts that are only in one of the two, such as an introduction by the narrator, are left out. Recordings protected against copying, such as `.aax` files or protected M4B files, cannot be used.

**Languages.** 86 are in the list. For a few that the speech model doesn't know, such as Catalan, one that is close is used, and the list says so. It was tried out on recordings in English, German, Russian, Japanese and Chinese, where nine sentences out of ten or more were found.

**How long it takes.** About a minute for each hour of sound on a computer, and longer on a phone. Chinese, Japanese and other languages with very many characters take several times as long, as all of the recording has to be listened to. You can read meanwhile, but Readahead has to stay open.

**Audio quality.** *Original* puts the recording into the book unchanged. *Compressed* makes it smaller, about 11 MB for each hour, and the voice may sound a little less clear. It is the better choice for a phone, as a book is held in memory while you read it.

**How it works.** A speech model listens to short pieces of the recording to see where in the book they are. Between them the plugin learns what each letter sounds like in this narrator's voice, and finds when every sentence begins and ends. The new book is an ordinary EPUB 3 with media overlays, so other readers that know these can play it too.

**On your device.** The book and the recording are never sent anywhere. The first time you use a language, its speech model is downloaded from GitHub (30 to 45 MB) and kept on the device.

**Permissions.** `library:read`, to list your books. `library:files`, to read the one you pick. `library:add`, to add the new one. `network:raw.githubusercontent.com`, only to download the speech model.

The speech model is [TinyASR](https://github.com/dkaraush/tinyasr) by Telegram, under the Apache License 2.0. See `NOTICE.md`.

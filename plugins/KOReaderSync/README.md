## Short description

Read on where you left off, here or in KOReader on your e-reader. Uses KOReader's own progress sync, and needs a free account there.

## Longer description

[KOReader](https://koreader.rocks) is a reader for e-ink devices such as Kobo, Kindle and PocketBook. It can keep your place in a book on a sync server, and this plugin uses the same server and the same account. Turn a page here, and KOReader offers to go there. Read on in KOReader, and Readahead asks whether to go to that place when you open the book.

**To start.** In KOReader, open a book, then Tools, Progress sync, and register or log in. Turn on automatic sync there if you want it. In Readahead, run the command **KOReader account** (Ctrl+P, or the Plugins tab over an open book) and sign in with the same name and password. You can also make the account here.

**Your own server.** If you run a KOReader sync server yourself, run **KOReader account**, press **Change…** next to the server and type its address, such as `http://192.168.1.5:7200`. Use the same address in KOReader, under Progress sync, Custom sync server. An account is for one server, so sign in again after changing it. A server with a certificate that it signed itself is not accepted. This is not possible in the web version.

**Which books.** EPUB, PDF and CBZ. Both devices need the very same file: KOReader tells books apart by what is in the file, not by the title. A book that you changed in Readahead, or that Calibre converted for your e-reader, is another file. In KOReader, leave the document matching method on Binary, as it is at first.

**How exact it is.** In an EPUB you land on the same words, and in a PDF or CBZ on the same page. The percentages differ a little, because the two apps count in their own ways.

**When it syncs.** When a book opens, 10 seconds after you stop turning pages, and when you close it. Without a connection your place is kept, and sent once there is one. If you read on both devices meanwhile, you are asked which place to keep. With **Sync by itself** off, it happens only with the command **Sync with KOReader**. Under **When KOReader has a new place** you can go there without being asked; you are still asked before going back to an earlier page.

**What is sent, and to whom.** To `sync.koreader.rocks`, the server of the KOReader project, or to your own server instead if you gave its address: your username, the MD5 of your password (that is how KOReader signs in), and for each book that you read while signed in its MD5, your place, how far you are, the name of this device and a random number that stands for it. Titles, authors and the books themselves are not sent. An MD5 does not protect a weak password well, so use one that you have nowhere else. The account is kept on this device only, and is not synced with your library.

**What it does not do.** It syncs your place, not highlights or notes. In the web version of Readahead it may not work, as a browser may not let a page talk to that server.

**Permissions.** `library:read`, to know which book is open and where you are in it. `library:files`, to work out KOReader's name for the file, and to find the place in its text. `network:sync.koreader.rocks`, to send your place and look for a new one. `server:own`, to do the same with a server of your own; it is used only if you type an address, and for that address only.

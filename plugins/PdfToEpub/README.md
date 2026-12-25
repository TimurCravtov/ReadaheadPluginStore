## Short description

Makes a PDF, or a paper book you scan with the camera, into an EPUB with text that flows — or saves scanned pages as a separate searchable PDF. Everything runs on your device, and you can cut pictures out of any page.

## Longer description

Choose Convert to EPUB in the ⋯ menu of a PDF, or open the PDF to EPUB page and pick one there, or add a new one. Each page is shown as it looks, with a box over every part that was found, and beside it is what it becomes in the book. When you are happy with it, press Make the EPUB — or press Save as PDF to keep the original pages with selectable text as a separate searchable PDF in your library. Either way, the original PDF stays as it is.

**Text.** A page that has text is never guessed at: its words are taken as they are. Lines become paragraphs again, words split at the end of a line are joined, and columns are read one after the other. It finds headings, lists, quotations, footnotes, captions, tables, formulas and links, and leaves out the headers and page numbers. The contents come from the PDF, or from its headings.

**Scans.** Only a page that is a picture is read with text recognition, in 11 languages: English, French, German, Spanish, Italian, Portuguese, Dutch, Polish, Romanian, Russian and Ukrainian. It finds the language itself, straightens the page, and keeps the pictures on it. This takes a few seconds for each page on a computer and longer on a phone. You can press Make the EPUB at once and read something else meanwhile: the book is made when all pages are read, and the top of your library shows how far it is. If you close the app, it goes on when you open it again.

**Paper books.** Press Scan a paper book and hold the camera over a page: a line shows where it was found. Take the pages one after the other, without waiting, or press Auto and only turn the pages. Each one goes to the queue at once, made flat where the paper bends, and cleaned. Both pages of an open book can be in one photo. The cover can be scanned too, and photos you have already can be picked. Press a page in the queue to see it large, and Text to see the words that were read on it, in the same places, with the unsure ones underlined. There you can also move its corners, turn it, take it again, change the order or delete it. You can stop and go on another day. Then the pages become a PDF in your library, which is read like any other scan. Good light and a phone held flat over the page help the most.

**Searchable PDF.** Press Save as PDF (or switch to Searchable PDF in the finish dialog) to add the recognised text as an invisible layer onto the original pages, keeping their look, images, links and bookmarks intact. It is saved as its own PDF in your library, so you can search, select and highlight scanned books without converting them to EPUB.

**Pictures.** Press Cut out and draw a box around any part of a page. Move its edges, trim it, and add it to that page or to another one, use it as the cover, or have the words in it read.

**Changes.** Write in the text, split and join paragraphs, and choose what each part is. A page can be turned, read in another way, put in as a picture, or left out.

It does its best with books, papers and reports. Pages with a free layout, such as magazines and forms, need more help from you, and handwriting is not read.

**Settings.** The language of scans, how sharp pictures are, whether page headers and numbers are left out, and whether the first page is the cover.

**Permissions.** `library:read`, to list your PDFs with their titles and covers. `library:files`, to read the PDF you pick. `library:add`, to put the finished EPUB or searchable PDF in your library, and a PDF you add on its page or scan there. `camera`, to scan a paper book: it is on only while the scanner is open, to find the page and take your photos. They stay on this device, and are deleted when the book is made.

It works offline and does not use the network at all: everything it needs, for all its languages, is in the plugin.

It is built on [pdf.js](https://mozilla.github.io/pdf.js/) by Mozilla and on the language files of [Tesseract](https://github.com/tesseract-ocr/tesseract), both under the Apache License 2.0. The file `NOTICE.md` says what was changed.

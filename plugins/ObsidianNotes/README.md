## Short description

Your highlights, notes, bookmarks and characters in your Obsidian vault, written the way you like, and kept up to date as you read.

## Longer description

Run the command **Set up Obsidian notes** (Ctrl+P), pick your vault, and choose where the notes go:

- **A note for each book.** Its name is a template too: `Books/{{author}}/{{title}}` makes a folder for each author.
- **One note for all books**, which can be one you already have.
- **A note of its own for one book:** “Choose its Obsidian note” in the ⋯ menu of a book.

**Your own words are safe.** The plugin writes between two marks, `%% readahead:start … %%` and `%% readahead:end … %%`, which Obsidian hides when you read. Everything outside them is yours and is never changed, and you can move the marked part to another place in the note. If you change something between the marks, that stays as well, and the plugin only adds what is new. You can move or rename a note in Obsidian: it is found again by its marks. One you delete does not come back until you send the book again.

**Templates.** There is one for a new note, with its properties, and one for each chapter, highlight, bookmark and character, with a preview of one of your books beside it. A change counts for what is written from then on, and a new note's template is used once, when the note is made.

| Write | To get |
| --- | --- |
| `{{title}}` | A value. Of the book: `title`, `author`, `series`, `series_index`, `tags`, `status`, `progress`, `page`, `pages`, `reading_time`, `last_read`, `added`, `today`, `publisher`, `published`, `language`, `isbn`, `format`, `folder`, `description`, `highlight_count`, `bookmark_count`, `character_count` |
| `{{text}}` | Of a highlight: `text`, `note`, `chapter`, `page`, `place`, `color`, `style`, `created`, `number`, `id` |
| `{{name}}` | Of a bookmark: `name`, `label`, `excerpt`, `chapter`, `page`, `place`, `created`, `number`, `id`. Of a character: `name`, `aliases`, `about`, `quotes`, `place`, `created`, `number`, `id` |
| `{{content}}` | In a new note: the part that is kept up to date. In that part: `highlights`, `bookmarks`, `characters` |
| `{{created:D MMM YYYY}}` | A date in your own way |
| `{{#note}}…{{/note}}` | Only if there is one. `{{^note}}…{{/note}}` is only if there is none |
| `{{title\|upper}}` | The value changed: `upper`, `lower`, `tag`, `link` (a link in Obsidian), `line` (all in one line), `short:80`, `or:none` (if there is none), `raw` (Markdown in a passage is not escaped) |

Each highlight ends in `^{{id}}`, so you can link to it from any note: `[[Dune#^ra-1a2b3c4d]]`. Properties that change as you read, such as `progress` and `status`, are kept up to date in the note too. Take one out of a note, and it stays out.

**What to know.** It goes one way, from Readahead to Obsidian: a change in the vault does not come back. Chapter names are there in EPUBs. Page numbers are there in PDFs and comics. It works on a computer, and on Android since Readahead 0.23. On Android, the vault has to be in the phone's storage, which Obsidian offers when you make one, and not inside Obsidian itself. On an iPhone and in the web version, **Save notes for Obsidian** saves a book's note as a file instead, and highlights you make there reach the vault once Readahead on your computer has synced.

**Permissions.** `fs:folder` to write in the one folder you pick, and only text files. `library:read`, `highlights:read`, `bookmarks:read`, `characters:read` and `stats:read` for what goes into the notes. `library:files` to read the names of the chapters. It does not use the network.

Obsidian is a trademark of its makers, who have nothing to do with this plugin.

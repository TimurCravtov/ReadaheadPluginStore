## Short description

Shows what a plugin can do: marks a word in the book, exports highlights, and counts pages.

## Longer description

This is not a plugin to use, but one to copy from. It has a little of everything:

- marks a word of your choice wherever it is in the book (`reader:content`);
- adds a button over selected text that highlights it with a note (`reader:selection`, `highlights:write`);
- has a panel with the book you are reading, its highlights and how many pages you turned today
  (`library:read`, `highlights:read`, `bookmarks:read`, `characters:read`);
- adds "Set a goal…" to the menu of a book, which opens a dialog (`library:read`);
- writes your highlights to a Markdown file in a folder you pick (`fs:folder`).

It does not use the network.

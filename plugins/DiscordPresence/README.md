## Short description

Shows the book you are reading on your Discord profile. Needs Discord's app on the same computer.

## Longer description

While a book is open, your Discord profile says that you are reading it: the title, the author, the cover, how far you are and for how long. It goes away when you close the book, and when you have stayed on one page for half an hour. If Discord is not running, nothing happens, and the book shows up once it is.

It works in Readahead on Windows, macOS and Linux. Discord takes this only from programs on the same computer, so there is nothing to show from a phone or from the web version.

**Who sees it.** Everyone who can see your activity on Discord. You decide that in Discord, in the settings for activity privacy, and can turn it off there too.

**The cover.** Discord can show a picture only from a website, so the one in your library cannot be used, and nothing of yours is uploaded. The cover is looked up on [Open Library](https://openlibrary.org), by the book's ISBN or its title and author. It can be of another edition. A book that is not there, or has neither an author nor an ISBN, gets Readahead's logo. Each book is looked up once, and what was found is kept on this device.

**Settings.** Leave out the title (and the author and cover with it), the author, the cover, how far you are, or the time. Give a book the tag `private`, or another one you choose, and nothing is shown or looked up while you read it. You can also set how long one page may stay open before it goes away.

**Permissions.** `library:read`, for the title, author, tags and progress of the open book. `discord`, to show them on your profile. Readahead hands the text to the Discord app on your computer, and Discord sends it on to its servers. It does not sign in to Discord, and learns nothing from it. `network:openlibrary.org`, to look up the cover: Open Library gets the ISBN, or the title and author. `network:covers.openlibrary.org`, where the pictures are: Discord fetches them from there.

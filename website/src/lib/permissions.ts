/** Each permission in words, as Readahead says it before a plugin is installed (its src/lib/i18n/en.ts). */
const WORDS: Record<string, string> = {
  'reader:content': 'Read the text of the book you have open, and change how it looks',
  'reader:selection': 'See the words you select, when you press its button',
  'reader:draw': 'Draw over the pages of the PDF or comic you have open, while you have it turned on',
  'app:theme': 'Change how the whole app looks: its colors, buttons, bars and menus',
  'library:read': 'See your books: titles, authors and how far you have read',
  'library:files': 'Read the files of your books, with everything in them',
  'library:add': 'Add books to your library',
  'library:edit': 'Change what your library says about your books: title, author, series, description and other details',
  'highlights:read': 'Read your highlights and notes in every book',
  'highlights:write': 'Add, change and delete highlights and notes',
  'bookmarks:read': 'Read your bookmarks in every book',
  'bookmarks:write': 'Add, rename and delete bookmarks',
  'characters:read': 'Read the characters you keep track of',
  'characters:write': 'Add, change and delete characters',
  'stats:read': 'See your reading statistics: when, how long and how far you read each book',
  'fs:folder': 'Read and write text files in one folder you pick',
  microphone: 'Record with the microphone, only while you have it open',
  discord: 'Show what it wants on your Discord profile, such as the book you are reading',
  'server:own': 'Talk to one server of your own, if you type its address, and send it anything it can see',
}
export const inWords = (permission: string) =>
  permission.startsWith('network:') ? `Talk to ${permission.slice(8)}, and send it anything it can see` : (WORDS[permission] ?? permission)

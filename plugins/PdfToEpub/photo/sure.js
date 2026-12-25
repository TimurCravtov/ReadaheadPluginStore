// How well a page was read.

/** A word that may well be wrong. */
export const isWeak = (word) => word.sure < 0.8
/** A page that was hard to read, and may have to be taken again: `sure` is of all its words. */
export const isUnsure = (sure) => sure < 0.8
/** Read worse than this, a page is read again with more care when the book is made: it may be on its head. */
export const isBad = (sure) => sure < 0.7

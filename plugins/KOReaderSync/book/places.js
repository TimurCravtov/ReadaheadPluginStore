// The places of one open book, for KOReader and back. Every kind gives { id, toTheirs, toMine, atProgress, isNear }.

import { fileId } from '../md5.js'
import { openEpub } from './epub.js'

/** Books that are pages: for both apps a place is the number of the page. */
const PAGES = new Set(['pdf', 'cbz'])
export const isSupported = (book) => book.format === 'epub' || PAGES.has(book.format)

const pageOf = (cfi) => Number(/^epubcfi\(\/\d+\/(\d+)/.exec(cfi)?.[1]) / 2
const pageCfi = (page) => `epubcfi(/6/${page * 2})`

export async function placesOf(api, book) {
  const bytes = await api.library.file(book.id)
  const id = fileId(bytes)
  if (book.format === 'epub') return { id, ...(await openEpub(bytes)) }
  return {
    id,
    toTheirs: async (cfi) => String(pageOf(cfi)),
    toMine: async (page) => (/^\d+$/.test(page) && Number(page) > 0 ? pageCfi(Number(page)) : null),
    atProgress: async (progress) => pageCfi(Math.max(1, Math.round(progress * (book.totalPages ?? 1)))),
    isNear: async (a, b) => pageOf(a) === pageOf(b),
  }
}

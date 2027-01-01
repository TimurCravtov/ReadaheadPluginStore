import config from '../../site.config.mjs'

/** The site's address, ending in a slash. */
export const ORIGIN = config.url.replace(/\/?$/, '/')
export const REPO = `https://github.com/${config.repo}`
export const READAHEAD = `${config.readahead.replace(/\/$/, '')}/`
export const WEB_APP = config.webApp
/** The plugins Readahead's own website has a page about, and where. */
export const GUIDES: Record<string, string> = {
  AudiobookSync: `${READAHEAD}en/audiobook-sync.html`,
  InfiniteCanvas: `${READAHEAD}en/infinite-canvas.html`,
  PdfToEpub: `${READAHEAD}en/pdf-to-epub.html`,
}
export const RELEASES = `https://github.com/${config.appRepo}/releases/latest`
/** Where the site is served: '/' while developing. */
export const BASE = import.meta.env.BASE_URL.replace(/\/?$/, '/')
export const issue = (template: string) => `${REPO}/issues/new?template=${template}.yml`
export const day = (date: string) => new Date(`${date}T12:00:00Z`).toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' })

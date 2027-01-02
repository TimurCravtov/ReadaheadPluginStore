// Asking Open Library (https://openlibrary.org/developers/api). Everyone shares it, so it is asked one thing at a time, with a
// pause between.
import { cleanTitle, dateOf, firstAuthor, isbnOf, mainTitle } from './match.js'

const SITE = 'https://openlibrary.org'
const PAUSE = 1000
const FIELDS = 'key,title,subtitle,author_name,first_publish_year,edition_count,series_name,series_position,editions,editions.key,editions.title,editions.publisher,editions.publish_date,editions.isbn,editions.language'
const MOST_EDITIONS = 100

/** Its languages have three letters, and a book's here have two. */
const LANGUAGES = {
  eng: 'en', rus: 'ru', rum: 'ro', ron: 'ro', fre: 'fr', fra: 'fr', spa: 'es', ger: 'de', deu: 'de', ita: 'it', por: 'pt', ukr: 'uk', bel: 'be', pol: 'pl', cze: 'cs', ces: 'cs',
  slo: 'sk', slk: 'sk', dut: 'nl', nld: 'nl', swe: 'sv', dan: 'da', nor: 'no', fin: 'fi', hun: 'hu', gre: 'el', ell: 'el', tur: 'tr', bul: 'bg', srp: 'sr', hrv: 'hr', slv: 'sl',
  lit: 'lt', lav: 'lv', est: 'et', jpn: 'ja', chi: 'zh', zho: 'zh', kor: 'ko', ara: 'ar', heb: 'he', hin: 'hi', per: 'fa', fas: 'fa', vie: 'vi', tha: 'th', ind: 'id', cat: 'ca', lat: 'la', geo: 'ka', kat: 'ka', arm: 'hy', hye: 'hy',
}
const languageOf = (code) => LANGUAGES[String(code ?? '').split('/').pop()] ?? ''
const textOf = (v) => (typeof v === 'string' ? v : (v?.value ?? ''))
const wait = (ms) => new Promise((done) => setTimeout(done, ms))

/** From a search, where an edition is in short. */
const fromSearch = (doc) => {
  const e = doc.editions?.docs?.[0]
  // “1-3” is a volume with several of a series, which is no number for one book.
  const place = doc.series_position?.[0] ?? ''
  return {
    key: doc.key,
    title: doc.title ?? '',
    subtitle: doc.subtitle ?? '',
    authors: [...new Set(doc.author_name ?? [])].slice(0, 5),
    year: dateOf(doc.first_publish_year),
    count: doc.edition_count ?? 0,
    series: doc.series_name?.[0] ?? '',
    seriesIndex: /^\d{1,4}(\.\d{1,2})?$/.test(place) ? place : '',
    edition: e && { key: e.key, title: e.title ?? '', publisher: e.publisher?.[0] ?? '', published: dateOf(e.publish_date?.[0]), isbns: (e.isbn ?? []).map(isbnOf).filter(Boolean), language: languageOf(e.language?.[0]) },
  }
}
const fromEdition = (e) => ({
  key: e.key,
  title: e.title ?? '',
  publisher: e.publishers?.[0] ?? '',
  published: dateOf(e.publish_date),
  isbns: [...(e.isbn_13 ?? []), ...(e.isbn_10 ?? [])].map(isbnOf).filter(Boolean),
  language: languageOf(e.languages?.[0]?.key),
  description: textOf(e.description),
})

export function openLibrary(api) {
  let last = Promise.resolve()
  let asked = 0
  /** One question after another. A server that is busy gets a second chance, later. */
  function ask(path) {
    const answer = last.then(async () => {
      for (let attempt = 1; ; attempt++) {
        await wait(Math.max(0, asked + PAUSE - Date.now()))
        asked = Date.now()
        const got = await api.fetch(SITE + path)
        if (got.ok) return got.json()
        if (attempt > 1 || (got.status !== 429 && got.status < 500)) throw Object.assign(new Error(`Open Library answered ${got.status}`), { status: got.status })
        await wait(5000)
      }
    })
    last = answer.catch(() => {})
    return answer
  }
  const search = async (about, limit) => ((await ask(`/search.json?${new URLSearchParams({ ...about, fields: FIELDS, limit })}`)).docs ?? []).filter((d) => d.key && d.title).map(fromSearch)

  return {
    /** What may be this book, the likeliest first: by its ISBN, then by title and author, then without the subtitle. */
    async find({ title, author, isbn }, limit = 10) {
      const number = isbnOf(isbn)
      const by = author.trim() && { author: firstAuthor(author) }
      const ways = [number && { q: `isbn:${number}` }, title.trim() && { title: cleanTitle(title), ...by }, title.trim() && mainTitle(title) !== cleanTitle(title) && { title: mainTitle(title), ...by }]
      for (const way of ways.filter(Boolean)) {
        const found = await search(way, limit)
        if (found.length) return found
      }
      return []
    },
    description: async (key) => textOf((await ask(`${key}.json`)).description),
    /** Its editions that say something of themselves. */
    editions: async (key) => ((await ask(`${key}/editions.json?limit=${MOST_EDITIONS}`)).entries ?? []).map(fromEdition).filter((e) => e.publisher || e.isbns.length),
  }
}

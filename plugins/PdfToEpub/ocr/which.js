// Which language a scan is in, by reading a few lines of it.

import { counted, languageOf } from '../read/language.js'
import { codeOf } from './languages.js'

/**
 * `names` are the likeliest ones, the first of them first. They are read in the first. If that goes badly it is another
 * alphabet, and if what was read looks like another language, it is that one. `sample` reads a few lines in a language, as
 * readScan does. Gives back null when there is too little to tell.
 */
export async function whichLanguage(names, sample) {
  const tried = new Map()
  const attempt = async (name) => {
    if (tried.has(name)) return tried.get(name)
    const seen = await sample(name)
    tried.set(name, { name, sure: seen.sure, text: seen.runs.map((r) => r.text).join(' ') })
    return tried.get(name)
  }
  let best = await attempt(names[0])
  // A page with next to nothing on it tells nothing.
  if (best.text.length < 60) return null
  for (const name of [...names.slice(1), 'eng', 'rus']) {
    if (best.sure > 0.93) break
    const next = await attempt(name)
    if (next.sure > best.sure) best = next
  }
  const spoken = codeOf(languageOf(counted(best.text), 20))
  if (spoken && spoken !== best.name) {
    const next = await attempt(spoken)
    if (next.sure > best.sure - 0.03) best = next
  }
  return best.name
}

// What a tool may ask for, in a few words each: the panel (view/fields.js) draws them.

const field = (type) => (key, name, value, more = {}) => ({ type, key, name, value, ...more })

export const text = field('text')
export const area = field('area')
export const number = field('number')
export const color = field('color')
export const toggle = field('toggle')
/** `options`: { value: name }. */
export const choice = (key, name, options, value, more = {}) => ({ type: 'choice', key, name, options, value, ...more })
/** Several of them. */
export const several = (key, name, options, value, more = {}) => ({ type: 'several', key, name, options, value, ...more })
export const range = (key, name, value, min, max, unit = '', more = {}) => ({ type: 'range', key, name, value, min, max, unit, ...more })

export const PAPERS = { A4: 'A4', A5: 'A5', A3: 'A3', A6: 'A6', B5: 'B5', Letter: 'Letter', Legal: 'Legal', Tabloid: 'Tabloid' }
export const FONTS = { sans: 'Sans', bold: 'Sans bold', serif: 'Serif', mono: 'Typewriter', hand: 'Handwriting', script: 'Script' }
export const PLACES = {
  'top left': 'Top left', 'top center': 'Top middle', 'top right': 'Top right',
  'bottom left': 'Bottom left', 'bottom center': 'Bottom middle', 'bottom right': 'Bottom right',
}
export const ANYWHERE = { ...PLACES, middle: 'In the middle' }
export const paper = (value = 'A4', more) => choice('paper', 'Paper', PAPERS, value, more)
export const font = (value = 'sans', more) => choice('font', 'Font', FONTS, value, more)
/** For words whose bold is chosen beside it. */
export const family = (value = 'sans', more) => choice('font', 'Font', Object.fromEntries(Object.entries(FONTS).filter(([k]) => k !== 'bold')), value, more)
/** Two buttons: they set `bold` and `italic`. */
export const looks = field('looks')

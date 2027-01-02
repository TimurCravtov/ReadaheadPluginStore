// The plugin's own words, in the languages of the app.
const en = { next: 'E-Ink Theme: white or soft paper', white: 'White paper', soft: 'Soft paper' }
const es = { next: 'Tema de tinta electrónica: papel blanco o suave', white: 'Papel blanco', soft: 'Papel suave' }
const fr = { next: 'Thème encre électronique : papier blanc ou doux', white: 'Papier blanc', soft: 'Papier doux' }
const ro = { next: 'Tema cerneală electronică: hârtie albă sau în ton cald', white: 'Hârtie albă', soft: 'Hârtie în ton cald' }
const ru = { next: 'Тема для электронных чернил: белая или мягкая бумага', white: 'Белая бумага', soft: 'Мягкая бумага' }

const ALL = { en, es, fr, ro, ru }
export const wordsIn = (language) => ALL[language] ?? en

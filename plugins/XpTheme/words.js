// The plugin's own words, in the languages of the app.
const en = { next: 'XP Theme: next color scheme', blue: 'Blue', olive: 'Olive green', silver: 'Silver' }
const es = { next: 'Tema XP: siguiente combinación de colores', blue: 'Azul', olive: 'Verde oliva', silver: 'Plata' }
const fr = { next: 'Thème XP : jeu de couleurs suivant', blue: 'Bleu', olive: 'Vert olive', silver: 'Argent' }
const ro = { next: 'Tema XP: următoarea schemă de culori', blue: 'Albastru', olive: 'Verde măsliniu', silver: 'Argintiu' }
const ru = { next: 'Тема XP: следующая цветовая схема', blue: 'Синяя', olive: 'Оливковая', silver: 'Серебристая' }

const ALL = { en, es, fr, ro, ru }
export const wordsIn = (language) => ALL[language] ?? en

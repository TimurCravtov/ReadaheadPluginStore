// The plugin's own words, in the languages of the app.
const en = { next: 'Terminal Theme: next screen color', green: 'Green', amber: 'Amber', white: 'White' }
const es = { next: 'Tema de terminal: siguiente color de pantalla', green: 'Verde', amber: 'Ámbar', white: 'Blanco' }
const fr = { next: 'Thème terminal : couleur d’écran suivante', green: 'Vert', amber: 'Ambre', white: 'Blanc' }
const ro = { next: 'Tema terminal: următoarea culoare a ecranului', green: 'Verde', amber: 'Chihlimbar', white: 'Alb' }
const ru = { next: 'Тема терминала: следующий цвет экрана', green: 'Зелёный', amber: 'Янтарный', white: 'Белый' }

const ALL = { en, es, fr, ro, ru }
export const wordsIn = (language) => ALL[language] ?? en

// What the plugin says, in the languages of the app. A language with no words here gets the English ones.

/** `n` with the form of the word that goes with it: { one: 'day', few: …, other: 'days' }. */
const counter = (language) => {
  const rules = new Intl.PluralRules(language)
  const number = (n) => n.toLocaleString(language)
  const with_ = (n, forms) => `${number(n)} ${forms[rules.select(n)] ?? forms.other}`
  return { number, with_ }
}

function en({ number, with_ }) {
  const [minutes, pages, words, books, days] = [{ one: 'minute', other: 'minutes' }, { one: 'page', other: 'pages' }, { one: 'word', other: 'words' }, { one: 'book', other: 'books' }, { one: 'day', other: 'days' }]
  const of = (forms) => (done, goal) => `${number(done)} of ${with_(goal, forms)}`
  const left = (forms) => (n) => `${with_(n, forms)} to go`
  const tell = (forms) => (n) => `Today’s goal is reached: ${with_(n, forms)}`
  return {
    goals: 'Reading goals',
    setGoals: 'Set reading goals',
    change: 'Change goals',
    noGoal: 'No goal yet',
    noGoalAbout: 'Set a goal for the day, the year, or both.',
    dailyGoal: 'Daily goal',
    yearlyGoal: 'Yearly goal',
    dailyAbout: 'A new goal counts from today on. Days before it keep the goal they had.',
    yearlyAbout: 'A book counts when you reach its end, or mark it as read.',
    booksAYear: 'books a year',
    measure: 'Measured in',
    measures: { minutes: 'minutes', pages: 'pages', words: 'words' },
    today: 'Today',
    of: { minutes: (n) => `of ${with_(n, minutes)}`, pages: (n) => `of ${with_(n, pages)}`, words: (n) => `of ${with_(n, words)}`, books: (n) => `of ${with_(n, books)}` },
    doneOf: { minutes: of(minutes), pages: of(pages), words: of(words), books: of(books) },
    left: { minutes: left(minutes), pages: left(pages), words: left(words) },
    tell: { minutes: tell(minutes), pages: tell(pages), words: tell(words) },
    reached: 'Goal reached',
    inARow: (n) => `${with_(n, days)} in a row`,
    noRow: 'Reach the goal to begin a streak',
    best: (n) => `Longest streak: ${with_(n, days)}`,
    share: 'Share as image',
    card: { row: 'Days in a row', best: 'Longest streak', met: 'Goals reached', pages: 'Pages read', hours: 'Hours read', days: 'Days with reading' },
    booksIn: (year) => `Books in ${year}`,
    books: (n) => `${with_(n, books)} finished`,
    pace: (n) => (n > 0 ? `${with_(n, books)} ahead` : n < 0 ? `${with_(-n, books)} behind` : 'On track'),
    leaveOut: 'Leave out',
    count: 'Count it',
    earlier: 'Month before',
    later: 'Next month',
    wholeNumber: (most) => `Write a whole number from 1 to ${number(most)}.`,
    save: 'Save',
    cancel: 'Cancel',
  }
}

function es({ number, with_ }) {
  const [minutes, pages, words, books, days] = [{ one: 'minuto', other: 'minutos' }, { one: 'página', other: 'páginas' }, { one: 'palabra', other: 'palabras' }, { one: 'libro', other: 'libros' }, { one: 'día', other: 'días' }]
  const of = (forms) => (done, goal) => `${number(done)} de ${with_(goal, forms)}`
  const left = (forms) => (n) => `Te ${n === 1 ? 'queda' : 'quedan'} ${with_(n, forms)}`
  const tell = (forms) => (n) => `Objetivo de hoy cumplido: ${with_(n, forms)}`
  return {
    goals: 'Objetivos de lectura',
    setGoals: 'Fijar objetivos de lectura',
    change: 'Cambiar objetivos',
    noGoal: 'Sin objetivo todavía',
    noGoalAbout: 'Fija un objetivo para el día, para el año o para ambos.',
    dailyGoal: 'Objetivo diario',
    yearlyGoal: 'Objetivo anual',
    dailyAbout: 'Un objetivo nuevo cuenta desde hoy. Los días anteriores conservan el que tenían.',
    yearlyAbout: 'Un libro cuenta cuando llegas al final o lo marcas como leído.',
    booksAYear: 'libros al año',
    measure: 'Se mide en',
    measures: { minutes: 'minutos', pages: 'páginas', words: 'palabras' },
    today: 'Hoy',
    of: { minutes: (n) => `de ${with_(n, minutes)}`, pages: (n) => `de ${with_(n, pages)}`, words: (n) => `de ${with_(n, words)}`, books: (n) => `de ${with_(n, books)}` },
    doneOf: { minutes: of(minutes), pages: of(pages), words: of(words), books: of(books) },
    left: { minutes: left(minutes), pages: left(pages), words: left(words) },
    tell: { minutes: tell(minutes), pages: tell(pages), words: tell(words) },
    reached: 'Objetivo cumplido',
    inARow: (n) => (n === 1 ? '1 día de racha' : `${with_(n, days)} seguidos`),
    noRow: 'Cumple el objetivo para empezar una racha',
    best: (n) => `Racha más larga: ${with_(n, days)}`,
    share: 'Compartir como imagen',
    card: { row: 'Días seguidos', best: 'Racha más larga', met: 'Objetivos cumplidos', pages: 'Páginas leídas', hours: 'Horas de lectura', days: 'Días de lectura' },
    booksIn: (year) => `Libros de ${year}`,
    books: (n) => `${with_(n, books)} ${n === 1 ? 'terminado' : 'terminados'}`,
    pace: (n) => (n > 0 ? `${with_(n, books)} de ventaja` : n < 0 ? `${with_(-n, books)} de retraso` : 'Vas al día'),
    leaveOut: 'No contar',
    count: 'Contar',
    earlier: 'Mes anterior',
    later: 'Mes siguiente',
    wholeNumber: (most) => `Escribe un número entero de 1 a ${number(most)}.`,
    save: 'Guardar',
    cancel: 'Cancelar',
  }
}

function fr({ number, with_ }) {
  const [minutes, pages, words, books, days] = [{ one: 'minute', other: 'minutes' }, { one: 'page', other: 'pages' }, { one: 'mot', other: 'mots' }, { one: 'livre', other: 'livres' }, { one: 'jour', other: 'jours' }]
  const of = (forms) => (done, goal) => `${number(done)} sur ${with_(goal, forms)}`
  const left = (forms) => (n) => `Encore ${with_(n, forms)}`
  const tell = (forms) => (n) => `Objectif du jour atteint : ${with_(n, forms)}`
  return {
    goals: 'Objectifs de lecture',
    setGoals: 'Fixer des objectifs de lecture',
    change: 'Modifier les objectifs',
    noGoal: 'Pas encore d’objectif',
    noGoalAbout: 'Fixez un objectif pour la journée, pour l’année ou pour les deux.',
    dailyGoal: 'Objectif du jour',
    yearlyGoal: 'Objectif de l’année',
    dailyAbout: 'Un nouvel objectif compte à partir d’aujourd’hui. Les jours précédents gardent le leur.',
    yearlyAbout: 'Un livre compte quand vous arrivez à la fin ou le marquez comme lu.',
    booksAYear: 'livres par an',
    measure: 'Mesuré en',
    measures: { minutes: 'minutes', pages: 'pages', words: 'mots' },
    today: 'Aujourd’hui',
    of: { minutes: (n) => `sur ${with_(n, minutes)}`, pages: (n) => `sur ${with_(n, pages)}`, words: (n) => `sur ${with_(n, words)}`, books: (n) => `sur ${with_(n, books)}` },
    doneOf: { minutes: of(minutes), pages: of(pages), words: of(words), books: of(books) },
    left: { minutes: left(minutes), pages: left(pages), words: left(words) },
    tell: { minutes: tell(minutes), pages: tell(pages), words: tell(words) },
    reached: 'Objectif atteint',
    inARow: (n) => `${with_(n, days)} d’affilée`,
    noRow: 'Atteignez l’objectif pour commencer une série',
    best: (n) => `Plus longue série : ${with_(n, days)}`,
    share: 'Partager en image',
    card: { row: 'Jours d’affilée', best: 'Plus longue série', met: 'Objectifs atteints', pages: 'Pages lues', hours: 'Heures de lecture', days: 'Jours de lecture' },
    booksIn: (year) => `Livres de ${year}`,
    books: (n) => `${with_(n, books)} ${n < 2 ? 'terminé' : 'terminés'}`,
    pace: (n) => (n > 0 ? `${with_(n, books)} d’avance` : n < 0 ? `${with_(-n, books)} de retard` : 'Dans les temps'),
    leaveOut: 'Ne pas compter',
    count: 'Compter',
    earlier: 'Mois précédent',
    later: 'Mois suivant',
    wholeNumber: (most) => `Écrivez un nombre entier de 1 à ${number(most)}.`,
    save: 'Enregistrer',
    cancel: 'Annuler',
  }
}

function ro({ number, with_ }) {
  const [minutes, pages, words, books, days] = [
    { one: 'minut', few: 'minute', other: 'de minute' },
    { one: 'pagină', few: 'pagini', other: 'de pagini' },
    { one: 'cuvânt', few: 'cuvinte', other: 'de cuvinte' },
    { one: 'carte', few: 'cărți', other: 'de cărți' },
    { one: 'zi', few: 'zile', other: 'de zile' },
  ]
  const of = (forms) => (done, goal) => `${number(done)} din ${with_(goal, forms)}`
  const left = (forms) => (n) => `Mai ${n === 1 ? 'e' : 'sunt'} ${with_(n, forms)}`
  const tell = (forms) => (n) => `Obiectivul de azi e atins: ${with_(n, forms)}`
  return {
    goals: 'Obiective de lectură',
    setGoals: 'Stabilește obiective de lectură',
    change: 'Schimbă obiectivele',
    noGoal: 'Încă niciun obiectiv',
    noGoalAbout: 'Stabilește un obiectiv pentru zi, pentru an sau pentru amândouă.',
    dailyGoal: 'Obiectiv zilnic',
    yearlyGoal: 'Obiectiv anual',
    dailyAbout: 'Un obiectiv nou contează de azi înainte. Zilele de dinainte îl păstrează pe al lor.',
    yearlyAbout: 'O carte contează când ajungi la sfârșit sau o marchezi ca citită.',
    booksAYear: 'cărți pe an',
    measure: 'Măsurat în',
    measures: { minutes: 'minute', pages: 'pagini', words: 'cuvinte' },
    today: 'Azi',
    of: { minutes: (n) => `din ${with_(n, minutes)}`, pages: (n) => `din ${with_(n, pages)}`, words: (n) => `din ${with_(n, words)}`, books: (n) => `din ${with_(n, books)}` },
    doneOf: { minutes: of(minutes), pages: of(pages), words: of(words), books: of(books) },
    left: { minutes: left(minutes), pages: left(pages), words: left(words) },
    tell: { minutes: tell(minutes), pages: tell(pages), words: tell(words) },
    reached: 'Obiectiv atins',
    inARow: (n) => `${with_(n, days)} la rând`,
    noRow: 'Atinge obiectivul ca să începi o serie',
    best: (n) => `Cea mai lungă serie: ${with_(n, days)}`,
    share: 'Distribuie ca imagine',
    card: { row: 'Zile la rând', best: 'Cea mai lungă serie', met: 'Obiective atinse', pages: 'Pagini citite', hours: 'Ore de lectură', days: 'Zile cu lectură' },
    booksIn: (year) => `Cărți în ${year}`,
    books: (n) => `${with_(n, books)} ${n === 1 ? 'terminată' : 'terminate'}`,
    pace: (n) => (n > 0 ? `Cu ${with_(n, books)} în avans` : n < 0 ? `Cu ${with_(-n, books)} în urmă` : 'În grafic'),
    leaveOut: 'Nu o număra',
    count: 'Număr-o',
    earlier: 'Luna dinainte',
    later: 'Luna următoare',
    wholeNumber: (most) => `Scrie un număr întreg de la 1 la ${number(most)}.`,
    save: 'Salvează',
    cancel: 'Anulează',
  }
}

function ru({ number, with_ }) {
  const [minutes, pages, words, books, days] = [
    { one: 'минута', few: 'минуты', many: 'минут', other: 'минуты' },
    { one: 'страница', few: 'страницы', many: 'страниц', other: 'страницы' },
    { one: 'слово', few: 'слова', many: 'слов', other: 'слова' },
    { one: 'книга', few: 'книги', many: 'книг', other: 'книги' },
    { one: 'день', few: 'дня', many: 'дней', other: 'дня' },
  ]
  // After «из» the word is in the genitive.
  const [ofMinutes, ofPages, ofWords, ofBooks] = [['минуты', 'минут'], ['страницы', 'страниц'], ['слова', 'слов'], ['книги', 'книг']].map(([one, other]) => ({ one, other }))
  const of = (forms) => (done, goal) => `${number(done)} из ${with_(goal, forms)}`
  const left = (forms) => (n) => `Осталось: ${with_(n, forms)}`
  const tell = (forms) => (n) => `Цель на сегодня достигнута: ${with_(n, forms)}`
  return {
    goals: 'Цели чтения',
    setGoals: 'Поставить цели чтения',
    change: 'Изменить цели',
    noGoal: 'Цели пока нет',
    noGoalAbout: 'Поставьте цель на день, на год или обе сразу.',
    dailyGoal: 'Цель на день',
    yearlyGoal: 'Цель на год',
    dailyAbout: 'Новая цель действует с сегодняшнего дня. У прошлых дней остаётся прежняя.',
    yearlyAbout: 'Книга засчитывается, когда вы дошли до конца или отметили её прочитанной.',
    booksAYear: 'книг в год',
    measure: 'В чём считать',
    measures: { minutes: 'минуты', pages: 'страницы', words: 'слова' },
    today: 'Сегодня',
    of: { minutes: (n) => `из ${with_(n, ofMinutes)}`, pages: (n) => `из ${with_(n, ofPages)}`, words: (n) => `из ${with_(n, ofWords)}`, books: (n) => `из ${with_(n, ofBooks)}` },
    doneOf: { minutes: of(ofMinutes), pages: of(ofPages), words: of(ofWords), books: of(ofBooks) },
    left: { minutes: left(minutes), pages: left(pages), words: left(words) },
    tell: { minutes: tell(minutes), pages: tell(pages), words: tell(words) },
    reached: 'Цель достигнута',
    inARow: (n) => `${with_(n, days)} подряд`,
    noRow: 'Достигните цели, чтобы начать серию',
    best: (n) => `Самая длинная серия: ${with_(n, days)}`,
    share: 'Поделиться картинкой',
    card: { row: 'Дней подряд', best: 'Самая длинная серия', met: 'Целей достигнуто', pages: 'Страниц прочитано', hours: 'Часов за чтением', days: 'Дней с чтением' },
    booksIn: (year) => `Книги за ${year} год`,
    books: (n) => `Прочитано: ${with_(n, books)}`,
    pace: (n) => (n > 0 ? `С опережением: ${with_(n, books)}` : n < 0 ? `С отставанием: ${with_(-n, books)}` : 'По графику'),
    leaveOut: 'Не считать',
    count: 'Считать',
    earlier: 'Предыдущий месяц',
    later: 'Следующий месяц',
    wholeNumber: (most) => `Введите целое число от 1 до ${number(most)}.`,
    save: 'Сохранить',
    cancel: 'Отмена',
  }
}

const ALL = { en, es, fr, ro, ru }

export function wordsIn(language) {
  const code = ALL[language?.slice(0, 2)] ? language.slice(0, 2) : 'en'
  const inUtc = (options) => {
    const format = new Intl.DateTimeFormat(code, { timeZone: 'UTC', ...options })
    return (day) => format.format(Date.parse(`${day}T00:00:00Z`))
  }
  const month = inUtc({ month: 'long', year: 'numeric' })
  return {
    ...ALL[code](counter(code)),
    number: (n) => n.toLocaleString(code),
    date: inUtc({ day: 'numeric', month: 'long' }),
    weekday: inUtc({ weekday: 'short' }),
    month: (day) => month(day).replace(/^./u, (c) => c.toUpperCase()),
  }
}

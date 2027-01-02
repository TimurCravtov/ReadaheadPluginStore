// What the plugin says, in the languages of the app. A language with no words here gets the English ones.

const books = (language, forms) => {
  const rules = new Intl.PluralRules(language)
  return (n) => `${n.toLocaleString(language)} ${forms[rules.select(n)] ?? forms.other}`
}

const en = (() => {
  const of = books('en', { one: 'book', other: 'books' })
  return {
    find: 'Find details online',
    missing: 'Missing details',
    rows: { title: 'Title', author: 'Author', series: 'Series', published: 'Published', publisher: 'Publisher', language: 'Language', isbn: 'ISBN', description: 'Description' },
    search: 'Search',
    searching: 'Searching Open Library…',
    reading: 'Reading what it says…',
    nothing: 'Nothing found. Try a shorter title, or leave the author out.',
    failed: 'Open Library could not be reached. Try again in a while.',
    again: 'Try again',
    others: 'Other results',
    edition: 'Your edition',
    noEdition: 'Not chosen',
    findEdition: 'Year, publisher or ISBN',
    editionAbout: 'Choose it to get the publisher, the language and the ISBN too.',
    same: 'Your book says all of this already.',
    source: 'From Open Library',
    save: 'Save',
    cancel: 'Cancel',
    saved: (n) => `Details saved for ${of(n)}`,
    notSaved: (why) => `Not saved: ${why}`,
    toLook: (n) => `${of(n)} without an author, a series, a date or a description. Nothing changes until you save.`,
    found: (n) => `Details found for ${of(n)}. Nothing changes until you save.`,
    allLooked: (n) => `${of(n)} still without some details. All of them were looked up in the last three months.`,
    complete: 'Nothing is missing.',
    looking: (at, all) => `Looking them up: ${at} of ${all}`,
    lookUp: 'Look them up',
    lookAgain: 'Look again',
    stop: 'Stop',
    unsure: (n) => `Not sure about ${of(n)}`,
    unsureAbout: 'No book with the same title and author was found. Press one to search for it yourself.',
    saveBooks: (n) => `Save for ${of(n)}`,
    undo: (n) => `Undo the last save (${of(n)})`,
    undone: (n) => `Put back as it was: ${of(n)}`,
  }
})()

const es = (() => {
  const of = books('es', { one: 'libro', other: 'libros' })
  return {
    find: 'Buscar datos en línea',
    missing: 'Datos que faltan',
    rows: { title: 'Título', author: 'Autor', series: 'Serie', published: 'Publicación', publisher: 'Editorial', language: 'Idioma', isbn: 'ISBN', description: 'Descripción' },
    search: 'Buscar',
    searching: 'Buscando en Open Library…',
    reading: 'Leyendo los datos…',
    nothing: 'No se encontró nada. Prueba con un título más corto o sin el autor.',
    failed: 'No se pudo conectar con Open Library. Inténtalo de nuevo dentro de un rato.',
    again: 'Reintentar',
    others: 'Otros resultados',
    edition: 'Tu edición',
    noEdition: 'Sin elegir',
    findEdition: 'Año, editorial o ISBN',
    editionAbout: 'Elígela para obtener también la editorial, el idioma y el ISBN.',
    same: 'Tu libro ya tiene todo esto.',
    source: 'De Open Library',
    save: 'Guardar',
    cancel: 'Cancelar',
    saved: (n) => `Datos guardados: ${of(n)}`,
    notSaved: (why) => `No se guardó: ${why}`,
    toLook: (n) => `${of(n)} sin autor, serie, fecha o descripción. Nada cambia hasta que guardes.`,
    found: (n) => `Datos encontrados para ${of(n)}. Nada cambia hasta que guardes.`,
    allLooked: (n) => `${of(n)} aún sin algunos datos. Todos se buscaron en los últimos tres meses.`,
    complete: 'No falta nada.',
    looking: (at, all) => `Buscando: ${at} de ${all}`,
    lookUp: 'Buscarlos',
    lookAgain: 'Buscar otra vez',
    stop: 'Parar',
    unsure: (n) => `Sin certeza: ${of(n)}`,
    unsureAbout: 'No se encontró ningún libro con el mismo título y autor. Pulsa uno para buscarlo tú.',
    saveBooks: (n) => `Guardar para ${of(n)}`,
    undo: (n) => `Deshacer lo último guardado (${of(n)})`,
    undone: (n) => `Como estaba antes: ${of(n)}`,
  }
})()

const fr = (() => {
  const of = books('fr', { one: 'livre', other: 'livres' })
  return {
    find: 'Chercher les détails en ligne',
    missing: 'Détails manquants',
    rows: { title: 'Titre', author: 'Auteur', series: 'Série', published: 'Publication', publisher: 'Éditeur', language: 'Langue', isbn: 'ISBN', description: 'Description' },
    search: 'Chercher',
    searching: 'Recherche sur Open Library…',
    reading: 'Lecture des détails…',
    nothing: 'Rien trouvé. Essayez un titre plus court, ou sans l’auteur.',
    failed: 'Open Library est injoignable. Réessayez dans un moment.',
    again: 'Réessayer',
    others: 'Autres résultats',
    edition: 'Votre édition',
    noEdition: 'Non choisie',
    findEdition: 'Année, éditeur ou ISBN',
    editionAbout: 'Choisissez-la pour obtenir aussi l’éditeur, la langue et l’ISBN.',
    same: 'Votre livre indique déjà tout cela.',
    source: 'Source : Open Library',
    save: 'Enregistrer',
    cancel: 'Annuler',
    saved: (n) => `Détails enregistrés : ${of(n)}`,
    notSaved: (why) => `Non enregistré : ${why}`,
    toLook: (n) => `${of(n)} sans auteur, série, date ou description. Rien ne change avant l’enregistrement.`,
    found: (n) => `Détails trouvés pour ${of(n)}. Rien ne change avant l’enregistrement.`,
    allLooked: (n) => `${of(n)} encore sans certains détails. Tous ont été cherchés ces trois derniers mois.`,
    complete: 'Il ne manque rien.',
    looking: (at, all) => `Recherche : ${at} sur ${all}`,
    lookUp: 'Les chercher',
    lookAgain: 'Chercher encore',
    stop: 'Arrêter',
    unsure: (n) => `Sans certitude : ${of(n)}`,
    unsureAbout: 'Aucun livre avec le même titre et le même auteur n’a été trouvé. Appuyez sur l’un d’eux pour le chercher vous-même.',
    saveBooks: (n) => `Enregistrer pour ${of(n)}`,
    undo: (n) => `Annuler le dernier enregistrement (${of(n)})`,
    undone: (n) => `Remis comme avant : ${of(n)}`,
  }
})()

const ro = (() => {
  const of = books('ro', { one: 'carte', few: 'cărți', other: 'de cărți' })
  return {
    find: 'Caută detalii online',
    missing: 'Detalii lipsă',
    rows: { title: 'Titlu', author: 'Autor', series: 'Serie', published: 'Publicare', publisher: 'Editură', language: 'Limbă', isbn: 'ISBN', description: 'Descriere' },
    search: 'Caută',
    searching: 'Se caută pe Open Library…',
    reading: 'Se citesc detaliile…',
    nothing: 'Nu s-a găsit nimic. Încearcă un titlu mai scurt sau fără autor.',
    failed: 'Open Library nu răspunde. Încearcă din nou peste un timp.',
    again: 'Încearcă din nou',
    others: 'Alte rezultate',
    edition: 'Ediția ta',
    noEdition: 'Nealeasă',
    findEdition: 'An, editură sau ISBN',
    editionAbout: 'Alege-o ca să primești și editura, limba și ISBN-ul.',
    same: 'Cartea ta are deja toate acestea.',
    source: 'De pe Open Library',
    save: 'Salvează',
    cancel: 'Anulează',
    saved: (n) => `Detalii salvate: ${of(n)}`,
    notSaved: (why) => `Nu s-a salvat: ${why}`,
    toLook: (n) => `${of(n)} fără autor, serie, dată sau descriere. Nimic nu se schimbă până nu salvezi.`,
    found: (n) => `Detalii găsite pentru ${of(n)}. Nimic nu se schimbă până nu salvezi.`,
    allLooked: (n) => `${of(n)} încă fără unele detalii. Toate au fost căutate în ultimele trei luni.`,
    complete: 'Nu lipsește nimic.',
    looking: (at, all) => `Se caută: ${at} din ${all}`,
    lookUp: 'Caută-le',
    lookAgain: 'Caută iar',
    stop: 'Oprește',
    unsure: (n) => `Fără certitudine: ${of(n)}`,
    unsureAbout: 'Nu s-a găsit nicio carte cu același titlu și autor. Apasă pe una ca s-o cauți tu.',
    saveBooks: (n) => `Salvează pentru ${of(n)}`,
    undo: (n) => `Anulează ultima salvare (${of(n)})`,
    undone: (n) => `Puse la loc: ${of(n)}`,
  }
})()

const ru = (() => {
  const of = books('ru', { one: 'книга', few: 'книги', many: 'книг', other: 'книги' })
  return {
    find: 'Найти сведения в интернете',
    missing: 'Недостающие сведения',
    rows: { title: 'Название', author: 'Автор', series: 'Серия', published: 'Дата издания', publisher: 'Издательство', language: 'Язык', isbn: 'ISBN', description: 'Описание' },
    search: 'Найти',
    searching: 'Поиск в Open Library…',
    reading: 'Сведения загружаются…',
    nothing: 'Ничего не найдено. Попробуйте название короче или без автора.',
    failed: 'Open Library не отвечает. Попробуйте чуть позже.',
    again: 'Ещё раз',
    others: 'Другие результаты',
    edition: 'Ваше издание',
    noEdition: 'Не выбрано',
    findEdition: 'Год, издательство или ISBN',
    editionAbout: 'Выберите его, чтобы узнать также издательство, язык и ISBN.',
    same: 'Всё это у вашей книги уже есть.',
    source: 'Источник: Open Library',
    save: 'Сохранить',
    cancel: 'Отмена',
    saved: (n) => `Сведения сохранены: ${of(n)}`,
    notSaved: (why) => `Не сохранено: ${why}`,
    toLook: (n) => `Без автора, серии, даты или описания: ${of(n)}. Ничего не изменится, пока вы не сохраните.`,
    found: (n) => `Найдены сведения: ${of(n)}. Ничего не изменится, пока вы не сохраните.`,
    allLooked: (n) => `Всё ещё не хватает сведений: ${of(n)}. Все уже искали за последние три месяца.`,
    complete: 'Всё на месте.',
    looking: (at, all) => `Идёт поиск: ${at} из ${all}`,
    lookUp: 'Найти',
    lookAgain: 'Искать снова',
    stop: 'Остановить',
    unsure: (n) => `Нет уверенности: ${of(n)}`,
    unsureAbout: 'Книг с тем же названием и автором не нашлось. Нажмите на любую, чтобы поискать вручную.',
    saveBooks: (n) => `Сохранить: ${of(n)}`,
    undo: (n) => `Отменить последнее сохранение (${of(n)})`,
    undone: (n) => `Возвращено как было: ${of(n)}`,
  }
})()

const ALL = { en, es, fr, ro, ru }

export function wordsIn(language) {
  const code = ALL[language?.slice(0, 2)] ? language.slice(0, 2) : 'en'
  const names = new Intl.DisplayNames(code, { type: 'language', fallback: 'code' })
  return {
    ...ALL[code],
    series: (name, number) => (name && number ? `${name}, ${number}` : name),
    /** The name of a language; what is written there if it is none. */
    language(tag) {
      try {
        return tag ? names.of(tag) : ''
      } catch {
        return tag
      }
    },
  }
}

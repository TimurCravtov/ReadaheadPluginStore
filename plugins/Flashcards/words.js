// What the plugin says, in the languages of the app. A language with no words here gets the English ones.

/** What is said of numbers and days, which the device knows in every language. */
function numbers(language) {
  const rules = new Intl.PluralRules(language)
  const near = new Intl.RelativeTimeFormat(language, { numeric: 'auto' })
  const unit = (n, name) => new Intl.NumberFormat(language, { style: 'unit', unit: name, unitDisplay: 'short', maximumFractionDigits: 1 }).format(n)
  return {
    /** `n` with the form of the word that goes with it. */
    with_: (n, forms) => `${n.toLocaleString(language)} ${forms[rules.select(n)] ?? forms.other}`,
    number: (n) => n.toLocaleString(language),
    inDays: (n) => near.format(n, 'day'),
    wait: (n) => (n < 30 ? unit(n, 'day') : n < 365 ? unit(n / 30.4, 'month') : unit(n / 365, 'year')),
  }
}

function en({ with_, number, inDays }) {
  const cards = { one: 'card', other: 'cards' }
  return {
    card: 'Flashcard', cards: 'Flashcards', all: 'All cards', reviewCards: 'Review flashcards',
    newCard: 'New card', editCard: 'Edit card', kind: 'Kind of card', twoSides: 'Two sides', hidden: 'Hidden words',
    front: 'Front', back: 'Back', sentence: 'Sentence', another: 'Another sentence', text: 'Text', note: 'Note', press: 'Press the words to hide.',
    lookUp: 'Look it up', looking: 'Looking…', nothing: 'Nothing found. Write the meaning yourself.', failed: 'Could not look it up. Are you online?', from: 'From',
    needText: 'Write a text first.', needHidden: 'Press at least one word to hide.', needFront: 'Write what is on the front.', needBack: 'Write what is on the back.',
    save: 'Save', saved: 'Card saved', cancel: 'Cancel', remove: 'Delete', sure: 'Delete for good?', tooLong: 'That is too long for a card.',
    none: 'No cards yet. Select a word or a sentence in a book and choose Flashcard, or start from your highlights.',
    fromHighlights: 'From highlights', forAnki: 'Save for Anki', fileName: 'Readahead flashcards', inAnki: 'In Anki, choose File → Import and pick this file.',
    toReview: (n) => `${with_(n, cards)} to review`, review: 'Review', done: 'Nothing to review', next: (n, days) => `Next: ${with_(n, cards)} ${inDays(days)}`,
    count: (n) => with_(n, cards), search: 'Search cards', more: (n) => `Show ${number(n)} more`, notFound: 'Nothing found.', isNew: 'new', due: 'due',
    undo: 'Undo', left: (n) => `${number(n)} left`, gap: 'hidden', show: 'Show answer', change: 'Edit', inBook: 'In the book', noBook: 'The book is no longer in the library.',
    grades: { again: 'Again', hard: 'Hard', good: 'Good', easy: 'Easy' }, soon: 'soon',
    book: 'Book', searchBooks: 'Search books', noHighlights: 'No highlights here yet.', make: 'Make a card', made: 'Card made',
  }
}

function es({ with_, number, inDays }) {
  const cards = { one: 'tarjeta', other: 'tarjetas' }
  return {
    card: 'Tarjeta', cards: 'Tarjetas de estudio', all: 'Todas las tarjetas', reviewCards: 'Repasar tarjetas',
    newCard: 'Nueva tarjeta', editCard: 'Editar tarjeta', kind: 'Tipo de tarjeta', twoSides: 'Dos caras', hidden: 'Palabras ocultas',
    front: 'Anverso', back: 'Reverso', sentence: 'Frase', another: 'Otra frase', text: 'Texto', note: 'Nota', press: 'Pulsa las palabras que quieras ocultar.',
    lookUp: 'Buscar significado', looking: 'Buscando…', nothing: 'No se ha encontrado nada. Escribe tú el significado.', failed: 'No se ha podido buscar. ¿Tienes conexión?', from: 'De',
    needText: 'Escribe primero un texto.', needHidden: 'Pulsa al menos una palabra para ocultarla.', needFront: 'Escribe el anverso.', needBack: 'Escribe el reverso.',
    save: 'Guardar', saved: 'Tarjeta guardada', cancel: 'Cancelar', remove: 'Eliminar', sure: '¿Eliminar del todo?', tooLong: 'Es demasiado largo para una tarjeta.',
    none: 'Aún no hay tarjetas. Selecciona una palabra o una frase en un libro y elige Tarjeta, o empieza con tus subrayados.',
    fromHighlights: 'De los subrayados', forAnki: 'Guardar para Anki', fileName: 'Tarjetas de Readahead', inAnki: 'En Anki, elige Archivo → Importar y abre este archivo.',
    toReview: (n) => `${with_(n, cards)} por repasar`, review: 'Repasar', done: 'Nada que repasar', next: (n, days) => `Próximas: ${with_(n, cards)} ${inDays(days)}`,
    count: (n) => with_(n, cards), search: 'Buscar tarjetas', more: (n) => `Mostrar ${number(n)} más`, notFound: 'No se ha encontrado nada.', isNew: 'nueva', due: 'pendiente',
    undo: 'Deshacer', left: (n) => `Quedan ${number(n)}`, gap: 'oculto', show: 'Mostrar respuesta', change: 'Editar', inBook: 'En el libro', noBook: 'El libro ya no está en la biblioteca.',
    grades: { again: 'Otra vez', hard: 'Difícil', good: 'Bien', easy: 'Fácil' }, soon: 'pronto',
    book: 'Libro', searchBooks: 'Buscar libros', noHighlights: 'Aún no hay subrayados aquí.', make: 'Crear tarjeta', made: 'Creada',
  }
}

function fr({ with_, number, inDays }) {
  const cards = { one: 'carte', other: 'cartes' }
  return {
    card: 'Carte mémoire', cards: 'Cartes mémoire', all: 'Toutes les cartes', reviewCards: 'Réviser les cartes mémoire',
    newCard: 'Nouvelle carte', editCard: 'Modifier la carte', kind: 'Type de carte', twoSides: 'Deux faces', hidden: 'Mots cachés',
    front: 'Recto', back: 'Verso', sentence: 'Phrase', another: 'Autre phrase', text: 'Texte', note: 'Note', press: 'Appuyez sur les mots à cacher.',
    lookUp: 'Chercher le sens', looking: 'Recherche…', nothing: 'Rien trouvé. Écrivez le sens vous-même.', failed: 'La recherche a échoué. Êtes-vous en ligne ?', from: 'Source :',
    needText: 'Écrivez d’abord un texte.', needHidden: 'Appuyez sur au moins un mot à cacher.', needFront: 'Écrivez le recto.', needBack: 'Écrivez le verso.',
    save: 'Enregistrer', saved: 'Carte enregistrée', cancel: 'Annuler', remove: 'Supprimer', sure: 'Supprimer définitivement ?', tooLong: 'C’est trop long pour une carte.',
    none: 'Pas encore de cartes. Sélectionnez un mot ou une phrase dans un livre et choisissez Carte mémoire, ou partez de vos surlignages.',
    fromHighlights: 'Depuis les surlignages', forAnki: 'Enregistrer pour Anki', fileName: 'Cartes Readahead', inAnki: 'Dans Anki, choisissez Fichier → Importer et ouvrez ce fichier.',
    toReview: (n) => `${with_(n, cards)} à réviser`, review: 'Réviser', done: 'Rien à réviser', next: (n, days) => `À venir : ${with_(n, cards)} ${inDays(days)}`,
    count: (n) => with_(n, cards), search: 'Chercher des cartes', more: (n) => `En afficher ${number(n)} de plus`, notFound: 'Rien trouvé.', isNew: 'nouvelle', due: 'à réviser',
    undo: 'Annuler', left: (n) => `Encore ${number(n)}`, gap: 'caché', show: 'Afficher la réponse', change: 'Modifier', inBook: 'Dans le livre', noBook: 'Le livre n’est plus dans la bibliothèque.',
    grades: { again: 'À revoir', hard: 'Difficile', good: 'Bien', easy: 'Facile' }, soon: 'bientôt',
    book: 'Livre', searchBooks: 'Chercher des livres', noHighlights: 'Pas encore de surlignages ici.', make: 'Créer une carte', made: 'Créée',
  }
}

function ro({ with_, number, inDays }) {
  const cards = { one: 'cartonaș', few: 'cartonașe', other: 'de cartonașe' }
  return {
    card: 'Cartonaș', cards: 'Cartonașe', all: 'Toate cartonașele', reviewCards: 'Repetă cartonașele',
    newCard: 'Cartonaș nou', editCard: 'Editează cartonașul', kind: 'Tipul cartonașului', twoSides: 'Două fețe', hidden: 'Cuvinte ascunse',
    front: 'Față', back: 'Verso', sentence: 'Propoziție', another: 'Altă propoziție', text: 'Text', note: 'Notă', press: 'Apasă pe cuvintele de ascuns.',
    lookUp: 'Caută sensul', looking: 'Se caută…', nothing: 'Nu s-a găsit nimic. Scrie tu sensul.', failed: 'Căutarea nu a reușit. Ești online?', from: 'Din',
    needText: 'Scrie mai întâi un text.', needHidden: 'Apasă pe cel puțin un cuvânt ca să-l ascunzi.', needFront: 'Scrie fața cartonașului.', needBack: 'Scrie versoul cartonașului.',
    save: 'Salvează', saved: 'Cartonaș salvat', cancel: 'Anulează', remove: 'Șterge', sure: 'Ștergi definitiv?', tooLong: 'E prea lung pentru un cartonaș.',
    none: 'Încă nu ai cartonașe. Selectează un cuvânt sau o propoziție într-o carte și alege Cartonaș, sau pornește de la evidențieri.',
    fromHighlights: 'Din evidențieri', forAnki: 'Salvează pentru Anki', fileName: 'Cartonașe Readahead', inAnki: 'În Anki, alege Fișier → Importă și deschide acest fișier.',
    toReview: (n) => `${with_(n, cards)} de repetat`, review: 'Repetă', done: 'Nimic de repetat', next: (n, days) => `Urmează: ${with_(n, cards)} ${inDays(days)}`,
    count: (n) => with_(n, cards), search: 'Caută cartonașe', more: (n) => `Arată încă ${number(n)}`, notFound: 'Nu s-a găsit nimic.', isNew: 'nou', due: 'de repetat',
    undo: 'Anulează', left: (n) => `Au rămas ${number(n)}`, gap: 'ascuns', show: 'Arată răspunsul', change: 'Editează', inBook: 'În carte', noBook: 'Cartea nu mai este în bibliotecă.',
    grades: { again: 'Din nou', hard: 'Greu', good: 'Bine', easy: 'Ușor' }, soon: 'curând',
    book: 'Carte', searchBooks: 'Caută cărți', noHighlights: 'Încă nu sunt evidențieri aici.', make: 'Fă un cartonaș', made: 'Făcut',
  }
}

function ru({ with_, number, inDays }) {
  const cards = { one: 'карточка', few: 'карточки', many: 'карточек', other: 'карточки' }
  return {
    card: 'Карточка', cards: 'Карточки', all: 'Все карточки', reviewCards: 'Повторить карточки',
    newCard: 'Новая карточка', editCard: 'Изменить карточку', kind: 'Вид карточки', twoSides: 'Две стороны', hidden: 'Скрытые слова',
    front: 'Лицевая сторона', back: 'Обратная сторона', sentence: 'Предложение', another: 'Другое предложение', text: 'Текст', note: 'Заметка', press: 'Нажмите на слова, которые нужно скрыть.',
    lookUp: 'Найти значение', looking: 'Поиск…', nothing: 'Ничего не найдено. Напишите значение сами.', failed: 'Не удалось найти. Есть ли интернет?', from: 'Источник:',
    needText: 'Сначала напишите текст.', needHidden: 'Нажмите хотя бы на одно слово, чтобы скрыть его.', needFront: 'Заполните лицевую сторону.', needBack: 'Заполните обратную сторону.',
    save: 'Сохранить', saved: 'Карточка сохранена', cancel: 'Отмена', remove: 'Удалить', sure: 'Удалить навсегда?', tooLong: 'Для карточки это слишком длинно.',
    none: 'Карточек пока нет. Выделите в книге слово или предложение и выберите «Карточка» или начните с выделений.',
    fromHighlights: 'Из выделений', forAnki: 'Сохранить для Anki', fileName: 'Карточки Readahead', inAnki: 'В Anki выберите «Файл → Импортировать» и откройте этот файл.',
    toReview: (n) => `${with_(n, cards)} на повторение`, review: 'Повторить', done: 'Повторять нечего', next: (n, days) => `Дальше: ${with_(n, cards)} ${inDays(days)}`,
    count: (n) => with_(n, cards), search: 'Поиск карточек', more: (n) => `Показать ещё ${number(n)}`, notFound: 'Ничего не найдено.', isNew: 'новая', due: 'пора повторить',
    undo: 'Отменить', left: (n) => `Осталось: ${number(n)}`, gap: 'скрыто', show: 'Показать ответ', change: 'Изменить', inBook: 'В книге', noBook: 'Этой книги больше нет в библиотеке.',
    grades: { again: 'Снова', hard: 'Трудно', good: 'Хорошо', easy: 'Легко' }, soon: 'скоро',
    book: 'Книга', searchBooks: 'Поиск книг', noHighlights: 'Здесь пока нет выделений.', make: 'Создать карточку', made: 'Создана',
  }
}

const ALL = { en, es, fr, ro, ru }
export function wordsIn(language) {
  const known = ALL[language] ? language : 'en'
  const said = numbers(known)
  return { ...ALL[known](said), inDays: said.inDays, wait: said.wait }
}

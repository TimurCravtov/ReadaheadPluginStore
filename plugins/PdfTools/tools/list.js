// Every tool: its name, what it says of itself, and what it asks for. What each does is in work/, by the same id.
//
//   pages  which pages it is for: 'all' or 'this' to begin with
//   files  { many, accept, name }: other files it needs
//   place  how things are put on the page (view/layer.js): 'text', 'words', 'box', 'ink', …; `item`: what each asks for
//   live   the page is shown as it will be
//   begins what is read from the PDF before: 'about', 'outline', 'fields'
//   makes  it makes a PDF from something else, and none has to be open

import { ANYWHERE, area, choice, color, font, number, paper, PAPERS, PLACES, range, several, text, toggle, family, looks } from './fields.js'

export const GROUPS = {
  pages: 'Pages',
  parts: 'Join and split',
  layout: 'Size and layout',
  write: 'Write and draw',
  mark: 'Mark and review',
  sign: 'Sign and fill in',
  scan: 'Scans and colours',
  turn: 'Convert',
  file: 'The file',
}

const PDF = { accept: '.pdf', name: 'The other PDF' }
const PICTURE = { accept: '.png,.jpg,.jpeg,.webp,.gif,.bmp,.avif', name: 'The picture' }
const LANGUAGES = { auto: 'Found by itself', eng: 'English', fra: 'Français', deu: 'Deutsch', spa: 'Español', ita: 'Italiano', por: 'Português', ron: 'Română', rus: 'Русский', ukr: 'Українська' }
const KINDS = { plain: '1, 2, 3', roman: 'i, ii, iii', ROMAN: 'I, II, III', letters: 'a, b, c' }
const size = (value = 10) => number('size', 'Size', value, { min: 4, max: 200, unit: 'pt' })
const edge = (value = 8) => number('edge', 'From the edge', value, { min: 0, max: 80, unit: 'mm' })
const what = (name = 'Which', value = '1') => text('which', name, value, { about: 'Such as 1-3, 8, 12-', short: true })
const after = (value = 'end') => text('at', 'After page', value, { about: 'A number, start or end', short: true })

/** A tool: `more` is all but its id, group, name, line about it, and other words it is found by. */
const tool = (id, group, name, about, words, more = {}) => ({ id, group, name, about, words, fields: [], ...more })

/** What each way of making it smaller does. Scans are where most is won, and their letters stay sharp in all but the first. */
const SMALL = {
  light: 'Pictures stay as good as they look now, and nothing is redrawn. For printing.',
  usual: 'Looks the same on a screen. The letters in scans are drawn anew, sharp, and each shape is kept once.',
  strong: 'Letters stay sharp. Photos lose detail when you zoom in.',
  least: 'Letters stay sharp, the paper of a scan becomes one plain colour, and photos get coarse.',
  ultra: 'As small as it goes. Letters stay sharp, but photos are only a hint of what they were.',
}

export const TOOLS = [
  // ---- Pages
  tool('order', 'pages', 'Put pages in order', 'Drag the pages to where they belong', 'reorder rearrange move sort organize', { place: 'order' }),
  tool('rotate', 'pages', 'Turn pages', 'A quarter to either side, or upside down', 'rotate', { pages: 'this', live: true, fields: [choice('turn', 'Turn', { '+270': 'Left', '+180': 'Around', '+90': 'Right' }, '+90')] }),
  tool('remove', 'pages', 'Take pages out', 'The pages you pick go', 'delete remove', { pages: 'this' }),
  tool('extract', 'pages', 'Keep only some pages', 'Here, or as new files beside this one', 'extract', { pages: 'this', fields: [choice('how', 'Make', { here: 'This PDF smaller', new: 'A new PDF', files: 'A PDF of each page' }, 'new')] }),
  tool('duplicate', 'pages', 'Copy pages', 'The same page more than once', 'duplicate repeat', { pages: 'this', fields: [number('copies', 'More copies', 1, { min: 1, max: 200 }), choice('place', 'Put them', { after: 'After the page', end: 'At the end' }, 'after')] }),
  tool('blank', 'pages', 'Add empty pages', 'As large as the page beside them', 'insert blank new', { fields: [after('1'), number('count', 'How many', 1, { min: 1, max: 200 })] }),
  tool('blankBetween', 'pages', 'Empty page after each', 'Room for notes, or for printing on both sides', 'interleave blank notes', { pages: 'all' }),
  tool('removeBlank', 'pages', 'Take out empty pages', 'Finds the pages with nothing on them', 'delete blank white', { pages: 'all', fields: [choice('how', 'Empty is', { strict: 'Nothing at all', usual: 'A speck or two', scans: 'A dirty scan' }, 'usual')] }),
  tool('reverse', 'pages', 'Last page first', 'Turns the order of pages around', 'reverse backwards order', { pages: 'all' }),
  tool('oddEven', 'pages', 'Odd or even pages', 'Keeps every second page', 'every other', { fields: [choice('which', 'Keep', { odd: 'Odd', even: 'Even' }, 'odd')] }),

  // ---- Join and split
  tool('merge', 'parts', 'Join PDFs', 'Put other PDFs before, after or into this one', 'merge combine append add', {
    files: { ...PDF, many: true, name: 'PDFs to add' },
    fields: [choice('place', 'Put them', { end: 'At the end', start: 'At the start', after: 'After a page' }, 'end'), text('after', 'After page', '1', { short: true, when: (p) => p.place === 'after' }), toggle('contents', 'Each file in the contents', true)],
  }),
  tool('insertFrom', 'parts', 'Pages from another PDF', 'Only the ones you name', 'insert import', { files: PDF, fields: [what('Its pages', 'all'), after('end')] }),
  tool('replace', 'parts', 'Swap pages', 'Pages of another PDF in the place of these', 'replace', { pages: 'this', files: PDF, fields: [what('Its pages')] }),
  tool('interleave', 'parts', 'Shuffle two PDFs', 'One page of each in turn: for fronts and backs scanned apart', 'interleave mix alternate duplex zip', { files: PDF, fields: [toggle('reversed', 'The other one is back to front', false)] }),
  tool('split', 'parts', 'Split every few pages', 'Parts with the same number of pages', 'divide cut', { fields: [number('every', 'Pages in each', 10, { min: 1, max: 5000 })] }),
  tool('splitAt', 'parts', 'Split by page numbers', 'You say what goes in each part', 'divide ranges cut', { fields: [text('groups', 'Parts', '1-3; 4-', { about: 'A part ends with a semicolon: 1-3; 4-10; 11-' })] }),
  tool('splitChapters', 'parts', 'Split by chapters', 'A PDF of each entry in the contents', 'divide bookmarks outline', { fields: [choice('level', 'Down to', { 1: 'Main entries', 2: 'Those below them', 3: 'The third level' }, '1')] }),
  tool('splitSize', 'parts', 'Split by size', 'Parts small enough to send', 'divide megabytes email attachment', { fields: [number('size', 'At most', 10, { min: 0.1, max: 2000, step: 0.1, unit: 'MB' })] }),
  tool('splitBlank', 'parts', 'Split at empty pages', 'For a pile of papers scanned with empty sheets between', 'divide batch scan separator'),

  // ---- Size and layout
  tool('crop', 'layout', 'Crop pages', 'Draw what is to be seen. The rest is kept, only hidden', 'cut margins trim', { pages: 'all', place: 'crop' }),
  tool('trim', 'layout', 'Cut off white edges', 'Finds where the page begins and ends', 'auto crop margins', { pages: 'all', live: true, fields: [number('margin', 'Leave', 5, { min: 0, max: 60, unit: 'mm' }), toggle('same', 'The same on all pages', true)] }),
  tool('uncrop', 'layout', 'Show what was cropped', 'Brings back what a crop has hidden', 'undo crop reveal', { pages: 'all' }),
  tool('margins', 'layout', 'Add margins', 'Room for notes, or for the binding', 'border space', {
    pages: 'all', live: true,
    fields: [...[['left', 'Left', 10], ['right', 'Right', 10], ['top', 'Top', 10], ['bottom', 'Bottom', 10]].map(([k, n, v]) => number(k, n, v, { min: 0, max: 200, unit: 'mm', half: true })), toggle('mirror', 'Other way round on even pages', false)],
  }),
  tool('resize', 'layout', 'Change the paper', 'All pages on A4, Letter, or your own size', 'resize scale format a4 letter', {
    pages: 'all', live: true,
    fields: [
      choice('paper', 'Paper', { ...PAPERS, own: 'My own size' }, 'A4'),
      number('width', 'Width', 150, { min: 10, max: 5000, unit: 'mm', half: true, when: (p) => p.paper === 'own' }), number('height', 'Height', 200, { min: 10, max: 5000, unit: 'mm', half: true, when: (p) => p.paper === 'own' }),
      choice('lie', 'Lies', { same: 'As the page does', tall: 'Tall', wide: 'Wide' }, 'same', { when: (p) => p.paper !== 'own' }), choice('fit', 'What is on it', { fit: 'All fits', fill: 'Fills the paper', keep: 'Stays as large' }, 'fit'),
    ],
  }),
  tool('scale', 'layout', 'Make larger or smaller', 'The whole page, or only what is on it', 'scale zoom shrink enlarge', { pages: 'all', live: true, fields: [range('by', 'By', 90, 10, 300, '%'), choice('what', 'Change', { content: 'What is on it', page: 'The whole page' }, 'content')] }),
  tool('sheets', 'layout', 'Several pages on a sheet', '2, 4, 6, 8, 9 or 16 of them', 'n-up nup handout print 2 per page', { pages: 'all', fields: [choice('count', 'On each sheet', { 2: '2', 4: '4', 6: '6', 8: '8', 9: '9', 16: '16' }, '2'), paper(), number('margin', 'Margin', 6, { min: 0, max: 50, unit: 'mm', half: true }), number('gap', 'Between', 4, { min: 0, max: 50, unit: 'mm', half: true }), toggle('border', 'A line around each', false)] }),
  tool('booklet', 'layout', 'Booklet', 'Print on both sides, fold in the middle, and it reads in order', 'imposition zine fold brochure', { fields: [paper()] }),
  tool('halves', 'layout', 'Cut pages in two', 'For books scanned two pages at a time', 'split spread half double', { pages: 'all', fields: [range('at', 'Cut at', 50, 20, 80, '%'), toggle('across', 'Upper and lower half', false), toggle('wide', 'Only pages that lie wide', true), toggle('right', 'The right one is first', false)] }),
  tool('poster', 'layout', 'Poster', 'A page over many sheets, to glue together', 'tile large print', { pages: 'this', fields: [number('columns', 'Across', 2, { min: 1, max: 10, half: true }), number('rows', 'Down', 2, { min: 1, max: 10, half: true }), paper(), number('overlap', 'They overlap by', 10, { min: 0, max: 50, unit: 'mm' })] }),
  tool('upright', 'layout', 'All the same way', 'Turns the pages that lie wide, or those that stand', 'portrait landscape orientation', { pages: 'all', fields: [choice('lie', 'All of them', { tall: 'Tall', wide: 'Wide' }, 'tall'), choice('turn', 'Turn them', { right: 'Right', left: 'Left' }, 'right')] }),
  tool('oneLong', 'layout', 'One long page', 'All pages joined, for scrolling', 'stitch continuous single', { pages: 'all', fields: [choice('way', 'Join them', { down: 'Downwards', across: 'Sideways' }, 'down'), number('gap', 'Between', 0, { min: 0, max: 50, unit: 'mm' })] }),
  tool('mirror', 'layout', 'Mirror pages', 'For iron-on prints and tracing', 'flip reflect', { pages: 'this', live: true, fields: [choice('way', 'Flip', { across: 'Left and right', down: 'Top and bottom' }, 'across')] }),

  // ---- Write and draw
  tool('text', 'write', 'Write on the page', 'Press a place and type', 'add text type', { place: 'text', item: [area('text', 'Words', '', { isTyped: true }), family('sans', { half: true }), looks('looks', 'Look', null, { half: true }), { ...size(14), half: true }, color('color', 'Colour', '#1a1a1a', { half: true })] }),
  tool('editText', 'write', 'Change the text', 'Press words and write them anew', 'edit modify correct typo bold italic wrap paragraph', { place: 'lines', fields: [choice('by', 'Press to change', { paragraph: 'A paragraph', line: 'One line' }, 'paragraph')], item: [area('text', 'The words', '', { isTyped: true, rows: 4 }), family('sans', { half: true }), looks('looks', 'Look', null, { half: true }), { ...size(11), step: 0.1, half: true }, color('color', 'Colour', '#000000', { half: true })] }),
  tool('replaceWords', 'write', 'Find and replace', 'A word for another, on all pages at once', 'search substitute edit', { pages: 'all', live: true, needs: ['find'], fields: [text('find', 'Find', ''), text('put', 'Put', ''), toggle('whole', 'Whole words only', true), toggle('exact', 'Same capitals only', false)] }),
  tool('picture', 'write', 'Add a picture', 'A photo or a logo, anywhere on the page', 'image insert logo photo', { place: 'picture', files: PICTURE, item: [range('alpha', 'Strength', 100, 5, 100, '%')] }),
  tool('draw', 'write', 'Draw', 'With a pen or a marker', 'freehand ink pencil', { place: 'ink', item: [toggle('marker', 'Marker', false), color('color', 'Colour', '#d23b3b', { half: true }), number('wide', 'Width', 2.5, { min: 0.3, max: 40, step: 0.1, unit: 'pt', half: true })] }),
  tool('shapes', 'write', 'Shapes and arrows', 'Boxes, circles, lines and arrows', 'rectangle ellipse line arrow', {
    place: 'box',
    item: [choice('shape', 'Shape', { box: 'Box', circle: 'Circle', line: 'Line', arrow: 'Arrow' }, 'arrow'), color('color', 'Colour', '#d23b3b', { half: true }), number('wide', 'Width', 2, { min: 0, max: 30, step: 0.5, unit: 'pt', half: true }), toggle('fill', 'Filled', false, { when: (p) => ['box', 'circle'].includes(p.shape) }), color('fillColor', 'Filled with', '#ffe9a8', { when: (p) => p.fill && ['box', 'circle'].includes(p.shape) }), range('alpha', 'Strength', 100, 5, 100, '%')],
  }),
  tool('cover', 'write', 'Erase', 'Draw a box over what is to go. The paper takes its place', 'whiteout remove delete eraser', { place: 'box', fields: [toggle('match', 'Find the colour of the paper', true), color('color', 'Colour', '#ffffff', { when: (p) => !p.match })] }),
  tool('stamp', 'write', 'Stamp', 'Approved, Paid, Confidential, or your own words', 'rubber draft approved paid', { place: 'stamp', item: [text('words', 'Words', 'Approved', { offers: ['Approved', 'Paid', 'Draft', 'Confidential', 'Received', 'Copy', 'Final', 'Void'] }), text('under', 'Below it', '', { offers: ['today'] }), color('color', 'Colour', '#27864a', { half: true }), number('slope', 'Slope', 8, { min: -90, max: 90, unit: '°', half: true })] }),
  tool('qr', 'write', 'QR code', 'Any words or address, sharp at every size', 'barcode link', { place: 'qr', item: [area('code', 'It says', 'https://', { rows: 3 }), color('color', 'Colour', '#000000')] }),
  tool('watermark', 'write', 'Watermark', 'Words across the page', 'draft confidential copyright', {
    pages: 'all', live: true,
    fields: [text('text', 'Words', 'DRAFT'), font('bold'), range('size', 'Size', 50, 5, 100), range('alpha', 'Strength', 20, 2, 100, '%'), color('color', 'Colour', '#c0392b', { half: true }), choice('slope', 'Slope', { up: 'Upwards', no: 'None', down: 'Downwards' }, 'up', { half: true }), toggle('tile', 'All over the page', false), toggle('under', 'Behind the text', false)],
  }),
  tool('watermarkPicture', 'write', 'Picture watermark', 'A logo on every page', 'image logo', { pages: 'all', live: true, files: PICTURE, fields: [choice('place', 'Where', ANYWHERE, 'middle'), range('size', 'Size', 40, 2, 100, '%'), range('alpha', 'Strength', 15, 2, 100, '%'), edge(), toggle('under', 'Behind the text', false)] }),
  tool('numbers', 'write', 'Page numbers', 'Where, how, and from which number', 'numbering pagination', {
    pages: 'all', live: true,
    fields: [choice('place', 'Where', PLACES, 'bottom center'), text('form', 'Written as', '{n}', { offers: ['{n}', '{n} / {total}', 'Page {n}', '– {n} –'] }), choice('kind', 'Numbers', KINDS, 'plain', { half: true }), number('start', 'Begin with', 1, { min: 0, max: 99999, half: true }), choice('count', 'Count', { all: 'All pages', picked: 'Only the picked ones' }, 'all'), font(), { ...size(10), half: true }, { ...edge(), half: true }, color('color', 'Colour', '#333333'), toggle('outside', 'On the outer side, as in a book', false)],
  }),
  tool('headFoot', 'write', 'Header and footer', 'The title, the date, a page number', 'top bottom', {
    pages: 'all', live: true, about2: '{page}, {pages}, {file}, {title} and {date} are filled in',
    fields: [text('headLeft', 'Top left', ''), text('head', 'Top middle', ''), text('headRight', 'Top right', ''), text('footLeft', 'Bottom left', '{file}'), text('foot', 'Bottom middle', ''), text('footRight', 'Bottom right', '{page} / {pages}'), { ...size(9), half: true }, { ...edge(), half: true }, color('color', 'Colour', '#555555'), toggle('line', 'With a line', true)],
  }),
  tool('bates', 'write', 'Bates numbers', 'ABC-000001 on every page, for papers that go to court', 'legal numbering serial', { pages: 'all', live: true, fields: [text('before', 'Before', 'ABC-', { half: true }), text('after', 'After', '', { half: true }), number('start', 'Begin with', 1, { min: 0, max: 99999999, half: true }), number('digits', 'Digits', 6, { min: 1, max: 12, half: true }), choice('place', 'Where', PLACES, 'bottom right'), { ...size(9), half: true }, { ...edge(), half: true }, color('color', 'Colour', '#000000')] }),
  tool('background', 'write', 'Background', 'A colour or a picture behind the page', 'paper color', { pages: 'all', live: true, files: { ...PICTURE, name: 'A picture instead', free: true }, fields: [color('color', 'Colour', '#fbf3df'), range('alpha', 'Strength of the picture', 50, 2, 100, '%')] }),
  tool('letterhead', 'write', 'Letterhead', 'Another PDF behind the pages, or over them', 'overlay underlay template stationery', { pages: 'all', live: true, files: PDF, fields: [choice('how', 'Use', { first: 'Its first page on all', each: 'Its pages in turn' }, 'first'), range('alpha', 'Strength', 100, 2, 100, '%'), toggle('under', 'Behind the text', true)] }),
  tool('frame', 'write', 'Frame', 'A line around the page', 'border', { pages: 'all', live: true, fields: [{ ...edge(6), half: true }, number('wide', 'Width', 1, { min: 0.2, max: 20, step: 0.1, unit: 'pt', half: true }), color('color', 'Colour', '#333333'), toggle('twice', 'Two lines', false), toggle('round', 'Round corners', false)] }),
  tool('link', 'write', 'Add a link', 'To the web, or to another page', 'hyperlink url', { place: 'box', item: [text('to', 'Leads to', '', { about: 'An address, or the number of a page' }), toggle('seen', 'With a line under it', false)] }),
  tool('autoLinks', 'write', 'Make addresses links', 'Every web and mail address in the text', 'hyperlink url detect email', { pages: 'all' }),
  tool('contentsPage', 'write', 'Contents page', 'A page at the start with links to the chapters', 'table of contents toc', { fields: [text('title', 'Title', 'Contents'), choice('level', 'Down to', { 1: 'Main entries', 2: 'Those below them', 3: 'The third level' }, '2'), toggle('counted', 'Count this page too', true)] }),

  // ---- Mark and review
  ...[['highlight', 'Highlight', 'As with a marker', 'marker yellow', '#ffe066'], ['underline', 'Underline', 'A line below the words', 'line', '#2563c9'], ['strike', 'Cross out', 'A line through the words', 'strikethrough delete', '#d23b3b'], ['squiggle', 'Wavy line', 'For what sounds wrong', 'squiggly spelling', '#27864a']].map(([id, name, about, words, paint]) =>
    tool(id, 'mark', name, about, words, { place: 'words', item: [color('color', 'Colour', paint, { offers: ['#ffe066', '#b2f2bb', '#a5d8ff', '#ffc9de', '#ffd8a8', '#d23b3b', '#2563c9', '#27864a'] }), area('text', 'Note', '', { rows: 2 })] }),
  ),
  tool('markWords', 'mark', 'Mark every one', 'All places where a word is', 'find highlight search', { pages: 'all', live: true, needs: ['find'], fields: [area('find', 'Words', '', { rows: 3, about: 'Each on its own line' }), choice('kind', 'With', { highlight: 'A marker', underline: 'A line', strike: 'Crossed out', squiggle: 'A wavy line' }, 'highlight'), color('color', 'Colour', '#a5d8ff'), toggle('whole', 'Whole words only', false), toggle('exact', 'Same capitals only', false)] }),
  tool('note', 'mark', 'Sticky note', 'Words that open when it is pressed', 'comment annotation', { place: 'note', item: [area('text', 'Note', '', { rows: 4 }), color('color', 'Colour', '#ffd43b', { offers: ['#ffd43b', '#8ce99a', '#74c0fc', '#faa2c1'] })] }),
  tool('marksList', 'mark', 'Save notes and highlights', 'All of them as text, with their pages', 'export annotations comments summary', { pages: 'all' }),
  tool('compare', 'mark', 'Compare two versions', 'What is new and what is gone from an older one', 'diff difference changes', { files: { ...PDF, name: 'The older one' }, fields: [color('color', 'New words in', '#b2f2bb')] }),
  tool('bakeMarks', 'mark', 'Make marks final', 'Marks and notes become a part of the page', 'flatten annotations', { pages: 'all' }),
  tool('removeMarks', 'mark', 'Take off marks', 'Highlights and notes, and links if you like', 'delete annotations comments links', { pages: 'all', fields: [toggle('marks', 'Marks and notes', true), toggle('links', 'Links', false)] }),
  tool('redact', 'mark', 'Black out', 'What is under it is really gone, not only covered', 'redact censor hide secret', { place: (p) => p.by, fields: [choice('by', 'Pick', { words: 'Words', box: 'A box' }, 'words'), color('color', 'Colour', '#000000', { half: true }), text('label', 'Words on it', '', { half: true })] }),
  tool('redactWords', 'mark', 'Black out by search', 'Names, addresses, phone and card numbers', 'redact censor email phone privacy gdpr', { pages: 'all', live: true, fields: [area('find', 'Words', '', { rows: 3, about: 'Each on its own line' }), several('kinds', 'And all', { email: 'Mail addresses', phone: 'Phone numbers', link: 'Web addresses', date: 'Dates', number: 'Long numbers' }, ['email', 'phone']), color('color', 'Colour', '#000000', { half: true }), text('label', 'Words on it', '', { half: true })] }),

  // ---- Sign and fill in
  tool('sign', 'sign', 'Sign', 'Draw your signature, write it, or take a photo of it', 'signature e-sign', { place: 'sign' }),
  tool('initials', 'sign', 'Initials on every page', 'In the corner of each', 'signature paraph', { pages: 'all', live: true, signs: true, needs: ['signature'], fields: [choice('place', 'Where', PLACES, 'bottom right'), number('size', 'Width', 16, { min: 4, max: 100, unit: 'mm', half: true }), { ...edge(8), half: true }] }),
  tool('fill', 'sign', 'Fill in a form', 'Write in the fields the PDF has', 'form fields answer', { begins: 'fields' }),
  tool('addFields', 'sign', 'Make a form', 'Draw fields for others to fill in', 'create form field checkbox dropdown', { place: 'box', item: [choice('field', 'Field', { text: 'One line', many: 'Many lines', check: 'Tick box', list: 'Choice' }, 'text'), text('name', 'Name', ''), text('options', 'To choose from', 'Yes, No', { when: (p) => p.field === 'list', about: 'With commas between' })] }),
  tool('flattenForm', 'sign', 'Make changes final', 'What is filled in becomes a part of the page', 'flatten lock form'),
  tool('formData', 'sign', 'Save what is filled in', 'The answers of a form as a table', 'export form data csv', { fields: [choice('as', 'As', { csv: 'A table (CSV)', json: 'JSON' }, 'csv')] }),
  tool('clearForm', 'sign', 'Empty a form', 'Takes out what was filled in', 'reset clear'),
  tool('removeForm', 'sign', 'Take the form out', 'The fields go, the page stays', 'delete fields'),

  // ---- Scans and colours
  tool('ocr', 'scan', 'Make a scan searchable', 'Reads the words in the picture, so that they can be found and copied', 'ocr recognize text layer', { pages: 'all', isSlow: true, fields: [choice('language', 'Language', LANGUAGES, 'auto'), toggle('again', 'Also pages that have text', false)] }),
  tool('ocrText', 'scan', 'Text from a scan', 'What it says, as a text file', 'ocr recognize extract', { pages: 'all', isSlow: true, fields: [choice('language', 'Language', LANGUAGES, 'auto'), toggle('numbers', 'With page numbers', false)] }),
  tool('straighten', 'scan', 'Set straight', 'Pages that went in crooked', 'deskew rotate tilt', { pages: 'all', live: true }),
  tool('whiten', 'scan', 'Clean a scan', 'White paper, dark ink, no shadows', 'enhance contrast despeckle black white', { pages: 'all', live: true, fields: [choice('how', 'Make it', { colour: 'Colour', grey: 'Grey', ink: 'Black and white' }, 'grey'), range('dark', 'Ink', 50, 0, 100)] }),
  tool('grey', 'scan', 'No colours', 'Everything in shades of grey', 'grayscale monochrome print', { pages: 'all', live: true }),
  tool('invert', 'scan', 'Dark pages', 'Light words on dark paper, for the night', 'invert negative night mode', { pages: 'all', live: true, fields: [toggle('soft', 'Softer than black and white', true)] }),
  tool('tint', 'scan', 'Tinted paper', 'Easier on the eyes than white', 'sepia cream color', { pages: 'all', live: true, fields: [color('color', 'Colour', '#f4ecd8', { offers: ['#f4ecd8', '#e3edcd', '#dfe9f3', '#f6e3e3'] })] }),
  tool('asPictures', 'scan', 'Pages as pictures', 'Nothing in it can be changed any more', 'rasterize flatten image secure', { pages: 'all', fields: [choice('dpi', 'Sharpness', { 100: 'For screens', 150: 'Good', 220: 'For print', 300: 'Finest' }, '150'), toggle('words', 'The text can still be found', true)] }),

  // ---- Convert
  tool('fromPictures', 'turn', 'Pictures to PDF', 'Photos and scans, a page of each', 'image jpg png convert', { makes: true, files: { ...PICTURE, many: true, name: 'Pictures' }, fields: [choice('paper', 'Page', { own: 'As the picture', ...PAPERS }, 'own'), number('margin', 'Margin', 10, { min: 0, max: 60, unit: 'mm', when: (p) => p.paper !== 'own' })] }),
  tool('fromText', 'turn', 'Text to PDF', 'What you write, or a text or Markdown file', 'markdown txt convert write', { makes: true, files: { accept: '.txt,.md,.markdown', name: 'A file instead', free: true }, fields: [area('text', 'Text', '', { rows: 9, about: '# is a heading, - a list, **bold**' }), paper(), font('serif', { half: true }), { ...size(11), half: true }, number('margin', 'Margin', 22, { min: 5, max: 60, unit: 'mm' }), toggle('numbers', 'Page numbers', true)] }),
  tool('fromTable', 'turn', 'Table to PDF', 'A CSV file, drawn as a table', 'csv spreadsheet excel convert', { makes: true, files: { accept: '.csv,.tsv,.txt', name: 'The table' }, fields: [paper(), size(9), toggle('head', 'The first row is a heading', true)] }),
  tool('paper', 'turn', 'Paper to write on', 'Lined, squared, dotted, music, Cornell notes, or a calendar', 'template notebook grid planner', { makes: true, fields: [choice('kind', 'Paper', { lines: 'Lined', grid: 'Squared', dots: 'Dotted', music: 'Music', cornell: 'Cornell notes', month: 'Calendar' }, 'lines'), choice('paper', 'Size', PAPERS, 'A4', { half: true }), choice('lie', 'Lies', { tall: 'Tall', wide: 'Wide' }, 'tall', { half: true }), number('step', 'Between lines', 8, { min: 2, max: 40, step: 0.5, unit: 'mm', half: true, when: (p) => p.kind !== 'month' }), number('count', 'Pages', 1, { min: 1, max: 200, half: true }), color('color', 'Colour', '#9db4d0')] }),
  tool('toText', 'turn', 'PDF to text', 'With whole paragraphs, or laid out as on the page', 'txt extract convert copy', { pages: 'all', fields: [toggle('keep', 'Laid out as on the page', false), toggle('numbers', 'With page numbers', false)] }),
  tool('toMarkdown', 'turn', 'PDF to Markdown', 'With headings, lists and tables', 'md obsidian convert export', { pages: 'all' }),
  tool('tables', 'turn', 'Tables to CSV', 'Finds the tables, for a spreadsheet', 'excel extract spreadsheet', { pages: 'all' }),
  tool('toPictures', 'turn', 'PDF to pictures', 'A picture of each page', 'jpg png image cbz convert export', { pages: 'all', fields: [choice('type', 'As', { jpg: 'JPG', png: 'PNG' }, 'jpg'), choice('dpi', 'Sharpness', { 100: 'For screens', 150: 'Good', 220: 'For print', 300: 'Finest' }, '150')] }),
  tool('pullPictures', 'turn', 'Take out the pictures', 'As they are in the file', 'extract images photos', { pages: 'all', fields: [number('least', 'At least', 60, { min: 1, max: 5000, unit: 'px' })] }),
  tool('linksList', 'turn', 'List the links', 'Where they are and where they lead', 'extract urls export', { pages: 'all' }),

  // ---- The file
  tool('compress', 'file', 'Make it smaller', 'Scans by up to 99%, with sharp letters', 'compress reduce size optimize shrink scan jbig2 mrc 99', { fields: [choice('level', 'How small', { light: 'Light', usual: 'Good', strong: 'Small', least: 'Tiny', ultra: 'Ultra' }, 'usual', { says: SMALL })] }),
  tool('protect', 'file', 'Set a password', 'Nobody opens it without (AES, 256 bit)', 'encrypt lock secure permissions', { fields: [text('password', 'Password to open it', '', { isSecret: true }), several('forbid', 'Do not allow', { print: 'Printing', copy: 'Copying text', change: 'Changes' }, []), text('owner', 'Password that allows all', '', { isSecret: true, about: 'Only if it should be another one', when: (p) => p.forbid.length })] }),
  tool('unlock', 'file', 'Take the password off', 'When you know it', 'decrypt remove password'),
  tool('about', 'file', 'Title and author', 'What readers and libraries show', 'metadata properties info', { begins: 'about', fields: [text('title', 'Title', ''), text('author', 'Author', ''), text('subject', 'Subject', ''), text('keywords', 'Keywords', ''), text('language', 'Language', '', { about: 'As a code: en, ro, ru', short: true })] }),
  tool('clean', 'file', 'Take out what is hidden', 'Who made it, scripts, attached files, notes', 'metadata sanitize privacy javascript', { fields: [toggle('about', 'Who made it, when and with what', true), toggle('scripts', 'Scripts', true), toggle('files', 'Attached files', true), toggle('marks', 'Marks and notes', false)] }),
  tool('contentsFind', 'file', 'Contents from headings', 'Finds the chapters by how they look', 'bookmarks outline toc generate', { fields: [choice('level', 'Down to', { 1: 'Main headings', 2: 'Those below them', 3: 'The third level' }, '2')] }),
  tool('contentsEdit', 'file', 'Write the contents', 'Add, change and take out entries', 'bookmarks outline toc edit', { begins: 'outline', fields: [area('lines', 'Entries', '', { rows: 14, about: 'A title and its page on each line. Two spaces in front put it below the one before' })] }),
  tool('contentsRemove', 'file', 'Take the contents out', 'The list of chapters goes, the pages stay', 'delete bookmarks outline'),
  tool('labels', 'file', 'Number as in the book', 'i, ii, iii for the preface, then 1', 'page labels roman', { fields: [text('from', 'Page 1 is this page', '1', { short: true, about: 'Counted from the start of the file' }), number('start', 'Its number', 1, { min: 0, max: 9999 }), choice('before', 'Pages before it', { roman: 'i, ii, iii', ROMAN: 'I, II, III', letters: 'a, b, c' }, 'roman')] }),
  tool('opening', 'file', 'How it opens', 'At which page, how large, with what beside it', 'initial view', { fields: [text('page', 'At page', '1', { short: true }), choice('zoom', 'As large as', { page: 'The whole page', width: 'The width', real: 'It is' }, 'page'), choice('layout', 'Pages', { SinglePage: 'One at a time', OneColumn: 'One below the other', TwoColumnLeft: 'Two side by side', TwoColumnRight: 'Two, the cover alone' }, 'SinglePage'), choice('beside', 'Beside them', { UseNone: 'Nothing', UseOutlines: 'The contents', UseThumbs: 'Small pages' }, 'UseNone')] }),
  tool('attach', 'file', 'Attach files', 'Anything, carried inside the PDF', 'embed attachment', { files: { many: true, accept: '', name: 'Files', keep: true } }),
  tool('report', 'file', 'All about this PDF', 'Its pages, words, fonts, pictures and size', 'info statistics word count fonts'),
  tool('repair', 'file', 'Repair', 'Writes the file anew, and mends what is broken', 'fix corrupt damaged recover'),
]

const PERCENT = ['alpha']
export const toolOf = (id) => TOOLS.find((t) => t.id === id)
/** What a tool's fields are to begin with. */
export const valuesOf = (fields) => Object.fromEntries(fields.map((f) => [f.key, Array.isArray(f.value) ? [...f.value] : f.value]))
/** What is put on a page, as the tools want it. */
export const itemFor = (item) => ({ ...item, ...Object.fromEntries(PERCENT.filter((k) => k in item).map((k) => [k, item[k] / 100])) })

const plain = (s) => s.toLowerCase().normalize('NFD').replace(/\p{M}/gu, '')
/** The tools that have all the words, those with them in their name first. */
export function found(words, tools = TOOLS) {
  const all = plain(words).split(/\s+/).filter(Boolean)
  if (!all.length) return tools
  const rank = (t) => {
    const [name, rest] = [plain(t.name), plain(`${t.about} ${t.words} ${GROUPS[t.group]}`)]
    if (!all.every((w) => name.includes(w) || rest.includes(w))) return 0
    return name.startsWith(all[0]) ? 4 : all.every((w) => name.includes(w)) ? 3 : plain(t.words).split(' ').some((w) => w.startsWith(all[0])) ? 2 : 1
  }
  return tools.map((t) => [t, rank(t)]).filter(([, r]) => r).sort((a, b) => b[1] - a[1]).map(([t]) => t)
}

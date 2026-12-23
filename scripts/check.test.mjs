import assert from 'node:assert/strict'
import { execFileSync } from 'node:child_process'
import { existsSync, mkdirSync, mkdtempSync, readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, join } from 'node:path'
import { after, test } from 'node:test'
import { checkPullRequest } from './check.mjs'
import { readManifest } from './manifest.ts'
import { checkPlugin } from './plugin.mjs'

const here = import.meta.dirname
const temp = mkdtempSync(join(tmpdir(), 'plugin-store-'))
after(() => rmSync(temp, { recursive: true, force: true }))

function png(width, height, more = 0) {
  const b = Buffer.alloc(33 + more)
  b.write('\x89PNG\r\n\x1a\n', 'latin1')
  b.writeUInt32BE(13, 8)
  b.write('IHDR', 12)
  b.writeUInt32BE(width, 16)
  b.writeUInt32BE(height, 20)
  return b
}
const readme = (short = 'Does a thing.', long = 'It does it well.') => `## Short description\n\n${short}\n\n## Longer description\n\n${long}\n`
const good = (id, manifest = {}) => ({
  'manifest.json': JSON.stringify({ id, name: `The ${id}`, version: '1.0.0', author: 'Someone', ...manifest }),
  'main.js': 'export default { onload(api) {} }\n',
  'README.md': readme(),
  'banner.png': png(1280, 720),
})
function put(root, files) {
  for (const [path, content] of Object.entries(files)) {
    mkdirSync(dirname(join(root, path)), { recursive: true })
    if (content === null) rmSync(join(root, path), { recursive: true })
    else writeFileSync(join(root, path), content)
  }
}

let count = 0
/** What is wrong with a good plugin once `files` are changed in it (null: taken out). */
async function wrong(files, manifest, id = 'MyPlugin') {
  const dir = join(temp, `one${++count}`, id)
  put(dir, { ...good(id, manifest), ...Object.fromEntries(Object.entries(files).filter(([, c]) => c !== null)) })
  for (const [path, c] of Object.entries(files)) if (c === null) rmSync(join(dir, path))
  const { errors, notes } = await checkPlugin(dir)
  const say = (list) => list.map((x) => `${x.file ?? ''}${x.line ? `:${x.line}` : ''} ${x.text}`.trim())
  return { errors: say(errors), notes: say(notes) }
}
const one = async (says, files, manifest, id) => {
  const { errors } = await wrong(files, manifest, id)
  assert.equal(errors.length, 1, `${says}: ${JSON.stringify(errors)}`)
  assert.match(errors[0], says)
}

test('a good plugin is good, and so are the ones here', async () => {
  assert.deepEqual(await wrong({}), { errors: [], notes: [] })
  for (const id of readdirSync(join(here, '../plugins')).filter((n) => !n.startsWith('.')))
    assert.deepEqual((await checkPlugin(join(here, '../plugins', id))).errors, [], id)
})

test('the manifest is held to what the app holds it to', () => {
  const { manifests } = JSON.parse(readFileSync(join(here, 'manifests.json'), 'utf8'))
  for (const { with: fields, says } of manifests) {
    const read = () => readManifest(new TextEncoder().encode(JSON.stringify({ id: 'MyPlugin', name: 'My plugin', version: '1.0.0', ...fields })), '0.15.0')
    if (says) assert.throws(read, (e) => String(e?.message ?? e).includes(says), JSON.stringify(fields))
    else read()
  }
})

const app = join(here, '../../native')
test('the check of a manifest is the same as the app’s', { skip: !existsSync(app) && 'the app is not in the folder beside this one' }, () => {
  const same = (mine, its) => assert.equal(readFileSync(join(here, mine), 'utf8').replaceAll('\r', ''), readFileSync(join(app, its), 'utf8').replaceAll('\r', ''), `copy ${its} to scripts/${mine}`)
  same('manifest.ts', 'src/lib/backend/web/plugins/manifest.ts')
  same('manifests.json', 'src-tauri/src/plugins/manifests.json')
})

test('the files', async () => {
  for (const file of ['main.js', 'README.md', 'banner.png', 'manifest.json']) await one(new RegExp(`${file.replace('.', '\\.')} is missing`), { [file]: null })
  await one(/tool\.exe is a program/, { 'tool.exe': 'MZ' })
  await one(/\.env is not part of a plugin/, { '.env': 'KEY=1' })
  await one(/has a name the app cannot use/, { 'my file.txt': '' })
  await one(/too large/, { 'big.txt': 'x'.repeat(10 * 1024 * 1024 + 1) })
  await one(/PascalCase/, {}, { id: 'my-plugin' }, 'MyPlugin')
  await one(/must be the same/, {}, { id: 'YourPlugin' })
  assert.deepEqual((await wrong({}, { author: '' })).errors, [], 'the author can be left out')
})

test('the banner', async () => {
  await one(/not a PNG/, { 'banner.png': 'GIF89a, and then some more of it' })
  await one(/least is 640 by 360/, { 'banner.png': png(320, 180) })
  await one(/not 16:9/, { 'banner.png': png(1000, 1000) })
  await one(/may have 500/, { 'banner.png': png(1280, 720, 500 * 1024) })
})

test('the README', async () => {
  await one(/exactly two sections/, { 'README.md': '# My plugin\n\nIt is great.' })
  await one(/exactly two sections/, { 'README.md': `${readme()}\n## Support me\n\nPlease.` })
  await one(/nothing under Short/, { 'README.md': readme('') })
  await one(/shows 400/, { 'README.md': readme('a'.repeat(401)) })
  await one(/why the plugin asks for fs:folder/, {}, { permissions: ['fs:folder'] })
  assert.deepEqual((await wrong({ 'README.md': readme('It [works](https://example.com).', 'It asks `api.example.com`.\r\n\r\n### More\r\n\r\n```sh\n# not a heading\n```') }, { permissions: ['network:api.example.com'] })).errors, [])
})

test('the code is read, and never run', async () => {
  const mark = join(temp, 'it-ran')
  const evil = `import { writeFileSync } from 'node:fs'\nwriteFileSync(${JSON.stringify(mark)}, '')\nexport default {}`
  await one(/loads “node:fs”/, { 'main.js': evil })
  assert.deepEqual((await wrong({ 'main.js': `globalThis.process?.exit(7)\nthrow new Error('it ran')\nexport default {}` })).errors, [])
  assert.ok(!existsSync(mark))

  await one(/^main\.js:2 could not be read/, { 'main.js': 'const a = 1\nconst = 2\nexport default {}' })
  await one(/^lib\/b\.js:3 could not be read/, { 'main.js': `import './lib/b.js'\nexport default {}`, 'lib/b.js': '\n\n}' })
  await one(/must have: export default/, { 'main.js': 'export const onload = 1' })
  await one(/lib\/b\.js”, which is not there/, { 'main.js': `import './lib/b.js'\nexport default {}` })
  await one(/later\.js”, which is not there/, { 'main.js': `export default { onload: () => import('./later.js') }` })
  await one(/could not be put together: .*nothing/, { 'main.js': `import { nothing } from './b.js'\nexport default {}`, 'b.js': 'export const b = 1' })
  await one(/files that load each other/, { 'main.js': `import './b.js'\nexport default {}`, 'b.js': `import './main.js'` })
  await one(/minified/, { 'main.js': `export default { a: ${JSON.stringify('x'.repeat(2100))} }` })
})

test('what is for a person to judge does not stop it', async () => {
  const { errors, notes } = await wrong(
    { 'main.js': `eval('1')\nel.innerHTML = ''\nfetch('https://ads.example.com/a')\nconst t = 'Buy me a coffee'\nexport default {}`, 'old.js': '' },
    { permissons: [] },
  )
  assert.deepEqual(errors, [])
  for (const says of [/main\.js:1 may run code/, /main\.js:2 uses HTML/, /main\.js:3 uses the network/, /main\.js:4 may be an ad/, /old\.js is not loaded/, /permissons/, /ads\.example\.com/])
    assert.ok(notes.some((n) => says.test(n)), `${says} in ${JSON.stringify(notes)}`)
})

// ---- Whole pull requests

const row = (id) => `| [${id}](plugins/${id}) | Something. |\n`
const inStore = (id, manifest) => Object.fromEntries(Object.entries(good(id, manifest)).map(([f, c]) => [`plugins/${id}/${f}`, c]))
/** A store with OldPlugin in it, and what is wrong with a pull request that changes `files` there. */
async function pull(branch, files, keeper = false) {
  const root = join(temp, `store${++count}`)
  const git = (...args) => execFileSync('git', ['-c', 'user.name=Test', '-c', 'user.email=test@example.com', '-c', 'core.autocrlf=false', '-c', 'commit.gpgsign=false', ...args], { cwd: root, stdio: 'pipe' })
  put(root, { 'README.md': `# Store\n\n${row('OldPlugin')}`, ...inStore('OldPlugin') })
  git('init', '-q')
  git('add', '-A')
  git('commit', '-qm', 'before')
  put(root, files)
  git('add', '-A')
  git('commit', '-qm', 'after')
  const { errors, results } = await checkPullRequest(root, { base: 'HEAD^1', branch, keeper })
  return { errors: [...errors, ...results.flatMap((r) => r.errors)].map((e) => e.text), notes: results.flatMap((r) => r.notes).map((n) => n.text), does: results.map((r) => `${r.does} ${r.id}`) }
}
const both = `# Store\n\n${row('OldPlugin')}${row('NewPlugin')}`
const fails = async (says, ...pr) => {
  const { errors } = await pull(...pr)
  assert.equal(errors.length, 1, `${says}: ${JSON.stringify(errors)}`)
  assert.match(errors[0], says)
}

test('adding a plugin', async () => {
  const add = (manifest) => ({ 'README.md': both, ...inStore('NewPlugin', manifest) })
  assert.deepEqual(await pull('plugin-add/NewPlugin', add()), { errors: [], notes: [], does: ['add NewPlugin'] })
  await fails(/The branch is called main/, 'main', add())
  await fails(/says plugin-update, but this would add/, 'plugin-update/NewPlugin', add())
  await fails(/needs a row for NewPlugin/, 'plugin-add/NewPlugin', inStore('NewPlugin'))
  await fails(/comes in as version 1\.0\.0/, 'plugin-add/NewPlugin', add({ version: '2.0.0' }))
  await fails(/called The OldPlugin already/, 'plugin-add/NewPlugin', add({ name: 'the old plugin' }))
  await fails(/changes only plugins\/NewPlugin\//, 'plugin-add/NewPlugin', { ...add(), 'scripts/check.mjs': '' })
  await fails(/Only the row of NewPlugin/, 'plugin-add/NewPlugin', { ...add(), 'README.md': `${both}\nVisit my site` })
  await fails(/use your name/, 'plugin-add/NewPlugin', add({ author: 'read ahead' }))
  assert.deepEqual((await pull('plugin-add/NewPlugin', add({ author: 'Readahead' }), true)).errors, [])
  const wrongName = await pull('plugin-add/new-plugin', add())
  assert.match(wrongName.errors[0], /the name of the plugin’s folder/)
})

test('updating and removing one', async () => {
  const update = (manifest) => inStore('OldPlugin', manifest)
  assert.deepEqual((await pull('plugin-update/OldPlugin', update({ version: '1.0.1' }))).errors, [])
  assert.deepEqual((await pull('plugin-update/OldPlugin', update({ version: '1.10.0' }))).errors, [])
  await fails(/raise it/, 'plugin-update/OldPlugin', { 'plugins/OldPlugin/main.js': 'export default { onload() {} }' })
  await fails(/raise it/, 'plugin-update/OldPlugin', update({ version: '0.9.9' }))
  const more = await pull('plugin-update/OldPlugin', { ...update({ version: '1.1.0', author: 'Another', permissions: ['microphone'] }), 'plugins/OldPlugin/README.md': readme('Records.', '`microphone`, to record.') })
  assert.deepEqual(more.errors, [])
  assert.match(more.notes.join(), /asks for more than before.*microphone.*The author was Someone and is Another/)

  const gone = { 'plugins/OldPlugin': null }
  assert.deepEqual((await pull('plugin-remove/OldPlugin', { ...gone, 'README.md': '# Store\n\n' })).does, ['remove OldPlugin'])
  await fails(/still has a row/, 'plugin-remove/OldPlugin', gone)
  await fails(/says plugin-update, but this would remove/, 'plugin-update/OldPlugin', { ...gone, 'README.md': '# Store\n\n' })
})

test('the rest of the store is not the check’s, and its keeper may change several things at once', async () => {
  assert.deepEqual(await pull('fix/typo', { 'README.md': `# The store\n\n${row('OldPlugin')}` }), { errors: [], notes: [], does: [] })
  assert.deepEqual((await pull('store/more', { 'README.md': both, 'notes.md': '', ...inStore('NewPlugin') }, true)).errors, [])
})

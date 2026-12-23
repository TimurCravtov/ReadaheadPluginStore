// Checks plugins against the README. Nothing a plugin has is run.
//
//   npm run check -- plugins/MyPlugin   checks one folder: use this on your own plugin
//   npm run check -- --all              checks every plugin in the store
//   … scripts/check.mjs --pr            checks a pull request (.github/workflows/check.yml): what it changes, compared
//                                       with the commit before, and the name of its branch
//
// For --pr, BRANCH is the name of the branch, and KEEPER is `true` for someone who looks after the store.

import { execFileSync } from 'node:child_process'
import { appendFileSync, existsSync, readFileSync, readdirSync, statSync } from 'node:fs'
import { join, resolve } from 'node:path'
import { pathToFileURL } from 'node:url'
import { checkPlugin, isId } from './plugin.mjs'

const OFFICIAL = 'Readahead'
/** Names that look the same to a reader. */
const plain = (name) => name.normalize('NFKD').toLowerCase().replace(/[^\p{L}\p{N}]/gu, '')
const newer = (a, b) => {
  const [x, y] = [a, b].map((v) => v.split('.').map(Number))
  const i = x.findIndex((n, k) => n !== y[k])
  return i >= 0 && x[i] > y[i]
}
const rowOf = (readme, id) => readme.split(/\r?\n/).some((l) => l.startsWith('|') && l.includes(`](plugins/${id})`))

/** What a pull request does, and what is wrong with that. `base`: the commit it is compared with. */
export async function checkPullRequest(root, { base, branch, keeper }) {
  const git = (...args) => execFileSync('git', args, { cwd: root, encoding: 'utf8', maxBuffer: 1 << 28, stdio: ['ignore', 'pipe', 'ignore'] })
  const before = (path) => {
    try {
      return git('show', `${base}:${path}`)
    } catch {
      return null
    }
  }
  const changed = git('diff', '--name-only', '--no-renames', '-z', base, 'HEAD').split('\0').filter(Boolean)
  const touched = [...new Set(changed.flatMap((p) => /^plugins\/([^/]+)\//.exec(p)?.[1] ?? []))]
  const [, asked, named] = /^plugin-(add|update|remove)\/(.+)$/.exec(branch) ?? []
  const errors = []
  const results = []

  if (!asked && !touched.length) return { errors, results }
  if (!asked && !keeper)
    errors.push({ text: `The branch is called ${branch}. One that changes a plugin is called plugin-add/MyPlugin, plugin-update/MyPlugin or plugin-remove/MyPlugin: push it under that name, and open the pull request from there` })
  if (asked) {
    if (!isId(named)) errors.push({ text: `The branch is called ${branch}: after plugin-${asked}/ comes the name of the plugin’s folder, like MyPlugin` })
    else if (!touched.includes(named)) errors.push({ text: `The branch is called ${branch}, and nothing in plugins/${named} changed` })
    const others = changed.filter((p) => !p.startsWith(`plugins/${named}/`) && p !== 'README.md')
    if (others.length) errors.push({ text: `A pull request for a plugin changes only plugins/${named}/ and its row in README.md. This one also changes ${others.slice(0, 5).join(', ')}${others.length > 5 ? ` and ${others.length - 5} more` : ''}` })
    if (changed.includes('README.md')) {
      const lines = git('diff', '--unified=0', base, 'HEAD', '--', 'README.md').split('\n').filter((l) => /^[+-](?!\+\+ |-- )/.test(l))
      if (lines.some((l) => !l.includes(`](plugins/${named})`))) errors.push({ file: 'README.md', text: `Only the row of ${named} may change in a pull request for it` })
    }
  }

  const readme = existsSync(join(root, 'README.md')) ? readFileSync(join(root, 'README.md'), 'utf8') : ''
  const older = git('ls-tree', '-d', '--name-only', '-z', `${base}:plugins`).split('\0').filter(Boolean)
  for (const id of touched) {
    const was = older.includes(id)
    const dir = join(root, 'plugins', id)
    const is = existsSync(dir)
    const does = !is ? 'remove' : was ? 'update' : 'add'
    const result = is ? await checkPlugin(dir) : { id, manifest: null, errors: [], notes: [] }
    results.push(Object.assign(result, { does }))
    const wrong = (text, file) => result.errors.push({ file, text })
    if (asked && id === named && asked !== does) wrong(`The branch says plugin-${asked}, but this would ${does} ${id}`)
    if (does === 'remove') {
      if (rowOf(readme, id)) errors.push({ file: 'README.md', text: `still has a row for ${id}` })
      result.notes.push({ text: 'It would leave the store. Make sure its author, or whoever looks after the store, wants that' })
      continue
    }
    if (!rowOf(readme, id)) errors.push({ file: 'README.md', text: `needs a row for ${id} in the table under Plugins, with a link to plugins/${id}` })
    const m = result.manifest
    if (!m) continue
    let old = null
    try {
      old = JSON.parse(before(`plugins/${id}/manifest.json`) ?? 'null')
    } catch {
      // It was broken, and is not any more.
    }
    if (plain(m.author) === plain(OFFICIAL) && !keeper && old?.author !== m.author) wrong(`The author ${m.author} is for Readahead’s own plugins: use your name`, 'manifest.json')
    if (does === 'add') {
      if (m.version !== '1.0.0') wrong(`A new plugin comes in as version 1.0.0, and this is ${m.version}`, 'manifest.json')
      for (const other of older) {
        let name = other
        try {
          name = JSON.parse(before(`plugins/${other}/manifest.json`)).name
        } catch {
          // Its folder's name will do.
        }
        if ([name, other].some((n) => [m.name, id].some((mine) => plain(String(n)) === plain(mine)))) wrong(`There is a plugin called ${name} already`, 'manifest.json')
      }
    } else if (old) {
      if (!newer(m.version, String(old.version))) wrong(`The version was ${old.version} and is ${m.version}: raise it, or nobody gets the update`, 'manifest.json')
      const more = m.permissions.filter((p) => !old.permissions?.includes(p))
      if (more.length) result.notes.push({ file: 'manifest.json', text: `asks for more than before, so readers have to agree again: ${more.join(', ')}` })
      if ((old.author ?? '') !== m.author) result.notes.push({ file: 'manifest.json', text: `The author was ${old.author || 'left out'} and is ${m.author || 'left out'}` })
    }
  }
  return { errors, results }
}

// ---- Saying it

/** Words from a plugin, which must not be taken for a command to GitHub. */
const clean = (text) => String(text).replace(/[\p{Cc}\p{Cf}]/gu, ' ').replaceAll('::', ': :').replaceAll('##[', '## [')
const escaped = (text) => clean(text).replace(/[\\`*_{}[\]<>|#]/g, '\\$&')
const say = ({ file, line, text }) => `${file ? `${file}${line ? `:${line}` : ''} ` : ''}${text}`

function report({ errors, results }) {
  const page = []
  const show = (title, list, folder = '') => {
    if (!list.length) return
    console.log(`\n${clean(title)}`)
    page.push(`\n**${escaped(title)}**\n`)
    for (const item of list) {
      console.log(`  - ${clean(say(item))}`)
      page.push(`- ${escaped(say(item))}`)
      if (process.env.GITHUB_ACTIONS && title === FIX) {
        const file = item.file && `file=${clean(folder + item.file).replace(/[%:,]/g, encodeURIComponent)}${item.line ? `,line=${item.line}` : ''}`
        console.log(`::error ${file ?? ''}::${clean(say(item)).replaceAll('%', '%25')}`)
      }
    }
  }
  const FIX = 'To fix'
  if (errors.length) {
    page.push('## The pull request')
    show(FIX, errors)
  }
  for (const r of results) {
    const m = r.manifest
    const title = `${r.id}${m ? ` ${m.version}${m.author ? ` by ${m.author}` : ''}` : ''}${r.does ? ` (${r.does})` : ''}: ${r.errors.length ? 'not ready' : 'good'}`
    console.log(`\n== ${clean(title)}`)
    page.push(`\n## ${escaped(title)}`)
    if (m) {
      console.log(`May use: ${m.permissions.join(', ') || 'nothing'}`)
      page.push(`\nMay use: ${escaped(m.permissions.join(', ') || 'nothing')}`)
    }
    show(FIX, r.errors, `plugins/${r.id}/`)
    show('For whoever reviews it', r.notes)
  }
  const bad = errors.length + results.reduce((sum, r) => sum + r.errors.length, 0)
  const end = bad ? `${bad} to fix. The README says how each should be, under Contributing.` : results.length ? 'The format is right. Whether it belongs in the store is for a person to say.' : 'No plugin changed.'
  console.log(`\n${end}`)
  page.push(`\n${end}`)
  if (process.env.GITHUB_STEP_SUMMARY) appendFileSync(process.env.GITHUB_STEP_SUMMARY, `${page.join('\n')}\n`)
  return bad === 0
}

if (process.argv[1] && import.meta.url === pathToFileURL(resolve(process.argv[1])).href) {
  const args = process.argv.slice(2)
  let found
  if (args[0] === '--pr') found = await checkPullRequest(process.cwd(), { base: 'HEAD^1', branch: process.env.BRANCH ?? '', keeper: process.env.KEEPER === 'true' })
  else {
    const all = () => readdirSync('plugins').map((n) => join('plugins', n)).filter((p) => statSync(p).isDirectory())
    const folders = args[0] === '--all' ? all() : args
    const missing = folders.find((f) => !existsSync(f) || !statSync(f).isDirectory())
    if (!folders.length || missing) {
      console.error(missing ? `There is no folder ${missing}` : 'usage: npm run check -- plugins/MyPlugin')
      process.exit(2)
    }
    found = { errors: [], results: [] }
    for (const folder of folders) found.results.push(await checkPlugin(resolve(folder)))
  }
  process.exitCode = report(found) ? 0 : 1
}

// Checks the folder of one plugin. Its code is read and never run.
//
// `errors` are what the README asks for and is not so: they stop a pull request. `notes` are what only a person can
// judge: they are for the one who reviews it.

import { spawnSync } from 'node:child_process'
import { lstatSync, readFileSync, readdirSync } from 'node:fs'
import { basename, join, posix } from 'node:path'
import vm from 'node:vm'
// The app's own check, copied from src/lib/backend/web/plugins/manifest.ts there, with its examples (manifests.json).
import { readManifest } from './manifest.ts'

const NEEDED = ['manifest.json', 'main.js', 'README.md', 'banner.png']
const SECTIONS = ['Short description', 'Longer description']
/** As in the app, which refuses a plugin with more. */
const MAX_FILES = 200
const MAX_SIZE = 10 * 1024 * 1024
const MAX_BANNER = 500 * 1024
/** As much of the short description as the app shows. */
const MAX_ABOUT = 400

const KNOWN = /\.(js|mjs|css|json|png|jpe?g|gif|webp|svg|woff2?|ttf|mp3|ogg|txt|md)$|^(LICENSE|NOTICE)$/i
const NEVER = /\.(exe|dll|so|dylib|msi|apk|jar|com|scr|bat|cmd|ps1|sh|vbs|zip|7z|rar|gz|tar)$/i

/** What is in code or words that a person should look at. `code`: only in code. */
const LOOK = [
  { code: true, is: /\beval\s*\(|\bnew\s+Function\b|\bimport\s*\(\s*(?!['"])/, says: 'may run code that it puts together itself' },
  { code: true, is: /\b(innerHTML|outerHTML|insertAdjacentHTML|document\.write)\b/, says: 'uses HTML as text, which is off in a plugin' },
  { code: true, is: /\b(localStorage|sessionStorage|indexedDB)\b/, says: 'uses the browser’s storage, which a plugin does not have' },
  { code: true, is: /(?<![.\w])fetch\s*\(|\b(XMLHttpRequest|WebSocket|EventSource|sendBeacon)\b/, says: 'uses the network without api.fetch, which does not work' },
  { is: /\b(buy ?me ?a ?coffee|ko-?fi|patreon|paypal|donat(e|ions?)|affiliate|sponsor(ed)?|promo ?codes?|discounts?|subscribe|leave a review|rate (us|this|it)|follow (us|me))\b|[?&](utm_\w+|ref|aff)=/i, says: 'may be an ad, or ask for something' },
]

export const isId = (id) => /^[A-Z][A-Za-z0-9]{1,63}$/.test(id)

const isSafe = (path) => path.split('/').length <= 6 && path.split('/').every((p) => p.length <= 100 && /^[\w@-][\w.@-]*$/.test(p) && !p.endsWith('.'))

/** Every file in a folder by its path there, and what is wrong with the rest. Links are not followed. */
function filesIn(dir) {
  const files = new Map()
  const errors = []
  let size = 0
  const walk = (at) => {
    const names = readdirSync(join(dir, at)).sort()
    if (at && !names.length) errors.push({ file: at, text: 'is an empty folder, or a link to another repository' })
    for (const name of names) {
      const path = at ? `${at}/${name}` : name
      const stat = lstatSync(join(dir, path))
      if (stat.isSymbolicLink()) errors.push({ file: path, text: 'is a link to another file' })
      else if (name.startsWith('.') || ['node_modules', '__MACOSX', 'Thumbs.db', 'desktop.ini'].includes(name)) errors.push({ file: path, text: 'is not part of a plugin: leave it out' })
      else if (!isSafe(path)) errors.push({ file: path, text: 'has a name the app cannot use: letters, digits and . _ - @ only, at most 6 folders deep' })
      else if (stat.isDirectory()) walk(path)
      else if (NEVER.test(name)) errors.push({ file: path, text: 'is a program or an archive, which a plugin may not have' })
      else {
        size += stat.size
        files.set(path, stat.size <= MAX_SIZE ? readFileSync(join(dir, path)) : Buffer.alloc(0))
      }
    }
  }
  walk('')
  if (files.size > MAX_FILES || size > MAX_SIZE) errors.push({ text: `It is too large: a plugin may have ${MAX_FILES} files and ${MAX_SIZE / 1024 / 1024} MB` })
  return { files, errors }
}

function checkBanner(png) {
  if (png.length < 24 || !png.subarray(0, 8).equals(Buffer.from('\x89PNG\r\n\x1a\n', 'latin1'))) return ['is not a PNG']
  const [width, height] = [png.readUInt32BE(16), png.readUInt32BE(20)]
  const errors = []
  if (png.length > MAX_BANNER) errors.push(`is ${Math.ceil(png.length / 1024)} KB, and may have ${MAX_BANNER / 1024}`)
  if (width < 640 || height < 360) errors.push(`is ${width} by ${height} pixels: the least is 640 by 360, and 1280 by 720 is best`)
  // A pixel more or less is not another shape.
  if (Math.abs(width * 9 - height * 16) > 16) errors.push(`is ${width} by ${height} pixels, which is not 16:9`)
  return errors
}

function checkReadme(text, permissions) {
  const errors = []
  const words = text.replace(/^(```|~~~)[\s\S]*?^\1.*$/gm, (code) => code.replace(/^#/gm, ' '))
  const headings = [...words.matchAll(/^##?[ \t]+(.+?)[ \t#]*\r?$/gm)]
  if (headings.map((h) => h[1].toLowerCase()).join('|') !== SECTIONS.join('|').toLowerCase())
    errors.push(`must have exactly two sections, “## ${SECTIONS[0]}” and then “## ${SECTIONS[1]}”`)
  else {
    const [short, long] = headings.map((h, i) => words.slice(h.index + h[0].length, headings[i + 1]?.index).trim())
    const shown = short.replace(/\[([^\]]+)\]\([^)]*\)/g, '$1').replace(/\s+/g, ' ')
    if (!shown) errors.push('has nothing under Short description')
    if (shown.length > MAX_ABOUT) errors.push(`has a short description of ${shown.length} characters: Readahead shows ${MAX_ABOUT}`)
    if (!long) errors.push('has nothing under Longer description')
  }
  for (const p of permissions) if (!text.includes(p.replace(/^network:/, ''))) errors.push(`does not say why the plugin asks for ${p}`)
  return errors
}

const FIELDS = ['id', 'name', 'version', 'author', 'authorUrl', 'tags', 'minAppVersion', 'onDemand', 'permissions', 'settings']
const SETTING = ['key', 'name', 'description', 'type', 'default', 'secret', 'min', 'max', 'step', 'options']

/** The app passes over a field it does not know, so a typo in one is easy to miss. */
function unknownFields(json) {
  const from = JSON.parse(new TextDecoder().decode(json))
  const others = (o, known) => Object.keys(o).filter((k) => !known.includes(k))
  return [...others(from, FIELDS), ...(from.settings ?? []).flatMap((s) => others(s, SETTING).map((k) => `${k} (in the setting ${s.key})`))]
}

/** The line with the mistake in it. Only `node --check` says that, which reads the code and does not run it. */
const lineOf = (code) => Number(/^\[stdin\]:(\d+)/m.exec(spawnSync(process.execPath, ['--check', '--input-type=module', '-'], { input: code, encoding: 'utf8' }).stderr)?.[1]) || undefined

/** Put the plugin's modules together as the app would, without running any of them. */
async function checkCode(files) {
  const errors = []
  const loads = new Map()
  const modules = new Map()
  const threads = new Set()
  const context = vm.createContext({}, { codeGeneration: { strings: false, wasm: false } })
  const load = (path) => {
    if (modules.has(path)) return modules.get(path)
    const code = new TextDecoder().decode(files.get(path))
    let module
    try {
      module = new vm.SourceTextModule(code, { identifier: path, context })
    } catch (e) {
      throw { file: path, line: lineOf(code), text: `could not be read: ${e.message}` }
    }
    modules.set(path, module)
    // `import('./other.js')`: only started later, but its file has to be there.
    const later = [...code.matchAll(/\bimport\s*\(\s*(['"])([^'"\n]+)\1\s*\)/g)].map((m) => m[2])
    const names = [...(module.moduleRequests?.map((r) => r.specifier) ?? module.dependencySpecifiers), ...later].map((name) => {
      if (!/^\.\.?\//.test(name)) throw { file: path, text: `loads “${name}”, which is not one of the plugin’s files: those start with ./` }
      const file = posix.normalize(posix.join(posix.dirname(path), name))
      if (!/\.m?js$/.test(file)) throw { file: path, text: `loads “${name}”: only .js files can be loaded with import` }
      if (!files.has(file)) throw { file: path, text: `loads “${name}”, which is not there` }
      return file
    })
    loads.set(path, names)
    names.forEach(load)
    // `api.thread('work.js')`: from the plugin's folder, as api.asset is.
    for (const [, , file] of code.matchAll(/\.thread\s*\(\s*(['"])([^'"\n]+)\1\s*\)/g)) {
      if (!files.has(file)) throw { file: path, text: `starts “${file}” on a thread, which is not there` }
      threads.add(file)
    }
    return module
  }
  try {
    load('main.js')
    for (const file of threads) load(file)
    // Something has to ask for the default export for its absence to show.
    const app = new vm.SourceTextModule(`import plugin from './main.js'`, { identifier: 'the app', context })
    await app.link((name, from) => modules.get(from === app ? 'main.js' : posix.normalize(posix.join(posix.dirname(from.identifier), name))))
  } catch (e) {
    if (e?.text) errors.push(e)
    // What is left is a name that one file asks for and another does not have.
    else if (/export named 'default'/.test(e?.message) && /main\.js/.test(e.message)) errors.push({ file: 'main.js', text: 'must have: export default { onload(api) {} }' })
    else errors.push({ text: `The code could not be put together: ${e?.message ?? e}` })
  }
  const circles = new Set()
  const visit = (path, by) => {
    if (by.includes(path)) return void circles.add([...by.slice(by.indexOf(path)), path].join(' loads '))
    for (const next of loads.get(path) ?? []) visit(next, [...by, path])
  }
  visit('main.js', [])
  for (const circle of circles) errors.push({ text: `${circle}: files that load each other do not work in the web version` })
  const unused = errors.length ? [] : [...files.keys()].filter((p) => /\.m?js$/.test(p) && !modules.has(p))
  return { errors, unused }
}

/** Packed code has everything on a few very long lines. */
function isPacked(code) {
  const lines = code.split('\n').filter((l) => l.trim())
  return lines.some((l) => l.length > 2000) || (code.length > 2000 && code.length / lines.length > 200)
}

/** Check the plugin in `dir`, whose name is the plugin's. */
export async function checkPlugin(dir) {
  const { files, errors } = filesIn(dir)
  const notes = []
  const id = basename(dir)
  if (!isId(id)) errors.push({ text: `The folder ${id} must be named in PascalCase, like MyPlugin` })
  for (const file of NEEDED) if (!files.has(file)) errors.push({ file, text: 'is missing' })

  let manifest = null
  const json = files.get('manifest.json')
  if (json) {
    try {
      // Any version of the app: a plugin may be for the next one.
      manifest = readManifest(json, '999999999.0.0')
      if (manifest.id !== id) errors.push({ file: 'manifest.json', text: `has the id ${manifest.id}, and the folder is ${id}: they must be the same` })
      const twice = manifest.permissions.find((p, i, all) => all.indexOf(p) !== i)
      if (twice) errors.push({ file: 'manifest.json', text: `asks for ${twice} twice` })
      const unknown = unknownFields(json)
      if (unknown.length) notes.push({ file: 'manifest.json', text: `has fields the app does not know: ${unknown.join(', ')}` })
    } catch (e) {
      errors.push({ file: 'manifest.json', text: String(e?.message ?? e) })
    }
  }
  if (files.has('banner.png')) errors.push(...checkBanner(files.get('banner.png')).map((text) => ({ file: 'banner.png', text })))
  if (files.has('README.md')) errors.push(...checkReadme(files.get('README.md').toString(), manifest?.permissions ?? []).map((text) => ({ file: 'README.md', text })))
  if (files.has('main.js')) {
    const code = await checkCode(files)
    errors.push(...code.errors)
    for (const file of code.unused) notes.push({ file, text: 'is not loaded by anything' })
  }

  const sites = new Set()
  for (const [file, content] of files) {
    const isCode = /\.m?js$/.test(file)
    if (!KNOWN.test(basename(file))) notes.push({ file, text: 'is a kind of file plugins do not usually have' })
    if (!isCode && !/\.(md|json|css|txt|svg)$/.test(file)) continue
    const text = content.toString()
    if (isCode && isPacked(text)) errors.push({ file, text: 'looks minified or packed: the store takes code as you wrote it' })
    text.split('\n').forEach((line, i) => {
      for (const look of LOOK) if ((isCode || !look.code) && look.is.test(line)) notes.push({ file, line: i + 1, text: look.says })
      if (isCode) for (const [, host] of line.matchAll(/https?:\/\/([a-z0-9.-]+\.[a-z]{2,})/gi)) sites.add(host.toLowerCase())
    })
  }
  for (const p of manifest?.permissions ?? []) sites.delete(p.replace(/^network:/, ''))
  sites.delete('www.w3.org') // the name of SVG, not a website
  if (sites.size) notes.push({ text: `Its code names websites it has no permission for, perhaps as links: ${[...sites].join(', ')}` })
  return { id, manifest, errors, notes }
}

// The plugins, read from plugins/ when the site is built: one that is merged is on the site a minute later. One that is
// broken is left out, as in the app.
import { execFileSync } from 'node:child_process'
import { existsSync, readFileSync, readdirSync } from 'node:fs'
import { join, resolve } from 'node:path'
import type { ImageMetadata } from 'astro'
import MarkdownIt from 'markdown-it'
import { readManifest } from '../../../scripts/manifest'
import { inWords } from './permissions'
import { tagName } from './tags'

const FOLDER = resolve(process.cwd(), '../plugins')
const BANNERS = import.meta.glob<ImageMetadata>('../../../plugins/*/banner.png', { eager: true, import: 'default' })

// Written by other people: HTML in it is shown as text, and a link can only lead to a website.
const markdown = new MarkdownIt({ html: false, typographer: false })
markdown.validateLink = (url) => /^https:\/\//i.test(url)
markdown.disable('image')
const linkOpen = markdown.renderer.rules.link_open ?? ((tokens, i, options, _env, self) => self.renderToken(tokens, i, options))
markdown.renderer.rules.link_open = (tokens, i, ...rest) => {
  tokens[i]!.attrSet('rel', 'nofollow noopener')
  return linkOpen(tokens, i, ...rest)
}

export interface Plugin {
  id: string
  name: string
  version: string
  author: string
  authorUrl?: string
  /** Made by Readahead itself. */
  official: boolean
  banner: ImageMetadata
  /** The README's two sections, and the first as plain words. */
  short: string
  shortHtml: string
  longHtml: string
  /** What it is about, as in its manifest: `pixel-art`. */
  tags: string[]
  permissions: string[]
  settings: string[]
  minAppVersion?: string
  /** When its version last changed, as 2026-12-23. */
  updated: string | null
  /** What a search looks through. */
  words: string
}

function section(readme: string, title: string): string {
  const found = new RegExp(`^##[ \\t]+${title}[ \\t]*\\r?$([\\s\\S]*?)(?=^##[ \\t]|(?![\\s\\S]))`, 'im').exec(readme)
  return (found?.[1] ?? '').trim()
}
const plain = (html: string) =>
  html.replace(/<[^>]+>/g, ' ').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&amp;/g, '&').replace(/\s+/g, ' ').trim()

function updatedOn(id: string): string | null {
  try {
    return execFileSync('git', ['log', '-1', '--format=%cs', '--', `plugins/${id}/manifest.json`], { cwd: resolve(FOLDER, '..'), encoding: 'utf8' }).trim() || null
  } catch {
    return null
  }
}

function read(id: string): Plugin | null {
  const banner = BANNERS[`../../../plugins/${id}/banner.png`]
  const file = (name: string) => join(FOLDER, id, name)
  if (!banner || !existsSync(file('manifest.json')) || !existsSync(file('README.md'))) return null
  try {
    const m = readManifest(readFileSync(file('manifest.json')), '999999999.0.0')
    const readme = readFileSync(file('README.md'), 'utf8')
    const shortHtml = markdown.renderInline(section(readme, 'Short description').replace(/\s+/g, ' '))
    const longHtml = markdown.render(section(readme, 'Longer description'))
    const tags = [...new Set(m.tags)]
    const [short, long] = [plain(shortHtml), plain(longHtml)]
    return {
      id, name: m.name, version: m.version, author: m.author, banner, short, shortHtml, longHtml,
      ...(m.authorUrl && { authorUrl: m.authorUrl }),
      ...(m.minAppVersion && { minAppVersion: m.minAppVersion }),
      official: m.author === 'Readahead',
      tags,
      permissions: m.permissions.map(inWords),
      settings: m.settings.map((s) => s.name),
      updated: updatedOn(id),
      words: [m.name, id, m.author, m.author === 'Readahead' ? 'official' : '', ...tags.map(tagName), short, long, ...m.permissions.map(inWords)].join(' '),
    }
  } catch (e) {
    console.warn(`${id} is left out: ${e}`)
    return null
  }
}

/** The tags there are: those of most plugins first. */
export const tagsIn = (list: Plugin[]): string[] => {
  const count = new Map<string, number>()
  for (const tag of list.flatMap((p) => p.tags)) count.set(tag, (count.get(tag) ?? 0) + 1)
  return [...count].sort(([a, x], [b, y]) => y - x || a.localeCompare(b)).map(([tag]) => tag)
}

export const plugins: Plugin[] = readdirSync(FOLDER, { withFileTypes: true })
  .filter((f) => f.isDirectory())
  .map((f) => read(f.name))
  .filter((p) => p !== null)
  .sort((a, b) => a.name.localeCompare(b.name))

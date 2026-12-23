import { plugins } from '../lib/plugins'
import { ORIGIN } from '../lib/site'

export function GET() {
  const urls = [`  <url><loc>${ORIGIN}</loc></url>`, ...plugins.map((p) => `  <url><loc>${ORIGIN}${p.id}/</loc>${p.updated ? `<lastmod>${p.updated}</lastmod>` : ''}</url>`)]
  return new Response(`<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urls.join('\n')}\n</urlset>\n`, { headers: { 'Content-Type': 'application/xml' } })
}

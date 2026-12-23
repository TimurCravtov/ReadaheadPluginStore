import { defineConfig } from 'astro/config'
import site from './site.config.mjs'

// The address comes from site.config.mjs: its origin is `site`, its folder is `base`. The dev server serves the site at
// the root, whatever the folder.
const url = new URL(site.url)
const dev = process.argv.includes('dev')

export default defineConfig({
  site: url.origin,
  base: dev ? '/' : url.pathname.replace(/\/$/, '') || '/',
  trailingSlash: 'always',
  devToolbar: { enabled: false },
  // The plugins and their banners are in the folder above.
  vite: { server: { fs: { allow: ['..'] } } },
})

// Where the website lives and what it links to. To move it, change it here only. SITE_URL in the environment overrides
// `url` for one build.
export default {
  /** The address the site is served at, with its folder if it has one, and no slash at the end. */
  url: process.env.SITE_URL || 'https://plugins.readaheadnow.com',
  /** This repository: owner/name. */
  repo: 'TimurCravtov/ReadaheadPluginStore',
  /** Readahead's own website, its web version and its repository. */
  readahead: 'https://readaheadnow.com',
  webApp: 'https://online.readaheadnow.com',
  appRepo: 'TimurCravtov/Readahead',
}

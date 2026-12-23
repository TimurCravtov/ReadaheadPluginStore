# Contributing to Readahead Plugin Store

Thanks for helping. By taking part you agree to follow Readahead's [Code of Conduct](https://github.com/TimurCravtov/Readahead/blob/main/CODE_OF_CONDUCT.md).

## A problem or an idea

Open an [issue](https://github.com/TimurCravtov/ReadaheadPluginStore/issues/new/choose) and pick a template (a plugin
idea, a broken plugin, a missing API, a report or a store problem), after a look at the open ones. For a larger change
or an idea you aren't sure fits, open an issue first.

## Adding, updating or removing a plugin

Every plugin lives under `plugins/MyPlugin/` (in PascalCase, matching `id` in `manifest.json`) with four required files:
`manifest.json`, `main.js`, `README.md` and `banner.png`.

Name your branch after what the pull request does:

- `plugin-add/MyPlugin` — adds `plugins/MyPlugin/` and its row in [README.md](README.md#plugins).
- `plugin-update/MyPlugin` — updates `plugins/MyPlugin/` (raise `version` in `manifest.json` with every change).
- `plugin-remove/MyPlugin` — removes both the folder and its row.

See [README.md](README.md#contributing) for the full plugin format, banner requirements, [rules](README.md#rules) and
how to try a plugin in Readahead.

## Setting up

You need [Node.js](https://nodejs.org) 22.18 or newer. The plugin checks run with nothing to install.

To preview the store website locally:

```sh
cd website
npm install
npm run dev
```

## Before a pull request

Run what CI runs:

```sh
npm run check -- plugins/MyPlugin
npm test
```

If you changed the store or check scripts rather than a single plugin, run `npm run check -- --all` instead.

- Keep a pull request to one plugin or one change, and leave `plugins/` alone for non-plugin changes.
- Write commits as [Conventional Commits](https://www.conventionalcommits.org): `feat(MyPlugin): …`, `fix(website): …`.
- Test your plugin in Readahead in both light and dark themes, and on a phone if you can.
- Follow the [rules](README.md#rules) and the style of the code around you, and don't reformat what you aren't changing.

## License

What you contribute is under the project's [license](LICENSE).

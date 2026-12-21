<div align="center">

<img src="assets/icon.png" alt="Readahead" height="96">

# Readahead Plugin Store

Plugins for Readahead

</div>

## About

This repository is the plugin store for [Readahead](https://github.com/TimurCravtov/Readahead), an ebook reader for Windows and Android. [Try it live](https://readahead.someshelf.com) or [download it](https://github.com/TimurCravtov/Readahead/releases/latest).

## Layout

Every plugin lives in its own folder under `plugins/`:

```
plugins/
  my-plugin/
    manifest.json
    main.js
```

## Plugin format

A plugin is plain JavaScript. `manifest.json` names it and lists what it may use:

```json
{
  "id": "my-plugin",
  "name": "My plugin",
  "version": "1.0.0",
  "permissions": ["highlights:read"]
}
```

`main.js` exports an object with `onload` and `onunload`:

```js
export default {
  onload(api) {},
  onunload() {},
}
```

The plugin API is still being designed and may change.

## Verified plugins

The store only lists plugins that have been reviewed. A verified plugin is signed, so Readahead can tell that its files have not changed since the review. A new version needs a new review.

Developers will also be able to import an unsigned plugin as a `.zip` through a developer mode in Readahead. It is off by default.

## Contributing

Plugins are not accepted yet. The plugin system is still being built in Readahead.

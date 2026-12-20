# Devella for Obsidian

An aesthetic notes canvas inside your vault: typed handwriting fonts first, freehand pen optional, with sticky notes, washi tape, stickers and notebook pages. This is the Obsidian plugin of [Devella](https://github.com/hadziqmtqn/devella); the editor itself comes from the [`@devella/core`](https://www.npmjs.com/package/@devella/core) package on npm.

> **Status: in development.** The plugin opens an empty canvas so far. Notebooks saved as `.devella.md` files, images in the vault, embeds and settings follow; see the [M6 milestone](https://github.com/hadziqmtqn/devella-obsidian/milestone/1). It is not in the Community plugins directory yet.

## Develop

Requirements: Node 22.18 or later and pnpm (the version is pinned in `package.json`).

```bash
pnpm install
pnpm build        # main.js next to manifest.json and styles.css
pnpm test         # Vitest
pnpm typecheck
pnpm lint
```

To work on the plugin in a test vault (use a vault you can throw away):

```bash
DEVELLA_VAULT=/path/to/test-vault pnpm dev
```

`pnpm dev` rebuilds on every change and copies `main.js`, `manifest.json` and `styles.css` into the vault's `.obsidian/plugins/devella/`. Turn on community plugins in Obsidian, enable **Devella**, then run the command **Devella: Open an empty canvas**. After a rebuild, reload the plugin (or Obsidian) to pick up the new code.

## The `.devella.md` file

A notebook is one Markdown file in your vault whose name ends in `.devella.md`. Without the plugin it still opens as an ordinary note, and Obsidian's search, backlinks and graph see its words:

````markdown
---
devella-plugin: parsed
tags: [school]
---

# First page

## Plan
See **this** and [[#Second page|the next page]]

Lower block

# Second page

Errands
- [x] Buy paper
- [ ] Call [[Mum]]

| Name | Type |
| --- | --- |
| id | int |

# Canvas

On the canvas #idea

%%
## Devella data

```json
{"schemaVersion":2,"id":"doc_lnchmg1a1dsh","title":"Notes",…}
```
%%
````

- **Frontmatter.** `devella-plugin: parsed` marks the note as a Devella notebook. Keys you add yourself, such as `tags` and `aliases`, are kept when the plugin saves.
- **Text.** The words of every block (text, sticky notes, to-do lists, tables, shape labels, image captions), page by page in page order, then the blocks on the canvas itself under `# Canvas`. Headings inside blocks sit one level under their page. `[[wikilinks]]` and `#tags` you type on the canvas link and tag the note like any other; a link to a page of the notebook becomes `[[#Page name]]`, and web links become Markdown links. Anything that could change how the rest of the file is read (code fences, `%%`, HTML, `$$`) is escaped.
- **Data.** The whole notebook as JSON, on one line, in a code block inside an Obsidian comment (`%% … %%`), so it does not show in reading view. **The JSON is the source of truth.** The plugin writes the text part from it on every save and ignores the text part when it opens the file, so editing the text by hand changes nothing. A file whose JSON is broken is reported, never opened as an empty notebook.

Images are never stored inside the file; they will live in the vault's attachment folder. `.devella` (without `.md`) is a different file: the portable ZIP export of the web editor (`doc.json` and `assets/`).

## What the plugin does and does not do

- **Watermark.** The canvas and every export show a small "made with Devella" mark in the bottom-right corner. It is drawn by the plugin inside its own canvas, loads nothing from the internet, and cannot be turned off.
- **No network.** The plugin makes no network requests. The handwriting fonts are bundled inside `main.js`.
- **No telemetry.** The plugin collects nothing.

## License

MIT, see [LICENSE](LICENSE). The bundled fonts (Patrick Hand, Caveat, Gochi Hand, Kalam, Playpen Sans, Pacifico) are under the SIL Open Font License 1.1 and come with `@devella/core`.

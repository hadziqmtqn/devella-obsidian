# Devella for Obsidian

An aesthetic notes canvas inside your vault: typed handwriting fonts first, freehand pen optional, with sticky notes, washi tape, stickers and notebook pages. This is the Obsidian plugin of [Devella](https://github.com/hadziqmtqn/devella); the editor itself comes from the [`@devella/core`](https://www.npmjs.com/package/@devella/core) package on npm.

![A two-page Devella notebook open in Obsidian: a weekly plan with a sticky note, a to-do list, a timetable and the six handwriting fonts, next to biology notes with a labelled diagram, a table and sticky notes](https://raw.githubusercontent.com/hadziqmtqn/devella-obsidian/main/docs/showcase.jpg)

> **Status: beta.** Version 0.1.6 is in Obsidian's [Community directory](https://community.obsidian.md/plugins/devella). Notebooks open and save as `.devella.md` files, embed in other notes, and have a settings tab.

## What you can do

- **Write in handwriting fonts.** Six are bundled: Patrick Hand, Caveat, Gochi Hand, Kalam, Playpen Sans and Pacifico. Text can have headings, bold, underline, highlights, lists and checklists.
- **Plan with blocks.** Sticky notes in soft colors, to-do lists with a progress bar, and tables with a colored header row.
- **Draw diagrams.** Rectangles, ellipses, diamonds and stars with hand-drawn outlines and fills, plus arrows and lines that stay attached to blocks and carry a label. A line can attach to a single table row.
- **Decorate.** Washi tape, stickers, icons from the Library or your own packs, the highlighter and a freehand pen.
- **Use real paper.** Pages in A4, A5, Letter and other sizes, with blank, lined, grid, dotted, Cornell, daily or weekly paper.

The notebook in the picture is in this repository: download [`docs/Study journal.devella.md`](docs/Study%20journal.devella.md) into your vault to open it.

## Install

**From the Community directory.** In Obsidian, open Settings → Community plugins → Browse, search for **Devella**, then install and enable it. You can also start from the plugin's [directory page](https://community.obsidian.md/plugins/devella).

**With BRAT (beta).** Install the [BRAT](https://obsidian.md/plugins?id=obsidian42-brat) plugin, run its command **Add a beta plugin for testing**, and enter `hadziqmtqn/devella-obsidian`. BRAT installs the latest release and keeps it up to date.

**By hand.** Download `main.js`, `manifest.json` and `styles.css` from the [latest release](https://github.com/hadziqmtqn/devella-obsidian/releases/latest) into `<your vault>/.obsidian/plugins/devella/`, then enable **Devella** in Settings → Community plugins.

Devella needs Obsidian 1.13 or later (older versions get 0.1.0). It is tested on desktop (macOS and Windows). On Android the main parts have been tested on one phone; iPhone and iPad have not been tested yet.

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

Images are never stored inside the file; they live in the vault's attachment folder (see below). `.devella` (without `.md`) is a different file: the portable ZIP export of the web editor (`doc.json` and `assets/`).

## Using notebooks

- **Create one** with the pen icon in the ribbon, the command **Create new Devella notebook**, or **Create new Devella notebook** in a folder's menu. It is called `Untitled.devella.md` and goes in the folder you picked (from the ribbon or the command: the folder set in the plugin's settings, or else where new notes go, as set in Obsidian's settings).
- **Open one** like any note. A note whose frontmatter has `devella-plugin` opens as a canvas; other notes are not touched.
- **See the Markdown** with **Open as Markdown** in the tab's menu (⋯) or the file menu, or the command **Switch between the Devella view and Markdown**. The same menu and command switch back. A file that can't be read shows what is wrong and a button to open it as Markdown; the plugin never saves over it.
- **Saving** is automatic: a moment after each change, and when you open another note in the tab, close it or quit Obsidian. When the file changes outside the tab (sync, a text edit in another tab), the canvas reloads; if the tab has changes it has not saved yet, it keeps them and saves them over the file, and says so.
- **Keys.** While the canvas has focus its keyboard shortcuts work and do not run Obsidian commands; Ctrl/Cmd keys the canvas does not use (the command palette, the quick switcher, closing a tab) still go to Obsidian.
- **On a phone** the zoom bar, which also has **Show all**, reading mode and **Canvas background**, waits behind a small tab at the left edge. Tap the tab to open it; a tap on the canvas tucks it away again.
- **Images.** Insert them from the toolbar, drop them on the canvas or paste them. They are scaled down to 2,560 px on the longest side and saved as WebP (which drops EXIF data such as a photo's location) in the attachment folder Obsidian's settings choose for the note, named `devella-<id>.webp`, where the id comes from the picture itself. The same picture is saved once. Moving or renaming the note, or moving an image file inside the vault, keeps it showing. SVG files are cleaned (scripts, event handlers and outside links removed) and shown as images. The plugin never deletes image files, so deleting an image on the canvas and undoing it is safe; remove unused files yourself.
- **Icons.** The Library (Insert → Library) searches Obsidian's own [Lucide](https://lucide.dev) icons (ISC License), with no download. An icon you place is copied into the attachment folder like any other image, so it stays when the Library changes.
- **Your own icon packs.** Make a pack from SVG files, a folder or a ZIP in the Library, or right-click a vault folder that has SVG files and choose **Create Devella icon pack**. A pack takes up to 2,000 icons of 256 KB each; the SVG files are cleaned first and left as they are. Packs are kept in the vault as JSON files, in the folder `Devella icon packs` or the one you set, so they sync and are backed up with it (with Obsidian Sync, turn on syncing of all other file types). Open notebooks follow the folder. Removing a pack moves its file to the trash; icons already placed stay.
- **Embeds.** `![[Lecture.devella.md]]` in another note shows a picture of the notebook's first page, with the watermark, in Reading view, Live Preview and hover previews; `![[Lecture.devella.md#Week 2]]` shows the page named Week 2. Click the picture to open the notebook (Ctrl/Cmd-click for a new tab). It is drawn again when the notebook is saved. The picture is made from the notebook on your device; nothing is loaded from the internet.
- **Saved stickers and preferences.** Stickers you keep with "Save as sticker", recent colours and the settings panel's state are stored in the plugin's data file in the vault (`data.json` in the plugin's folder, usually `.obsidian/plugins/devella/`), not in the app's local storage, so they are in your backups, every Devella tab shares them, and they reach your other devices when your sync includes plugin settings.
- **Exports.** **Export** on the canvas makes a PNG, JPG or PDF of a page, all pages, the selection or the whole canvas (all pages as PNG or JPG come as one ZIP). The file goes into the vault, next to the note and named after it (`Trip-page-1.png` for `Trip.devella.md`), and a message says where. When the name is taken, the new file gets a number; an older file is never replaced. Obsidian's file explorer lists ZIP and `.devella` files only when Obsidian is set to show files of every type (Settings → Files and links).
- **`.devella` files.** The command **Save notebook as .devella file**, or **Save as .devella file** in the canvas menu, writes the portable ZIP (`doc.json` and the images) next to the note. **Open a .devella file** in the canvas menu replaces the notebook with one, and its images go into the vault.
- **Theme.** The canvas follows Obsidian's light or dark theme, or, if you choose so in the plugin's settings, the theme picked in the canvas. Paper colors stay as you set them.
- **Settings.** In Settings → Devella: the folder for new notebooks; the first page a new notebook starts with (no page, or blank, lined, grid, dotted, Cornell, daily or weekly paper, with its size and orientation); the font new text, notes, to-do lists and tables start with; the theme; the folder for icon packs; and whether the Library can search icons online (off). They are saved in the plugin's data file and apply to notebooks created or opened afterwards: an open notebook is not changed. There is no setting for the watermark.

## What the plugin does and does not do

- **Watermark.** The canvas and every export show a small "made with Devella" mark in the bottom-right corner. It is drawn by the plugin inside its own canvas, loads nothing from the internet, and cannot be turned off.
- **Network use: none, unless you turn on the online icon search.** The handwriting fonts are bundled inside `main.js`, and the Lucide icons come from Obsidian. **Search icons online** in the plugin's settings is off by default. When you turn it on, the Library offers a search in [Iconify](https://iconify.design) and asks once more before the first one. From then on, the words you search for in the Library are sent to `api.iconify.design`, which also sees your IP address, as any website does. Nothing from your notes is sent. Each icon set has its own license, shown with the icon; only sets whose license allows commercial use without share-alike terms are searched, and icons that need it are marked "Credit the author".
- **No telemetry.** The plugin collects nothing.

## Develop

Requirements: Node 22.18 or later and pnpm (the version is pinned in `package.json`).

```bash
pnpm install
pnpm build          # main.js next to manifest.json and styles.css
pnpm test           # Vitest
pnpm typecheck
pnpm lint           # Biome
pnpm lint:obsidian  # the rules of Obsidian's directory review
```

`pnpm lint:obsidian` runs [Obsidian's own ESLint rules](https://github.com/obsidianmd/eslint-plugin), which the Community directory reviews every release with. It fails on warnings as well as errors. The rules need an older TypeScript than the plugin, so they are a package of their own in `lint/`, which the command installs when needed. `lint/eslint.config.mjs` says which version of them it uses, and why.

To work on the plugin in a test vault (use a vault you can throw away):

```bash
DEVELLA_VAULT=/path/to/test-vault pnpm dev
```

`pnpm dev` rebuilds on every change and copies `main.js`, `manifest.json` and `styles.css` into the vault's `.obsidian/plugins/devella/`. Turn on community plugins in Obsidian, enable **Devella**, then run the command **Devella: Create new Devella notebook**. After a rebuild, reload the plugin (or Obsidian) to pick up the new code.

## Release

Push a tag equal to the version in `manifest.json`, with no `v` (for example `0.1.0`), after adding that version to `versions.json`. The release workflow checks that the tag, `manifest.json` and `versions.json` agree, runs the checks and the build, and publishes a GitHub Release with `main.js`, `manifest.json` and `styles.css`. A tag that does not match fails before anything is published.

## License

MIT, see [LICENSE](LICENSE). Third-party code and fonts bundled in `main.js` keep their own licenses; see [NOTICE](NOTICE). The bundled fonts (Patrick Hand, Caveat, Gochi Hand, Kalam, Playpen Sans, Pacifico) are under the SIL Open Font License 1.1 and come with `@devella/core`.

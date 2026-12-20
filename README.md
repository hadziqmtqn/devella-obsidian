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

## What the plugin does and does not do

- **Watermark.** The canvas and every export show a small "made with Devella" mark in the bottom-right corner. It is drawn by the plugin inside its own canvas, loads nothing from the internet, and cannot be turned off.
- **No network.** The plugin makes no network requests. The handwriting fonts are bundled inside `main.js`.
- **No telemetry.** The plugin collects nothing.

## License

MIT, see [LICENSE](LICENSE). The bundled fonts (Patrick Hand, Caveat, Gochi Hand, Kalam, Playpen Sans, Pacifico) are under the SIL Open Font License 1.1 and come with `@devella/core`.

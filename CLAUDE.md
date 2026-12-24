# CLAUDE.md

Guidance for Claude Code (and human contributors) working in this repository.

## What this is

The Obsidian plugin of Devella: a Devella canvas for `.devella.md` files in a vault. The editor lives in [hadziqmtqn/devella](https://github.com/hadziqmtqn/devella); this repository installs `@devella/core` (and later `@devella/web`) from npm, never from a path or a git link.

Tasks are GitHub Issues here, on the same GitHub Project as the editor (Project #9), milestone M6. Keep PRs to one issue; branch `m6/<issue>-<slug>`, PR says "Closes #<issue>".

## Stack

TypeScript, esbuild (one CommonJS `main.js`, `obsidian` external), Vitest, Biome. `esbuild.config.mts` and `scripts/` run directly with Node (type stripping).

```
src/main.ts      entry point: registers the view and commands, nothing else
src/view.ts      the Devella workspace view
src/canvas.ts    mounts the editor in its own shadow root
src/bars.ts      keeps the canvas UI and the watermark clear of Obsidian's bars
src/icons/       the Library's icons: Lucide from Obsidian, packs in the vault, the online search
src/file/        the .devella.md format: frontmatter, searchable text, JSON block (no DOM)
src/i18n.ts      t('key') from locales/en.json
scripts/         build helpers (inline-fonts.ts)
lint/            Obsidian's own ESLint rules, with the older TypeScript they need
test/            Vitest
```

## Rules

- **Obsidian's rules apply** (submission requirements, developer policies, plugin guidelines): plugin id `devella` (never "obsidian" in it); no `innerHTML`, `outerHTML` or `insertAdjacentHTML`; no Node or Electron APIs (the plugin is not desktop-only); no default hotkeys; command ids do not repeat the plugin id; clean up everything on unload; no client-side telemetry; any network use is disclosed in the README.
- **Nothing loads from the internet**, except the Iconify search in the Library, which is not even registered until the user turns it on in the settings (`src/icons/online.ts`). Fonts are inlined into `main.js` at build time (`scripts/inline-fonts.ts`); the build fails if `import.meta` is left in the bundle.
- **The editor stays in its shadow root** (`src/canvas.ts`), so Obsidian's and themes' CSS do not change the canvas UI.
- **The Devella watermark** shows on the canvas and in every export and cannot be turned off; it is disclosed in the README.
- **All UI text goes through `t('key')`** from `locales/en.json`, in US English, sentence case.
- **Releases**: tag `x.y.z` (no `v`) equal to `manifest.json`'s version, which `versions.json` maps to `minAppVersion`. Never edit `LICENSE` without the maintainer.
- One responsibility per module; `main.ts` only wires the parts together.

## Before saying a task is done

```
pnpm typecheck
pnpm lint
pnpm lint:obsidian
pnpm test
pnpm build
```

and check the change in a test vault (`DEVELLA_VAULT=… pnpm dev`) when it is something a user sees.

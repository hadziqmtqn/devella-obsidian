// Obsidian's own ESLint rules, which its Community directory reviews every release with. Run them
// with `pnpm lint:obsidian`: ESLint has to start in the repository's root.
//
// They are in a package of their own because they need TypeScript 5 or 6 (typescript-eslint 8
// does), and the plugin is compiled with TypeScript 7.
//
// The directory does not use the newest version of them. Its reviews so far match 0.4.2, finding by
// finding, and 0.6.0 accepts the `<style>` that failed 0.1.1 (#17). When a review reports something
// that this does not, run other versions on the reviewed tag to see which one matches now.

import { realpathSync, rmSync } from 'node:fs';
import { join } from 'node:path';
import { defineConfig, globalIgnores } from 'eslint/config';
import obsidianmd from 'eslint-plugin-obsidianmd';
import latest from 'eslint-plugin-obsidianmd-latest';

// What the directory's scanner leaves out, as its FAQ lists it:
// https://docs.obsidian.md/community-directory/faq
const LEFT_OUT = `
  node_modules, dist, build, pkg, test-vault, .pnpm-store, .obsidian,
  esbuild.config.mjs, version-bump.mjs, automation,
  *.test.*, *.tests.*, *.spec.*, *.specs.*, test, tests, __tests__, testUtils, e2e-tests,
  mocks, __mocks__,
  *.cjs, *.mjs, *.cts, *.mts,
  vite, scripts, docs,
  i18n, i18next, locale, locales, translations, l10n
`;

// The rules cache what they read from Obsidian's types. Newer versions write the same file in a
// format that stops 0.4.2 with "Invalid version. Must be a string", so every run starts without it.
rmSync(join(realpathSync('node_modules/obsidian'), '../.cache/eslint-plugin-obsidianmd'), {
  recursive: true,
  force: true,
});

export default defineConfig([
  globalIgnores([
    'main.js', // the build
    ...LEFT_OUT.match(/[^\s,]+/g).map((name) => `**/${name}`),
  ]),
  {
    ignores: ['manifest.json'],
    extends: [obsidianmd.configs.recommended],
    languageOptions: { parserOptions: { projectService: true } },
    rules: { 'no-undef': 'off' }, // as in the scanner: TypeScript checks this
  },
  // The directory reviews `manifest.json` apart from the code. 0.4.2 cannot read it.
  { files: ['manifest.json'], extends: [latest.configs.recommended] },
]);

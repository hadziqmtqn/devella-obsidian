// Builds the plugin: `main.js` (CommonJS, `obsidian` and Electron left to Obsidian) and
// `styles.css` at the repo root, next to `manifest.json`, as Obsidian loads them.
//
//   node esbuild.config.mts           one production build
//   node esbuild.config.mts --watch   rebuild on change; with DEVELLA_VAULT set to a vault's folder,
//                                     also copy the three files into its .obsidian/plugins/devella/

import { copyFileSync, mkdirSync, readFileSync } from 'node:fs';
import { builtinModules } from 'node:module';
import { join } from 'node:path';
import esbuild from 'esbuild';
import { dropCustomElement } from './scripts/drop-custom-element.ts';
import { inlineFontUrls, moduleDir } from './scripts/inline-fonts.ts';

const watch = process.argv.includes('--watch');
const vault = process.env.DEVELLA_VAULT;
const manifest = JSON.parse(readFileSync('manifest.json', 'utf8')) as { id: string };
const FILES = ['main.js', 'manifest.json', 'styles.css'];

const fonts: esbuild.Plugin = {
  name: 'devella-fonts',
  setup(build) {
    build.onLoad({ filter: /[\\/]@devella[\\/]core[\\/]dist[\\/].*\.js$/ }, (args) => {
      const { code, fonts } = inlineFontUrls(readFileSync(args.path, 'utf8'), moduleDir(args.path));
      return { contents: code, loader: 'js', warnings: fonts.length ? [] : [{ text: 'no fonts' }] };
    });
  },
};

const noCustomElement: esbuild.Plugin = {
  name: 'devella-no-custom-element',
  setup(build) {
    build.onLoad({ filter: /[\\/]@devella[\\/]web[\\/]dist[\\/].*\.js$/ }, (args) => ({
      contents: dropCustomElement(readFileSync(args.path, 'utf8')),
      loader: 'js',
    }));
  },
};

const copyToVault: esbuild.Plugin = {
  name: 'copy-to-vault',
  setup(build) {
    build.onEnd((result) => {
      if (!vault || result.errors.length) return;
      const dir = join(vault, '.obsidian', 'plugins', manifest.id);
      mkdirSync(dir, { recursive: true });
      for (const file of FILES) copyFileSync(file, join(dir, file));
      console.log(`copied to ${dir}`);
    });
  },
};

const context = await esbuild.context({
  entryPoints: ['src/main.ts'],
  outfile: 'main.js',
  bundle: true,
  format: 'cjs',
  platform: 'browser',
  target: 'chrome120',
  external: ['obsidian', 'electron', '@codemirror/*', '@lezer/*', ...builtinModules],
  // Minified for release as in Obsidian's sample plugin; nothing is obfuscated.
  minify: !watch,
  sourcemap: watch ? 'inline' : false,
  treeShaking: true,
  logLevel: 'info',
  plugins: [fonts, noCustomElement, copyToVault],
});

if (watch) {
  await context.watch();
} else {
  await context.rebuild();
  await context.dispose();
}

// Puts the bundled handwriting fonts into the plugin's `main.js`.
//
// `@devella/core` finds its fonts with `new URL('../fonts/…', import.meta.url)`. A plugin is one
// CommonJS file with no `import.meta` and no fonts folder beside it (a release ships only
// `main.js`, `manifest.json` and `styles.css`), so each of those URLs becomes a data URL of the
// font file instead. Fonts are bundled, never loaded from the internet.

import { readFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';

// `new URL("../fonts/<folder>/<file>.woff2", import.meta.url)`, either quote.
const FONT_URL = /new URL\((["'])(\.\.\/fonts\/[^"']+\.woff2)\1,\s*import\.meta\.url\)/g;

export interface InlinedFonts {
  code: string;
  /** The font paths replaced, in order. */
  fonts: string[];
}

/**
 * Replaces every bundled-font URL in `code` (a module in `fromDir`) with a data URL of the file.
 * Throws when the module still uses `import.meta` afterwards, so a font core adds in another form
 * fails the build instead of a font that silently never loads.
 */
export function inlineFontUrls(
  code: string,
  fromDir: string,
  read: (path: string) => Uint8Array = readFileSync,
): InlinedFonts {
  const fonts: string[] = [];
  const out = code.replace(FONT_URL, (_match, _quote: string, path: string) => {
    fonts.push(path);
    const data = Buffer.from(read(resolve(fromDir, path))).toString('base64');
    return `new URL(${JSON.stringify(`data:font/woff2;base64,${data}`)})`;
  });
  if (out.includes('import.meta')) {
    throw new Error(`import.meta is still used in a module from ${fromDir} after inlining fonts`);
  }
  return { code: out, fonts };
}

/** The folder of a module file, for `inlineFontUrls`. */
export const moduleDir = (file: string): string => dirname(file);

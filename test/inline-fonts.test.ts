import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { dirname, join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { inlineFontUrls } from '../scripts/inline-fonts.ts';

const bytes = (text: string) => new TextEncoder().encode(text);

describe('inlineFontUrls', () => {
  it('turns each font URL into a data URL of its file, with either quote', () => {
    const code = [
      'a(new URL("../fonts/a/a.woff2", import.meta.url));',
      "b(new URL('../fonts/b/b.woff2', import.meta.url));",
    ].join('\n');
    const read = (path: string) => bytes(path.endsWith('a.woff2') ? 'AAA' : 'BBB');
    const { code: out, fonts } = inlineFontUrls(code, '/pkg/dist', read);

    expect(fonts).toEqual(['../fonts/a/a.woff2', '../fonts/b/b.woff2']);
    expect(out).toContain(`new URL("data:font/woff2;base64,${btoa('AAA')}")`);
    expect(out).toContain(`new URL("data:font/woff2;base64,${btoa('BBB')}")`);
    expect(out).not.toContain('import.meta');
  });

  it('reads the files relative to the module', () => {
    const seen: string[] = [];
    inlineFontUrls('new URL("../fonts/x.woff2", import.meta.url)', '/pkg/dist', (path) => {
      seen.push(path);
      return bytes('x');
    });
    expect(seen).toEqual(['/pkg/fonts/x.woff2']);
  });

  it('fails when import.meta is still used afterwards', () => {
    expect(() => inlineFontUrls('new URL("./worker.js", import.meta.url)', '/pkg/dist')).toThrow(
      /import\.meta/,
    );
  });

  it('inlines every bundled font of the installed @devella/core', () => {
    const require = createRequire(import.meta.url);
    const pkg = require.resolve('@devella/core/package.json');
    const file = join(dirname(pkg), 'dist', 'index.js');
    const { fonts } = inlineFontUrls(readFileSync(file, 'utf8'), dirname(file));
    // Patrick Hand, Caveat, Gochi Hand, Kalam 400 and 700, Playpen Sans 400 and 600, Pacifico.
    expect(fonts).toHaveLength(8);
  });
});

import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import en from '../locales/en.json';

const files = (dir: string): string[] =>
  readdirSync(dir, { withFileTypes: true }).flatMap((entry) =>
    entry.isDirectory() ? files(join(dir, entry.name)) : [join(dir, entry.name)],
  );
const sources = files('src')
  .filter((file) => file.endsWith('.ts'))
  .map((file) => ({ file, code: readFileSync(file, 'utf8') }));

const offenders = (pattern: RegExp) =>
  sources.filter(({ code }) => pattern.test(code)).map(({ file }) => file);

describe('plugin source', () => {
  it('builds no DOM from HTML strings (Obsidian plugin guidelines)', () => {
    expect(offenders(/\.(innerHTML|outerHTML)\b|insertAdjacentHTML/)).toEqual([]);
  });

  it('uses no Node or Electron module, so it can run on Obsidian mobile', () => {
    expect(offenders(/from ['"](node:|electron['"]|fs['"]|path['"])|require\(/)).toEqual([]);
  });

  it('only uses translation keys that exist in locales/en.json', () => {
    // Comments mention `t('key')` as an example; only code counts.
    const code = (text: string) => text.replace(/^\s*\/\/.*$/gm, '');
    const used = sources.flatMap((source) =>
      [...code(source.code).matchAll(/\bt\(\s*['"]([^'"]+)['"]/g)].map((match) => match[1] ?? ''),
    );
    expect(used.length).toBeGreaterThan(0);
    expect(used.filter((key) => !(key in en))).toEqual([]);
  });
});

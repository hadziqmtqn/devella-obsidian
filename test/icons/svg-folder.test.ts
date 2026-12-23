import { type IconifyJSON, MAX_SVG_BYTES, memoryIconPacks } from '@devella/core';
import { describe, expect, it } from 'vitest';
import { hasSvgFiles, packFromFolder, svgFilesIn } from '../../src/icons/svg-folder';
import { fakeVault } from './fake-vault';

const svg = (d: string) =>
  `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24"><path d="${d}"/></svg>`;
const sanitize = (text: string) => {
  if (!text.includes('<svg')) throw new Error('not an SVG');
  return text.replace(/<script[\s\S]*?<\/script>/g, '');
};

const vault = () =>
  fakeVault({
    'Brand/Logo Mark.svg': svg('M1 1h1'),
    'Brand/arrows/left.SVG': svg('M2 2h2'),
    'Brand/arrows/readme.md': 'text',
    'Brand/broken.svg': 'nothing',
    'Brand/huge.svg': svg('M0 0h1'.repeat(MAX_SVG_BYTES / 6)),
    'Notes/plan.md': 'text',
  });

describe('SVG folders', () => {
  it('finds SVG files in a folder and its subfolders', () => {
    const { folder } = vault();
    expect(hasSvgFiles(folder('Brand'))).toBe(true);
    expect(hasSvgFiles(folder('Notes'))).toBe(false);
    expect(svgFilesIn(folder('Brand')).map((file) => file.path)).toEqual([
      'Brand/arrows/left.SVG',
      'Brand/broken.svg',
      'Brand/huge.svg',
      'Brand/Logo Mark.svg',
    ]);
  });

  it('makes a pack of them in the store and counts the files left out', async () => {
    const { app, folder } = vault();
    const store = memoryIconPacks();
    const make = () => packFromFolder(app.vault, folder('Brand'), 'Brand', store, sanitize);
    expect(await make()).toEqual({ icons: 2, skipped: 2 });
    const pack = (await store.get('my-brand')) as IconifyJSON;
    expect(pack.info?.name).toBe('Brand');
    expect(Object.keys(pack.icons)).toEqual(['left', 'logo-mark']);
    // Made again, it is another pack: the first one may have been renamed or be in use.
    await make();
    expect(await store.list()).toEqual(['my-brand', 'my-brand-2']);
  });

  it('makes no pack when no file can be used', async () => {
    const { app, folder } = fakeVault({ 'Bad/a.svg': 'nothing' });
    const store = memoryIconPacks();
    expect(await packFromFolder(app.vault, folder('Bad'), 'Bad', store, sanitize)).toEqual({
      icons: 0,
      skipped: 1,
    });
    expect(await store.list()).toEqual([]);
  });
});

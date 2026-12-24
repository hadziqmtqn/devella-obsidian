import type { TFile, Vault } from 'obsidian';
import { describe, expect, it } from 'vitest';
import { saveBeside } from '../../src/file/save-beside';

/**
 * The parts of Obsidian's vault that a save uses. As in Obsidian, `createBinary` looks whether the
 * path is free, writes some time later, and only then does the vault know the file. `sameCase`: a
 * file system for which `Plan.png` and `plan.png` are two files.
 */
function fakeVault(paths: string[] = [], sameCase = false) {
  const disk = new Map(paths.map((path) => [path, 'old']));
  const key = (path: string) => (sameCase ? path : path.toLowerCase());
  const holds = (path: string) => [...disk.keys()].some((each) => key(each) === key(path));
  const inFolder = (folder: string) =>
    [...disk.keys()].filter((path) => path.slice(0, Math.max(0, path.lastIndexOf('/'))) === folder);
  const folder = (path: string) => ({
    path: path || '/',
    get children() {
      return inFolder(path).map((each) => ({ path: each }));
    },
  });
  const vault = {
    failing: false,
    getRoot: () => folder(''),
    async createBinary(path: string, data: ArrayBuffer) {
      if (holds(path)) throw new Error('File already exists.');
      await new Promise((resolve) => setTimeout(resolve));
      if (this.failing) throw new Error('disk full');
      disk.set(path, new TextDecoder().decode(data));
      return null;
    },
  };
  const note = (folderPath: string | null) =>
    ({ parent: folderPath === null ? null : folder(folderPath) }) as unknown as TFile;
  return { vault: vault as typeof vault & Vault, disk, note };
}

describe('saveBeside', () => {
  it("writes the file in the note's folder and returns its path", async () => {
    const { vault, disk, note } = fakeVault();
    const path = await saveBeside(vault, note('School'), 'plan-page-1.png', new Blob(['new']));
    expect(path).toBe('School/plan-page-1.png');
    expect(disk.get(path)).toBe('new');
  });

  it("writes at the vault's root for a note there, and for one deleted meanwhile", async () => {
    const { vault, note } = fakeVault();
    expect(await saveBeside(vault, note(''), 'a.png', new Blob())).toBe('a.png');
    expect(await saveBeside(vault, note(null), 'b.png', new Blob())).toBe('b.png');
  });

  it('numbers a name that is taken and keeps the older file', async () => {
    const { vault, disk, note } = fakeVault(['A/plan.pdf', 'A/plan 1.pdf', 'plan 2.pdf']);
    expect(await saveBeside(vault, note('A'), 'plan.pdf', new Blob(['new']))).toBe('A/plan 2.pdf');
    expect(disk.get('A/plan.pdf')).toBe('old');
    expect(disk.get('A/plan 1.pdf')).toBe('old');
  });

  it('numbers a name that differs only in upper and lower case', async () => {
    const { vault, note } = fakeVault(['A/Plan.png']);
    expect(await saveBeside(vault, note('A'), 'plan.png', new Blob())).toBe('A/plan 1.png');
  });

  it('keeps the dots of a name before its extension', async () => {
    const { vault, note } = fakeVault(['Trip 1.5.devella']);
    expect(await saveBeside(vault, note(''), 'Trip 1.5.devella', new Blob())).toBe(
      'Trip 1.5 1.devella',
    );
  });

  it.each([true, false])('gives saves at the same time names of their own (%s)', async (same) => {
    const { vault, disk, note } = fakeVault([], same);
    const save = (name: string, words: string) =>
      saveBeside(vault, note('A'), name, new Blob([words]));
    const paths = await Promise.all([
      save('plan.png', 'first'),
      save('plan.png', 'second'),
      save('Plan.png', 'third'),
    ]);
    expect(paths).toEqual(['A/plan.png', 'A/plan 1.png', 'A/Plan 2.png']);
    expect(paths.map((path) => disk.get(path))).toEqual(['first', 'second', 'third']);
  });

  it('rejects when the file can not be written, and leaves the name free', async () => {
    const { vault, note } = fakeVault();
    vault.failing = true;
    await expect(saveBeside(vault, note('A'), 'plan.png', new Blob())).rejects.toThrow('disk full');
    vault.failing = false;
    expect(await saveBeside(vault, note('A'), 'plan.png', new Blob())).toBe('A/plan.png');
  });
});

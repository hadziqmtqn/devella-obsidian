import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

// The plugin runs in a window; Node has none, so the tests use the global object as one.
vi.stubGlobal('window', globalThis);

import { type DataFile, SAVE_DELAY_MS, VaultPreferences } from '../src/preferences';

/** An in-memory plugin data file that records each write. */
function fakeFile(initial: unknown = null) {
  let stored: unknown = initial;
  const saves: Record<string, unknown>[] = [];
  const file: DataFile = {
    load: async () => structuredClone(stored),
    save: async (data) => {
      saves.push(structuredClone(data));
      stored = structuredClone(data);
    },
  };
  return {
    file,
    saves,
    set: (data: unknown) => {
      stored = data;
    },
  };
}

const STICKERS = 'devella-stickers-v1';

describe('VaultPreferences', () => {
  beforeEach(() => {
    vi.useFakeTimers();
  });
  afterEach(() => {
    vi.useRealTimers();
  });

  it('reads the preferences from the data file and keeps its other fields', async () => {
    const { file, saves } = fakeFile({ settings: { x: 1 }, preferences: { [STICKERS]: '[]' } });
    const prefs = new VaultPreferences(file);
    await prefs.load();
    expect(prefs.getItem(STICKERS)).toBe('[]');
    expect(prefs.getItem('devella-theme')).toBeNull();

    prefs.setItem('devella-theme', 'dark');
    await prefs.flush();
    expect(saves).toEqual([
      { settings: { x: 1 }, preferences: { [STICKERS]: '[]', 'devella-theme': 'dark' } },
    ]);
  });

  it('starts empty from a missing or damaged data file', async () => {
    for (const data of [null, 'text', [], { preferences: 'x' }, { preferences: { a: 1 } }]) {
      const prefs = new VaultPreferences(fakeFile(data).file);
      await prefs.load();
      expect(prefs.getItem('a')).toBeNull();
    }
  });

  it('answers a change at once and writes it out once, after the last change', async () => {
    const { file, saves } = fakeFile();
    const prefs = new VaultPreferences(file);
    await prefs.load();
    prefs.setItem(STICKERS, '[1]');
    prefs.setItem(STICKERS, '[2]');
    expect(prefs.getItem(STICKERS)).toBe('[2]');
    expect(saves).toHaveLength(0);

    await vi.advanceTimersByTimeAsync(SAVE_DELAY_MS);
    expect(saves).toEqual([{ preferences: { [STICKERS]: '[2]' } }]);
  });

  it('writes nothing when no value changed', async () => {
    const { file, saves } = fakeFile({ preferences: { a: '1' } });
    const prefs = new VaultPreferences(file);
    await prefs.load();
    prefs.setItem('a', '1');
    await prefs.flush();
    await vi.runAllTimersAsync();
    expect(saves).toHaveLength(0);
  });

  it('is shared: a sticker saved through one editor is on the shelf of another', async () => {
    const prefs = new VaultPreferences(fakeFile().file);
    await prefs.load();
    const tabA: { setItem(k: string, v: string): void } = prefs;
    const tabB: { getItem(k: string): string | null } = prefs;
    tabA.setItem(STICKERS, '[{"id":"s1","data":"x"}]');
    expect(tabB.getItem(STICKERS)).toBe('[{"id":"s1","data":"x"}]');
  });

  it('takes a copy synced from another device, keeping changes not written yet', async () => {
    const { file, set } = fakeFile({ preferences: { a: '1', b: '1' } });
    const prefs = new VaultPreferences(file);
    await prefs.load();
    prefs.setItem('b', 'local');
    set({ preferences: { a: 'synced', b: 'synced', c: 'synced' } });
    await prefs.reload();
    expect(prefs.getItem('a')).toBe('synced');
    expect(prefs.getItem('b')).toBe('local');
    expect(prefs.getItem('c')).toBe('synced');
  });

  it('keeps the changes of a failed write for the next one', async () => {
    let fail = true;
    const saves: unknown[] = [];
    const prefs = new VaultPreferences({
      load: async () => null,
      save: async (data) => {
        if (fail) throw new Error('disk full');
        saves.push(data);
      },
    });
    await prefs.load();
    prefs.setItem('a', '1');
    await prefs.flush();
    fail = false;
    await prefs.flush();
    expect(saves).toEqual([{ preferences: { a: '1' } }]);
  });
});

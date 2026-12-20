import { describe, expect, it, vi } from 'vitest';

// The plugin runs in a window; Node has none, so the tests use the global object as one.
vi.stubGlobal('window', globalThis);

import { PluginData } from '../../src/data-file';
import { VaultPreferences } from '../../src/preferences';
import { DEFAULT_SETTINGS } from '../../src/settings/settings';
import { SettingsStore } from '../../src/settings/store';

function fakeIo(initial: unknown = null) {
  let stored = structuredClone(initial);
  const saves: Record<string, unknown>[] = [];
  return {
    io: {
      load: async () => structuredClone(stored),
      save: async (data: Record<string, unknown>) => {
        saves.push(structuredClone(data));
        stored = structuredClone(data);
      },
    },
    saves,
    set: (data: unknown) => {
      stored = data;
    },
  };
}

describe('SettingsStore', () => {
  it('reads the settings field and saves changes to it', async () => {
    const { io, saves } = fakeIo({ settings: { font: 'Caveat' } });
    const data = new PluginData(io);
    await data.load();
    const store = new SettingsStore(data);
    expect(store.value).toEqual({ ...DEFAULT_SETTINGS, font: 'Caveat' });

    const seen = vi.fn();
    store.onChange(seen);
    await store.update({ firstPage: 'grid' });
    expect(seen).toHaveBeenCalledWith(expect.objectContaining({ firstPage: 'grid' }));
    expect(saves.at(-1)?.settings).toEqual({
      ...DEFAULT_SETTINGS,
      font: 'Caveat',
      firstPage: 'grid',
    });
  });

  it('takes settings synced from another device', async () => {
    const { io, set } = fakeIo({});
    const data = new PluginData(io);
    await data.load();
    const store = new SettingsStore(data);
    set({ settings: { theme: 'devella' } });
    await data.load();
    store.reload();
    expect(store.value.theme).toBe('devella');
  });
});

describe('one data file for settings and preferences', () => {
  it("never writes back an old copy of the other part's field", async () => {
    vi.useFakeTimers();
    const { io, saves } = fakeIo({ preferences: { a: '1' } });
    const data = new PluginData(io);
    await data.load();
    const preferences = new VaultPreferences({
      load: async () => data.snapshot(),
      save: (d) => data.set('preferences', d.preferences),
    });
    await preferences.load();
    const settings = new SettingsStore(data);

    await settings.update({ font: 'Kalam' });
    preferences.setItem('b', '2');
    await preferences.flush();
    vi.useRealTimers();

    expect(saves.at(-1)).toEqual({
      preferences: { a: '1', b: '2' },
      settings: { ...DEFAULT_SETTINGS, font: 'Kalam' },
    });
  });

  it('writes one at a time, in order', async () => {
    const order: string[] = [];
    let release: () => void = () => {};
    const data = new PluginData({
      load: async () => ({}),
      save: async (d) => {
        order.push(JSON.stringify(d));
        if (order.length === 1) await new Promise<void>((r) => (release = r));
      },
    });
    await data.load();
    const first = data.set('x', 1);
    const second = data.set('x', 2);
    await Promise.resolve();
    expect(order).toHaveLength(1);
    release();
    await Promise.all([first, second]);
    expect(order).toEqual(['{"x":1}', '{"x":2}']);
  });
});

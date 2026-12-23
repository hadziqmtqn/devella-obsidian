import type { IconifyJSON } from '@devella/core';
import { describe, expect, it } from 'vitest';
import { VaultIconPacks } from '../../src/icons/pack-store';
import { fakeVault } from './fake-vault';

const pack = (prefix: string, name = prefix): IconifyJSON => ({
  prefix,
  info: { name },
  icons: { star: { body: '<path d="M0 0h1"/>', width: 24, height: 24 } },
});

function setup(files: Record<string, string> = {}) {
  const vault = fakeVault(files);
  const store = new VaultIconPacks(vault.app, 'Icons');
  const told: string[] = [];
  const moved: string[] = [];
  store.onChange((prefix) => told.push(prefix));
  store.watch(vault.owner, (folder) => moved.push(folder));
  vault.layoutReady();
  return { vault, store, told, moved };
}

describe('VaultIconPacks', () => {
  it('keeps each pack as a JSON file in the folder, made when missing', async () => {
    const { vault, store, told } = setup();
    expect(await store.list()).toEqual([]);
    await store.put(pack('my-kit'));
    expect([...vault.files.keys()]).toEqual(['Icons/my-kit.json']);
    expect(await store.list()).toEqual(['my-kit']);
    expect(await store.get('my-kit')).toEqual(pack('my-kit'));

    await store.put(pack('my-kit', 'Renamed'));
    expect(vault.files.size).toBe(1);
    expect(await store.get('my-kit')).toEqual(pack('my-kit', 'Renamed'));
    expect(told).toEqual(['my-kit', 'my-kit']);
  });

  it('moves a removed pack to the trash', async () => {
    const { vault, store, told } = setup({ 'Icons/my-kit.json': JSON.stringify(pack('my-kit')) });
    await store.delete('my-kit');
    await store.delete('my-other');
    expect(vault.trashed).toEqual(['Icons/my-kit.json']);
    expect(await store.get('my-kit')).toBeUndefined();
    expect(told).toEqual(['my-kit']);
  });

  it('lists only JSON files right in the folder, once the vault is loaded', async () => {
    const vault = fakeVault({
      'Icons/my-kit.json': '{}',
      'Icons/readme.md': '',
      'Icons/old/my-old.json': '{}',
      'Other/my-other.json': '{}',
    });
    const store = new VaultIconPacks(vault.app, 'Icons');
    let listed: string[] | null = null;
    const listing = store.list().then((prefixes) => {
      listed = prefixes;
    });
    await Promise.resolve();
    expect(listed).toBeNull();
    vault.layoutReady();
    await listing;
    expect(listed).toEqual(['my-kit']);
  });

  it('tells about files that sync brings, renames or takes away, and no others', async () => {
    const { vault, told } = setup({ 'Icons/my-kit.json': '{}', 'Notes/a.json': '{}' });
    await vault.app.vault.create('Icons/my-new.json', '{}');
    await vault.app.vault.create('Notes/b.json', '{}');
    expect(told).toEqual(['my-new']);
    vault.rename('Icons/my-kit.json', 'Icons/my-kit-2.json');
    expect(told.slice(1)).toEqual(['my-kit', 'my-kit-2']);
    vault.rename('Icons/my-new.json', 'Notes/my-new.json');
    expect(told.slice(3)).toEqual(['my-new']);
  });

  it('follows its folder when that is moved', async () => {
    const { vault, store, moved } = setup({
      'Icons/my-kit.json': JSON.stringify(pack('my-kit')),
    });
    vault.rename('Icons', 'Assets/Icons');
    expect(moved).toEqual(['Assets/Icons']);
    expect(store.folder).toBe('Assets/Icons');
    expect(await store.get('my-kit')).toEqual(pack('my-kit'));
  });

  it('tells about the packs of the old and the new folder when the setting changes', async () => {
    const { store, told } = setup({ 'Icons/my-a.json': '{}', 'Other/my-b.json': '{}' });
    store.setFolder('Icons');
    expect(told).toEqual([]);
    store.setFolder('Other');
    expect(told).toEqual(['my-a', 'my-b']);
    expect(await store.list()).toEqual(['my-b']);
    expect(await store.get('my-a')).toBeUndefined();
  });
});

import type { App } from 'obsidian';
import { describe, expect, it } from 'vitest';
import { vaultAssetStore } from '../../src/assets/vault-store';

interface FakeFile {
  path: string;
  name: string;
  extension: string;
  data: ArrayBuffer;
}

/** The parts of Obsidian's App the store uses, over an in-memory vault. */
function fakeApp(attachmentFolder: (notePath: string) => string) {
  const files = new Map<string, FakeFile>();
  const app = {
    vault: {
      getFiles: () => [...files.values()],
      getFileByPath: (path: string) => files.get(path) ?? null,
      readBinary: async (file: FakeFile) => file.data,
      createBinary: async (path: string, data: ArrayBuffer) => {
        const name = path.slice(path.lastIndexOf('/') + 1);
        const file = { path, name, extension: name.slice(name.lastIndexOf('.') + 1), data };
        files.set(path, file);
        return file;
      },
    },
    fileManager: {
      getAvailablePathForAttachment: async (name: string, notePath: string) =>
        `${attachmentFolder(notePath)}/${name}`,
    },
  };
  return { app: app as unknown as App, files };
}

const meta = (hash: string) => ({ hash, mime: 'image/webp', width: 10, height: 10 });
const ID = '0123456789abcdef'.padEnd(64, '0');

describe('vaultAssetStore', () => {
  it("writes a picture to the note's attachment folder and reads it back", async () => {
    const { app } = fakeApp((note) => `${note.slice(0, note.lastIndexOf('/'))}/attachments`);
    const store = vaultAssetStore(app, () => 'School/Plan.devella.md');
    expect(store.kind).toBe('vault');
    const ref = await store.put(new Blob(['abc'], { type: 'image/webp' }), meta(ID));
    expect(ref).toBe('School/attachments/devella-0123456789abcdef.webp');
    const blob = await store.get(ref);
    expect(blob?.type).toBe('image/webp');
    expect(await blob?.text()).toBe('abc');
  });

  it('keeps one file for the same picture', async () => {
    const { app, files } = fakeApp(() => 'att');
    const store = vaultAssetStore(app, () => 'A.devella.md');
    const first = await store.put(new Blob(['abc']), meta(ID));
    const second = await store.put(new Blob(['abc']), meta(ID));
    expect(second).toBe(first);
    expect(files.size).toBe(1);
  });

  it('finds a picture by name when its file was moved', async () => {
    const { app, files } = fakeApp(() => 'att');
    const store = vaultAssetStore(app, () => 'A.devella.md');
    const ref = await store.put(new Blob(['abc']), meta(ID));
    const file = files.get(ref);
    if (!file) throw new Error('not stored');
    files.delete(ref);
    files.set('Moved/devella-0123456789abcdef.webp', { ...file, path: 'Moved/x' });
    expect(await (await store.get(ref))?.text()).toBe('abc');
  });

  it('answers null for a picture the vault does not have', async () => {
    const { app } = fakeApp(() => 'att');
    expect(await vaultAssetStore(app, () => 'A.devella.md').get('att/none.webp')).toBeNull();
  });
});

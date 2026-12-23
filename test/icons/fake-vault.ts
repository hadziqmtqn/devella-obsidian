// The parts of Obsidian's App the icon modules use, over an in-memory vault that tells about
// changes as Obsidian does.

import type { App, Component, TFolder } from 'obsidian';

interface Entry {
  path: string;
  name: string;
}
export interface FakeFile extends Entry {
  extension: string;
  stat: { size: number };
  text: string;
}
export interface FakeFolder extends Entry {
  children: (FakeFile | FakeFolder)[];
}

const nameOf = (path: string) => path.slice(path.lastIndexOf('/') + 1);

export function fakeVault(initial: Record<string, string> = {}) {
  const files = new Map<string, FakeFile>();
  const folders = new Set<string>();
  const listeners = new Map<string, Set<(file: Entry, oldPath?: string) => void>>();
  const trashed: string[] = [];
  let ready: (() => void)[] | null = [];

  const emit = (event: string, file: Entry, oldPath?: string) => {
    for (const listener of listeners.get(event) ?? []) listener(file, oldPath);
  };
  const add = (path: string, text: string) => {
    const name = nameOf(path);
    const extension = name.slice(name.lastIndexOf('.') + 1);
    const file = { path, name, extension, stat: { size: text.length }, text };
    files.set(path, file);
    for (let at = path.lastIndexOf('/'); at > 0; at = path.lastIndexOf('/', at - 1)) {
      folders.add(path.slice(0, at));
    }
    return file;
  };
  for (const [path, text] of Object.entries(initial)) add(path, text);

  const inside = (parent: string, path: string) =>
    path.startsWith(`${parent}/`) && !path.slice(parent.length + 1).includes('/');
  const folder = (path: string): FakeFolder | null =>
    folders.has(path)
      ? {
          path,
          name: nameOf(path),
          children: [
            ...[...folders].filter((f) => inside(path, f)).map((f) => folder(f) as FakeFolder),
            ...[...files.values()].filter((f) => inside(path, f.path)),
          ],
        }
      : null;

  const vault = {
    getFileByPath: (path: string) => files.get(path) ?? null,
    getFolderByPath: folder,
    read: async (file: FakeFile) => file.text,
    cachedRead: async (file: FakeFile) => file.text,
    createFolder: async (path: string) => {
      folders.add(path);
    },
    create: async (path: string, text: string) => {
      if (!folders.has(path.slice(0, path.lastIndexOf('/')))) throw new Error('ENOENT');
      const file = add(path, text);
      emit('create', file);
      return file;
    },
    modify: async (file: FakeFile, text: string) => {
      file.text = text;
      emit('modify', file);
    },
    on: (event: string, listener: (file: Entry, oldPath?: string) => void) => {
      const set = listeners.get(event) ?? new Set();
      listeners.set(event, set.add(listener));
      return { event, listener };
    },
  };
  const app = {
    vault,
    fileManager: {
      trashFile: async (file: FakeFile) => {
        files.delete(file.path);
        trashed.push(file.path);
        emit('delete', file);
      },
    },
    workspace: {
      onLayoutReady: (run: () => void) => {
        if (ready) ready.push(run);
        else run();
      },
    },
  };

  return {
    app: app as unknown as App,
    owner: { registerEvent: () => {} } as unknown as Component,
    files,
    trashed,
    folder: (path: string) => folder(path) as unknown as TFolder,
    layoutReady() {
      const waiting = ready ?? [];
      ready = null;
      for (const run of waiting) run();
    },
    /** Moves a file or folder in Obsidian: it tells the folder first, then what is in it. */
    rename(from: string, to: string) {
      const moved: [Entry, string][] = [];
      if (folders.delete(from)) {
        folders.add(to);
        moved.push([folder(to) as FakeFolder, from]);
      }
      for (const file of [...files.values()]) {
        if (file.path !== from && !file.path.startsWith(`${from}/`)) continue;
        const old = file.path;
        files.delete(old);
        file.path = to + old.slice(from.length);
        file.name = nameOf(file.path);
        files.set(file.path, file);
        moved.push([file, old]);
      }
      for (const [file, old] of moved) emit('rename', file, old);
    },
  };
}

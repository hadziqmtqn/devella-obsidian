// Keeps the icon packs the user makes as files in the vault, so they are synced, backed up and
// moved with it: one IconifyJSON file per pack, `<prefix>.json`, in the folder the settings choose.
// (Not in the plugin's own folder: Obsidian Sync takes only the plugin's code and `data.json` from
// there, and uninstalling the plugin deletes it.)
//
// Open notebooks follow the folder: a pack made in another tab or from a folder's menu, or brought
// by sync, shows up in their Library, and one that is deleted goes.

import type { IconifyJSON, IconPackStore } from '@devella/core';
import type { App, Component, TAbstractFile } from 'obsidian';

const EXTENSION = '.json';

export class VaultIconPacks implements IconPackStore {
  readonly #app: App;
  /** The vault folder the packs are in now. */
  #folder: string;
  readonly #listeners = new Set<(prefix: string) => void>();

  constructor(app: App, folder: string) {
    this.#app = app;
    this.#folder = folder;
  }

  get folder(): string {
    return this.#folder;
  }

  async list(): Promise<string[]> {
    // A notebook restored with the workspace opens before the vault's files are all known.
    await new Promise<void>((ready) => this.#app.workspace.onLayoutReady(ready));
    return this.#prefixes();
  }

  async get(prefix: string): Promise<unknown> {
    const file = this.#app.vault.getFileByPath(this.#path(prefix));
    return file ? JSON.parse(await this.#app.vault.read(file)) : undefined;
  }

  async put(pack: IconifyJSON): Promise<void> {
    const { vault } = this.#app;
    const path = this.#path(pack.prefix);
    const text = JSON.stringify(pack);
    const file = vault.getFileByPath(path);
    if (file) {
      await vault.modify(file, text);
      return;
    }
    if (!vault.getFolderByPath(this.#folder)) await vault.createFolder(this.#folder);
    await vault.create(path, text);
  }

  /** Moves the pack's file to the trash, as Obsidian's "Deleted files" setting says. */
  async delete(prefix: string): Promise<void> {
    const file = this.#app.vault.getFileByPath(this.#path(prefix));
    if (file) await this.#app.fileManager.trashFile(file);
  }

  onChange(listener: (prefix: string) => void): () => void {
    this.#listeners.add(listener);
    return () => this.#listeners.delete(listener);
  }

  /** Takes the packs from `folder` from now on. The files in the old folder stay there. */
  setFolder(folder: string): void {
    if (folder === this.#folder) return;
    const before = this.#prefixes();
    this.#folder = folder;
    for (const prefix of new Set([...before, ...this.#prefixes()])) this.#tell(prefix);
  }

  /**
   * Follows the vault for as long as `owner` lives. `moved` is told when the folder itself was
   * moved or renamed in Obsidian, so its packs are still found.
   */
  watch(owner: Component, moved: (folder: string) => void): void {
    const { vault, workspace } = this.#app;
    const tell = (path: string) => {
      const prefix = this.#prefixOf(path);
      if (prefix !== null) this.#tell(prefix);
    };
    const changed = (file: TAbstractFile) => tell(file.path);
    // Once the vault is loaded: until then every file in it is told as created.
    workspace.onLayoutReady(() => {
      owner.registerEvent(vault.on('create', changed));
      owner.registerEvent(vault.on('modify', changed));
      owner.registerEvent(vault.on('delete', changed));
      owner.registerEvent(
        vault.on('rename', (file, oldPath) => {
          if (oldPath === this.#folder) {
            this.#folder = file.path;
            moved(file.path);
            return;
          }
          tell(oldPath);
          tell(file.path);
        }),
      );
    });
  }

  #path(prefix: string): string {
    return `${this.#folder}/${prefix}${EXTENSION}`;
  }

  /** The pack kept at vault path `path`, or null when it is not a file right in the folder. */
  #prefixOf(path: string): string | null {
    if (!path.startsWith(`${this.#folder}/`) || !path.endsWith(EXTENSION)) return null;
    const prefix = path.slice(this.#folder.length + 1, -EXTENSION.length);
    return prefix && !prefix.includes('/') ? prefix : null;
  }

  #prefixes(): string[] {
    const children = this.#app.vault.getFolderByPath(this.#folder)?.children ?? [];
    return children.flatMap((child) => this.#prefixOf(child.path) ?? []);
  }

  #tell(prefix: string): void {
    for (const listener of [...this.#listeners]) listener(prefix);
  }
}

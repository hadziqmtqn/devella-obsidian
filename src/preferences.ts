// What the editor's built-in UI remembers (saved stickers, recent colours, the settings panel's
// state), kept in the plugin's data file in the vault instead of Obsidian's localStorage, so it is
// in the user's backups and syncs to their other devices.
//
// The editor reads and writes synchronously, so the values live in memory and are written out in
// the background, a short while after the last change. Every Devella tab gets the same object,
// so a sticker saved in one tab is on the shelf of the others.

import type { PreferenceStorage } from '@devella/core';

/** How long after the last change the data file is written. */
export const SAVE_DELAY_MS = 500;

/** The plugin's data file: Obsidian's `loadData` and `saveData`. */
export interface DataFile {
  load(): Promise<unknown>;
  save(data: Record<string, unknown>): Promise<void>;
}

export class VaultPreferences implements PreferenceStorage {
  readonly #file: DataFile;
  /** The data file as last read; only its `preferences` field is ours. */
  #data: Record<string, unknown> = {};
  #values = new Map<string, string>();
  /** Keys changed here and not written out yet; they win over a copy that comes from sync. */
  readonly #dirty = new Set<string>();
  #timer: ReturnType<typeof setTimeout> | null = null;
  #writing: Promise<void> = Promise.resolve();

  constructor(file: DataFile) {
    this.#file = file;
  }

  /** Reads the data file. Call it before the first editor opens. */
  async load(): Promise<void> {
    this.#take(await this.#file.load());
  }

  /** Takes the data file again after it changed outside (sync); changes made here stay. */
  async reload(): Promise<void> {
    const kept = new Map([...this.#dirty].map((key) => [key, this.#values.get(key) ?? '']));
    this.#take(await this.#file.load());
    for (const [key, value] of kept) this.#values.set(key, value);
  }

  getItem(key: string): string | null {
    return this.#values.get(key) ?? null;
  }

  setItem(key: string, value: string): void {
    if (this.#values.get(key) === value) return;
    this.#values.set(key, value);
    this.#dirty.add(key);
    if (this.#timer !== null) clearTimeout(this.#timer);
    this.#timer = setTimeout(() => void this.flush(), SAVE_DELAY_MS);
  }

  /** Writes waiting changes now (on unload). Resolves when the file is written. */
  flush(): Promise<void> {
    if (this.#timer !== null) clearTimeout(this.#timer);
    this.#timer = null;
    if (this.#dirty.size > 0) {
      const keys = [...this.#dirty];
      this.#dirty.clear();
      const data = { ...this.#data, preferences: Object.fromEntries(this.#values) };
      this.#data = data;
      // One write at a time, in order, so an older copy never lands after a newer one. A failed
      // write leaves its keys waiting for the next change or the unload.
      this.#writing = this.#writing
        .then(() => this.#file.save(data))
        .catch(() => {
          for (const key of keys) this.#dirty.add(key);
        });
    }
    return this.#writing;
  }

  #take(data: unknown): void {
    this.#data = isRecord(data) ? data : {};
    const stored = this.#data.preferences;
    this.#values = new Map(
      isRecord(stored)
        ? Object.entries(stored).filter(
            (entry): entry is [string, string] => typeof entry[1] === 'string',
          )
        : [],
    );
  }
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

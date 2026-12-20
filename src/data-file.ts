// The plugin's data file (`data.json` in its folder): one object with a field per part, such as
// `preferences` (preferences.ts) and `settings` (settings/). Every part writes through here, so
// one part's write never puts back an old copy of another's. Writes go one at a time, in order.

/** Obsidian's `loadData` and `saveData`. */
export interface DataIo {
  load(): Promise<unknown>;
  save(data: Record<string, unknown>): Promise<void>;
}

export class PluginData {
  readonly #io: DataIo;
  #data: Record<string, unknown> = {};
  #writing: Promise<void> = Promise.resolve();

  constructor(io: DataIo) {
    this.#io = io;
  }

  /** Reads the file (at load, and again when sync changed it). */
  async load(): Promise<void> {
    const data = await this.#io.load();
    this.#data = isRecord(data) ? data : {};
  }

  /** Field `key` as last read or written. */
  get(key: string): unknown {
    return this.#data[key];
  }

  /** The whole file as it is now. */
  snapshot(): Record<string, unknown> {
    return { ...this.#data };
  }

  /** Sets field `key` and writes the file. Rejects when the write fails. */
  set(key: string, value: unknown): Promise<void> {
    this.#data = { ...this.#data, [key]: value };
    const data = this.#data;
    const write = this.#writing.then(() => this.#io.save(data));
    this.#writing = write.catch(() => {});
    return write;
  }
}

export function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

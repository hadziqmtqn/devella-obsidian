// The settings as the plugin uses them: read from the data file's `settings` field, written back
// through PluginData, and told to whoever follows a change (open tabs follow the theme).

import type { PluginData } from '../data-file';
import { readSettings, type Settings } from './settings';

const KEY = 'settings';

export class SettingsStore {
  readonly #data: PluginData;
  #value: Settings;
  readonly #listeners = new Set<(settings: Settings) => void>();

  constructor(data: PluginData) {
    this.#data = data;
    this.#value = readSettings(data.get(KEY));
  }

  get value(): Readonly<Settings> {
    return this.#value;
  }

  /** Changes some settings and saves them. */
  update(patch: Partial<Settings>): Promise<void> {
    this.#value = readSettings({ ...this.#value, ...patch });
    this.#emit();
    return this.#data.set(KEY, { ...this.#value });
  }

  /** Takes the settings again after the data file was read again (sync). */
  reload(): void {
    this.#value = readSettings(this.#data.get(KEY));
    this.#emit();
  }

  /** Calls `listener` after every change; returns the function that stops it. */
  onChange(listener: (settings: Settings) => void): () => void {
    this.#listeners.add(listener);
    return () => this.#listeners.delete(listener);
  }

  #emit(): void {
    for (const listener of this.#listeners) listener(this.#value);
  }
}

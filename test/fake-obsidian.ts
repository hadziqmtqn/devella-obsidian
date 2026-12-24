// Stands in for the `obsidian` module, which has types only: the app's files and events, and a
// TextFileView that loads and saves in the same order as Obsidian 1.16.2's, so the Devella view can
// be tested on its own.

import type { TFile } from 'obsidian';

type Listener = (...args: never[]) => void;

function events() {
  const listeners = new Map<string, Listener[]>();
  return {
    on(name: string, listener: Listener) {
      listeners.set(name, [...(listeners.get(name) ?? []), listener]);
    },
    trigger(name: string, ...args: unknown[]) {
      for (const listener of listeners.get(name) ?? []) listener(...(args as never[]));
    },
  };
}

/** An app with these files (path to text). */
export function fakeApp(texts: Record<string, string>) {
  const files = new Map(
    Object.keys(texts).map((path) => [path, { path, name: path } as unknown as TFile]),
  );
  const vault = {
    ...events(),
    read: async (file: TFile) => texts[file.path] ?? '',
    modify: async (file: TFile, text: string) => {
      texts[file.path] = text;
      vault.trigger('modify', file);
    },
  };
  return {
    scope: {},
    vault,
    workspace: events(),
    texts,
    file: (path: string) => files.get(path) as TFile,
  };
}

/** The messages shown so far. */
export const notices: string[] = [];

export class Notice {
  constructor(message: string) {
    notices.push(message);
  }
}

export const Platform = { isMobile: false, isPhone: false, isMacOS: false };

export class Scope {
  register(): void {}
}

/** An element with Obsidian's helpers that shows nothing. */
const element = (): object => ({
  doc: { defaultView: {} },
  addClass() {},
  addEventListener() {},
  createDiv: element,
  createEl: element,
  empty() {},
  hide() {},
  show() {},
});

export abstract class TextFileView {
  readonly app: ReturnType<typeof fakeApp>;
  readonly contentEl = element();
  readonly isPlaintext: boolean = true;
  file: TFile | null = null;
  data: string | null = null;
  scope: unknown = null;
  /** The text the file holds, as far as Obsidian knows. */
  #held: string | null = null;
  #saving: Promise<void> | null = null;
  #dirty = false;

  constructor(leaf: { app: ReturnType<typeof fakeApp> }) {
    this.app = leaf.app;
    this.app.vault.on('modify', (file: TFile) => void this.#changed(file));
  }

  abstract getViewData(): string;
  abstract setViewData(data: string, clear: boolean): void;
  abstract clear(): void;

  register(): void {}
  registerEvent(): void {}

  /** Obsidian saves 2 s later; a test calls `save` itself. */
  requestSave(): void {
    this.#dirty = true;
  }

  async loadFile(file: TFile | null): Promise<void> {
    if (this.file) await this.onUnloadFile(this.file);
    this.file = file;
    if (!file) return;
    const text = await this.app.vault.read(file);
    this.#held = text;
    this.data = text;
    this.setViewData(text, true);
  }

  async onUnloadFile(_file: TFile): Promise<void> {
    await this.save(true);
    this.#dirty = false;
  }

  async onClose(): Promise<void> {
    await this.loadFile(null);
  }

  /** `clear`: the file closes. The view is emptied only when there was something to write. */
  async save(clear = false): Promise<void> {
    this.#dirty = false;
    await this.#saving?.catch(() => {});
    if (!this.file) return;
    const text = this.getViewData();
    const before = this.#held;
    if (before === null || text === before) return;
    this.data = text;
    this.#held = text;
    this.#saving = this.app.vault.modify(this.file, text);
    try {
      await this.#saving;
    } catch (error) {
      this.#held = before;
      throw error;
    } finally {
      this.#saving = null;
    }
    if (!clear) return;
    this.data = null;
    this.#held = null;
    this.clear();
  }

  // The file changed. Under unsaved work Obsidian asks the view for its text and merges plain text.
  async #changed(file: TFile): Promise<void> {
    if (this.#saving || file !== this.file) return;
    const text = await this.app.vault.read(file);
    if (text === this.#held) return;
    const held = this.#held;
    this.#held = text;
    if (this.#dirty) {
      const mine = this.getViewData();
      if (mine === text) return;
      if (mine !== held && this.isPlaintext) new Notice('Merging changes automatically');
    }
    this.data = text;
    this.setViewData(text, false);
  }
}

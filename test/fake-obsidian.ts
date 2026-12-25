// Stands in for the `obsidian` module, which has types only: the app's files and events, a
// TextFileView that loads and saves in the same order as Obsidian 1.16.2's, and a tab that picks
// and changes views as that one does, so the Devella view can be tested on its own.

import type { TFile, ViewState } from 'obsidian';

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

/** An app with these files (path to text), all at the vault's root. */
export function fakeApp(texts: Record<string, string>) {
  const files = new Map<string, TFile>();
  const root = {
    path: '/',
    get children() {
      return [...files.values()];
    },
  };
  const add = (path: string) => {
    const extension = path.split('.').at(-1);
    const file = { path, name: path, extension, parent: root } as unknown as TFile;
    files.set(path, file);
    return file;
  };
  for (const path of Object.keys(texts)) add(path);
  const vault = {
    ...events(),
    getFileByPath: (path: string) => files.get(path) ?? null,
    read: async (file: TFile) => texts[file.path] ?? '',
    modify: async (file: TFile, text: string) => {
      texts[file.path] = text;
      vault.trigger('modify', file);
    },
    getRoot: () => root,
    createBinary: async (path: string, data: ArrayBuffer): Promise<TFile> => {
      texts[path] = new TextDecoder().decode(data);
      return add(path);
    },
  };
  return {
    scope: {},
    vault,
    metadataCache: {
      getFileCache: ({ path }: TFile) => ({
        frontmatter: texts[path]?.startsWith('---') ? { 'devella-plugin': 'parsed' } : undefined,
      }),
    },
    workspace: events(),
    texts,
    file: (path: string) => files.get(path) as TFile,
    /** As in Obsidian, a renamed file is the same object under another name. */
    rename(path: string, next: string) {
      const file = files.get(path) as TFile;
      files.delete(path);
      files.set(next, Object.assign(file, { path: next, name: next }));
      texts[next] = texts[path] ?? '';
      delete texts[path];
    },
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

/** Whether the user can see the view: not when its tab is closed or behind another one. */
export const screen = { on: true };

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
  isShown: () => screen.on,
});

export abstract class TextFileView {
  readonly app: ReturnType<typeof fakeApp>;
  readonly contentEl = element();
  readonly isPlaintext: boolean = true;
  file: TFile | null = null;
  data: string | null = null;
  scope: unknown = null;
  /** Whether the view is still in the page. */
  onPage = true;
  /** The text the file holds, as far as Obsidian knows. */
  #held: string | null = null;
  #saving: Promise<void> | null = null;
  #dirty = false;

  constructor(leaf: { app: ReturnType<typeof fakeApp> }) {
    this.app = leaf.app;
    this.app.vault.on('modify', (file: TFile) => void this.#changed(file));
  }

  abstract getViewType(): string;
  abstract getViewData(): string;
  abstract setViewData(data: string, clear: boolean): void;
  abstract clear(): void;

  canAcceptExtension(_extension: string): boolean {
    return false;
  }

  async onOpen(): Promise<void> {}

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

  /** The tab closes or shows another view: this one leaves the page first, and saves after that. */
  async close(): Promise<void> {
    this.onPage = false;
    await this.onClose();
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

export class MarkdownView extends TextFileView {
  getViewType(): string {
    return 'markdown';
  }

  override canAcceptExtension(extension: string): boolean {
    return extension === 'md';
  }

  getViewData(): string {
    return this.data ?? '';
  }

  setViewData(): void {}
  clear(): void {}
}

/** A tab. `views` makes a view of each type a plugin has registered. */
export class WorkspaceLeaf {
  readonly app: ReturnType<typeof fakeApp>;
  readonly #views: Record<string, (leaf: WorkspaceLeaf) => TextFileView>;
  view: TextFileView | null = null;

  constructor(
    app: ReturnType<typeof fakeApp>,
    views: Record<string, (leaf: WorkspaceLeaf) => TextFileView>,
  ) {
    this.app = app;
    this.#views = views;
  }

  /** The tab keeps its view for a file that view accepts. Otherwise the extension decides. */
  async openFile(file: TFile): Promise<void> {
    const kept = this.view?.canAcceptExtension(file.extension) ? this.view.getViewType() : null;
    await this.setViewState({ type: kept ?? 'markdown', state: { file: file.path } });
  }

  async setViewState({ type, state }: ViewState): Promise<void> {
    if (this.view?.getViewType() !== type) {
      const next = this.#views[type]?.(this) ?? new MarkdownView(this);
      await this.view?.close();
      this.view = next;
      await next.onOpen();
    }
    await this.view?.loadFile(this.app.vault.getFileByPath(String(state?.file)));
  }
}

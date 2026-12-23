// The Devella view: a `.devella.md` file shown as a canvas in a workspace tab.
//
// Obsidian's TextFileView reads the file into `setViewData` and writes `getViewData` back on
// `requestSave` (debounced) and when the file closes. The view keeps the document the file holds
// (`#saved`, a frozen document, so a change is a new object) and its text in a FileSync, which
// decides what to do when the file changes from outside.

import {
  ARCHIVE_EXTENSION,
  type Document,
  type Frozen,
  type ImageProcessor,
  type PreferenceStorage,
} from '@devella/core';
import { Notice, Platform, Scope, TextFileView, type TFile, type WorkspaceLeaf } from 'obsidian';
import { vaultImageOptions } from './assets/images';
import { keepClearOfBars } from './bars';
import { type MountedCanvas, mountCanvas } from './canvas';
import { DevellaFileError, parseDevellaMarkdown, writeDevellaMarkdown } from './file/format';
import { newFilePath, notebookName } from './file/new-path';
import { FileSync } from './file/sync';
import { t } from './i18n';
import type { LibraryIcons } from './icons';
import { canvasClaimsKey, hasFocusWithin } from './keys';
import { keepTouches } from './mobile/touches';
import { followSettings, mountTheme } from './settings/canvas';
import type { SettingsStore } from './settings/store';
import { VIEW_TYPE } from './view-type';

export interface ViewContext {
  /** Shows the file of `leaf` as Markdown (from the panel of a file that can't be read). */
  showMarkdown(leaf: WorkspaceLeaf, file: TFile): Promise<void>;
  /** The image worker every Devella tab shares (one per plugin, started on first use). */
  imageProcessor: ImageProcessor;
  /** The Library's icons: Obsidian's Lucide, the packs in the vault, the online search. */
  icons: LibraryIcons;
  /** Where the editor UI keeps saved stickers and preferences: the vault, shared by every tab. */
  preferences: PreferenceStorage;
  /** The plugin's settings (theme, font of new text). */
  settings: SettingsStore;
}

export class DevellaView extends TextFileView {
  readonly #context: ViewContext;
  readonly #sync = new FileSync();
  #canvas: MountedCanvas | null = null;
  #canvasEl: HTMLElement | null = null;
  #errorEl: HTMLElement | null = null;
  /** The document the file holds, or null when no file is loaded or it can't be read. */
  #saved: Frozen<Document> | null = null;
  /** Text from outside that waits for the user to stop typing or dragging. */
  #waiting: string | null = null;

  constructor(leaf: WorkspaceLeaf, context: ViewContext) {
    super(leaf);
    this.#context = context;
    // While the canvas has focus its keys go to it and run no Obsidian hotkey: returning true
    // stops Obsidian looking further without cancelling the key, so the editor still gets it.
    this.scope = new Scope(this.app.scope);
    this.scope.register(null, null, (evt) => (this.#ownsKey(evt) ? true : undefined));
  }

  getViewType(): string {
    return VIEW_TYPE;
  }

  getDisplayText(): string {
    return this.file ? notebookName(this.file.name) : t('view.title');
  }

  getIcon(): string {
    return 'pen-tool';
  }

  canAcceptExtension(extension: string): boolean {
    return extension === 'md';
  }

  async onOpen(): Promise<void> {
    this.contentEl.empty();
    this.contentEl.addClass('devella-view');
    this.#canvasEl = this.contentEl.createDiv({ cls: 'devella-canvas' });
    this.#errorEl = this.contentEl.createDiv({ cls: 'devella-error' });
    this.#errorEl.hide();

    const doc = this.contentEl.doc;
    const images = vaultImageOptions(
      this.app,
      () => this.file?.path ?? '',
      doc.defaultView ?? window,
      this.#context.imageProcessor,
    );
    const canvas = mountCanvas(this.#canvasEl, {
      theme: mountTheme(this.#context.settings.value, doc),
      preferences: this.#context.preferences,
      iconPacks: this.#context.icons.packs,
      // Phones have Obsidian's navbar at the bottom too: the zoom bar starts as a tab at the edge.
      ui: { zoom: Platform.isPhone ? 'collapsed' : true },
      ...images,
    });
    this.#canvas = canvas;
    if (Platform.isMobile) this.register(keepTouches(this.#canvasEl));
    const { editor } = canvas;
    keepClearOfBars(this, this.app.workspace, this.contentEl, editor);
    this.register(
      editor.on('change', (event) => {
        // `api` is a load: the file already holds it.
        if (event.origin !== 'api') this.requestSave();
      }),
    );
    this.register(
      editor.on('activity', () => {
        if (this.#waiting !== null && !this.#busy()) this.#incoming(this.#waiting);
      }),
    );
    this.#context.icons.connect(this, editor);
    followSettings(
      this,
      this.app,
      editor,
      this.#context.settings,
      this.#context.preferences,
      () => this.contentEl.doc,
    );
    // A change from outside: sync, another pane, a text edit. Our own saves come back here too
    // and are ignored, as their text is the one last written.
    this.registerEvent(
      this.app.vault.on('modify', (file) => {
        if (!this.file || file !== this.file) return;
        void this.app.vault.read(this.file).then((text) => {
          if (file === this.file) this.#incoming(text);
        });
      }),
    );
    // A file loaded before the canvas existed (setViewData had nothing to show it in).
    if (this.file && this.#sync.text === null) this.#load(this.data, false);
  }

  async onClose(): Promise<void> {
    await super.onClose();
    this.#canvas?.destroy();
    this.#canvas = null;
  }

  /** Whether the canvas shows a notebook (not a file that can't be read). */
  get hasNotebook(): boolean {
    return this.#saved !== null;
  }

  /** Pans and zooms so the first page fills the tab (a notebook just made). */
  showFirstPage(): void {
    const editor = this.#canvas?.editor;
    const first = editor?.getDocument().sheets[0];
    if (editor && first) editor.zoomToSheet(first.id);
  }

  /**
   * Writes the notebook as a `.devella` file (the portable ZIP: `doc.json` and its pictures, read
   * from the vault) next to the note, and returns it.
   */
  async exportArchive(): Promise<TFile | null> {
    const editor = this.#canvas?.editor;
    const file = this.file;
    if (!editor || !file || this.#saved === null) return null;
    const blob = await editor.exportArchive();
    const folder = file.parent?.path ?? '';
    const path = newFilePath(folder, notebookName(file.name), ARCHIVE_EXTENSION, (candidate) =>
      Boolean(this.app.vault.getAbstractFileByPath(candidate)),
    );
    return this.app.vault.createBinary(path, await blob.arrayBuffer());
  }

  getViewData(): string {
    const editor = this.#canvas?.editor;
    if (!editor || this.#saved === null) return this.data;
    const doc = editor.getDocument();
    if (doc === this.#saved) return this.data;
    const text = writeDevellaMarkdown(doc, this.data);
    this.#saved = doc;
    this.#sync.wrote(text);
    return text;
  }

  setViewData(data: string, clear: boolean): void {
    if (clear) this.#load(data, false);
    else this.#incoming(data);
  }

  clear(): void {
    this.#saved = null;
    this.#waiting = null;
    this.#sync.reset();
  }

  #incoming(text: string): void {
    const unsaved = this.#saved !== null && this.#canvas?.editor.getDocument() !== this.#saved;
    const decision = this.#sync.incoming(text, { unsaved, busy: this.#busy() });
    this.#waiting = decision === 'later' ? text : null;
    if (decision === 'reload') this.#load(text, true);
    if (decision === 'keep') {
      new Notice(t('view.keptChanges'));
      this.requestSave();
    }
  }

  /** Shows `text`; `keepView` keeps the pan and zoom (a reload of the same file). */
  #load(text: string, keepView: boolean): void {
    const editor = this.#canvas?.editor;
    if (!editor) return;
    this.#sync.loaded(text);
    try {
      const doc = parseDevellaMarkdown(text);
      const viewport = keepView && this.#saved !== null ? editor.getViewport() : null;
      editor.load(doc);
      if (viewport) editor.setViewport({ ...viewport });
      this.#saved = editor.getDocument();
      this.#showError(null);
    } catch (error) {
      if (!(error instanceof DevellaFileError)) throw error;
      // Nothing is saved over a file that can't be read: getViewData returns its text as it is.
      this.#saved = null;
      this.#showError(error);
    }
  }

  #showError(error: DevellaFileError | null): void {
    const canvasEl = this.#canvasEl;
    const errorEl = this.#errorEl;
    if (!canvasEl || !errorEl) return;
    errorEl.empty();
    if (!error) {
      errorEl.hide();
      canvasEl.show();
      return;
    }
    canvasEl.hide();
    errorEl.show();
    errorEl.createEl('p', { text: error.message });
    const button = errorEl.createEl('button', { text: t('view.openAsMarkdown'), cls: 'mod-cta' });
    button.addEventListener('click', () => {
      if (this.file) void this.#context.showMarkdown(this.leaf, this.file);
    });
  }

  #busy(): boolean {
    const activity = this.#canvas?.editor.getActivity();
    return !!activity && (activity.typing !== null || activity.dragging);
  }

  #ownsKey(evt: KeyboardEvent): boolean {
    const host = this.#canvas?.host;
    return !!host && hasFocusWithin(host) && canvasClaimsKey(evt, Platform.isMacOS);
  }
}

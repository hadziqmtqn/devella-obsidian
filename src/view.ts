// The Devella view: a `.devella.md` file shown as a canvas in a workspace tab.
//
// Obsidian's TextFileView reads the file into `setViewData` and writes `getViewData` back on
// `requestSave` (debounced) and when the file closes. A FileSync knows which document the file
// holds (a frozen document, so a change is a new object) and decides what to do when the file
// changes from outside.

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
import { exportName } from './file/export-name';
import { DevellaFileError, parseDevellaMarkdown, writeDevellaMarkdown } from './file/format';
import { notebookName } from './file/new-path';
import { saveBeside } from './file/save-beside';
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
  /**
   * Obsidian's own mark for a file that is not plain text (its Canvas has it too; not in its type
   * file). Without it, a change from outside under unsaved work is merged into the file's text
   * piece by piece, which can break the JSON or move blocks to places nobody put them.
   */
  readonly isPlaintext = false;
  readonly #context: ViewContext;
  readonly #sync = new FileSync<Frozen<Document>>();
  #canvas: MountedCanvas | null = null;
  #canvasEl: HTMLElement | null = null;
  #errorEl: HTMLElement | null = null;
  /** The note last shown on the canvas. An export can end after its tab was closed. */
  #note: TFile | null = null;
  /** Whether the canvas shows the file's notebook: not when none is loaded or it can't be read. */
  #readable = false;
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

  /**
   * Accepts nothing, although notebooks are `.md` files: a tab keeps its view for every file the
   * view accepts, so ordinary notes would open here too. ViewModes brings the notebooks.
   */
  canAcceptExtension(): boolean {
    return false;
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
      fileSaver: (file) => this.#saveFile(file, canvas.editor.getDocument().title),
      // The editor's own words have the name it proposed; the notice has the one the file got.
      messages: { 'archive.saved': t('canvas.archiveSaved') },
      ...images,
    });
    this.#canvas = canvas;
    if (Platform.isMobile) this.register(keepTouches(this.#canvasEl));
    const { editor } = canvas;
    keepClearOfBars(this, this.app.workspace, this.contentEl, editor);
    this.register(
      editor.on('change', (event) => {
        // `api` is a load, which the file already holds, but also what the buttons and menus of the
        // canvas UI do, and one event stands for a burst of changes, with the origin of the last.
        // So the document decides. Only a zoom button's pan and zoom wait for the next save.
        if (event.origin !== 'api' || this.#unsaved('viewport')) this.requestSave();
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
    // Quitting is a last save too, and Obsidian's own misses what was typed just before it.
    this.registerEvent(
      this.app.workspace.on('quit', (tasks) => {
        canvas.endTyping();
        // Obsidian reports a failed save itself; waiting for one would keep it from closing.
        if (this.#unsaved()) tasks.addPromise(this.save().catch(() => {}));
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

  /** The view leaves `file`: another one opens in this tab, or the tab closes. */
  async onUnloadFile(file: TFile): Promise<void> {
    // Before the last save, which would otherwise write a text box nobody typed in.
    this.endTyping();
    await super.onUnloadFile(file);
    // The old notebook stays on screen until the next file is read, which can take seconds
    // (a file still in the cloud). From here on it must not be saved: that would be over the next.
    this.clear();
  }

  /** Ends what is being typed, for a view that is about to be replaced. */
  endTyping(): void {
    this.#canvas?.endTyping();
  }

  /** Whether the canvas shows a notebook (not a file that can't be read). */
  get hasNotebook(): boolean {
    return this.#readable;
  }

  /** Pans and zooms so the first page fills the tab (a notebook just made). */
  showFirstPage(): void {
    const editor = this.#canvas?.editor;
    const first = editor?.getDocument().sheets[0];
    if (editor && first) editor.zoomToSheet(first.id);
  }

  /**
   * Writes the notebook as a `.devella` file (the portable ZIP: `doc.json` and its pictures, read
   * from the vault) next to the note, and returns its path.
   */
  async exportArchive(): Promise<string | null> {
    const editor = this.#canvas?.editor;
    const file = this.file;
    if (!editor || !file || !this.#readable) return null;
    const blob = await editor.exportArchive();
    return saveBeside(this.app.vault, file, notebookName(file.name) + ARCHIVE_EXTENSION, blob);
  }

  /** The file's text for what is on the canvas. Not only a save asks for it, so it marks nothing. */
  getViewData(): string {
    const doc = this.#unsaved();
    if (!doc) return this.data;
    const text = writeDevellaMarkdown(doc, this.data);
    this.#sync.made(text, doc);
    return text;
  }

  async save(clear?: boolean): Promise<void> {
    await super.save(clear);
    // Obsidian keeps the text it wrote in `data`.
    this.#sync.wrote(this.data);
  }

  setViewData(data: string, clear: boolean): void {
    if (clear) this.#load(data, false);
    else this.#incoming(data);
  }

  clear(): void {
    this.#readable = false;
    this.#waiting = null;
    this.#sync.reset();
  }

  /**
   * Saves a file the canvas UI made (Export, Save as .devella file) of the document called `title`.
   * The editor's own way is a download, which Obsidian ignores on Android.
   */
  async #saveFile(file: File, title: string): Promise<void> {
    const note = this.#note;
    const name = note ? exportName(file.name, title, notebookName(note.name)) : file.name;
    try {
      if (!note) throw new Error('There is no note to save the file next to.');
      const path = await saveBeside(this.app.vault, note, name, file);
      new Notice(t('notice.exported', { path }));
    } catch (error) {
      // The editor says so on the canvas, which nobody sees when the tab is closed or behind another.
      if (!this.#canvasEl?.isShown()) new Notice(t('notice.saveFailed', { name }));
      throw error;
    }
  }

  /** The document on the canvas when the file does not hold it yet, `except` aside. */
  #unsaved(except?: keyof Document): Frozen<Document> | null {
    const doc = this.#readable ? this.#canvas?.editor.getDocument() : undefined;
    return doc && !this.#sync.holds(doc, except) ? doc : null;
  }

  #incoming(text: string): void {
    const view = { unsaved: this.#unsaved() !== null, busy: this.#busy() };
    const decision = this.#sync.incoming(text, view);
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
    try {
      const doc = parseDevellaMarkdown(text);
      const viewport = keepView && this.#readable ? editor.getViewport() : null;
      editor.load(doc);
      if (viewport) editor.setViewport({ ...viewport });
      this.#sync.loaded(text, editor.getDocument());
      this.#note = this.file;
      this.#readable = true;
      this.#showError(null);
    } catch (error) {
      if (!(error instanceof DevellaFileError)) throw error;
      // Nothing is saved over a file that can't be read: getViewData returns its text as it is.
      this.#sync.loaded(text, null);
      this.#readable = false;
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

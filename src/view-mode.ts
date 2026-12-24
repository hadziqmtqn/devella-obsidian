// Opens Devella notebooks in the Devella view and lets the user switch a tab to Markdown and back.
//
// Obsidian picks a view by the last extension only (`md`), so a notebook is recognised by its
// frontmatter key. Every file a tab opens goes through WorkspaceLeaf.setViewState, a `.md` file as
// Markdown whatever the tab shows now, as the Devella view accepts no extension. For a notebook
// the view type is changed to Devella there, before anything is drawn, so the JSON never flashes
// up. A tab the user switched to Markdown keeps Markdown for that file until they switch back.

import { type App, MarkdownView, type TFile, type ViewState, WorkspaceLeaf } from 'obsidian';
import { DEVELLA_MARKDOWN_EXTENSION } from './file/format';
import { FRONTMATTER_KEY } from './file/frontmatter';
import { around } from './patch';
import { DevellaView } from './view';
import { VIEW_TYPE } from './view-type';

/** Whether `file` is a Devella notebook, by its frontmatter in Obsidian's metadata cache. */
export function isDevellaFile(app: App, file: TFile | null): file is TFile {
  if (file?.extension !== 'md') return false;
  const cache = app.metadataCache.getFileCache(file);
  // A file the cache has not read yet (just created or renamed): go by its name.
  if (!cache) return file.name.endsWith(DEVELLA_MARKDOWN_EXTENSION);
  return cache.frontmatter?.[FRONTMATTER_KEY] !== undefined;
}

export class ViewModes {
  readonly #app: App;
  /** Tabs the user switched to Markdown, with the file they did it for. */
  readonly #markdown = new WeakMap<WorkspaceLeaf, string>();

  constructor(app: App) {
    this.#app = app;
  }

  /**
   * Makes notebooks open in the Devella view. Returns a function that stops it (call it on
   * unload).
   */
  install(): () => void {
    const retype = (leaf: WorkspaceLeaf, state: ViewState) => this.#retype(leaf, state);
    return around(WorkspaceLeaf.prototype, 'setViewState', (original) => {
      return function (this: WorkspaceLeaf, state: ViewState, ...rest: unknown[]): Promise<void> {
        const call = original as (this: WorkspaceLeaf, ...args: unknown[]) => Promise<void>;
        const next = retype(this, state);
        // Obsidian takes the canvas out of the page before the view can save, and a word the
        // keyboard is still composing would go with it.
        if (next.type !== VIEW_TYPE && this.view instanceof DevellaView) this.view.endTyping();
        return call.call(this, next, ...rest);
      };
    });
  }

  /** `state` with the Devella view type when it opens a notebook as Markdown in `leaf`. */
  #retype(leaf: WorkspaceLeaf, state: ViewState): ViewState {
    const path = state.state?.file;
    if (state.type !== 'markdown' || typeof path !== 'string') return state;
    const chosen = this.#markdown.get(leaf);
    if (chosen === path) return state;
    if (chosen !== undefined) this.#markdown.delete(leaf);
    const file = this.#app.vault.getFileByPath(path);
    return isDevellaFile(this.#app, file) ? { ...state, type: VIEW_TYPE } : state;
  }

  /** Shows `file` in `leaf` as Markdown, until `showDevella`. */
  async showMarkdown(leaf: WorkspaceLeaf, file: TFile): Promise<void> {
    this.#markdown.set(leaf, file.path);
    await leaf.setViewState({ type: 'markdown', state: { file: file.path }, active: true });
  }

  /** Shows `file` in `leaf` in the Devella view. */
  async showDevella(leaf: WorkspaceLeaf, file: TFile): Promise<void> {
    this.#markdown.delete(leaf);
    await leaf.setViewState({ type: VIEW_TYPE, state: { file: file.path }, active: true });
  }

  /** Whether `leaf` shows a notebook as Markdown, so `showDevella` applies to it. */
  showsMarkdown(leaf: WorkspaceLeaf): boolean {
    const view = leaf.view;
    return view instanceof MarkdownView && isDevellaFile(this.#app, view.file);
  }
}

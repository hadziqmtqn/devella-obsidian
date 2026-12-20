// Keeps an open notebook and its file in step. The view tells it what it loaded and wrote; when
// the file's text arrives again (Obsidian reloading it, sync, another pane, a text edit), it
// decides what the view does with it. No Obsidian API, so it is tested on its own.

/** What the view does with text that arrived from the file. */
export type Incoming =
  /** The text is what the view already has (often its own save coming back). */
  | 'ignore'
  /** Load it: the view has nothing unsaved. */
  | 'reload'
  /** Load it once the user stops typing or dragging. */
  | 'later'
  /** Keep the view's document and save it over the file: it has unsaved work. */
  | 'keep';

export interface ViewState {
  /** The canvas has changes not yet written to the file. */
  unsaved: boolean;
  /** The user is typing in a block or dragging on the canvas. */
  busy: boolean;
}

export class FileSync {
  #text: string | null = null;

  /** The text the view last loaded or wrote, or null before the first. */
  get text(): string | null {
    return this.#text;
  }

  /** The view loaded `text` from the file. */
  loaded(text: string): void {
    this.#text = text;
  }

  /** The view is writing `text` to the file. */
  wrote(text: string): void {
    this.#text = text;
  }

  /** The view closed its file. */
  reset(): void {
    this.#text = null;
  }

  /** What to do with `text`, which the file holds now. */
  incoming(text: string, view: ViewState): Incoming {
    if (text === this.#text) return 'ignore';
    if (view.unsaved) return 'keep';
    return view.busy ? 'later' : 'reload';
  }
}

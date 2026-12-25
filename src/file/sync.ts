// Keeps an open notebook and its file in step. The view tells it what it loaded, what text it made
// of the notebook and what it wrote; when the file's text arrives again (Obsidian reloading it,
// sync, another pane, a text edit), it decides what the view does with it. No Obsidian API, so it
// is tested on its own.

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

/** `Doc` is the notebook's document: a changed document is a new object. */
export class FileSync<Doc extends object> {
  #text: string | null = null;
  /** The document `#text` is, or null when the view did not take that text. */
  #saved: Doc | null = null;
  /** The text last made of a document. It is not saved until the file holds it. */
  #made: { text: string; doc: Doc } | null = null;

  /** The text the file holds, as far as the view knows, or null before the first. */
  get text(): string | null {
    return this.#text;
  }

  /** The view loaded `text` from the file, as `doc` (null: it can't be read). */
  loaded(text: string, doc: Doc | null): void {
    this.#text = text;
    this.#saved = doc;
    this.#made = null;
  }

  /** The view made `text` of `doc`, for a save or for anyone who asked. This saves nothing. */
  made(text: string, doc: Doc): void {
    this.#made = { text, doc };
  }

  /** The file holds `text` now. When the view made it, the document it was made of is saved. */
  wrote(text: string): void {
    if (this.#made?.text !== text) return;
    this.#text = text;
    this.#saved = this.#made.doc;
    this.#made = null;
  }

  /** Whether the file holds `doc`; with `except`, whatever `doc` has in that field. */
  holds(doc: Doc, except?: keyof Doc): boolean {
    const saved = this.#saved;
    if (doc === saved) return true;
    if (!saved || except === undefined) return false;
    // A change makes new objects of what it touches; the other fields are the same objects.
    const fields = Object.keys({ ...saved, ...doc }) as (keyof Doc)[];
    return fields.every((field) => field === except || doc[field] === saved[field]);
  }

  /** The view closed its file. */
  reset(): void {
    this.#text = null;
    this.#saved = null;
    this.#made = null;
  }

  /** What to do with `text`, which the file holds now. */
  incoming(text: string, view: ViewState): Incoming {
    // The view's own save can come back here before the save says it is done.
    this.wrote(text);
    if (text === this.#text) return 'ignore';
    if (view.unsaved) {
      // Remembered, so the same text arriving again (Obsidian and the view both read the file) is
      // not a second change. The file holds none of the view's documents until the next save.
      this.#text = text;
      this.#saved = null;
      return 'keep';
    }
    return view.busy ? 'later' : 'reload';
  }
}

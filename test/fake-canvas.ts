// Stands in for the mounted canvas, without a DOM: what the view asks of it, and what a user does
// on it.

import { createEmptyDocument, type Document, type Frozen } from '@devella/core';
import { text } from './file/fixtures';

type Doc = Frozen<Document>;

/** The words of each block. */
export const wordsOf = (doc: Doc) => doc.elements.map((el) => 'text' in el && el.text);

const withBox = (doc: Doc, words: string): Doc => ({
  ...doc,
  elements: [...doc.elements, text(`box${doc.elements.length}`, null, 0, words)],
});

/** `onPage`: whether the canvas is still in the page. */
export function fakeCanvas(onPage: () => boolean = () => true) {
  let doc: Doc = createEmptyDocument('');
  let edit: { before: Doc; words: string; composed: string } | null = null;
  let changed: (event: { origin: string }) => void = () => {};
  const place = (words: string, composed: string) => {
    edit = { before: doc, words, composed };
    doc = withBox(doc, words);
    changed({ origin: 'user' });
  };
  // As in the editor: a composed word gets in only while the canvas is in the page, and a text box
  // left empty goes, with the document the one from before it.
  const endTyping = () => {
    if (edit?.composed && onPage()) doc = withBox(edit.before, edit.words + edit.composed);
    else if (edit?.words === '') doc = edit.before;
    edit = null;
  };
  return {
    editor: {
      load(next: Document) {
        endTyping();
        doc = next;
        // The editor tells of a change once a burst is over, so after the view is done loading.
        setTimeout(() => changed({ origin: 'api' }));
      },
      getDocument: () => doc,
      getViewport: () => doc.viewport,
      exportArchive: async () => new Blob(['zip']),
      setViewport() {},
      getActivity: () => ({ typing: edit && 'box', placing: null, dragging: false }),
      on(type: string, listener: typeof changed) {
        if (type === 'change') changed = listener;
        return () => {};
      },
    },
    endTyping,
    destroy() {},
    /** Places a text box and types `words` in it. The box stays open. */
    type: (words: string) => place(words, ''),
    /** The same with a word the keyboard is still composing: the document does not have it yet. */
    compose: (word: string) => place('', word),
    /** A button or menu of the canvas UI, which calls the editor's API as a host does. */
    press(change: Partial<Doc>) {
      doc = { ...doc, ...change };
      changed({ origin: 'api' });
    },
    /** Pans by hand. */
    pan() {
      doc = { ...doc, viewport: { ...doc.viewport, x: doc.viewport.x + 10 } };
      changed({ origin: 'user' });
    },
    /** Moves a block and moves it back: another document, with the same content. */
    moveAndBack() {
      doc = { ...doc };
      changed({ origin: 'user' });
    },
    words: () => wordsOf(doc),
  };
}

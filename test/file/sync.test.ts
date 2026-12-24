import { createDocumentStore, type Document, type Frozen } from '@devella/core';
import { describe, expect, it } from 'vitest';
import { FileSync } from '../../src/file/sync';
import { documentWith, text } from './fixtures';

const idle = { unsaved: false, busy: false };
const unsaved = { unsaved: true, busy: false };

/** A view that loaded `a` from its file, and the documents it goes through. */
function opened() {
  const sync = new FileSync<object>();
  const [first, second, third] = [{}, {}, {}];
  sync.loaded('a', first);
  return { sync, first, second, third };
}

describe('FileSync', () => {
  it('ignores the text it loaded', () => {
    const { sync, first } = opened();
    expect(sync.incoming('a', idle)).toBe('ignore');
    expect(sync.holds(first)).toBe(true);
  });

  it('counts a document as saved once the file holds its text, not when the text is made', () => {
    const { sync, second } = opened();
    sync.made('b', second);
    expect(sync.holds(second)).toBe(false);
    expect(sync.text).toBe('a');
    sync.wrote('b');
    expect(sync.holds(second)).toBe(true);
    expect(sync.text).toBe('b');
    expect(sync.incoming('b', idle)).toBe('ignore');
  });

  it('can leave one field out of what the file must hold', () => {
    // The editor's own store: a pan or zoom has to leave the other fields the same objects.
    const store = createDocumentStore(documentWith([], [text('a', null, 0, 'one')]));
    const sync = new FileSync<Frozen<Document>>();
    expect(sync.holds(store.document, 'viewport')).toBe(false);
    sync.loaded('a', store.document);
    store.setViewport({ x: 5, y: 5, zoom: 2 });
    expect(sync.holds(store.document)).toBe(false);
    expect(sync.holds(store.document, 'viewport')).toBe(true);
    store.change((draft) => draft.set('title', 'Trip'));
    expect(sync.holds(store.document, 'viewport')).toBe(false);
  });

  it('knows its own save when that comes back before the save is done', () => {
    const { sync, second } = opened();
    sync.made('b', second);
    expect(sync.incoming('b', { unsaved: true, busy: true })).toBe('ignore');
    expect(sync.holds(second)).toBe(true);
  });

  it('does not take the save of one document for the save of a later one', () => {
    const { sync, second, third } = opened();
    sync.made('b', second);
    sync.made('c', third);
    sync.wrote('b');
    expect(sync.holds(third)).toBe(false);
  });

  it('reloads other text when the view has nothing unsaved', () => {
    expect(opened().sync.incoming('c', idle)).toBe('reload');
  });

  it('waits while the user types or drags', () => {
    expect(opened().sync.incoming('c', { unsaved: false, busy: true })).toBe('later');
  });

  it('keeps unsaved work in the view, and does not decide on the same text twice', () => {
    const { sync, first } = opened();
    expect(sync.incoming('c', unsaved)).toBe('keep');
    expect(sync.incoming('c', unsaved)).toBe('ignore');
    // Undone back to the document it loaded: the file holds other text by now.
    expect(sync.holds(first)).toBe(false);
  });

  it('holds no document when the file can not be read', () => {
    const { sync, first } = opened();
    sync.loaded('broken', null);
    expect(sync.holds(first)).toBe(false);
  });

  it('forgets the file when it closes', () => {
    const { sync, first, second } = opened();
    sync.made('b', second);
    sync.reset();
    sync.wrote('b');
    expect(sync.text).toBeNull();
    expect(sync.holds(first)).toBe(false);
    expect(sync.holds(second)).toBe(false);
    expect(sync.incoming('a', idle)).toBe('reload');
  });
});

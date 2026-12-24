import { createEmptyDocument, type Document, type Frozen } from '@devella/core';
import type { TFile, WorkspaceLeaf } from 'obsidian';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import en from '../locales/en.json';
import { parseDevellaMarkdown, writeDevellaMarkdown } from '../src/file/format';
import { DevellaView, type ViewContext } from '../src/view';
import { fakeApp, notices } from './fake-obsidian';
import { documentWith, text } from './file/fixtures';

vi.mock('obsidian', () => import('./fake-obsidian'));
vi.mock('../src/canvas', () => ({ mountCanvas: () => canvas }));
vi.mock('../src/assets/images', () => ({ vaultImageOptions: () => ({}) }));
vi.mock('../src/bars', () => ({ keepClearOfBars: () => {} }));
vi.mock('../src/settings/canvas', () => ({ followSettings() {}, mountTheme: () => undefined }));

/** A canvas without a DOM: what the view asks of it, and what a user does on it. */
function fakeCanvas() {
  let doc: Frozen<Document> = createEmptyDocument('');
  let edit: { before: Frozen<Document>; words: string } | null = null;
  let changed: (event: { origin: string }) => void = () => {};
  // As in the editor: a text box left empty goes, and the document is the one from before it.
  const endTyping = () => {
    if (edit?.words === '') doc = edit.before;
    edit = null;
  };
  return {
    editor: {
      load(next: Document) {
        endTyping();
        doc = next;
      },
      getDocument: () => doc,
      getViewport: () => doc.viewport,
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
    type(words: string) {
      edit = { before: doc, words };
      const box = text(`box${doc.elements.length}`, null, 0, words);
      doc = { ...doc, elements: [...doc.elements, box] };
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

const wordsOf = (doc: Frozen<Document>) => doc.elements.map((el) => 'text' in el && el.text);
const fileWith = (words: string) =>
  writeDevellaMarkdown(documentWith([], [text(words, null, 0, words)]));
/** Lets everything that waits for a file read run. */
const settle = () => new Promise((resolve) => setTimeout(resolve));

const A = 'A.devella.md';
const B = 'B.devella.md';
let app: ReturnType<typeof fakeApp>;
let canvas: ReturnType<typeof fakeCanvas>;
/** `loadFile` is Obsidian's: it opens another file in the view's tab. */
let view: DevellaView & { loadFile(file: TFile | null): Promise<void> };
const inFile = (path: string) => wordsOf(parseDevellaMarkdown(app.texts[path] ?? ''));

beforeEach(async () => {
  notices.length = 0;
  app = fakeApp({ [A]: fileWith('one'), [B]: fileWith('two') });
  canvas = fakeCanvas();
  const context = { settings: {}, icons: { connect() {} } } as unknown as ViewContext;
  view = new DevellaView({ app } as unknown as WorkspaceLeaf, context) as typeof view;
  await view.onOpen();
  await view.loadFile(app.file(A));
});

describe('leaving a note while typing', () => {
  it('leaves no empty text box in the file when another note opens', async () => {
    canvas.type('');
    await view.loadFile(app.file(B));
    expect(inFile(A)).toEqual(['one']);
    expect(canvas.words()).toEqual(['two']);
  });

  it('takes out an empty text box that a save has written while it was open', async () => {
    canvas.type('');
    await view.save();
    expect(inFile(A)).toEqual(['one', '']);
    await view.loadFile(app.file(B));
    expect(inFile(A)).toEqual(['one']);
  });

  it('leaves no empty text box when the tab closes', async () => {
    canvas.type('');
    await view.onClose();
    expect(inFile(A)).toEqual(['one']);
  });

  it('keeps what was typed', async () => {
    canvas.type('more');
    await view.loadFile(app.file(B));
    expect(inFile(A)).toEqual(['one', 'more']);
    expect(inFile(B)).toEqual(['two']);
  });

  it('never saves the old notebook over the next note while that one is still being read', async () => {
    const { read } = app.vault;
    let arrive = () => {};
    app.vault.read = async (file) => {
      await new Promise<void>((resolve) => {
        arrive = resolve;
      });
      return read(file);
    };
    const opening = view.loadFile(app.file(B));
    await settle();
    canvas.type('late');
    await view.save();
    arrive();
    await opening;
    expect(inFile(B)).toEqual(['two']);
    expect(canvas.words()).toEqual(['two']);
  });
});

describe('quitting Obsidian while typing', () => {
  const quit = () => {
    const tasks: Promise<unknown>[] = [];
    app.workspace.trigger('quit', { addPromise: (task: Promise<unknown>) => tasks.push(task) });
    return Promise.all(tasks);
  };

  it('saves what was typed, without an empty text box', async () => {
    canvas.type('more');
    await quit();
    expect(inFile(A)).toEqual(['one', 'more']);
    canvas.type('');
    await quit();
    expect(inFile(A)).toEqual(['one', 'more']);
  });

  it('waits for nothing when all is saved', async () => {
    canvas.type('more');
    canvas.endTyping();
    await view.save();
    expect(await quit()).toEqual([]);
  });

  it('goes on when the file can not be written', async () => {
    app.vault.modify = () => Promise.reject(new Error('disk full'));
    canvas.type('more');
    expect(await quit()).toHaveLength(1);
  });
});

describe('getViewData', () => {
  it('does not hold back a save when something else asks for the text first', async () => {
    canvas.type('more');
    const asked = view.getViewData();
    expect(view.getViewData()).toBe(asked);
    await view.save();
    expect(inFile(A)).toEqual(['one', 'more']);
  });

  it('is the text of the file as it is once the notebook is saved', async () => {
    canvas.type('more');
    await view.save();
    expect(view.getViewData()).toBe(app.texts[A]);
  });
});

describe('a change from outside', () => {
  it('shows it when the notebook is saved', async () => {
    canvas.type('more');
    canvas.endTyping();
    await view.save();
    await app.vault.modify(app.file(A), fileWith('theirs'));
    await settle();
    expect(canvas.words()).toEqual(['theirs']);
    expect(notices).toEqual([]);
  });

  it('shows it after a change that was taken back, for which nothing was written', async () => {
    canvas.moveAndBack();
    await view.save();
    await app.vault.modify(app.file(A), fileWith('theirs'));
    await settle();
    expect(canvas.words()).toEqual(['theirs']);
    expect(notices).toEqual([]);
  });

  it('keeps unsaved work, says so once, and saves it over the file', async () => {
    canvas.type('mine');
    canvas.endTyping();
    await app.vault.modify(app.file(A), fileWith('theirs'));
    await settle();
    expect(canvas.words()).toEqual(['one', 'mine']);
    expect(notices).toEqual([en['view.keptChanges']]);
    await view.save();
    expect(inFile(A)).toEqual(['one', 'mine']);
  });
});

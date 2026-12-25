import { createTranslator, type EditorOptions } from '@devella/core';
import type { TFile, WorkspaceLeaf } from 'obsidian';
import { beforeEach, describe, expect, it, type MockInstance, vi } from 'vitest';
import en from '../locales/en.json';
import { parseDevellaMarkdown, writeDevellaMarkdown } from '../src/file/format';
import { DevellaView, type ViewContext } from '../src/view';
import { fakeCanvas, wordsOf } from './fake-canvas';
import { fakeApp, notices, screen } from './fake-obsidian';
import { documentWith, text } from './file/fixtures';

vi.mock('obsidian', () => import('./fake-obsidian'));
vi.mock('../src/canvas', () => ({
  mountCanvas: (_parent: HTMLElement, options: EditorOptions) => {
    mounted = options;
    return canvas;
  },
}));
vi.mock('../src/assets/images', () => ({ vaultImageOptions: () => ({}) }));
vi.mock('../src/bars', () => ({ keepClearOfBars: () => {} }));
vi.mock('../src/settings/canvas', () => ({ followSettings() {}, mountTheme: () => undefined }));

const fileWith = (words: string) =>
  writeDevellaMarkdown(documentWith([], [text(words, null, 0, words)]));
/** Lets everything that waits for a file read run. */
const settle = () => new Promise((resolve) => setTimeout(resolve));

const A = 'A.devella.md';
const B = 'B.devella.md';
let app: ReturnType<typeof fakeApp>;
let canvas: ReturnType<typeof fakeCanvas>;
/** What the view asked of the editor. */
let mounted: EditorOptions;
/** `loadFile` is Obsidian's: it opens another file in the view's tab. */
let view: DevellaView & { loadFile(file: TFile | null): Promise<void> };
const inFile = (path: string) => wordsOf(parseDevellaMarkdown(app.texts[path] ?? ''));

beforeEach(async () => {
  notices.length = 0;
  screen.on = true;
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

describe('asking Obsidian for a save', () => {
  let asked: MockInstance<() => void>;
  beforeEach(async () => {
    await settle();
    asked = vi.spyOn(view, 'requestSave');
  });
  const zoomed = { x: 0, y: 0, zoom: 2 };

  it('asks after a change made with a button of the canvas UI', async () => {
    canvas.press({ title: 'Trip' });
    expect(asked).toHaveBeenCalledTimes(1);
    await view.save();
    expect(parseDevellaMarkdown(app.texts[A] ?? '').title).toBe('Trip');
  });

  it('asks after an edit with a zoom button pressed right after it', () => {
    canvas.press({ title: 'Trip', viewport: zoomed });
    expect(asked).toHaveBeenCalledTimes(1);
  });

  it('asks after the canvas menu opened a .devella file in the note', async () => {
    canvas.editor.load(documentWith([], [text('theirs', null, 0, 'theirs')]));
    await settle();
    expect(asked).toHaveBeenCalledTimes(1);
    await view.save();
    expect(inFile(A)).toEqual(['theirs']);
  });

  it('does not ask when a note opens or is loaded again', async () => {
    await view.loadFile(app.file(B));
    await settle();
    await app.vault.modify(app.file(B), fileWith('theirs'));
    await settle();
    await settle();
    expect(canvas.words()).toEqual(['theirs']);
    expect(asked).not.toHaveBeenCalled();
  });

  it('asks for a pan by hand, but not for a zoom button', () => {
    canvas.press({ viewport: zoomed });
    expect(asked).not.toHaveBeenCalled();
    canvas.pan();
    expect(asked).toHaveBeenCalledTimes(1);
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

describe('saving an export', () => {
  /** What the editor does with a file its Export button or canvas menu made. The title is "Notes". */
  const save = (name: string) => mounted.fileSaver?.(new File(['made'], name));
  const failToWrite = () => {
    app.vault.createBinary = () => Promise.reject(new Error('disk full'));
  };

  it('puts the file next to the note and says where', async () => {
    await save('notes-page-1.png');
    expect(app.texts['A-page-1.png']).toBe('made');
    expect(notices).toEqual(['Saved A-page-1.png.']);
  });

  it('says the name the file really got', async () => {
    await save('notes.devella');
    await save('notes.devella');
    expect(notices).toEqual(['Saved A.devella.', 'Saved A 1.devella.']);
  });

  it("names the file after the note as it is called now, and leaves the note's text alone", async () => {
    const before = app.texts[A];
    app.rename(A, 'Trip.devella.md');
    await save('notes-page-1.png');
    await save('notes-all-pages.zip');
    await save('notes.devella');
    expect(notices).toEqual([
      'Saved Trip-page-1.png.',
      'Saved Trip-all-pages.zip.',
      'Saved Trip.devella.',
    ]);
    await view.save();
    expect(app.texts['Trip.devella.md']).toBe(before);
  });

  it('has the editor say no name of its own, which would be another one', () => {
    const say = createTranslator({ messages: mounted.messages ?? {} });
    expect(say('archive.saved', { name: 'notes.devella' })).toBe('Saved as .devella file');
  });

  it('leaves it to the editor to say that a file could not be saved', async () => {
    failToWrite();
    await expect(save('notes-canvas.pdf')).rejects.toThrow('disk full');
    expect(notices).toEqual([]);
  });

  it('says so itself when the canvas is out of sight', async () => {
    failToWrite();
    screen.on = false;
    await expect(save('notes-canvas.pdf')).rejects.toThrow('disk full');
    expect(notices).toEqual(["A-canvas.pdf couldn't be saved."]);
  });

  it('still saves an export that ends after its tab was closed', async () => {
    await view.onClose();
    await save('notes-canvas.pdf');
    expect(app.texts['A-canvas.pdf']).toBe('made');
    expect(notices).toEqual(['Saved A-canvas.pdf.']);
  });
});

describe('the command that saves a .devella file', () => {
  it("names it after the note, with a number when that is taken, and returns the file's path", async () => {
    expect(await view.exportArchive()).toBe('A.devella');
    expect(await view.exportArchive()).toBe('A 1.devella');
    expect(app.texts['A.devella']).toBe('zip');
  });
});

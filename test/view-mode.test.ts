import type { App, WorkspaceLeaf as Leaf, TFile } from 'obsidian';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { parseDevellaMarkdown, writeDevellaMarkdown } from '../src/file/format';
import { DevellaView, type ViewContext } from '../src/view';
import { ViewModes } from '../src/view-mode';
import { VIEW_TYPE } from '../src/view-type';
import { fakeCanvas, wordsOf } from './fake-canvas';
import { fakeApp, WorkspaceLeaf } from './fake-obsidian';
import { documentWith, text } from './file/fixtures';

vi.mock('obsidian', () => import('./fake-obsidian'));
vi.mock('../src/canvas', () => ({
  mountCanvas: () => {
    canvas = fakeCanvas(() => leaf.view?.onPage === true);
    return canvas;
  },
}));
vi.mock('../src/assets/images', () => ({ vaultImageOptions: () => ({}) }));
vi.mock('../src/bars', () => ({ keepClearOfBars: () => {} }));
vi.mock('../src/settings/canvas', () => ({ followSettings() {}, mountTheme: () => undefined }));

const WEEK = 'Week.devella.md';
const LECTURE = 'Lecture.devella.md';
const NOTE = 'Shopping.md';
const notebook = (words: string) =>
  writeDevellaMarkdown(documentWith([], [text(words, null, 0, words)]));

let app: ReturnType<typeof fakeApp>;
let canvas: ReturnType<typeof fakeCanvas>;
let leaf: WorkspaceLeaf;
let modes: ViewModes;
let uninstall: () => void;
const open = (path: string) => leaf.openFile(app.file(path));
const shown = () => [leaf.view?.getViewType(), leaf.view?.file?.path];
const wordsIn = (path: string) => wordsOf(parseDevellaMarkdown(app.texts[path] ?? ''));

beforeEach(() => {
  app = fakeApp({ [WEEK]: notebook('one'), [LECTURE]: notebook('two'), [NOTE]: '# Shopping' });
  modes = new ViewModes(app as unknown as App);
  uninstall = modes.install();
  const context = { settings: {}, icons: { connect() {} } } as unknown as ViewContext;
  leaf = new WorkspaceLeaf(app, {
    [VIEW_TYPE]: (tab) => new DevellaView(tab as unknown as Leaf, context) as never,
  });
});
afterEach(() => uninstall());

describe('opening a file in a tab', () => {
  it('shows a notebook on the canvas and an ordinary note as Markdown', async () => {
    await open(WEEK);
    expect(shown()).toEqual([VIEW_TYPE, WEEK]);
    expect(canvas.words()).toEqual(['one']);
    leaf.view = null;
    await open(NOTE);
    expect(shown()).toEqual(['markdown', NOTE]);
  });

  it('shows an ordinary note as Markdown when the tab had a notebook, and goes back', async () => {
    await open(WEEK);
    await open(NOTE);
    expect(shown()).toEqual(['markdown', NOTE]);
    await open(WEEK);
    expect(shown()).toEqual([VIEW_TYPE, WEEK]);
  });

  it('keeps the canvas for another notebook', async () => {
    await open(WEEK);
    const { view } = leaf;
    await open(LECTURE);
    expect(shown()).toEqual([VIEW_TYPE, LECTURE]);
    expect(leaf.view).toBe(view);
    expect(canvas.words()).toEqual(['two']);
  });

  it('keeps a notebook as Markdown where the user asked for it, and no other one', async () => {
    await open(WEEK);
    await modes.showMarkdown(leaf as unknown as Leaf, app.file(WEEK) as TFile);
    expect(shown()).toEqual(['markdown', WEEK]);
    await open(WEEK);
    expect(shown()).toEqual(['markdown', WEEK]);
    await open(LECTURE);
    expect(shown()).toEqual([VIEW_TYPE, LECTURE]);
    await open(WEEK);
    expect(shown()).toEqual([VIEW_TYPE, WEEK]);
  });

  it('leaves notebooks to Obsidian once the plugin is off', async () => {
    uninstall();
    await open(WEEK);
    expect(shown()).toEqual(['markdown', WEEK]);
  });
});

describe('leaving a notebook for an ordinary note while typing', () => {
  beforeEach(() => open(WEEK));

  it('saves what was typed', async () => {
    canvas.type('more');
    await open(NOTE);
    expect(wordsIn(WEEK)).toEqual(['one', 'more']);
    expect(app.texts[NOTE]).toBe('# Shopping');
  });

  it('saves a word the keyboard was still composing', async () => {
    canvas.compose('more');
    await open(NOTE);
    expect(wordsIn(WEEK)).toEqual(['one', 'more']);
  });

  it('leaves no empty text box in the file', async () => {
    canvas.type('');
    await open(NOTE);
    expect(wordsIn(WEEK)).toEqual(['one']);
  });
});

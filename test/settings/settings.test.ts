import { loadDocument, paperSize } from '@devella/core';
import { describe, expect, it } from 'vitest';
import en from '../../locales/en.json';
import {
  DEFAULT_ICON_FOLDER,
  DEFAULT_SETTINGS,
  FIRST_PAGES,
  FONTS,
  iconPackFolder,
  newNotebookDocument,
  normalizeFolder,
  ORIENTATIONS,
  PAPER_SIZES,
  readSettings,
  THEME_MODES,
} from '../../src/settings/settings';

describe('readSettings', () => {
  it('gives the defaults for a missing or damaged field', () => {
    expect(readSettings(undefined)).toEqual(DEFAULT_SETTINGS);
    expect(readSettings('x')).toEqual(DEFAULT_SETTINGS);
    expect(
      readSettings({
        firstPage: 'cover',
        paperSize: 'a9',
        font: 'Comic Sans',
        theme: 1,
        folder: 3,
      }),
    ).toEqual(DEFAULT_SETTINGS);
  });

  it('keeps known values', () => {
    const settings = {
      folder: 'Notebooks/School',
      firstPage: 'cornell',
      paperSize: 'letter',
      orientation: 'landscape',
      font: 'Caveat',
      theme: 'devella',
      iconFolder: 'Assets/Icons',
      onlineIcons: true,
    };
    expect(readSettings(settings)).toEqual(settings);
  });

  it('keeps the online icon search off unless it was turned on', () => {
    expect(DEFAULT_SETTINGS.onlineIcons).toBe(false);
    expect(readSettings({ onlineIcons: 'yes' }).onlineIcons).toBe(false);
  });

  it('has a folder for icon packs when none is set', () => {
    expect(iconPackFolder(DEFAULT_SETTINGS)).toBe(DEFAULT_ICON_FOLDER);
    expect(iconPackFolder(readSettings({ iconFolder: '/Assets/Icons/' }))).toBe('Assets/Icons');
  });

  it('offers every bundled font, Patrick Hand first and the default', () => {
    expect(FONTS[0]).toBe('Patrick Hand');
    expect(FONTS).toContain('Caveat');
    expect(DEFAULT_SETTINGS.font).toBe('Patrick Hand');
  });
});

describe('normalizeFolder', () => {
  it('writes a folder the way the vault names it', () => {
    expect(normalizeFolder('  /Notes//School/ ')).toBe('Notes/School');
    expect(normalizeFolder('Notes\\School')).toBe('Notes/School');
    expect(normalizeFolder('/')).toBe('');
  });
});

describe('newNotebookDocument', () => {
  it('is an open canvas without pages by default', () => {
    const doc = newNotebookDocument(DEFAULT_SETTINGS, 'Ideas');
    expect(doc.title).toBe('Ideas');
    expect(doc.sheets).toEqual([]);
    expect(loadDocument(doc)).toEqual(doc);
  });

  it("starts with one page of the settings' paper, in notebook layout", () => {
    const doc = newNotebookDocument(
      { ...DEFAULT_SETTINGS, firstPage: 'lined', paperSize: 'a5', orientation: 'landscape' },
      'Lecture',
    );
    expect(doc.layout.mode).toBe('notebook');
    expect(doc.sheets).toHaveLength(1);
    const [page] = doc.sheets;
    expect(page).toMatchObject({
      name: 'Page 1',
      size: 'a5',
      orientation: 'landscape',
      order: 0,
      ...paperSize('a5', 'landscape'),
    });
    expect(page?.paper.template).toBe('lined');
    expect(loadDocument(doc)).toEqual(doc);
  });

  it('keeps square paper portrait', () => {
    const doc = newNotebookDocument(
      { ...DEFAULT_SETTINGS, firstPage: 'grid', paperSize: 'square', orientation: 'landscape' },
      'Sketches',
    );
    expect(doc.sheets[0]?.orientation).toBe('portrait');
  });

  it('gives every new notebook and page an id of its own', () => {
    const settings = { ...DEFAULT_SETTINGS, firstPage: 'dot' as const };
    const a = newNotebookDocument(settings, 'A');
    const b = newNotebookDocument(settings, 'B');
    expect(a.id).not.toBe(b.id);
    expect(a.sheets[0]?.id).not.toBe(b.sheets[0]?.id);
  });
});

describe('settings labels', () => {
  it('has a label for every choice', () => {
    const keys = [
      ...FIRST_PAGES.map((v) => `settings.firstPage.${v}`),
      ...PAPER_SIZES.map((v) => `settings.paper.${v}`),
      ...ORIENTATIONS.map((v) => `settings.orientation.${v}`),
      ...THEME_MODES.map((v) => `settings.theme.${v}`),
    ];
    expect(keys.filter((key) => !(key in en))).toEqual([]);
  });

  it('has no setting for the watermark', () => {
    expect(Object.keys(en).filter((key) => /watermark/i.test(key))).toEqual([]);
    expect(Object.keys(DEFAULT_SETTINGS).filter((key) => /watermark/i.test(key))).toEqual([]);
  });
});

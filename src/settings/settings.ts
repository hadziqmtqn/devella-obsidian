// The plugin's settings: what new notebooks start with, the font new text uses, whether the canvas
// follows Obsidian's theme, and where the Library's icons come from. No Obsidian API, so it is
// tested on its own. There is no setting for the watermark: the editor does not offer one.

import {
  BUNDLED_FONTS,
  createEmptyDocument,
  createTranslator,
  DEFAULT_FONT,
  type Document,
  newId,
  type Orientation,
  PAPER_COLORS,
  type PaperSizeName,
  type PaperTemplate,
  paperDefaults,
  paperSize,
  type Sheet,
} from '@devella/core';
import { isRecord } from '../data-file';

/** Paper of a new notebook's first page; `none` starts with an open canvas and no page. */
export type FirstPage = 'none' | Exclude<PaperTemplate, 'cover'>;
export const FIRST_PAGES: readonly FirstPage[] = [
  'none',
  'blank',
  'lined',
  'grid',
  'dot',
  'cornell',
  'daily',
  'weekly',
];
export const PAPER_SIZES: readonly PaperSizeName[] = [
  'a4',
  'a5',
  'a3',
  'b5',
  'letter',
  'legal',
  'folio',
  'square',
];
export const ORIENTATIONS: readonly Orientation[] = ['portrait', 'landscape'];
/** `obsidian`: light or dark as Obsidian is. `devella`: the theme picked in the canvas UI. */
export type ThemeMode = 'obsidian' | 'devella';
export const THEME_MODES: readonly ThemeMode[] = ['obsidian', 'devella'];
/** The vault folder for the user's icon packs when the settings name none. */
export const DEFAULT_ICON_FOLDER = 'Devella icon packs';
/** The bundled handwriting fonts, by family. */
export const FONTS: readonly string[] = [...new Set(BUNDLED_FONTS.map((font) => font.name))];

export interface Settings {
  /** Vault folder for new notebooks; empty: where Obsidian puts new notes. */
  folder: string;
  firstPage: FirstPage;
  paperSize: PaperSizeName;
  orientation: Orientation;
  /** Font of new text, notes, to-do lists and tables, when a notebook tab opens. */
  font: string;
  theme: ThemeMode;
  /** Vault folder for the user's icon packs; empty: `DEFAULT_ICON_FOLDER`. */
  iconFolder: string;
  /** Whether the Library offers the Iconify search, the plugin's only use of the network. */
  onlineIcons: boolean;
}

export const DEFAULT_SETTINGS: Readonly<Settings> = Object.freeze({
  folder: '',
  firstPage: 'none',
  paperSize: 'a4',
  orientation: 'portrait',
  font: DEFAULT_FONT,
  theme: 'obsidian',
  iconFolder: '',
  onlineIcons: false,
});

const folder = (value: unknown): string =>
  typeof value === 'string' ? normalizeFolder(value) : '';

const pick = <T extends string>(value: unknown, allowed: readonly T[], fallback: T): T =>
  allowed.includes(value as T) ? (value as T) : fallback;

/** Settings from the data file's `settings` field; anything missing or unknown is the default. */
export function readSettings(stored: unknown): Settings {
  const s = isRecord(stored) ? stored : {};
  return {
    folder: folder(s.folder),
    firstPage: pick(s.firstPage, FIRST_PAGES, DEFAULT_SETTINGS.firstPage),
    paperSize: pick(s.paperSize, PAPER_SIZES, DEFAULT_SETTINGS.paperSize),
    orientation: pick(s.orientation, ORIENTATIONS, DEFAULT_SETTINGS.orientation),
    font: pick(s.font, FONTS, DEFAULT_SETTINGS.font),
    theme: pick(s.theme, THEME_MODES, DEFAULT_SETTINGS.theme),
    iconFolder: folder(s.iconFolder),
    // Only a plain `true` turns the network on.
    onlineIcons: s.onlineIcons === true,
  };
}

/** The vault folder the user's icon packs are kept in. */
export function iconPackFolder(settings: Settings): string {
  return settings.iconFolder || DEFAULT_ICON_FOLDER;
}

/** A folder as the vault names it: no slashes around it, `''` for the vault's root. */
export function normalizeFolder(folder: string): string {
  return folder
    .trim()
    .replace(/\\/g, '/')
    .replace(/^\/+|\/+$/g, '')
    .replace(/\/{2,}/g, '/');
}

/**
 * The document of a new notebook called `name`: an open canvas, or one page in notebook layout
 * with the settings' paper. Its id, and its page's, are new.
 */
export function newNotebookDocument(settings: Settings, name: string): Document {
  const doc = createEmptyDocument(name);
  if (settings.firstPage === 'none') return doc;
  const size = settings.paperSize;
  const orientation = size === 'square' ? 'portrait' : settings.orientation;
  const template = settings.firstPage;
  const sheet: Sheet = {
    id: newId('sh'),
    name: createTranslator()('page.name', { number: 1 }),
    x: 0,
    y: 0,
    ...paperSize(size, orientation),
    size,
    orientation,
    paper: { color: PAPER_COLORS.white ?? '#ffffff', template, ...paperDefaults(template) },
    order: 0,
  };
  return { ...doc, layout: { ...doc.layout, mode: 'notebook' }, sheets: [sheet] };
}

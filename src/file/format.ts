// Reads and writes `.devella.md`, the file a Devella notebook is in inside a vault:
//
//   ---
//   devella-plugin: parsed          (plus any keys the user added: tags, aliases…)
//   ---
//
//   # Page name                     the words of every block, for search, backlinks and graph
//   …
//
//   %%
//   ## Devella data
//
//   ```json
//   {…the document, on one line…}
//   ```
//   %%
//
// The JSON block is the source of truth. The text part is written from it on every save and is
// ignored when reading, so editing it by hand changes nothing. `.devella` (a ZIP with doc.json and
// assets/) is the portable export; the two never share an extension.

import {
  type Document,
  DocumentError,
  type Frozen,
  type Issue,
  type LoadOptions,
  loadDocument,
} from '@devella/core';
import { t } from '../i18n';
import { hasDevellaKey, normalizeText, splitFrontmatter, withDevellaKey } from './frontmatter';
import { searchableText } from './searchable-text';

/** What a Devella notebook's file name ends in. */
export const DEVELLA_MARKDOWN_EXTENSION = '.devella.md';

export type DevellaFileProblem = 'not-devella' | 'no-data' | 'broken-json' | 'invalid-document';

/** Thrown when a file can't be read as a Devella notebook. The message can be shown as it is. */
export class DevellaFileError extends Error {
  readonly problem: DevellaFileProblem;
  /** For `invalid-document`: every problem core found in the document. */
  readonly issues: readonly Issue[];

  constructor(problem: DevellaFileProblem, message: string, issues: readonly Issue[] = []) {
    super(message);
    this.name = 'DevellaFileError';
    this.problem = problem;
    this.issues = issues;
  }
}

const OPEN_FENCE = /^```json[ \t]*$/;
const CLOSE_FENCE = /^```[ \t]*$/;

/** Whether `text` is a Devella notebook: its frontmatter has the `devella-plugin` key. */
export function isDevellaMarkdown(text: string): boolean {
  return hasDevellaKey(splitFrontmatter(normalizeText(text)).yaml);
}

/**
 * The JSON of the data block: the last ```` ```json ```` fence of the file. Text written into the
 * searchable part has its backticks escaped, so it can't contain one.
 */
function dataBlock(body: string): string | null {
  const lines = body.split('\n');
  let open = lines.length - 1;
  while (open >= 0 && !OPEN_FENCE.test(lines[open] ?? '')) open--;
  if (open < 0) return null;
  const close = lines.findIndex((line, i) => i > open && CLOSE_FENCE.test(line));
  return close < 0 ? null : lines.slice(open + 1, close).join('\n');
}

/**
 * The document in a `.devella.md` file. Documents of any schema version core reads are migrated
 * to the current one. Throws a DevellaFileError for a file that is not a Devella notebook or
 * whose data can't be read; it never returns an empty document in place of a broken one.
 */
export function parseDevellaMarkdown(text: string, options?: LoadOptions): Document {
  const { yaml, body } = splitFrontmatter(normalizeText(text));
  if (!hasDevellaKey(yaml)) {
    throw new DevellaFileError('not-devella', t('file.error.notDevella'));
  }
  const json = dataBlock(body);
  if (json === null) throw new DevellaFileError('no-data', t('file.error.noData'));
  let data: unknown;
  try {
    data = JSON.parse(json);
  } catch (error) {
    const detail = error instanceof Error ? error.message : String(error);
    throw new DevellaFileError('broken-json', t('file.error.brokenJson', { detail }));
  }
  try {
    return loadDocument(data, options);
  } catch (error) {
    if (!(error instanceof DocumentError)) throw error;
    const first = error.issues[0];
    const detail = first ? `${first.path}: ${first.message}` : error.message;
    throw new DevellaFileError(
      'invalid-document',
      t('file.error.invalidDocument', { detail }),
      error.issues,
    );
  }
}

/** JSON on one line. U+2028 and U+2029 are escaped too, so no editor sees a line break in it. */
function oneLineJson(doc: Frozen<Document>): string {
  return JSON.stringify(doc)
    .replace(/\u2028/g, '\\u2028')
    .replace(/\u2029/g, '\\u2029');
}

/**
 * `doc` as a `.devella.md` file. `previous`, the file's current text, keeps the frontmatter keys
 * the user added; everything else is written anew.
 */
export function writeDevellaMarkdown(doc: Frozen<Document>, previous?: string): string {
  const yaml = previous === undefined ? null : splitFrontmatter(normalizeText(previous)).yaml;
  const text = searchableText(doc);
  const data = ['%%', `## ${t('file.dataHeading')}`, '', '```json', oneLineJson(doc), '```', '%%'];
  const body = [text, data.join('\n')].filter((part) => part !== '').join('\n\n');
  return `---\n${withDevellaKey(yaml)}\n---\n\n${body}\n`;
}

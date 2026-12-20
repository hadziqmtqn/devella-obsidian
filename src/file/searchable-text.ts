// The searchable part of a `.devella.md` file: the words of every block, page by page, as
// Markdown. It is written from the document on every save and never read back.

import {
  type Document,
  type Element,
  type Frozen,
  readingOrder,
  searchableParts,
} from '@devella/core';
import { t } from '../i18n';
import { escapeInline, escapeLine, richTextLines } from './markdown';

type TodoElement = Extract<Element, { type: 'todo' }>;
type TableElement = Extract<Element, { type: 'table' }>;

function todoLines(el: Frozen<TodoElement>): string[] {
  const title = el.title.trim() === '' ? [] : [escapeLine(el.title)];
  const items = el.items.map(
    (item) => `- [${item.done ? 'x' : ' '}] ${escapeInline(item.text.replace(/\n/g, ' '))}`,
  );
  return [...title, ...items];
}

function cell(text: string): string {
  return escapeInline(text.replace(/\s*\n\s*/g, ' ')).replace(/\|/g, '\\|');
}

/** A Markdown table; a table without a header row gets an empty one, which Markdown needs. */
function tableLines(el: Frozen<TableElement>): string[] {
  const columns = Math.max(1, ...el.cells.map((row) => row.length));
  const row = (cells: readonly string[]) =>
    `| ${Array.from({ length: columns }, (_, i) => cell(cells[i] ?? '')).join(' | ')} |`;
  const [first = [], ...rest] = el.cells;
  const head = el.header ? first : [];
  const body = el.header ? rest : el.cells;
  if (![...head, ...body.flat()].some((text) => text.trim() !== '')) return [];
  return [row(head), `|${' --- |'.repeat(columns)}`, ...body.map(row)];
}

/** The lines of one block; none for a block without words (a stroke, a sticker). */
export function elementLines(el: Frozen<Element>): string[] {
  switch (el.type) {
    case 'text':
    case 'note':
      return richTextLines(el.text);
    case 'todo':
      return todoLines(el);
    case 'table':
      return tableLines(el);
    default:
      // Shape labels, image captions and any later type with words: one paragraph each.
      return searchableParts(el)
        .flatMap((part) => part.text.split('\n'))
        .filter((line) => line.trim() !== '')
        .map(escapeLine);
  }
}

/**
 * Every page in page order, as a heading with its blocks under it, top to bottom; then the
 * blocks on the canvas itself. Blocks are separated by a blank line.
 */
export function searchableText(doc: Frozen<Document>): string {
  const pages = new Map(doc.sheets.map((sheet) => [sheet.id, sheet.name]));
  const sections = readingOrder(doc).map((group) => {
    const name =
      group.sheetId === null ? t('file.canvasHeading') : (pages.get(group.sheetId) ?? '');
    const blocks = group.elements
      .map(elementLines)
      .filter((lines) => lines.length > 0)
      .map((lines) => lines.join('\n'));
    return [`# ${escapeInline(name)}`, ...blocks].join('\n\n');
  });
  return sections.join('\n\n');
}

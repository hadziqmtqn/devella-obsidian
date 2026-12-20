// Devella's rich text as Markdown that Obsidian reads: the searchable part of a `.devella.md`
// file. The JSON block stays the source of truth, so this only has to read well in search,
// backlinks and the graph, and must never change how the rest of the file is read: nothing a
// user types may open a code fence, an Obsidian comment (`%%`), an HTML block or a math block
// that would swallow the lines after it, the JSON block included.

import { isPageLink, parseRichText, type RichBlock, type RichRun } from '@devella/core';

/**
 * Escapes what would change how the file is read. `[[wikilinks]]` and `#tags` typed on the canvas
 * are kept, so they link and tag the note like any other.
 */
export function escapeInline(text: string): string {
  return text
    .replace(/[\\`<$]/g, '\\$&')
    .replace(/%%/g, '%\\%')
    .replace(/==/g, '=\\=')
    .replace(/~~/g, '~\\~');
}

/** A list marker, heading marker, quote or numbered item at the start of a line. */
const LINE_START = /^(\s*)(#{1,6}(?=\s|$)|>|[-+*](?=\s|$)|\d+[.)](?=\s|$))/;
/** A line of only `-`, `=`, `_` or `*`: a rule, or a setext heading under the line before. */
const RULE_LINE = /^\s*([-=_*])(\s*\1)*\s*$/;

/** A line that would start a list item, heading, quote or rule, escaped into a paragraph line. */
function escapeLineStart(line: string): string {
  if (RULE_LINE.test(line)) return `\\${line}`;
  return line.replace(LINE_START, (_, space: string, mark: string) =>
    /^\d/.test(mark) ? `${space}${mark.slice(0, -1)}\\${mark.slice(-1)}` : `${space}\\${mark}`,
  );
}

/** One line of text, escaped so it is read as a plain paragraph line. */
export function escapeLine(text: string): string {
  return escapeLineStart(escapeInline(text));
}

/** Characters that may not be in a heading a `[[#heading]]` link points at. */
const UNSAFE_HEADING = /[[\]|#^\\`<>$%:=~*_]/;

/** Whether a page called `name` gets a heading a `[[#name]]` link finds again. */
export function linkableName(name: string): boolean {
  return name !== '' && name.trim() === name && !UNSAFE_HEADING.test(name);
}

/** `text` wrapped in `mark` (`**`, `==`), spaces kept outside so the mark still applies. */
function wrap(text: string, mark: string): string {
  const match = /^(\s*)([\s\S]*?)(\s*)$/.exec(text);
  if (!match || match[2] === '') return text;
  return `${match[1]}${mark}${match[2]}${mark}${match[3]}`;
}

function link(run: RichRun, text: string): string {
  const href = run.link ?? '';
  if (isPageLink(href)) {
    const name = href.slice(1);
    if (!linkableName(name)) return text;
    return /[[\]|]/.test(run.text) ? `[[#${name}]]` : `[[#${name}|${run.text}]]`;
  }
  if (/[\s<>]/.test(href) || /[[\]]/.test(run.text)) return text;
  return `[${text}](<${href}>)`;
}

function inline(run: RichRun): string {
  let text = escapeInline(run.text);
  if (run.bold) text = wrap(text.replace(/\*/g, '\\*'), '**');
  if (run.highlight) text = wrap(text, '==');
  return run.link ? link(run, text) : text;
}

/** The Markdown of one paragraph, `number` being its place in a numbered list. */
function blockLine(block: RichBlock, number: number, headingShift: number): string {
  const runs = block.runs.map(inline).join('');
  switch (block.kind) {
    case 'heading':
      return `${'#'.repeat(Math.min(6, (block.level ?? 1) + headingShift))} ${runs}`;
    case 'bullet':
      return `- ${runs}`;
    case 'number':
      return `${number}. ${runs}`;
    case 'check':
      return `- [${block.checked ? 'x' : ' '}] ${runs}`;
    default:
      return block.runs.length > 0 ? escapeLineStart(runs) : '';
  }
}

/**
 * Compact Markdown (the `text` of text boxes and notes) as Obsidian Markdown lines. Headings move
 * down `headingShift` levels so they sit under the page's own heading. Empty lines are dropped.
 */
export function richTextLines(markdown: string, headingShift = 1): string[] {
  const lines: string[] = [];
  let number = 0;
  for (const block of parseRichText(markdown)) {
    number = block.kind === 'number' ? number + 1 : 0;
    const line = blockLine(block, number, headingShift);
    if (line.trim() !== '') lines.push(line);
  }
  return lines;
}

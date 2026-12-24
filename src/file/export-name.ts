// What a file made on the canvas is called. The editor names it after the document's title
// (`untitled-page-1.png`), which stays as it was when the note is renamed and keeps only a-z and
// 0-9. In a vault the note's name is the one people know, so it takes the title's place.

import { slugify } from '@devella/core';

/** The longest file name most file systems take, in bytes, less room for a number (` 12`). */
const MAX_BYTES = 255 - 4;

const bytes = (text: string) => new TextEncoder().encode(text).length;

/** `text` without its last characters, so that it is `max` bytes at most. */
function cut(text: string, max: number): string {
  const chars = [...text];
  while (bytes(chars.join('')) > max) chars.pop();
  return chars.join('').trimEnd();
}

/**
 * `proposed`, the editor's name for a file, with `note` (the note's name) in place of `title` (the
 * document's): `Trip-page-1.png`, `Trip.devella`. A name that does not start with the title is
 * returned as it is.
 */
export function exportName(proposed: string, title: string, note: string): string {
  // As the editor does for a title with nothing to keep, such as one in Japanese.
  const start = slugify(title) || 'untitled';
  const rest = proposed.slice(start.length);
  if (!proposed.startsWith(start) || !/^[-.]/.test(rest)) return proposed;
  return cut(note, MAX_BYTES - bytes(rest)) + rest;
}

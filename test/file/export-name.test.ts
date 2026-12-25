import { createTranslator, exportFileName } from '@devella/core';
import { describe, expect, it } from 'vitest';
import { exportName } from '../../src/file/export-name';
import { sheet } from './fixtures';

const t = createTranslator();
/** The editor's own name for a picture of the first page. */
const pageOf = (title: string, page = 'Page 1') =>
  exportFileName({ title, scope: 'page', format: 'png', sheet: sheet('p1', page, 0), index: 0 }, t);

describe('exportName', () => {
  it("puts the note's name in place of the document's title", () => {
    expect(exportName(pageOf('Untitled'), 'Untitled', 'Trip')).toBe('Trip-page-1.png');
    expect(exportName('untitled.devella', 'Untitled', 'Trip')).toBe('Trip.devella');
  });

  it.each([
    ['pages', 'pdf', false, 'Trip-all-pages.pdf'],
    ['pages', 'png', true, 'Trip-all-pages.zip'],
    ['selection', 'jpg', false, 'Trip-selection.jpg'],
    ['canvas', 'pdf', false, 'Trip-canvas.pdf'],
  ] as const)('keeps what is exported and its format (%s, %s)', (scope, format, zip, name) => {
    const proposed = exportFileName({ title: 'Road trip 2026', scope, format, zip }, t);
    expect(exportName(proposed, 'Road trip 2026', 'Trip')).toBe(name);
  });

  it("keeps the note's capitals, spaces, accents and dots", () => {
    const title = 'Résumé v1.5';
    expect(exportName(pageOf(title), title, title)).toBe('Résumé v1.5-page-1.png');
  });

  it.each(['日本旅行', 'رحلة', ''])(
    'knows the name of a title with nothing to keep (%s)',
    (title) => {
      expect(exportName(pageOf(title), title, '日本旅行')).toBe('日本旅行-page-1.png');
    },
  );

  it('takes the title only at the start, once', () => {
    expect(exportName(pageOf('Trip', 'Trip'), 'Trip', 'Holiday')).toBe('Holiday-trip.png');
  });

  it('leaves a name alone that does not start with the title', () => {
    expect(exportName('plan-page-1.png', 'Trip', 'Holiday')).toBe('plan-page-1.png');
    expect(exportName('tripod-page-1.png', 'Trip', 'Holiday')).toBe('tripod-page-1.png');
  });

  it.each([['a'.repeat(240)], ['日'.repeat(80)], ['🌸'.repeat(60)]])(
    'cuts a long name, between characters, to what a file name can hold',
    (note) => {
      const rest = `-${'p'.repeat(79)}.png`;
      const name = exportName(pageOf('Trip', 'p'.repeat(79)), 'Trip', note);
      const size = new TextEncoder().encode(name).length;
      expect(size).toBeLessThanOrEqual(251);
      expect(size).toBeGreaterThan(247);
      expect(name.endsWith(rest)).toBe(true);
      expect(note.startsWith(name.slice(0, -rest.length))).toBe(true);
      // No half of a character that takes two code units.
      expect(name).not.toMatch(/\p{Cs}/u);
    },
  );
});

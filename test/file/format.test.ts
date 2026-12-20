import { createEmptyDocument, SCHEMA_VERSION } from '@devella/core';
import { describe, expect, it } from 'vitest';
import {
  DevellaFileError,
  isDevellaMarkdown,
  parseDevellaMarkdown,
  writeDevellaMarkdown,
} from '../../src/file/format';
import { documentWith, sampleDocument, sheet, text } from './fixtures';

function problemOf(source: string): string {
  try {
    parseDevellaMarkdown(source);
  } catch (error) {
    if (error instanceof DevellaFileError) return error.problem;
    throw error;
  }
  return 'none';
}

describe('writeDevellaMarkdown', () => {
  it('writes frontmatter, the searchable text and the JSON block, in that order', () => {
    const file = writeDevellaMarkdown(sampleDocument());
    expect(file.startsWith('---\ndevella-plugin: parsed\n---\n\n# First page\n')).toBe(true);
    const textAt = file.indexOf('Buy paper');
    const dataAt = file.indexOf('```json\n');
    expect(textAt).toBeGreaterThan(0);
    expect(dataAt).toBeGreaterThan(textAt);
    expect(file.endsWith('```\n%%\n')).toBe(true);
  });

  it('keeps frontmatter keys the user added and sets its own key', () => {
    const previous =
      '---\ntags: [school, maths]\naliases:\n  - Algebra\ndevella-plugin: old\n---\n\nold text\n';
    const file = writeDevellaMarkdown(sampleDocument(), previous);
    expect(
      file.startsWith(
        '---\ntags: [school, maths]\naliases:\n  - Algebra\ndevella-plugin: parsed\n---\n',
      ),
    ).toBe(true);
    expect(file).not.toContain('old text');
  });

  it('adds its key to frontmatter that does not have it yet', () => {
    const file = writeDevellaMarkdown(sampleDocument(), '---\ntags: [a]\n---\nbody');
    expect(file.startsWith('---\ndevella-plugin: parsed\ntags: [a]\n---\n')).toBe(true);
  });

  it('writes an empty document as frontmatter and data only', () => {
    const file = writeDevellaMarkdown(createEmptyDocument('Empty'));
    expect(file.startsWith('---\ndevella-plugin: parsed\n---\n\n%%\n')).toBe(true);
    expect(parseDevellaMarkdown(file).title).toBe('Empty');
  });

  it('keeps the document on one line, even with line separators in its text', () => {
    const doc = documentWith([], [text('t', null, 0, 'a\u2028b\u2029c')]);
    const file = writeDevellaMarkdown(doc);
    const json = file.split('```json\n')[1]?.split('\n```')[0] ?? '';
    expect(json).not.toMatch(/[\n\u2028\u2029]/);
    expect(parseDevellaMarkdown(file)).toEqual(doc);
  });
});

describe('parseDevellaMarkdown', () => {
  it('reads back the document it wrote', () => {
    const doc = sampleDocument();
    expect(parseDevellaMarkdown(writeDevellaMarkdown(doc))).toEqual(doc);
  });

  it('ignores the text part, however it was edited by hand', () => {
    const doc = sampleDocument();
    const file = writeDevellaMarkdown(doc)
      .replace('Buy paper', 'Buy a boat')
      .replace('# First page', '# Renamed\n\nA new paragraph\n\n```json\n{"not": "this"}\n```');
    expect(parseDevellaMarkdown(file)).toEqual(doc);
  });

  it('is not misled by fences, comments or HTML typed into blocks', () => {
    const tricky = '```json\n{"broken": true\n%% hidden\n<!-- comment\n~~~\n$$';
    const doc = documentWith([sheet('s1', 'Page', 0)], [text('t', 's1', 0, tricky)]);
    const file = writeDevellaMarkdown(doc);
    const textPart = file.slice(0, file.lastIndexOf('%%\n## '));
    expect(textPart).not.toMatch(/^(```|~~~|%%|<!--|\$\$)/m);
    expect(parseDevellaMarkdown(file)).toEqual(doc);
  });

  it('reads Windows line endings and a byte-order mark', () => {
    const doc = sampleDocument();
    const file = `\uFEFF${writeDevellaMarkdown(doc).replace(/\n/g, '\r\n')}`;
    expect(isDevellaMarkdown(file)).toBe(true);
    expect(parseDevellaMarkdown(file)).toEqual(doc);
  });

  it('migrates an older schema version through core', () => {
    const v1 = {
      ...createEmptyDocument('Old notes'),
      schemaVersion: 1,
      elements: [text('t', null, 0, 'Old words')],
    };
    const file = `---\ndevella-plugin: parsed\n---\n\n%%\n\`\`\`json\n${JSON.stringify(v1)}\n\`\`\`\n%%\n`;
    const doc = parseDevellaMarkdown(file);
    expect(doc.schemaVersion).toBe(SCHEMA_VERSION);
    expect(doc.elements[0]).toMatchObject({ id: 't', text: 'Old words' });
  });

  it('reports a note that is not a Devella notebook', () => {
    expect(problemOf('# Just a note\n')).toBe('not-devella');
    expect(problemOf('---\ntags: [a]\n---\n```json\n{}\n```\n')).toBe('not-devella');
    expect(isDevellaMarkdown('# Just a note\n')).toBe(false);
  });

  it('reports a notebook without its data block', () => {
    expect(problemOf('---\ndevella-plugin: parsed\n---\n\n# Page\n')).toBe('no-data');
    expect(problemOf('---\ndevella-plugin: parsed\n---\n```json\n{"a": 1}\n')).toBe('no-data');
  });

  it('reports a broken JSON block instead of opening an empty document', () => {
    const broken = writeDevellaMarkdown(sampleDocument()).replace(/```json\n\{/, '```json\n{,');
    expect(problemOf(broken)).toBe('broken-json');
    expect(() => parseDevellaMarkdown(broken)).toThrow(/not valid JSON/);
  });

  it('reports JSON that is not a document, with core’s issues', () => {
    const file = '---\ndevella-plugin: parsed\n---\n```json\n{"schemaVersion": 2, "id": 5}\n```\n';
    expect(problemOf(file)).toBe('invalid-document');
    try {
      parseDevellaMarkdown(file);
    } catch (error) {
      expect(error).toBeInstanceOf(DevellaFileError);
      expect((error as DevellaFileError).issues.length).toBeGreaterThan(0);
    }
  });
});

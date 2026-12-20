import { plainToMarkdown } from '@devella/core';
import { describe, expect, it } from 'vitest';
import { escapeInline, escapeLine, linkableName, richTextLines } from '../../src/file/markdown';
import { elementLines, searchableText } from '../../src/file/searchable-text';
import { documentWith, sampleDocument, sheet, table, text } from './fixtures';

describe('searchableText', () => {
  it('writes every page in page order with its blocks top to bottom, then the canvas', () => {
    expect(searchableText(sampleDocument())).toBe(
      [
        '# First page',
        '## Plan\nSee **this** and [[#Second page|the next page]]',
        'Lower block',
        '# Second page',
        'Errands\n- [x] Buy paper\n- [ ] Call [[Mum]]',
        '| Name | Type |\n| --- | --- |\n| id | int |',
        '# Canvas',
        'On the canvas #idea',
      ].join('\n\n'),
    );
  });

  it('keeps a page without words as a heading, so links to it still land', () => {
    const doc = documentWith([sheet('s1', 'Empty', 0)], []);
    expect(searchableText(doc)).toBe('# Empty');
  });
});

describe('richTextLines', () => {
  it('writes lists, checklists and numbered items as Markdown', () => {
    expect(richTextLines('• one\n1. first\n1. second\n☑ done\n☐ open\n\nafter')).toEqual([
      '- one',
      '1. first',
      '2. second',
      '- [x] done',
      '- [ ] open',
      'after',
    ]);
  });

  it('writes highlights as Obsidian highlights and web links as Markdown links', () => {
    expect(richTextLines('a ==marked== [site](https://example.com/a?b=1)')).toEqual([
      'a ==marked== [site](<https://example.com/a?b=1>)',
    ]);
  });

  it('keeps the words of a page link whose name a heading link can not reach', () => {
    expect(richTextLines('[go](#Q1%3A%20plan)')).toEqual(['go']);
  });

  it('moves headings under the page heading', () => {
    expect(richTextLines('# XL\n#### S')).toEqual(['## XL', '##### S']);
  });

  it('escapes paragraphs that would start a list, heading, quote or rule', () => {
    expect(richTextLines(plainToMarkdown('- not a list\n# not a heading'))).toEqual([
      '\\- not a list',
      '\\# not a heading',
    ]);
    expect(escapeLine('> quote')).toBe('\\> quote');
    expect(escapeLine('---')).toBe('\\---');
    expect(escapeLine('3. third')).toBe('3\\. third');
    expect(escapeLine('#tag stays a tag')).toBe('#tag stays a tag');
  });
});

describe('escapeInline', () => {
  it('escapes what could open a fence, comment, HTML or math block', () => {
    expect(escapeInline('```')).toBe('\\`\\`\\`');
    expect(escapeInline('%% x')).toBe('%\\% x');
    expect(escapeInline('<div>')).toBe('\\<div>');
    expect(escapeInline('$$')).toBe('\\$\\$');
    expect(escapeInline('~~~')).toBe('~\\~~');
  });

  it('keeps wikilinks and tags', () => {
    expect(escapeInline('[[Note]] #tag')).toBe('[[Note]] #tag');
  });
});

describe('elementLines', () => {
  it('gives a table without a header row an empty one and escapes pipes', () => {
    const el = table('b', null, 0, [['a|b', 'c']], false);
    expect(elementLines(el)).toEqual(['|  |  |', '| --- | --- |', '| a\\|b | c |']);
  });

  it('writes nothing for a block without words', () => {
    expect(elementLines(text('t', null, 0, ''))).toEqual([]);
    expect(elementLines(table('b', null, 0, [['', '']]))).toEqual([]);
  });

  it('only links to pages whose names make a reachable heading', () => {
    expect(linkableName('Second page')).toBe(true);
    expect(linkableName('Q1: plan')).toBe(false);
    expect(linkableName(' padded')).toBe(false);
  });
});

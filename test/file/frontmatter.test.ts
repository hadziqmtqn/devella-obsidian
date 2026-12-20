import { describe, expect, it } from 'vitest';
import { hasDevellaKey, splitFrontmatter, withDevellaKey } from '../../src/file/frontmatter';

describe('frontmatter', () => {
  it('splits frontmatter from the body', () => {
    expect(splitFrontmatter('---\na: 1\n---\nbody')).toEqual({ yaml: 'a: 1', body: 'body' });
    expect(splitFrontmatter('---\na: 1\n...\nbody')).toEqual({ yaml: 'a: 1', body: 'body' });
  });

  it('treats an unclosed or late fence as no frontmatter', () => {
    expect(splitFrontmatter('---\na: 1\nbody').yaml).toBeNull();
    expect(splitFrontmatter('text\n---\na: 1\n---\n').yaml).toBeNull();
  });

  it('finds the key, quoted or not, but not as part of another key', () => {
    expect(hasDevellaKey('tags: []\ndevella-plugin: parsed')).toBe(true);
    expect(hasDevellaKey('"devella-plugin": parsed')).toBe(true);
    expect(hasDevellaKey('my-devella-plugin: parsed')).toBe(false);
    expect(hasDevellaKey(null)).toBe(false);
  });

  it('sets the key without touching the other lines', () => {
    expect(withDevellaKey(null)).toBe('devella-plugin: parsed');
    expect(withDevellaKey('a: 1\ndevella-plugin: x\nb: 2')).toBe(
      'a: 1\ndevella-plugin: parsed\nb: 2',
    );
  });
});

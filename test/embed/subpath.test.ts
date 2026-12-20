import { describe, expect, it } from 'vitest';
import { subpathOf } from '../../src/embed/subpath';

const embed = (src: string | null) =>
  ({ getAttribute: (name: string) => (name === 'src' ? src : null) }) as unknown as HTMLElement;

describe('subpathOf', () => {
  it('reads the page name after #', () => {
    expect(subpathOf(embed('Lecture.devella.md#Week 2'))).toBe('Week 2');
  });

  it('is undefined without one', () => {
    expect(subpathOf(embed('Lecture.devella.md'))).toBeUndefined();
    expect(subpathOf(embed('Lecture.devella.md#  '))).toBeUndefined();
    expect(subpathOf(embed(null))).toBeUndefined();
  });
});

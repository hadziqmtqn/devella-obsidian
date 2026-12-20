import { describe, expect, it } from 'vitest';
import { assetFileName, baseName } from '../../src/assets/names';

describe('assetFileName', () => {
  it('names a file from the first 16 digits of the asset id and its type', () => {
    const id = 'ABCDEF0123456789'.padEnd(64, 'f');
    expect(assetFileName(id, 'image/webp')).toBe('devella-abcdef0123456789.webp');
    expect(assetFileName(id, 'image/jpeg')).toBe('devella-abcdef0123456789.jpg');
    expect(assetFileName(id, 'image/svg+xml')).toBe('devella-abcdef0123456789.svg');
  });
});

describe('baseName', () => {
  it('takes the last part of a vault path', () => {
    expect(baseName('a/b/c.webp')).toBe('c.webp');
    expect(baseName('c.webp')).toBe('c.webp');
  });
});

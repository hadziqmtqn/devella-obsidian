import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

const json = (file: string) => JSON.parse(readFileSync(file, 'utf8'));
const manifest = json('manifest.json');
const versions: Record<string, string> = json('versions.json');

// Rules from Obsidian's submission requirements for the Community directory.
describe('manifest.json', () => {
  it('has an id without "obsidian"', () => {
    expect(manifest.id).toBe('devella');
    expect(manifest.id).not.toMatch(/obsidian/i);
  });

  it('has an x.y.z version listed in versions.json with its minAppVersion', () => {
    expect(manifest.version).toMatch(/^\d+\.\d+\.\d+$/);
    expect(manifest.minAppVersion).toMatch(/^\d+\.\d+\.\d+$/);
    expect(versions[manifest.version]).toBe(manifest.minAppVersion);
  });

  it('has a short description that ends with a period and has no emoji', () => {
    expect(manifest.description.length).toBeLessThanOrEqual(250);
    expect(manifest.description).toMatch(/\.$/);
    expect(manifest.description).not.toMatch(/\p{Extended_Pictographic}/u);
  });

  it('runs on mobile too (no Node or Electron APIs)', () => {
    expect(manifest.isDesktopOnly).toBe(false);
  });
});

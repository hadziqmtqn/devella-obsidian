import { iconSvg, readIconPack, resolveIcon } from '@devella/core';
import { describe, expect, it } from 'vitest';
import { lucidePack } from '../../src/icons/lucide';

const svg = (id: string, d: string) =>
  `<svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" ` +
  `stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" ` +
  `class="svg-icon ${id}"><path d="${d}"/></svg>`;

/** Obsidian's registry: Lucide icons, old names of them, and icons of its own. */
const drawings: Record<string, string> = {
  'lucide-circle-alert': 'M1 1h1',
  'lucide-alert-circle': 'M1 1h1',
  'lucide-heart': 'M2 9.5a5.5 5.5 0 0 1 9 -3',
  'right-triangle': 'M8 8h8',
};
const registry = {
  ids: () => [...Object.keys(drawings), 'lucide-gone'],
  svg: (id: string) => (drawings[id] ? svg(id, drawings[id]) : null),
};
const noPause = async () => {};

describe('lucidePack', () => {
  it("takes Obsidian's Lucide icons, without its own, and says their licence", async () => {
    const pack = readIconPack(await lucidePack(registry, noPause));
    expect(pack.prefix).toBe('lucide');
    expect(Object.keys(pack.icons)).toEqual(['circle-alert', 'heart']);
    expect(pack.info?.license?.spdx).toBe('ISC');
    expect(pack.info?.author?.name).toBe('Lucide Contributors');
  });

  it('keeps another name of the same drawing as an alias', async () => {
    const pack = readIconPack(await lucidePack(registry, noPause));
    expect(pack.aliases).toEqual({ 'alert-circle': { parent: 'circle-alert' } });
  });

  it('keeps the drawing: its box, its outline style and the ink colour', async () => {
    const icon = resolveIcon(readIconPack(await lucidePack(registry, noPause)), 'heart');
    expect(icon).toMatchObject({ left: 0, top: 0, width: 24, height: 24 });
    const drawn = icon ? iconSvg(icon) : '';
    expect(drawn).toContain('viewBox="0 0 24 24"');
    expect(drawn).toContain('fill="none"');
    expect(drawn).toContain('stroke="currentColor"');
    expect(drawn).toContain('stroke-width="2"');
    expect(drawn).toContain(drawings['lucide-heart']);
  });

  it('is null when Obsidian has no Lucide icons', async () => {
    expect(await lucidePack({ ids: () => ['right-triangle'], svg: registry.svg }, noPause)).toBe(
      null,
    );
  });
});

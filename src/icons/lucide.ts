// Obsidian's own Lucide icons as an icon pack for the Library: nothing is downloaded or bundled,
// the drawings are the ones Obsidian ships (`getIconIds`, `getIcon`), so the set is as new as the
// app is. Obsidian keeps an icon's old names as icons of their own; here they become aliases, so
// each drawing is listed once and found by all its names. No Obsidian import, so it is tested on
// its own.

import { type IconifyAlias, type IconifyIcon, type IconifyJSON, svgToIcon } from '@devella/core';

export const LUCIDE_PREFIX = 'lucide';
/** What the ids of Lucide icons start with in Obsidian; its other icons are its own. */
const ID_PREFIX = 'lucide-';
/** How long a slice of the work may keep the window busy, ms. */
const SLICE_MS = 8;

/** Where the drawings come from: Obsidian's icon registry. */
export interface IconRegistry {
  ids(): string[];
  /** Icon `id` as SVG text, or null when there is none. */
  svg(id: string): string | null;
}

/**
 * The Lucide pack from `registry`, or null when it has no Lucide icons. About 1,900 icons are read,
 * which takes a few hundred ms on a slow machine, so it is done in slices with a `pause` between.
 */
export async function lucidePack(
  registry: IconRegistry,
  pause: () => Promise<void>,
): Promise<IconifyJSON | null> {
  const icons: Record<string, IconifyIcon> = {};
  const aliases: Record<string, IconifyAlias> = {};
  /** The first name of each drawing. */
  const drawn = new Map<string, string>();
  let started = performance.now();
  for (const id of registry.ids()) {
    if (!id.startsWith(ID_PREFIX)) continue;
    const name = id.slice(ID_PREFIX.length);
    const svg = registry.svg(id);
    const icon = svg && svgToIcon(svg);
    if (icon) {
      const parent = drawn.get(icon.body);
      if (parent) aliases[name] = { parent };
      else {
        drawn.set(icon.body, name);
        icons[name] = icon;
      }
    }
    if (performance.now() - started > SLICE_MS) {
      await pause();
      started = performance.now();
    }
  }
  if (drawn.size === 0) return null;
  return {
    prefix: LUCIDE_PREFIX,
    info: {
      name: 'Lucide',
      author: { name: 'Lucide Contributors', url: 'https://github.com/lucide-icons/lucide' },
      license: {
        title: 'ISC',
        spdx: 'ISC',
        url: 'https://github.com/lucide-icons/lucide/blob/main/LICENSE',
      },
    },
    icons,
    aliases,
  };
}

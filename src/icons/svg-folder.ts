// Makes an icon pack from the SVG files in a vault folder (its subfolders too) and keeps it with
// the user's other packs; open notebooks see it at once (pack-store.ts). The SVG files stay as they
// are: the pack is a cleaned copy of them.

import {
  type IconPackStore,
  MAX_PACK_ICONS,
  MAX_SVG_BYTES,
  type NamedBlob,
  packFromSvgFiles,
  packPrefixFor,
  type SvgSanitizer,
} from '@devella/core';
import type { TAbstractFile, TFile, TFolder, Vault } from 'obsidian';

const isFolder = (file: TAbstractFile): file is TFolder => 'children' in file;
const isSvg = (file: TAbstractFile): file is TFile =>
  'extension' in file &&
  typeof file.extension === 'string' &&
  file.extension.toLowerCase() === 'svg';

/** Whether `folder` or a folder in it has an SVG file (stops at the first). */
export function hasSvgFiles(folder: TFolder): boolean {
  return folder.children.some((child) => (isFolder(child) ? hasSvgFiles(child) : isSvg(child)));
}

/** The SVG files in `folder` and its subfolders, by path. */
export function svgFilesIn(folder: TFolder): TFile[] {
  return folder.children
    .flatMap((child) => (isFolder(child) ? svgFilesIn(child) : isSvg(child) ? [child] : []))
    .sort((a, b) => a.path.localeCompare(b.path));
}

export interface FolderPackResult {
  /** How many icons the new pack has; 0: no file could be used and no pack was made. */
  icons: number;
  /** SVG files left out: too large, damaged, a name twice, or past the most a pack takes. */
  skipped: number;
}

/** Makes a pack called `name` from the SVG files in `folder` and puts it in `store`. */
export async function packFromFolder(
  vault: Vault,
  folder: TFolder,
  name: string,
  store: IconPackStore,
  sanitize: SvgSanitizer,
): Promise<FolderPackResult> {
  const files = svgFilesIn(folder);
  // Files a pack would not take are not even read.
  const usable = files.filter((file) => file.stat.size <= MAX_SVG_BYTES).slice(0, MAX_PACK_ICONS);
  const blobs: NamedBlob[] = [];
  for (const file of usable) {
    const blob = new Blob([await vault.cachedRead(file)], { type: 'image/svg+xml' });
    blobs.push(Object.assign(blob, { name: file.name }));
  }
  const prefix = packPrefixFor(name, await store.list());
  const { pack } = await packFromSvgFiles(blobs, { prefix, name, sanitize });
  if (!pack) return { icons: 0, skipped: files.length };
  await store.put(pack);
  const icons = Object.keys(pack.icons).length;
  return { icons, skipped: files.length - icons };
}

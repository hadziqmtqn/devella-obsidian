// Writes a file made from a notebook (an export, a `.devella` file) into the vault next to its
// note, under a free name: an older file is never replaced.

import type { TFile, Vault } from 'obsidian';
import { newFilePath } from './new-path';

/**
 * The paths being written (lower case). The vault does not know a file before it is complete, and
 * Obsidian looks whether a path is free some time before it writes there, so of two saves with the
 * same name at the same time one would replace the other.
 */
const writing = new Set<string>();

/**
 * Saves `file` as `fileName` in the folder of `note`, or with a number (`plan 1.png`) when the name
 * is taken, and returns its path. Rejects when it can't be written.
 */
export async function saveBeside(
  vault: Vault,
  note: TFile,
  fileName: string,
  file: Blob,
): Promise<string> {
  const folder = note.parent ?? vault.getRoot();
  // Most file systems take `Plan.png` and `plan.png` for the same file; the vault does not.
  const names = new Set(folder.children.map(({ path }) => path.toLowerCase()));
  const dot = fileName.lastIndexOf('.');
  const path = newFilePath(
    folder.path,
    fileName.slice(0, dot),
    fileName.slice(dot),
    (candidate) => {
      const key = candidate.toLowerCase();
      return names.has(key) || writing.has(key);
    },
  );
  const key = path.toLowerCase();
  writing.add(key);
  try {
    await vault.createBinary(path, await file.arrayBuffer());
  } finally {
    writing.delete(key);
  }
  return path;
}

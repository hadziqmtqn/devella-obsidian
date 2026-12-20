// Where a new file goes. A notebook: `Untitled.devella.md`, or `Untitled 1.devella.md` and so on when the
// name is taken, in the chosen folder. No Obsidian API, so it is tested on its own.

import { DEVELLA_MARKDOWN_EXTENSION } from './format';

/**
 * The first free path for a file called `name` + `extension` (with its dot) in `folder` (a vault
 * path, `''` or `/` for the vault's root): `name`, then `name 1`, `name 2`… `taken` says whether a
 * path is in use.
 */
export function newFilePath(
  folder: string,
  name: string,
  extension: string,
  taken: (path: string) => boolean,
): string {
  const dir = folder === '' || folder === '/' ? '' : `${folder.replace(/\/+$/, '')}/`;
  for (let n = 0; ; n++) {
    const path = `${dir}${n === 0 ? name : `${name} ${n}`}${extension}`;
    if (!taken(path)) return path;
  }
}

/** The first free path for a notebook called `name` in `folder`, as `newFilePath`. */
export function newNotebookPath(folder: string, name: string, taken: (path: string) => boolean) {
  return newFilePath(folder, name, DEVELLA_MARKDOWN_EXTENSION, taken);
}

/** A notebook's name as tabs show it: the file name without `.devella.md`. */
export function notebookName(fileName: string): string {
  return fileName.endsWith(DEVELLA_MARKDOWN_EXTENSION)
    ? fileName.slice(0, -DEVELLA_MARKDOWN_EXTENSION.length)
    : fileName.replace(/\.md$/, '');
}

// The names of image files a notebook keeps in the vault. No Obsidian API, so it is tested on its
// own.

const EXTENSIONS: Record<string, string> = {
  'image/webp': 'webp',
  'image/png': 'png',
  'image/jpeg': 'jpg',
  'image/gif': 'gif',
  'image/svg+xml': 'svg',
};

/** How many hex digits of the asset id (SHA-256) a file name keeps: 64 bits, plenty per vault. */
const ID_DIGITS = 16;

/**
 * The file name of asset `id` (its SHA-256, hex) of type `mime`: `devella-<first 16 digits>.webp`.
 * The same picture always gets the same name, so it is stored once and found again by name.
 */
export function assetFileName(id: string, mime: string): string {
  return `devella-${id.slice(0, ID_DIGITS).toLowerCase()}.${EXTENSIONS[mime] ?? 'bin'}`;
}

/** The last part of vault path `path`. */
export function baseName(path: string): string {
  return path.slice(path.lastIndexOf('/') + 1);
}

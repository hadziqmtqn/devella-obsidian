// Keeps a notebook's pictures as files in the vault, in the attachment folder Obsidian's settings
// choose for the note ("Default location for new attachments"), so a vault that is synced,
// backed up or moved keeps them. The document records each picture's vault path (its `ref`).
//
// A file is named from the asset id (names.ts), so the same picture is stored once per vault, and
// a picture whose path no longer holds it (the file was moved, or the note moved and its
// attachments with it) is found again by name. Files are never deleted here: no `retain`, so
// deleting a picture and undoing it keeps its file, and nothing is cleaned up without the user.

import type { AssetStore } from '@devella/core';
import type { App, TFile } from 'obsidian';
import { assetFileName, baseName } from './names';

/**
 * A store for the notebook at `notePath()` (read each time, so it follows renames and moves).
 */
export function vaultAssetStore(app: App, notePath: () => string): AssetStore {
  const byName = (name: string): TFile | null =>
    app.vault.getFiles().find((file) => file.name === name) ?? null;

  const find = (ref: string): TFile | null => app.vault.getFileByPath(ref) ?? byName(baseName(ref));

  return {
    kind: 'vault',
    async put(file, meta) {
      const name = assetFileName(meta.hash, meta.mime);
      const existing = byName(name);
      if (existing) return existing.path;
      const path = await app.fileManager.getAvailablePathForAttachment(name, notePath());
      const created = await app.vault.createBinary(path, await file.arrayBuffer());
      return created.path;
    },
    async get(ref) {
      const file = find(ref);
      if (!file) return null;
      const data = await app.vault.readBinary(file);
      return new Blob([data], { type: mimeOf(file.extension) });
    },
  };
}

const MIME: Record<string, string> = {
  webp: 'image/webp',
  png: 'image/png',
  jpg: 'image/jpeg',
  jpeg: 'image/jpeg',
  gif: 'image/gif',
  svg: 'image/svg+xml',
};

function mimeOf(extension: string): string {
  return MIME[extension.toLowerCase()] ?? 'application/octet-stream';
}

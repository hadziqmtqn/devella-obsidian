// What the editor needs to take pictures in the Obsidian view: the vault store, the image Web
// Worker of `@devella/web` (made from a Blob URL; main.ts starts one for all tabs) and its
// DOMPurify SVG sanitizer. SVG is kept as a file and shown as an image, never put into
// the page.

import type { ImageOptions, ImageProcessor } from '@devella/core';
import { domPurifySvgSanitizer } from '@devella/web';
import type { App } from 'obsidian';
import { vaultAssetStore } from './vault-store';

/**
 * Image options for the notebook at `notePath()`; `view` is the window the canvas is in (a popout
 * window has its own DOM for the sanitizer).
 */
export function vaultImageOptions(
  app: App,
  notePath: () => string,
  view: Window,
  imageProcessor: ImageProcessor,
): ImageOptions {
  return {
    assets: vaultAssetStore(app, notePath),
    imageProcessor,
    svgSanitizer: domPurifySvgSanitizer(
      // A browser window has the DOM classes DOMPurify needs; Obsidian's Window type omits them.
      view as unknown as Parameters<typeof domPurifySvgSanitizer>[0],
    ),
  };
}

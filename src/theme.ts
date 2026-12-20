// The canvas follows Obsidian's light or dark theme. The paper colours are the notebook's own and
// do not change with it.

import type { Tone } from '@devella/core';

/** Obsidian's theme in `doc`: its body has `theme-dark` or `theme-light`. */
export function obsidianTheme(doc: Document): Tone {
  return doc.body.classList.contains('theme-dark') ? 'dark' : 'light';
}

// Mounts a Devella editor inside an Obsidian view.
//
// The editor lives in a shadow root of its own, so Obsidian's global styles (buttons, inputs,
// scrollbars) and the active theme's CSS do not reach the canvas UI, and the editor's styles do
// not leak into Obsidian.

import { createEditor, type Editor, type EditorOptions } from '@devella/core';

const HOST_STYLE = `
:host { display: block; position: relative; width: 100%; height: 100%; overflow: hidden; }
.root { position: absolute; inset: 0; }
`;

export interface MountedCanvas {
  editor: Editor;
  /** The element that holds the shadow root; focus anywhere in the canvas shows as this. */
  host: HTMLElement;
  /** Destroys the editor and empties `parent`. */
  destroy(): void;
}

export function mountCanvas(parent: HTMLElement, options: EditorOptions = {}): MountedCanvas {
  const doc = parent.ownerDocument;
  const host = doc.createElement('div');
  host.className = 'devella-host';
  const shadow = host.attachShadow({ mode: 'open' });
  const style = doc.createElement('style');
  style.textContent = HOST_STYLE;
  const root = doc.createElement('div');
  root.className = 'root';
  shadow.append(style, root);
  parent.append(host);

  const editor = createEditor(root, options);
  return {
    editor,
    host,
    destroy() {
      editor.destroy();
      host.remove();
    },
  };
}

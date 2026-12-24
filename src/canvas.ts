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
  /** Ends what is being typed, as a press outside the canvas does (see `endTyping`). */
  endTyping(): void;
  /** Destroys the editor and empties `parent`. */
  destroy(): void;
}

/**
 * Ends what is being typed in the editor inside `root`, as a press outside the canvas does: the
 * text is kept, and a text box left empty is removed.
 */
export function endTyping(root: ShadowRoot, editor: Pick<Editor, 'getActivity'>): void {
  // Taking focus away makes the browser finish a word still being composed (a phone's keyboard,
  // Japanese input) before the edit ends. A name typed in the canvas's own UI is kept this way too.
  (root.activeElement as HTMLElement | null)?.blur();
  if (editor.getActivity().typing === null) return;
  // A closing tab is out of the page already, so nothing in it has focus to lose, and WebKit
  // (iPhone, iPad) does not tell the text field that it lost it.
  root
    .querySelector('[data-devella-text-editor]:not([hidden])')
    ?.dispatchEvent(new FocusEvent('blur'));
}

export function mountCanvas(parent: HTMLElement, options: EditorOptions = {}): MountedCanvas {
  const host = parent.createDiv({ cls: 'devella-host' });
  const shadow = host.attachShadow({ mode: 'open' });
  // styles.css does not reach into the shadow root, so its few rules go in as a constructed
  // style sheet. A sheet belongs to one document, and moving the view to another window (a popout)
  // drops it, so it is made again in the new window.
  const adoptStyle = (win: Window) => {
    const { CSSStyleSheet: WindowSheet } = win as unknown as {
      CSSStyleSheet: typeof CSSStyleSheet;
    };
    const sheet = new WindowSheet();
    sheet.replaceSync(HOST_STYLE);
    shadow.adoptedStyleSheets = [sheet];
  };
  adoptStyle(host.win);
  const stopMigrating = host.onWindowMigrated(adoptStyle);
  const root = shadow.createDiv({ cls: 'root' });

  const editor = createEditor(root, options);
  return {
    editor,
    host,
    endTyping: () => endTyping(shadow, editor),
    destroy() {
      stopMigrating();
      editor.destroy();
      host.remove();
    },
  };
}

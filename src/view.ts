// The Devella view: a canvas in a workspace tab. In this first version it shows an empty,
// unsaved canvas; opening `.devella.md` files comes with the file format (#2, #3).

import { ItemView, type WorkspaceLeaf } from 'obsidian';
import { type MountedCanvas, mountCanvas } from './canvas';
import { t } from './i18n';

export const VIEW_TYPE = 'devella';

export class DevellaView extends ItemView {
  #canvas: MountedCanvas | null = null;

  constructor(leaf: WorkspaceLeaf) {
    super(leaf);
  }

  getViewType(): string {
    return VIEW_TYPE;
  }

  getDisplayText(): string {
    return t('view.title');
  }

  getIcon(): string {
    return 'pen-tool';
  }

  async onOpen(): Promise<void> {
    this.contentEl.empty();
    this.contentEl.addClass('devella-view');
    this.#canvas = mountCanvas(this.contentEl);
  }

  async onClose(): Promise<void> {
    this.#canvas?.destroy();
    this.#canvas = null;
  }
}

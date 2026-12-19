// The plugin's entry point: registers the Devella view and its commands. Each feature lives in its
// own module; this file only wires them together.

import { Plugin } from 'obsidian';
import { t } from './i18n';
import { DevellaView, VIEW_TYPE } from './view';

export default class DevellaPlugin extends Plugin {
  async onload(): Promise<void> {
    this.registerView(VIEW_TYPE, (leaf) => new DevellaView(leaf));

    // No default hotkey (Obsidian's guidelines); the id does not repeat the plugin id.
    this.addCommand({
      id: 'open-canvas',
      name: t('command.openCanvas'),
      callback: () => this.#openCanvas(),
    });
  }

  async #openCanvas(): Promise<void> {
    const leaf = this.app.workspace.getLeaf('tab');
    await leaf.setViewState({ type: VIEW_TYPE, active: true });
    await this.app.workspace.revealLeaf(leaf);
  }
}

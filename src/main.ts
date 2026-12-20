// The plugin's entry point: registers the Devella view, makes notebooks open in it, and adds the
// commands. Each feature lives in its own module; this file only wires them together.

import { imageWorker } from '@devella/web';
import { Plugin } from 'obsidian';
import { registerCommands } from './commands';
import { registerEmbeds } from './embed/embeds';
import { VaultPreferences } from './preferences';
import { DevellaView } from './view';
import { ViewModes } from './view-mode';
import { VIEW_TYPE } from './view-type';

export default class DevellaPlugin extends Plugin {
  #preferences: VaultPreferences | null = null;

  async onload(): Promise<void> {
    // Saved stickers and the UI's other preferences, in the plugin's data file (all tabs share it).
    const preferences = new VaultPreferences({
      load: () => this.loadData(),
      save: (data) => this.saveData(data),
    });
    await preferences.load();
    this.#preferences = preferences;
    this.register(() => void preferences.flush());
    const modes = new ViewModes(this.app);
    // One image worker for every tab; it starts with the first picture imported.
    const imageProcessor = imageWorker();
    this.registerView(
      VIEW_TYPE,
      (leaf) =>
        new DevellaView(leaf, {
          showMarkdown: (target, file) => modes.showMarkdown(target, file),
          imageProcessor,
          preferences,
        }),
    );
    this.register(modes.install());
    registerCommands(this, modes);
    registerEmbeds(this, (file, newTab) => {
      void this.app.workspace.getLeaf(newTab ? 'tab' : false).openFile(file);
    });
  }

  /** The data file changed outside Obsidian (sync from another device). */
  async onExternalSettingsChange(): Promise<void> {
    await this.#preferences?.reload();
  }
}

// The plugin's entry point: registers the Devella view, makes notebooks open in it, and adds the
// commands. Each feature lives in its own module; this file only wires them together.

import { imageWorker } from '@devella/web';
import { Plugin } from 'obsidian';
import { registerCommands } from './commands';
import { PluginData } from './data-file';
import { registerEmbeds } from './embed/embeds';
import { createLibraryIcons } from './icons';
import { VaultPreferences } from './preferences';
import { SettingsStore } from './settings/store';
import { DevellaSettingTab } from './settings/tab';
import { DevellaView } from './view';
import { ViewModes } from './view-mode';
import { VIEW_TYPE } from './view-type';

export default class DevellaPlugin extends Plugin {
  #data: PluginData | null = null;
  #preferences: VaultPreferences | null = null;
  #settings: SettingsStore | null = null;

  async onload(): Promise<void> {
    // One data file for the settings and the UI's preferences; each part writes its own field.
    const data = new PluginData({ load: () => this.loadData(), save: (d) => this.saveData(d) });
    await data.load();
    this.#data = data;
    // Saved stickers and the UI's other preferences (all tabs share them).
    const preferences = new VaultPreferences({
      load: async () => data.snapshot(),
      save: (d) => data.set('preferences', d.preferences),
    });
    await preferences.load();
    this.#preferences = preferences;
    const settings = new SettingsStore(data);
    this.#settings = settings;
    this.addSettingTab(new DevellaSettingTab(this.app, this, settings));
    this.register(() => void preferences.flush());
    const modes = new ViewModes(this.app);
    // One image worker for every tab; it starts with the first picture imported.
    const imageProcessor = imageWorker();
    const icons = createLibraryIcons(this, settings);
    this.registerView(
      VIEW_TYPE,
      (leaf) =>
        new DevellaView(leaf, {
          showMarkdown: (target, file) => modes.showMarkdown(target, file),
          imageProcessor,
          icons,
          preferences,
          settings,
        }),
    );
    this.register(modes.install());
    registerCommands(this, modes, settings);
    registerEmbeds(this, (file, newTab) => {
      void this.app.workspace.getLeaf(newTab ? 'tab' : false).openFile(file);
    });
  }

  /** The data file changed outside Obsidian (sync from another device). */
  async onExternalSettingsChange(): Promise<void> {
    await this.#data?.load();
    await this.#preferences?.reload();
    this.#settings?.reload();
  }
}

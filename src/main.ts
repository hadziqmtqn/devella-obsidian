// The plugin's entry point: registers the Devella view, makes notebooks open in it, and adds the
// commands. Each feature lives in its own module; this file only wires them together.

import { imageWorker } from '@devella/web';
import { Plugin } from 'obsidian';
import { registerCommands } from './commands';
import { DevellaView } from './view';
import { ViewModes } from './view-mode';
import { VIEW_TYPE } from './view-type';

export default class DevellaPlugin extends Plugin {
  async onload(): Promise<void> {
    const modes = new ViewModes(this.app);
    // One image worker for every tab; it starts with the first picture imported.
    const imageProcessor = imageWorker();
    this.registerView(
      VIEW_TYPE,
      (leaf) =>
        new DevellaView(leaf, {
          showMarkdown: (target, file) => modes.showMarkdown(target, file),
          imageProcessor,
        }),
    );
    this.register(modes.install());
    registerCommands(this, modes);
  }
}

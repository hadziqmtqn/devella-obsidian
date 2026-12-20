// The plugin's entry point: registers the Devella view, makes notebooks open in it, and adds the
// commands. Each feature lives in its own module; this file only wires them together.

import { Plugin } from 'obsidian';
import { registerCommands } from './commands';
import { DevellaView } from './view';
import { ViewModes } from './view-mode';
import { VIEW_TYPE } from './view-type';

export default class DevellaPlugin extends Plugin {
  async onload(): Promise<void> {
    const modes = new ViewModes(this.app);
    this.registerView(
      VIEW_TYPE,
      (leaf) =>
        new DevellaView(leaf, { showMarkdown: (target, file) => modes.showMarkdown(target, file) }),
    );
    this.register(modes.install());
    registerCommands(this, modes);
  }
}

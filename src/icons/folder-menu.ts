// "Create Devella icon pack" in the menu of a vault folder that has SVG files.

import type { IconPackStore } from '@devella/core';
import { domPurifySvgSanitizer } from '@devella/web';
import { Notice, type Plugin, TFolder } from 'obsidian';
import { t } from '../i18n';
import { hasSvgFiles, packFromFolder } from './svg-folder';

export function registerFolderMenu(plugin: Plugin, store: IconPackStore): void {
  const { vault, workspace } = plugin.app;

  const make = async (folder: TFolder): Promise<void> => {
    const name = folder.name;
    try {
      const { icons, skipped } = await packFromFolder(
        vault,
        folder,
        name,
        store,
        domPurifySvgSanitizer(),
      );
      const lines =
        icons > 0
          ? [t('notice.iconPackMade', { name, count: icons })]
          : [t('notice.iconPackEmpty', { name })];
      if (icons > 0 && skipped > 0) lines.push(t('notice.iconPackSkipped', { count: skipped }));
      new Notice(lines.join(' '));
    } catch {
      new Notice(t('notice.iconPackFailed', { name }));
    }
  };

  plugin.registerEvent(
    workspace.on('file-menu', (menu, file) => {
      if (!(file instanceof TFolder) || file.isRoot() || !hasSvgFiles(file)) return;
      menu.addItem((item) =>
        item
          .setTitle(t('command.newIconPack'))
          .setIcon('shapes')
          .onClick(() => void make(file)),
      );
    }),
  );
}

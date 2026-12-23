// The Library's icons in Obsidian: Lucide from the app itself, the user's packs in the vault, and
// the Iconify search when it is turned on in the settings. One object per plugin; every Devella
// tab is connected to it.

import type { Editor, IconifyJSON, IconPackStore } from '@devella/core';
import { type Component, getIcon, getIconIds, type Plugin } from 'obsidian';
import { iconPackFolder } from '../settings/settings';
import type { SettingsStore } from '../settings/store';
import { registerFolderMenu } from './folder-menu';
import { lucidePack } from './lucide';
import { followOnlineIcons } from './online';
import { VaultIconPacks } from './pack-store';

export interface LibraryIcons {
  /** Where the user's packs are kept: the `iconPacks` option of every editor. */
  readonly packs: IconPackStore;
  /** Gives the Library of `editor` its icons, for as long as `owner` lives. */
  connect(owner: Component, editor: Editor): void;
}

export function createLibraryIcons(plugin: Plugin, settings: SettingsStore): LibraryIcons {
  const packs = new VaultIconPacks(plugin.app, iconPackFolder(settings.value));
  packs.watch(plugin, (iconFolder) => void settings.update({ iconFolder }));
  plugin.register(settings.onChange((value) => packs.setFolder(iconPackFolder(value))));
  registerFolderMenu(plugin, packs);

  // Read from Obsidian once, when the first notebook opens; every tab gets the same pack.
  let lucide: Promise<IconifyJSON | null> | null = null;
  const readLucide = () => {
    const serializer = new XMLSerializer();
    const svg = (id: string) => {
      const icon = getIcon(id);
      return icon && serializer.serializeToString(icon);
    };
    const pause = () => new Promise<void>((resume) => window.setTimeout(resume, 0));
    return lucidePack({ ids: getIconIds, svg }, pause);
  };

  return {
    packs,
    connect(owner, editor) {
      let open = true;
      owner.register(() => {
        open = false;
      });
      lucide ??= readLucide();
      void lucide.then((pack) => {
        if (open && pack) editor.registerIconPack(pack);
      });
      followOnlineIcons(owner, editor, settings);
    },
  };
}

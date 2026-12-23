// The Iconify search (`@devella/icons-iconify`) in the Library, for users who turn it on in the
// plugin's settings. Off (the default), it is not even registered, so the plugin has nothing that
// could use the network. On, the Library still asks once before the first search, saying where it
// goes. Requests go through Obsidian's `requestUrl`, as its plugin guidelines ask.

import type { Editor } from '@devella/core';
import { registerIconify } from '@devella/icons-iconify';
import { type Component, requestUrl } from 'obsidian';
import type { SettingsStore } from '../settings/store';
import { fetchWith } from './request';

/** Adds the Iconify search to `editor` while the setting is on. */
export function followOnlineIcons(
  owner: Component,
  editor: Pick<Editor, 'registerIconSource'>,
  settings: SettingsStore,
): void {
  let remove: (() => void) | null = null;
  const apply = () => {
    if (settings.value.onlineIcons) {
      remove ??= registerIconify(editor, { fetch: fetchWith(requestUrl) });
    } else {
      remove?.();
      remove = null;
    }
  };
  apply();
  owner.register(settings.onChange(apply));
}

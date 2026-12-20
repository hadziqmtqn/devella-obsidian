// What the settings do to a notebook tab's canvas: the theme it follows (live, as it changes no
// notebook) and the font new text starts with (once, when the tab opens, so an open notebook's
// tools are not changed behind the user's back). Public editor API only.

import type { Editor, PreferenceStorage, ThemeSetting } from '@devella/core';
import type { App, Component } from 'obsidian';
import { obsidianTheme } from '../theme';
import type { Settings } from './settings';
import type { SettingsStore } from './store';

/** The key under which the canvas UI keeps the theme picked in it (core's PreferenceStorage). */
const UI_THEME_KEY = 'devella-theme';
const THEMES: readonly ThemeSetting[] = ['system', 'light', 'dark'];

/** The theme picked in the canvas UI, or `system`. */
export function pickedTheme(preferences: PreferenceStorage): ThemeSetting {
  const stored = preferences.getItem(UI_THEME_KEY) as ThemeSetting | null;
  return stored && THEMES.includes(stored) ? stored : 'system';
}

/** The `theme` editor option for a new canvas in `doc`: undefined lets the UI's choice apply. */
export function mountTheme(settings: Settings, doc: Document): ThemeSetting | undefined {
  return settings.theme === 'obsidian' ? obsidianTheme(doc) : undefined;
}

/** Applies the settings to a canvas that just opened, and keeps its theme following them. */
export function followSettings(
  owner: Component,
  app: App,
  editor: Editor,
  store: SettingsStore,
  preferences: PreferenceStorage,
  doc: () => Document,
): void {
  const { font } = store.value;
  // `setTool` keeps a tool's options for its next blocks; then back to the tool a tab opens with.
  editor.setTool('text', { font });
  editor.setTool('note', { font });
  editor.setTool('todo', { font });
  editor.setTool('table', { font });
  editor.setTool('select');

  const theme = (settings: Settings) =>
    editor.setTheme(
      settings.theme === 'obsidian' ? obsidianTheme(doc()) : pickedTheme(preferences),
    );
  owner.registerEvent(
    app.workspace.on('css-change', () => {
      if (store.value.theme === 'obsidian') theme(store.value);
    }),
  );
  let mode = store.value.theme;
  owner.register(
    store.onChange((settings) => {
      if (settings.theme === mode) return;
      mode = settings.theme;
      theme(settings);
    }),
  );
}

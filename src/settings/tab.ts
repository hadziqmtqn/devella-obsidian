// The plugin's settings tab, declared with Obsidian's settings API (1.13+), so its settings show
// in Obsidian's settings search. Labels go through `t('key')`, in sentence case (Obsidian's
// guidelines); paper and theme names use the editor's wording.

import { type App, type Plugin, PluginSettingTab, type SettingDefinitionItem } from 'obsidian';
import { type MessageKey, t } from '../i18n';
import {
  DEFAULT_ICON_FOLDER,
  FIRST_PAGES,
  FONTS,
  ORIENTATIONS,
  PAPER_SIZES,
  type Settings,
  THEME_MODES,
} from './settings';
import type { SettingsStore } from './store';

const options = <T extends string>(values: readonly T[], label: (value: T) => string) =>
  Object.fromEntries(values.map((value) => [value, label(value)])) as Record<T, string>;

const isKey = (key: string, settings: Settings): key is keyof Settings => key in settings;

export class DevellaSettingTab extends PluginSettingTab {
  readonly #settings: SettingsStore;

  constructor(app: App, plugin: Plugin, settings: SettingsStore) {
    super(app, plugin);
    this.#settings = settings;
  }

  getControlValue(key: string): unknown {
    const value = this.#settings.value;
    return isKey(key, value) ? value[key] : undefined;
  }

  async setControlValue(key: string, value: unknown): Promise<void> {
    if (!isKey(key, this.#settings.value)) return;
    // The store checks the value and writes folders the way the vault names them.
    await this.#settings.update({ [key]: value });
    // The paper rows show only when a first page is chosen.
    if (key === 'firstPage') this.update();
  }

  getSettingDefinitions(): SettingDefinitionItem<keyof Settings>[] {
    const hasPage = () => this.#settings.value.firstPage !== 'none';
    return [
      {
        type: 'group',
        heading: t('settings.newNotebooks'),
        items: [
          {
            name: t('settings.folder'),
            desc: t('settings.folderDesc'),
            control: {
              type: 'folder',
              key: 'folder',
              placeholder: t('settings.folderPlaceholder'),
              includeRoot: true,
            },
          },
          {
            name: t('settings.firstPage'),
            desc: t('settings.firstPageDesc'),
            control: {
              type: 'dropdown',
              key: 'firstPage',
              options: options(FIRST_PAGES, (page) =>
                t(`settings.firstPage.${page}` as MessageKey),
              ),
            },
          },
          {
            name: t('settings.paperSize'),
            visible: hasPage,
            control: {
              type: 'dropdown',
              key: 'paperSize',
              options: options(PAPER_SIZES, (size) => t(`settings.paper.${size}` as MessageKey)),
            },
          },
          {
            name: t('settings.orientation'),
            desc: t('settings.orientationDesc'),
            visible: hasPage,
            control: {
              type: 'dropdown',
              key: 'orientation',
              options: options(ORIENTATIONS, (o) => t(`settings.orientation.${o}` as MessageKey)),
            },
          },
        ],
      },
      {
        type: 'group',
        heading: t('settings.canvas'),
        items: [
          {
            name: t('settings.font'),
            desc: t('settings.fontDesc'),
            control: { type: 'dropdown', key: 'font', options: options(FONTS, (font) => font) },
          },
          {
            name: t('settings.theme'),
            desc: t('settings.themeDesc'),
            control: {
              type: 'dropdown',
              key: 'theme',
              options: options(THEME_MODES, (mode) => t(`settings.theme.${mode}` as MessageKey)),
            },
          },
        ],
      },
      {
        type: 'group',
        heading: t('settings.library'),
        items: [
          {
            name: t('settings.iconFolder'),
            desc: t('settings.iconFolderDesc'),
            control: { type: 'folder', key: 'iconFolder', placeholder: DEFAULT_ICON_FOLDER },
          },
          {
            name: t('settings.onlineIcons'),
            desc: t('settings.onlineIconsDesc'),
            control: { type: 'toggle', key: 'onlineIcons' },
          },
        ],
      },
    ];
  }
}

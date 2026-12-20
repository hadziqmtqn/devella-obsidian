// The plugin's settings tab. Labels go through `t('key')`, in sentence case (Obsidian's
// guidelines); paper and theme names use the editor's wording.

import { type App, type Plugin, PluginSettingTab, Setting } from 'obsidian';
import { type MessageKey, t } from '../i18n';
import {
  FIRST_PAGES,
  type FirstPage,
  FONTS,
  normalizeFolder,
  ORIENTATIONS,
  PAPER_SIZES,
  THEME_MODES,
} from './settings';
import type { SettingsStore } from './store';

const options = <T extends string>(values: readonly T[], label: (value: T) => string) =>
  Object.fromEntries(values.map((value) => [value, label(value)])) as Record<T, string>;

export class DevellaSettingTab extends PluginSettingTab {
  readonly #settings: SettingsStore;

  constructor(app: App, plugin: Plugin, settings: SettingsStore) {
    super(app, plugin);
    this.#settings = settings;
  }

  display(): void {
    const { containerEl } = this;
    containerEl.empty();
    const store = this.#settings;
    const value = store.value;

    new Setting(containerEl).setName(t('settings.newNotebooks')).setHeading();

    new Setting(containerEl)
      .setName(t('settings.folder'))
      .setDesc(t('settings.folderDesc'))
      .addText((text) =>
        text
          .setPlaceholder(t('settings.folderPlaceholder'))
          .setValue(value.folder)
          .onChange((folder) => void store.update({ folder: normalizeFolder(folder) })),
      );

    const paperRows: Setting[] = [];
    const showPaper = (firstPage: FirstPage) => {
      for (const row of paperRows) row.settingEl.toggle(firstPage !== 'none');
    };

    new Setting(containerEl)
      .setName(t('settings.firstPage'))
      .setDesc(t('settings.firstPageDesc'))
      .addDropdown((dropdown) =>
        dropdown
          .addOptions(options(FIRST_PAGES, (page) => t(`settings.firstPage.${page}` as MessageKey)))
          .setValue(value.firstPage)
          .onChange((firstPage) => {
            void store.update({ firstPage: firstPage as FirstPage });
            showPaper(firstPage as FirstPage);
          }),
      );

    paperRows.push(
      new Setting(containerEl).setName(t('settings.paperSize')).addDropdown((dropdown) =>
        dropdown
          .addOptions(options(PAPER_SIZES, (size) => t(`settings.paper.${size}` as MessageKey)))
          .setValue(value.paperSize)
          .onChange((paperSize) => void store.update({ paperSize: paperSize as never })),
      ),
      new Setting(containerEl)
        .setName(t('settings.orientation'))
        .setDesc(t('settings.orientationDesc'))
        .addDropdown((dropdown) =>
          dropdown
            .addOptions(
              options(ORIENTATIONS, (orientation) =>
                t(`settings.orientation.${orientation}` as MessageKey),
              ),
            )
            .setValue(value.orientation)
            .onChange((orientation) => void store.update({ orientation: orientation as never })),
        ),
    );
    showPaper(value.firstPage);

    new Setting(containerEl).setName(t('settings.canvas')).setHeading();

    new Setting(containerEl)
      .setName(t('settings.font'))
      .setDesc(t('settings.fontDesc'))
      .addDropdown((dropdown) =>
        dropdown
          .addOptions(options(FONTS, (font) => font))
          .setValue(value.font)
          .onChange((font) => void store.update({ font })),
      );

    new Setting(containerEl)
      .setName(t('settings.theme'))
      .setDesc(t('settings.themeDesc'))
      .addDropdown((dropdown) =>
        dropdown
          .addOptions(options(THEME_MODES, (mode) => t(`settings.theme.${mode}` as MessageKey)))
          .setValue(value.theme)
          .onChange((theme) => void store.update({ theme: theme as never })),
      );
  }
}

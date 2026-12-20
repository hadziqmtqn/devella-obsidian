// The plugin's commands, ribbon icon and file menu items: create a notebook, and switch a
// notebook's tab between the Devella view and Markdown. No default hotkeys, and no command id
// repeats the plugin id (Obsidian's guidelines).

import {
  Keymap,
  Notice,
  type Plugin,
  type TAbstractFile,
  type TFile,
  TFolder,
  type WorkspaceLeaf,
} from 'obsidian';
import { writeDevellaMarkdown } from './file/format';
import { newNotebookPath, notebookName } from './file/new-path';
import { t } from './i18n';
import { newNotebookDocument } from './settings/settings';
import type { SettingsStore } from './settings/store';
import { DevellaView } from './view';
import { isDevellaFile, type ViewModes } from './view-mode';

export function registerCommands(plugin: Plugin, modes: ViewModes, settings: SettingsStore): void {
  const { app } = plugin;

  /** Creates a notebook in `folder` and opens it, in a new tab when `newTab`. */
  const create = async (folder: TFolder, newTab: boolean): Promise<void> => {
    const path = newNotebookPath(folder.path, t('notebook.untitled'), (candidate) =>
      Boolean(app.vault.getAbstractFileByPath(candidate)),
    );
    const name = notebookName(path.slice(path.lastIndexOf('/') + 1));
    const doc = newNotebookDocument(settings.value, name);
    const file = await app.vault.create(path, writeDevellaMarkdown(doc));
    const leaf = app.workspace.getLeaf(newTab ? 'tab' : false);
    await modes.showDevella(leaf, file);
    if (leaf.view instanceof DevellaView) leaf.view.showFirstPage();
  };

  /**
   * The settings' folder for new notebooks (made when missing), else the folder a new note would
   * go in, as Obsidian's "Default location for new notes" says.
   */
  const defaultFolder = async (): Promise<TFolder> => {
    const path = settings.value.folder;
    if (path) {
      const found = app.vault.getFolderByPath(path);
      if (found) return found;
      try {
        return await app.vault.createFolder(path);
      } catch {
        new Notice(t('notice.folderFailed', { path }));
      }
    }
    return app.fileManager.getNewFileParent(app.workspace.getActiveFile()?.path ?? '');
  };

  plugin.addRibbonIcon('pen-tool', t('command.newNotebook'), (evt) => {
    void defaultFolder().then((folder) => create(folder, Keymap.isModEvent(evt) !== false));
  });

  plugin.addCommand({
    id: 'new-notebook',
    name: t('command.newNotebook'),
    callback: () => void defaultFolder().then((folder) => create(folder, false)),
  });

  /** The way to switch the notebook shown in `leaf` to the other view, if it shows one. */
  const switcher = (leaf: WorkspaceLeaf | null | undefined, file: TFile | null) => {
    if (!leaf || !isDevellaFile(app, file)) return null;
    if (leaf.view instanceof DevellaView) {
      return { label: t('command.showMarkdown'), run: () => modes.showMarkdown(leaf, file) };
    }
    if (modes.showsMarkdown(leaf)) {
      return { label: t('command.showDevella'), run: () => modes.showDevella(leaf, file) };
    }
    return null;
  };

  plugin.addCommand({
    id: 'toggle-markdown',
    name: t('command.toggleMarkdown'),
    checkCallback: (checking) => {
      const leaf = app.workspace.getMostRecentLeaf();
      const action = switcher(leaf, app.workspace.getActiveFile());
      if (!action) return false;
      if (!checking) void action.run();
      return true;
    },
  });

  plugin.addCommand({
    id: 'export-devella-file',
    name: t('command.exportArchive'),
    checkCallback: (checking) => {
      const view = app.workspace.getActiveViewOfType(DevellaView);
      if (!view?.hasNotebook) return false;
      if (!checking) {
        void view.exportArchive().then(
          (file) => {
            if (file) new Notice(t('notice.exported', { path: file.path }));
          },
          () => new Notice(t('notice.exportFailed')),
        );
      }
      return true;
    },
  });

  plugin.registerEvent(
    app.workspace.on('file-menu', (menu, file: TAbstractFile, _source, leaf) => {
      if (file instanceof TFolder) {
        menu.addItem((item) =>
          item
            .setTitle(t('command.newNotebook'))
            .setIcon('pen-tool')
            .onClick(() => void create(file, false)),
        );
        return;
      }
      const action = switcher(leaf, app.vault.getFileByPath(file.path));
      if (!action) return;
      menu.addItem((item) =>
        item
          .setTitle(action.label)
          .setIcon(leaf?.view instanceof DevellaView ? 'file-text' : 'pen-tool')
          .onClick(() => void action.run()),
      );
    }),
  );
}

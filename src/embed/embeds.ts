// `![[Notes.devella.md]]` in another note: a preview of the notebook's first page (or the page
// `#Page name` names) instead of its Markdown, in Reading view, Live Preview and hover previews.
//
// Obsidian renders an embedded note with its Markdown renderer, which runs post-processors with
// the embedded file as `sourcePath`. When such a section lands inside an embed, the embed gets the
// preview and its Markdown is hidden (styles.css). The same file opened on its own is not inside
// an embed and is left alone. Obsidian does not render an embed again when the notebook is saved,
// so the preview listens for that itself.

import { type App, debounce, MarkdownRenderChild, type Plugin, type TFile } from 'obsidian';
import { vaultAssetStore } from '../assets/vault-store';
import { DevellaFileError, parseDevellaMarkdown } from '../file/format';
import { notebookName } from '../file/new-path';
import { t } from '../i18n';
import { obsidianTheme } from '../theme';
import { isDevellaFile } from '../view-mode';
import { previewFonts } from './fonts';
import { previewFrame, renderPreview } from './preview';
import { subpathOf } from './subpath';

const EMBED = '.markdown-embed';
const PREVIEW_CLASS = 'devella-embed-preview';
/** How long after a save the preview is drawn again. */
const REDRAW_DELAY_MS = 300;

/** Shows notebooks embedded in notes as pictures; a click opens the notebook. */
export function registerEmbeds(plugin: Plugin, open: (file: TFile, newTab: boolean) => void): void {
  const { app } = plugin;
  // One render of an embed runs the post-processor once per section, all with the render's
  // `docId`: the first section that lands in the page draws the preview for that render.
  const claimed = new WeakMap<HTMLElement, string>();
  plugin.registerMarkdownPostProcessor((el, ctx) => {
    const file = app.vault.getFileByPath(ctx.sourcePath);
    if (!isDevellaFile(app, file)) return;
    el.onNodeInserted(() => {
      const embed = el.closest<HTMLElement>(EMBED);
      if (!embed || claimed.get(embed) === ctx.docId) return;
      claimed.set(embed, ctx.docId);
      ctx.addChild(new EmbedPreview(el, embed, app, file, open));
    }, true);
  });
}

/** The preview of one render of an embed; unloaded (and its picture freed) with that render. */
class EmbedPreview extends MarkdownRenderChild {
  readonly #embed: HTMLElement;
  readonly #app: App;
  readonly #file: TFile;
  readonly #open: (file: TFile, newTab: boolean) => void;
  #box: HTMLElement | null = null;
  #url: string | null = null;
  /** Counts draws, so a slow one that a newer one overtook shows nothing. */
  #drawn = 0;

  constructor(
    el: HTMLElement,
    embed: HTMLElement,
    app: App,
    file: TFile,
    open: (file: TFile, newTab: boolean) => void,
  ) {
    super(el);
    this.#embed = embed;
    this.#app = app;
    this.#file = file;
    this.#open = open;
  }

  onload(): void {
    this.#embed.addClass('devella-embed');
    // A render that follows another replaces the previous preview.
    for (const old of Array.from(this.#embed.querySelectorAll(`:scope > .${PREVIEW_CLASS}`))) {
      old.remove();
    }
    const box = this.#embed.createDiv({ cls: PREVIEW_CLASS });
    this.#box = box;
    this.registerDomEvent(box, 'click', (evt) => {
      evt.preventDefault();
      evt.stopPropagation();
      this.#open(this.#file, evt.ctrlKey || evt.metaKey);
    });
    // Obsidian does not render an embed again when its file changes: follow saves here.
    const redraw = debounce(() => void this.#draw(), REDRAW_DELAY_MS, true);
    this.registerEvent(
      this.#app.vault.on('modify', (changed) => {
        if (changed === this.#file) redraw();
      }),
    );
    void this.#draw();
  }

  onunload(): void {
    this.#drawn += 1;
    this.#setUrl(null);
    this.#box?.remove();
    this.#box = null;
  }

  async #draw(): Promise<void> {
    const box = this.#box;
    if (!box) return;
    const run = ++this.#drawn;
    const show = (fill: (box: HTMLElement) => void) => {
      if (run !== this.#drawn) return false;
      box.empty();
      fill(box);
      return true;
    };
    const message = (text: string) =>
      show((b) => {
        this.#setUrl(null);
        b.removeAttribute('aria-label');
        b.createDiv({ cls: 'devella-embed-message', text });
      });

    const page = subpathOf(this.#embed);
    try {
      const text = await this.#app.vault.cachedRead(this.#file);
      const notebook = parseDevellaMarkdown(text);
      const frame = previewFrame(notebook, page);
      if (!frame) {
        message(page ? t('embed.noPage', { page }) : t('embed.empty'));
        return;
      }
      const doc = this.#embed.doc;
      const store = vaultAssetStore(this.#app, () => this.#file.path);
      const preview = await renderPreview(notebook, frame, {
        theme: obsidianTheme(doc),
        image: (ref) => store.get(ref),
        ...previewFonts(doc),
      });
      const url = URL.createObjectURL(new Blob([preview.svg], { type: 'image/svg+xml' }));
      const shown = show((b) => {
        this.#setUrl(url);
        b.setAttr('aria-label', t('embed.open'));
        b.createEl('img', {
          cls: 'devella-embed-image',
          attr: {
            src: url,
            alt: t('embed.alt', { name: notebookName(this.#file.name) }),
            width: String(Math.round(preview.width)),
            height: String(Math.round(preview.height)),
            draggable: 'false',
          },
        });
      });
      if (!shown) URL.revokeObjectURL(url);
    } catch (error) {
      message(error instanceof DevellaFileError ? t('embed.unreadable') : t('embed.failed'));
    }
  }

  /** The picture shown now; the one before it is freed. */
  #setUrl(url: string | null): void {
    if (this.#url) URL.revokeObjectURL(this.#url);
    this.#url = url;
  }
}

// A notebook's page as a standalone SVG, for an embed: core's export rendering, no editor mounted,
// so a note with many embeds stays light. The watermark is part of every export frame core draws.
//
// No DOM here: fonts and pictures come in through `PreviewHost`, so this runs in tests as it is.

import {
  assetIdsOf,
  type Document,
  type ExportFrame,
  exportSources,
  type Frozen,
  pageOrder,
  renderExportSvg,
  resolveScope,
  type SvgNode,
  type Tone,
  toSvgString,
} from '@devella/core';

export interface PreviewHost {
  theme: Tone;
  /** The file a picture's asset records as `ref`, or null when the vault does not have it. */
  image(ref: string): Promise<Blob | null>;
  /** Loads the fonts `node` uses that are not loaded yet; true when text must be laid out again. */
  loadFonts(node: SvgNode): Promise<boolean>;
  /** `@font-face` rules for the fonts `node` uses, as data URLs, so the `<img>` draws them. */
  fontCss(node: SvgNode): Promise<string>;
}

export interface Preview {
  svg: string;
  /** The frame's size, px of the document. */
  width: number;
  height: number;
}

/**
 * The frame an embed shows: page `page` (by name, any case) when given, else the first page, else
 * the whole canvas of a notebook without pages. Null when there is nothing to draw, or `page`
 * names no page.
 */
export function previewFrame(doc: Frozen<Document>, page?: string): ExportFrame | null {
  const pages = pageOrder(doc);
  const wanted = page?.trim().toLowerCase();
  const sheet = wanted ? pages.find((s) => s.name.trim().toLowerCase() === wanted) : pages[0];
  if (wanted && !sheet) return null;
  const frames = sheet
    ? resolveScope(doc, { scope: 'page', sheet: sheet.id })
    : resolveScope(doc, { scope: 'canvas' });
  return frames[0] ?? null;
}

/** `frame` of `doc` as an SVG document with its pictures and fonts inside. */
export async function renderPreview(
  doc: Frozen<Document>,
  frame: ExportFrame,
  host: PreviewHost,
): Promise<Preview> {
  const shown = frame.sheet
    ? doc.elements.filter((el) => el.parentId === frame.sheet?.id)
    : (frame.elements ?? doc.elements);
  const images = await exportSources(assetIdsOf(shown), (id) => {
    const asset = doc.assets[id];
    return asset ? host.image(asset.ref) : Promise.resolve(null);
  });
  const render = (fontCss?: string) =>
    renderExportSvg(doc, frame, { theme: host.theme, images, fontCss, idPrefix: 'dve' });
  let node = render();
  if (await host.loadFonts(node)) node = render();
  const css = await host.fontCss(node);
  if (css) node = render(css);
  return { svg: toSvgString(node), width: frame.box.width, height: frame.box.height };
}

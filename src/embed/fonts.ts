// The bundled fonts for embed previews. Text is laid out with Canvas 2D in the page's fonts, as in
// the editor, and drawn in an `<img>`, which cannot use the page's fonts: the fonts the preview
// names go into the SVG as `@font-face` rules. In the plugin the bundled fonts are data URLs
// already (scripts/inline-fonts.ts), so nothing is fetched.

import {
  BUNDLED_FONTS,
  canvasMeasurer,
  fontFaceRule,
  fontsFor,
  registerFonts,
  resetTextLayouts,
  type SvgNode,
  setTextMeasurer,
} from '@devella/core';

let measuring = false;

/** Font helpers for previews drawn in `doc` (the window the embed is in). */
export function previewFonts(doc: Document) {
  registerFonts(doc, BUNDLED_FONTS);
  if (!measuring) {
    // Without an editor open yet, text would be laid out with core's estimate.
    const measurer = canvasMeasurer(doc);
    if (measurer) setTextMeasurer(measurer);
    measuring = true;
  }
  return {
    async loadFonts(node: SvgNode): Promise<boolean> {
      const set = doc.fonts;
      const missing = fontsFor(node, BUNDLED_FONTS)
        .map((font) => `${font.style === 'italic' ? 'italic ' : ''}16px "${font.name.trim()}"`)
        .filter((spec) => !set.check(spec));
      if (missing.length === 0) return false;
      await Promise.all(missing.map((spec) => set.load(spec).catch(() => [])));
      resetTextLayouts();
      return true;
    },
    async fontCss(node: SvgNode): Promise<string> {
      return fontsFor(node, BUNDLED_FONTS)
        .filter((font) => String(font.url).startsWith('data:'))
        .map((font) => fontFaceRule(font, String(font.url)))
        .join('');
    },
  };
}

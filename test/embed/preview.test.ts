import type { Asset } from '@devella/core';
import { describe, expect, it, vi } from 'vitest';
import { type PreviewHost, previewFrame, renderPreview } from '../../src/embed/preview';
import { documentWith, sampleDocument, sheet, text } from '../file/fixtures';

const host = (overrides: Partial<PreviewHost> = {}): PreviewHost => ({
  theme: 'light',
  image: async () => null,
  loadFonts: async () => false,
  fontCss: async () => '',
  ...overrides,
});

describe('previewFrame', () => {
  it('shows the first page in notebook order', () => {
    expect(previewFrame(sampleDocument())?.sheet?.name).toBe('First page');
  });

  it('shows the page named after #, in any case and spacing', () => {
    expect(previewFrame(sampleDocument(), '  second PAGE ')?.sheet?.id).toBe('s2');
  });

  it('shows nothing for a page name the notebook does not have', () => {
    expect(previewFrame(sampleDocument(), 'Week 9')).toBeNull();
  });

  it('shows the whole canvas of a notebook without pages, and nothing when it is empty', () => {
    const canvas = documentWith([], [text('t1', null, 100, 'Loose words')]);
    const frame = previewFrame(canvas);
    expect(frame?.sheet).toBeUndefined();
    expect(frame?.box.width).toBeGreaterThan(0);
    expect(previewFrame(documentWith([], []))).toBeNull();
  });
});

describe('renderPreview', () => {
  it('draws the page as an SVG document with the watermark, at the page size', async () => {
    const doc = sampleDocument();
    const frame = previewFrame(doc);
    if (!frame) throw new Error('no frame');
    const preview = await renderPreview(doc, frame, host());
    expect(preview.svg.startsWith('<svg')).toBe(true);
    expect(preview.svg).toContain('Plan');
    expect(preview.svg).not.toContain('Errands'); // on the second page
    expect(preview.svg.toLowerCase()).toContain('devella'); // the watermark
    expect(preview).toMatchObject({ width: 794, height: 1123 });
  });

  it('lays text out again after fonts load, and embeds their rules', async () => {
    const doc = sampleDocument();
    const frame = previewFrame(doc);
    if (!frame) throw new Error('no frame');
    const loadFonts = vi.fn(async () => true);
    const fontCss = vi.fn(async () => '@font-face{font-family:"Patrick Hand"}');
    const preview = await renderPreview(doc, frame, host({ loadFonts, fontCss }));
    expect(loadFonts).toHaveBeenCalledOnce();
    expect(preview.svg).toContain('@font-face{font-family:');
  });

  it("loads only the pictures on the page, by the asset's ref", async () => {
    const id = 'a'.repeat(64);
    const asset: Asset = {
      id,
      kind: 'raster',
      mime: 'image/png',
      width: 10,
      height: 10,
      bytes: 4,
      name: 'dot.png',
      store: 'vault',
      ref: 'attachments/devella-aaaaaaaaaaaaaaaa.png',
    };
    const picture = (elId: string, parentId: string) => ({
      id: elId,
      parentId,
      type: 'image' as const,
      x: 40,
      y: 40,
      width: 10,
      height: 10,
      rotation: 0,
      z: 0,
      locked: false,
      assetId: id,
    });
    const base = documentWith(
      [sheet('s1', 'One', 0), sheet('s2', 'Two', 1)],
      [picture('p2', 's2')],
    );
    const doc = { ...base, assets: { [id]: asset } };
    const image = vi.fn(
      async () => new Blob([new Uint8Array([1, 2, 3, 4])], { type: 'image/png' }),
    );

    await renderPreview(
      doc,
      previewFrame(doc) as NonNullable<ReturnType<typeof previewFrame>>,
      host({ image }),
    );
    expect(image).not.toHaveBeenCalled();

    const second = previewFrame(doc, 'Two');
    if (!second) throw new Error('no frame');
    const preview = await renderPreview(doc, second, host({ image }));
    expect(image).toHaveBeenCalledWith(asset.ref);
    expect(preview.svg).toContain('data:image/png;base64,');
  });
});

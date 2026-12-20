import { describe, expect, it } from 'vitest';
import { dropCustomElement } from '../scripts/drop-custom-element';

describe('dropCustomElement', () => {
  it('removes the top-level defineDevellaCanvas() call only', () => {
    const code = 'function defineDevellaCanvas() {}\nexport { x };\ndefineDevellaCanvas();\n';
    expect(dropCustomElement(code)).toBe('function defineDevellaCanvas() {}\nexport { x };\n\n');
  });

  it('fails when the call is missing or there twice', () => {
    expect(() => dropCustomElement('export {};')).toThrow(/found 0/);
    expect(() => dropCustomElement('defineDevellaCanvas();\ndefineDevellaCanvas();')).toThrow(
      /found 2/,
    );
  });
});

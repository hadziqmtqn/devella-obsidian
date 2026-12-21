import { describe, expect, it } from 'vitest';
import { EDGE, isEdgeTouch } from '../../src/mobile/touches';

describe('isEdgeTouch', () => {
  it('leaves touches in the strip along either side to Obsidian', () => {
    expect(isEdgeTouch(0, 360)).toBe(true);
    expect(isEdgeTouch(EDGE, 360)).toBe(true);
    expect(isEdgeTouch(360 - EDGE, 360)).toBe(true);
    expect(isEdgeTouch(359, 360)).toBe(true);
  });

  it('keeps touches inside the screen for the canvas', () => {
    expect(isEdgeTouch(EDGE + 1, 360)).toBe(false);
    expect(isEdgeTouch(180, 360)).toBe(false);
    expect(isEdgeTouch(360 - EDGE - 1, 360)).toBe(false);
  });
});

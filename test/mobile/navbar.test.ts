import { describe, expect, it } from 'vitest';
import { coveredBelow, type Edges } from '../../src/mobile/navbar';

// The phone the issue was found on: a 360 × 800 window, the view under the 79.5 px header.
const view: Edges = { top: 79.5, right: 360, bottom: 800, left: 0 };
const navbar: Edges = { top: 738, right: 338, bottom: 790, left: 22 };

describe('coveredBelow', () => {
  it('measures how much of the view the floating navbar covers', () => {
    expect(coveredBelow(view, navbar)).toBe(62);
  });

  it('rounds up, so nothing is left under the navbar', () => {
    expect(coveredBelow(view, { ...navbar, top: 737.5 })).toBe(63);
  });

  it('is 0 without a navbar, or a hidden one', () => {
    expect(coveredBelow(view, null)).toBe(0);
    expect(coveredBelow(view, { top: 0, right: 0, bottom: 0, left: 0 })).toBe(0);
  });

  it('is 0 for a navbar outside the view (another pane, below it)', () => {
    expect(coveredBelow(view, { ...navbar, top: 800, bottom: 852 })).toBe(0);
    expect(coveredBelow(view, { ...navbar, left: 360, right: 680 })).toBe(0);
    expect(coveredBelow({ ...view, bottom: 700 }, navbar)).toBe(0);
  });
});

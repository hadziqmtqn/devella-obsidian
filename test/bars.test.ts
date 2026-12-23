import type { ResolvedUiInsets } from '@devella/core';
import type { Component, Workspace } from 'obsidian';
import { describe, expect, it } from 'vitest';
import {
  coveredBelow,
  type Edges,
  insetsFor,
  keepClearOfBars,
  type Surroundings,
} from '../src/bars';

const box = (left: number, top: number, width: number, height: number): Edges => ({
  top,
  right: left + width,
  bottom: top + height,
  left,
});
const HIDDEN = box(0, 0, 0, 0);

// Measured in Obsidian. Desktop: a 1024 × 800 window with the left sidebar open and the right one
// closed; the status bar sits in the window's bottom-right corner.
const statusBar = box(629, 773, 395, 27);
const tab = box(344, 78, 680, 722);
// A phone: a 360 × 800 window, the view under the 79.5 px header, the navbar floating over it.
const navbar = box(22, 738, 316, 52);
const phone = box(0, 79.5, 360, 720.5);

describe('coveredBelow', () => {
  it('measures how much of the view a bar covers, from the bottom', () => {
    expect(coveredBelow(phone, navbar)).toBe(62);
    expect(coveredBelow(tab, statusBar)).toBe(27);
  });

  it('rounds up, so nothing is left under the bar', () => {
    expect(coveredBelow(phone, { ...navbar, top: 737.5 })).toBe(63);
  });

  it('is 0 for a hidden bar', () => {
    expect(coveredBelow(tab, HIDDEN)).toBe(0);
  });

  it('is 0 for a bar beside the view, below it or above it', () => {
    expect(coveredBelow(box(0, 78, 629, 722), statusBar)).toBe(0);
    expect(coveredBelow(box(344, 78, 680, 695), statusBar)).toBe(0);
    expect(coveredBelow(phone, { ...navbar, top: 800, bottom: 852 })).toBe(0);
    expect(coveredBelow(phone, box(0, 20, 360, 40))).toBe(0);
  });

  it('is 0 for a bar over the top of the view, where a theme can put the status bar', () => {
    expect(coveredBelow(tab, box(629, 78, 395, 27))).toBe(0);
  });
});

describe('insetsFor', () => {
  const none = { top: 0, right: 0, bottom: 0, left: 0 };
  const insets = (view: Edges, around: Partial<Surroundings>) =>
    insetsFor(view, { pane: view, bars: [], screen: box(0, 0, 1024, 800), safe: none, ...around });

  it('is the room the bar takes at the bottom', () => {
    expect(insets(tab, { bars: [statusBar] })).toEqual({ ...none, bottom: 27, safeArea: false });
    expect(insets(tab, { bars: [HIDDEN] })).toEqual({ ...none, safeArea: false });
  });

  it('counts a status bar wider than the sidebar it starts in', () => {
    const pane = box(344, 78, 380, 722);
    expect(insets(pane, { bars: [statusBar] }).bottom).toBe(27);
    expect(insets(pane, { bars: [box(780, 773, 244, 27)] }).bottom).toBe(0);
  });

  it('counts a bar over the pane, wherever in it the view is', () => {
    // Stacked tabs: the strip scrolls sideways, so either tab can end up under the bar.
    const stacked = box(344, 78, 240, 710);
    expect(insets(stacked, { pane: tab, bars: [statusBar] }).bottom).toBe(15);
    // A tab on a phone, measured as the swipe to it starts.
    const swiped = box(-372, 79.5, 360, 720.5);
    expect(insets(swiped, { pane: phone, bars: [navbar] })).toEqual({
      ...none,
      bottom: 62,
      safeArea: false,
    });
  });

  // What the emulated devices gave: the view, the navbar and the safe areas.
  it('does not count a safe area twice that Obsidian already keeps clear of', () => {
    const iPhone = { screen: box(0, 0, 390, 844), safe: { ...none, top: 59, bottom: 34 } };
    expect(insets(box(0, 170, 390, 674), { ...iPhone, bars: [box(37, 758, 316, 52)] })).toEqual({
      ...none,
      bottom: 86,
      safeArea: false,
    });
  });

  it('counts the safe areas over the view: a notch on the right, a tablet without a navbar', () => {
    const landscape = {
      screen: box(0, 0, 844, 390),
      safe: { top: 0, right: 59, bottom: 21, left: 59 },
    };
    expect(insets(box(59, 52, 785, 338), landscape)).toMatchObject({ right: 59, left: 0 });
    const iPad = { screen: box(0, 0, 820, 1180), safe: { ...none, top: 24, bottom: 20 } };
    expect(insets(box(0, 116, 820, 1064), iPad)).toMatchObject({ top: 0, bottom: 20 });
  });

  it('is the same while an open sidebar has slid the view and the navbar aside', () => {
    const safe = { top: 0, right: 48, bottom: 0, left: 0 };
    const at = (x: number) =>
      insets(box(x, 52, 800, 308), {
        bars: [box(x + 242, 298, 316, 52)],
        screen: box(x, 0, 800, 360),
        safe,
      });
    expect(at(0)).toEqual({ ...none, right: 48, bottom: 62, safeArea: false });
    expect(at(360)).toEqual(at(0));
    expect(at(-360)).toEqual(at(0));
  });
});

/** An element that is only a box, which a test moves by setting `at`. */
class Box {
  constructor(public at: Edges) {}
  getBoundingClientRect() {
    const { top, right, bottom, left } = this.at;
    return { top, right, bottom, left, width: right - left, height: bottom - top };
  }
}

/** A 1024 × 800 window with these bars in its page. */
class FakeWindow {
  readonly innerWidth = 1024;
  readonly innerHeight = 800;
  /** What the resize observers watch, with their callbacks. */
  readonly watched = new Map<unknown, () => void>();
  /** The padding of the element that stands for the safe areas, while it is in the page. */
  safeAreas: Record<string, string> | null = null;
  readonly #transitions = new Set<(evt: { target: unknown }) => void>();
  #frame: (() => void)[] = [];
  readonly ResizeObserver: unknown;
  readonly document: unknown;

  constructor(readonly bars: Box[]) {
    const { watched } = this;
    this.ResizeObserver = class {
      constructor(readonly changed: () => void) {}
      observe(el: unknown) {
        watched.set(el, this.changed);
      }
      disconnect() {
        for (const [el, changed] of watched) if (changed === this.changed) watched.delete(el);
      }
    };
    this.document = {
      querySelectorAll: () => this.bars,
      addEventListener: (_: string, listener: () => void) => this.#transitions.add(listener),
      removeEventListener: (_: string, listener: () => void) => this.#transitions.delete(listener),
    };
  }

  getComputedStyle = (el: unknown) => el;
  requestAnimationFrame = (callback: () => void) => this.#frame.push(callback);

  nextFrame(): void {
    for (const callback of this.#frame.splice(0)) callback();
  }

  createSafeAreas() {
    const px = { paddingTop: '0px', paddingRight: '0px', paddingBottom: '0px', paddingLeft: '0px' };
    this.safeAreas = Object.assign(px, {
      remove: () => {
        this.safeAreas = null;
      },
    }) as unknown as Record<string, string>;
    return this.safeAreas;
  }

  /** Gives `el` another box; the page notices when it is watched. */
  resize(el: Box, at: Edges): void {
    el.at = at;
    this.watched.get(el)?.();
  }

  /** Slides `el`, which changes its place but not its size. */
  slide(el: Box, at: Edges): void {
    el.at = at;
    for (const listener of this.#transitions) listener({ target: el });
  }

  get idle(): boolean {
    return this.watched.size === 0 && this.#transitions.size === 0 && !this.safeAreas;
  }
}

describe('keepClearOfBars', () => {
  function open(bars: Box[]) {
    let win = new FakeWindow(bars);
    let migrated: (() => void) | null = null;
    const element = new Box(tab);
    const view = Object.assign(element, {
      closest: () => null,
      createDiv: () => win.createSafeAreas(),
      onWindowMigrated(listener: () => void) {
        migrated = listener;
        return () => {
          migrated = null;
        };
      },
    });
    Object.defineProperties(view, { win: { get: () => win }, doc: { get: () => win.document } });

    const onResize = new Set<() => void>();
    const workspace = {
      on: (_: 'resize', listener: () => void) => {
        onResize.add(listener);
        return () => onResize.delete(listener);
      },
    };
    const cleanups: (() => void)[] = [];
    const register = (cleanup: () => void) => cleanups.push(cleanup);
    const owner = { register, registerEvent: register };

    const applied: ResolvedUiInsets[] = [];
    const editor = {
      getUiInsets: () => applied.at(-1) ?? { top: 0, right: 0, bottom: 0, left: 0, safeArea: true },
      setUiInsets: (insets: Partial<ResolvedUiInsets>) => {
        applied.push(insets as ResolvedUiInsets);
      },
    };
    keepClearOfBars(
      owner as unknown as Component,
      workspace as unknown as Workspace,
      view as unknown as HTMLElement,
      editor,
    );
    win.nextFrame();
    return {
      win,
      view: element,
      /** The bottom insets the editor was given, in order. */
      bottoms: () => applied.map((insets) => insets.bottom),
      layoutChanged: () => {
        for (const listener of onResize) listener();
      },
      moveTo: (next: FakeWindow) => {
        win = next;
        migrated?.();
      },
      close: () => {
        for (const cleanup of cleanups) cleanup();
      },
      isListening: () => onResize.size > 0 || migrated !== null,
    };
  }

  it('sets the insets as the view opens, and then only when they change', () => {
    const bar = new Box(statusBar);
    const { win, bottoms } = open([bar]);
    expect(bottoms()).toEqual([27]);
    // The word count grows: the bar is wider, not higher.
    win.resize(bar, box(600, 773, 424, 27));
    expect(bottoms()).toEqual([27]);
  });

  it('takes over the safe areas from the editor, even with nothing to keep clear of', () => {
    expect(open([]).bottoms()).toEqual([0]);
  });

  it('measures again when a bar or the view changes size', () => {
    const bar = new Box(statusBar);
    const { win, view, bottoms } = open([bar]);
    win.resize(bar, HIDDEN);
    win.resize(bar, statusBar);
    win.resize(view, box(344, 78, 280, 722));
    expect(bottoms()).toEqual([27, 0, 27, 0]);
  });

  it('measures again when a safe area changes (a tablet, with no navbar that moves)', () => {
    const { win, bottoms } = open([]);
    const { safeAreas } = win;
    if (safeAreas) safeAreas.paddingBottom = '48px';
    win.watched.get(safeAreas)?.();
    expect(bottoms()).toEqual([0, 48]);
  });

  it('measures again when a bar has slid, not when something else has', () => {
    const bar = new Box(statusBar);
    const { win, bottoms } = open([bar]);
    bar.at = box(629, 800, 395, 27);
    win.slide(new Box(tab), HIDDEN);
    expect(bottoms()).toEqual([27]);
    win.slide(bar, bar.at);
    expect(bottoms()).toEqual([27, 0]);
  });

  it('measures again when Obsidian reports a resize', () => {
    const { view, bottoms, layoutChanged } = open([new Box(statusBar)]);
    view.at = box(0, 78, 280, 722);
    layoutChanged();
    expect(bottoms()).toEqual([27, 0]);
  });

  it('leaves a tab in the background as it is until it shows', () => {
    const bar = new Box(statusBar);
    const { win, view, bottoms } = open([bar]);
    win.resize(view, HIDDEN);
    win.resize(bar, box(629, 760, 395, 40));
    expect(bottoms()).toEqual([27]);
    win.resize(view, tab);
    expect(bottoms()).toEqual([27, 40]);
  });

  it('counts a bar that comes into the page after the view, and watches it from the next frame', () => {
    const { win, view, bottoms } = open([]);
    const bar = new Box(statusBar);
    win.bars.push(bar);
    win.resize(view, tab);
    expect(bottoms()).toEqual([0, 27]);
    expect(win.watched.has(bar)).toBe(false);
    win.nextFrame();
    win.resize(bar, HIDDEN);
    expect(bottoms()).toEqual([0, 27, 0]);
  });

  it('goes with the view to another window', () => {
    const { win, bottoms, moveTo } = open([new Box(statusBar)]);
    const popout = new FakeWindow([]);
    moveTo(popout);
    expect(bottoms()).toEqual([27, 0]);
    expect(win.idle).toBe(true);
    expect(popout.idle).toBe(false);
  });

  it('leaves nothing running when the view closes, even in the frame it opened in', () => {
    const { win, view, close, isListening } = open([new Box(statusBar)]);
    win.bars.push(new Box(statusBar));
    win.resize(view, tab);
    close();
    win.nextFrame();
    expect(win.idle).toBe(true);
    expect(isListening()).toBe(false);
  });
});

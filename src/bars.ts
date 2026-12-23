// Keeps the canvas UI and the watermark clear of what lies over the edges of a notebook's view.
//
// Obsidian draws a bar over the bottom: on desktop the status bar, in the window's corner; on
// phones the navbar, which floats. On phones and tablets the system adds its own (the home
// indicator, Android's buttons, a notch): the safe areas. The editor gets the room they take as its
// UI insets, so the canvas still fills the view and runs on under them.
//
// Measured when the view, a bar or a safe area changes size, when a bar has slid, and when Obsidian
// reports a resize (panes, sidebars, the window, the theme); never on a pan or zoom.

import type { Editor, ResolvedUiInsets } from '@devella/core';
import type { Component, Workspace } from 'obsidian';

/** The status bar (desktop) and the navbar (phones). */
const BARS = '.status-bar, .mobile-navbar';
/** The pane a view is a tab of. */
const PANE = '.workspace-tab-container';
/** The area between the sidebars. */
const MAIN = '.mod-root';

const SIDES = ['top', 'right', 'bottom', 'left'] as const;

type InsetEditor = Pick<Editor, 'getUiInsets' | 'setUiInsets'>;

/** The edges of a box, in CSS px from the window's top left. */
export type Edges = Record<(typeof SIDES)[number], number>;

/** What a view is surrounded by. */
export interface Surroundings {
  /**
   * The pane. Stacked tabs, and a swipe between tabs on a phone, move a view sideways in it without
   * a word, so a bar counts when it is over the pane, wherever in it the view is.
   */
  pane: Edges;
  /** Obsidian's bars. A hidden one is a box without a size. */
  bars: readonly Edges[];
  /**
   * The screen, with the sides of the area between the sidebars: on phones an open sidebar slides
   * that area aside, and the view and the navbar with it.
   */
  screen: Edges;
  /** How far the system's safe areas reach in from each edge of the screen, px. */
  safe: Edges;
}

/**
 * The room to keep clear at each edge of `view`. The editor can add the safe areas itself
 * (`safeArea`), but Obsidian's header, side padding and navbar already make room for most of them,
 * so only the part that is over the view counts.
 */
export function insetsFor(
  view: Edges,
  { pane, bars, screen, safe }: Surroundings,
): ResolvedUiInsets {
  const place = { top: view.top, right: pane.right, bottom: view.bottom, left: pane.left };
  return {
    top: overlap(safe.top, view.top - screen.top),
    right: overlap(safe.right, screen.right - view.right),
    bottom: Math.max(
      overlap(safe.bottom, screen.bottom - view.bottom),
      ...bars.map((bar) => coveredBelow(place, bar)),
    ),
    left: overlap(safe.left, view.left - screen.left),
    safeArea: false,
  };
}

/** How much of a safe area `size` px deep is over a view that ends `gap` px from the screen's edge. */
function overlap(size: number, gap: number): number {
  return Math.max(0, size - Math.max(0, gap));
}

/** How many px of `view`'s bottom `bar` covers: 0 for a hidden bar, or one that misses it. */
export function coveredBelow(view: Edges, bar: Edges): number {
  if (bar.bottom <= bar.top || bar.right <= bar.left) return 0;
  if (bar.right <= view.left || bar.left >= view.right || bar.top >= view.bottom) return 0;
  // Nearer the top than the bottom, where a theme can put the status bar: the bottom is free.
  if (bar.top + bar.bottom < view.top + view.bottom) return 0;
  return Math.ceil(view.bottom - bar.top);
}

const px = (length: string) => Number.parseFloat(length) || 0;

/** Keeps the UI of `editor`, which fills `view`, clear of the bars for as long as `owner` lives. */
export function keepClearOfBars(
  owner: Component,
  workspace: Workspace,
  view: HTMLElement,
  editor: InsetEditor,
): void {
  let watch = watchBars(view, editor);
  // What it watches belongs to one window, and a view can move to another (a popout).
  owner.register(
    view.onWindowMigrated(() => {
      watch.stop();
      watch = watchBars(view, editor);
    }),
  );
  owner.register(() => watch.stop());
  owner.registerEvent(workspace.on('resize', () => watch.measure()));
}

/** Measures now, and again whenever something around the view changes, until `stop`. */
function watchBars(view: HTMLElement, editor: InsetEditor) {
  const { doc } = view;
  const win = view.win as Window & typeof globalThis;
  const bars = new Set<Element>();
  // Its padding is the safe areas (styles.css), so they can be read, and watched like a box.
  const safeAreas = view.createDiv({ cls: 'devella-safe-areas' });

  const measure = () => {
    // Looked for every time: the navbar is out of the page while the keyboard is up.
    for (const bar of doc.querySelectorAll(BARS)) {
      if (bars.has(bar)) continue;
      bars.add(bar);
      // From the next frame: this can run inside the observer's own call, and a bar added there
      // raises a "ResizeObserver loop" error, as it is higher up the page's tree than the view.
      win.requestAnimationFrame(() => {
        if (bars.has(bar)) observer.observe(bar);
      });
    }
    const box = view.getBoundingClientRect();
    // A tab in the background has no box: it keeps its insets, and is measured when it shows.
    if (!box.width || !box.height) return;
    const main = view.closest(MAIN)?.getBoundingClientRect();
    const safe = win.getComputedStyle(safeAreas);
    const next = insetsFor(box, {
      pane: view.closest(PANE)?.getBoundingClientRect() ?? box,
      bars: [...bars].map((bar) => bar.getBoundingClientRect()),
      screen: {
        top: 0,
        right: main?.right ?? win.innerWidth,
        bottom: win.innerHeight,
        left: main?.left ?? 0,
      },
      safe: {
        top: px(safe.paddingTop),
        right: px(safe.paddingRight),
        bottom: px(safe.paddingBottom),
        left: px(safe.paddingLeft),
      },
    });
    const now = editor.getUiInsets();
    if (!now.safeArea && SIDES.every((side) => now[side] === next[side])) return;
    editor.setUiInsets(next);
  };

  // Called before the frame is painted, so the UI does not show under a bar first.
  const observer = new win.ResizeObserver(measure);
  observer.observe(view);
  observer.observe(safeAreas, { box: 'border-box' });
  // A bar that slides keeps its size: the navbar hides, comes back and moves with the safe area.
  const onSlid = (evt: Event) => {
    if (bars.has(evt.target as Element)) measure();
  };
  doc.addEventListener('transitionend', onSlid);
  measure();

  return {
    measure,
    stop() {
      bars.clear();
      observer.disconnect();
      doc.removeEventListener('transitionend', onSlid);
      safeAreas.remove();
    },
  };
}

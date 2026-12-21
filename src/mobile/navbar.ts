// Keeps the canvas clear of Obsidian's navbar on phones.
//
// The navbar (back, forward, search, new tab, tabs, menu) floats over the bottom of the view, so a
// canvas that fills its tab has its zoom bar and its watermark under it, and the watermark must
// always show. While the navbar covers the view the canvas ends above it: the view gets
// `--devella-navbar-clear` (px), which styles.css takes off the canvas's height. The view is
// measured, not the canvas, so shrinking the canvas does not change the answer. Measured again
// when the view, the navbar or the window changes size (rotation, the keyboard), never on a pan.

/** The edges of a box, in CSS px from the window's top left. */
export interface Edges {
  top: number;
  right: number;
  bottom: number;
  left: number;
}

/** CSS property on the view: how much of its bottom the navbar covers. */
export const CLEAR_PROPERTY = '--devella-navbar-clear';

const NAVBAR = '.mobile-navbar';

/** How many px of `view`'s bottom `bar` covers: 0 without a bar, or one that misses the view. */
export function coveredBelow(view: Edges, bar: Edges | null): number {
  if (!bar || bar.bottom <= bar.top || bar.right <= bar.left) return 0;
  if (bar.right <= view.left || bar.left >= view.right) return 0;
  if (bar.top >= view.bottom || bar.bottom <= view.top) return 0;
  return Math.ceil(view.bottom - bar.top);
}

/** Ends the canvas in `view` above the navbar while it covers the view. Returns a function that stops. */
export function keepClearOfNavbar(view: HTMLElement): () => void {
  const win = view.win as Window & typeof globalThis;
  let observed: Element | null = null;
  let frame = 0;
  let clear = -1;

  const measure = () => {
    frame = 0;
    const bar = view.doc.querySelector(NAVBAR);
    if (bar !== observed) {
      if (observed) observer?.unobserve(observed);
      if (bar) observer?.observe(bar);
      observed = bar;
    }
    const next = coveredBelow(view.getBoundingClientRect(), bar?.getBoundingClientRect() ?? null);
    if (next === clear) return;
    clear = next;
    view.setCssProps({ [CLEAR_PROPERTY]: `${next}px` });
  };
  const schedule = () => {
    if (!frame) frame = win.requestAnimationFrame(measure);
  };

  const observer = win.ResizeObserver ? new win.ResizeObserver(schedule) : null;
  observer?.observe(view);
  win.addEventListener('resize', schedule);
  measure();

  return () => {
    if (frame) win.cancelAnimationFrame(frame);
    observer?.disconnect();
    win.removeEventListener('resize', schedule);
    view.setCssProps({ [CLEAR_PROPERTY]: '' });
  };
}

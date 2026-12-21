// Keeps the canvas's touches away from Obsidian's sidebar swipe.
//
// On phones and tablets Obsidian listens for `touchstart` on `.workspace` (bubbling) and turns a
// sideways swipe anywhere in it into opening the left or right sidebar. Inside the canvas that
// swipe is the user's: scrolling the toolbar when it does not fit, a lasso, a stroke, a pan. So a
// touch that starts in the canvas stops at it, except one that starts at the screen's left or right
// edge: a swipe from the edge still opens a sidebar, as it does elsewhere in Obsidian.

/** Width of the strip along each side of the screen left to Obsidian, in CSS px. */
export const EDGE = 24;

/** Whether a touch at `x` (CSS px from the left) starts in the edge strip of a `width` px screen. */
export function isEdgeTouch(x: number, width: number, edge: number = EDGE): boolean {
  return x <= edge || x >= width - edge;
}

/** Stops touches that start in `el` from reaching Obsidian. Returns a function that stops. */
export function keepTouches(el: HTMLElement): () => void {
  const onStart = (evt: TouchEvent) => {
    const touch = evt.touches[0];
    if (evt.touches.length === 1 && touch && isEdgeTouch(touch.clientX, el.win.innerWidth)) return;
    evt.stopPropagation();
  };
  el.addEventListener('touchstart', onStart, { passive: true });
  return () => el.removeEventListener('touchstart', onStart);
}

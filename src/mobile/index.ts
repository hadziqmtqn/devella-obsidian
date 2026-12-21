// What the canvas needs on Obsidian mobile (phones and tablets): its touches kept from Obsidian's
// sidebar swipe, and its bottom kept clear of the navbar.

import { keepClearOfNavbar } from './navbar';
import { keepTouches } from './touches';

/** Fits the canvas `canvas` in the view `view` to Obsidian mobile. Returns a function that stops. */
export function fitMobile(view: HTMLElement, canvas: HTMLElement): () => void {
  const stops = [keepTouches(canvas), keepClearOfNavbar(view)];
  return () => {
    for (const stop of stops) stop();
  };
}

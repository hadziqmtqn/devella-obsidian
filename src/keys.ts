// Which key presses belong to the canvas while it has focus.
//
// Obsidian reads every key press first (a capture listener on the window) and runs the hotkeys of
// the active scope. While the canvas has focus, the view's scope claims the canvas's own keys so
// they reach the editor and run no Obsidian command; every other Ctrl/Cmd combination (the
// command palette, the quick switcher, closing a tab) still goes to Obsidian.

/** The parts of a KeyboardEvent this module reads. */
export interface KeyPress {
  key: string;
  code: string;
  ctrlKey: boolean;
  metaKey: boolean;
  altKey: boolean;
  shiftKey: boolean;
}

// Ctrl/Cmd combinations the editor uses (its Keyboard shortcuts dialog, plus Select all, Italic
// and Ctrl + Y for Redo), by physical key, so Shift + 8 matches whatever character it types.
const MOD = new Set([
  'KeyA',
  'KeyB',
  'KeyC',
  'KeyD',
  'KeyF',
  'KeyG',
  'KeyI',
  'KeyK',
  'KeyU',
  'KeyV',
  'KeyX',
  'KeyY',
  'KeyZ',
  'Equal',
  'Minus',
  'Digit0',
  'Backslash',
  'NumpadAdd',
  'NumpadSubtract',
  'Numpad0',
]);
const MOD_SHIFT = new Set(['KeyZ', 'KeyG', 'KeyE', 'Digit7', 'Digit8', 'Equal']);
const MOD_ALT = new Set(['KeyC', 'KeyV']);

/**
 * Whether the canvas takes `press`. Keys without Ctrl/Cmd (tool letters, arrows, Enter, Esc,
 * Tab, Delete, typing) always belong to it; with Ctrl/Cmd only the editor's own combinations do.
 * `mac` picks Cmd as the command key; Ctrl on a Mac is left to Obsidian.
 */
export function canvasClaimsKey(press: KeyPress, mac: boolean): boolean {
  const mod = mac ? press.metaKey : press.ctrlKey;
  const other = mac ? press.ctrlKey : press.metaKey;
  if (other) return false;
  if (!mod) return true;
  if (press.altKey) return !press.shiftKey && MOD_ALT.has(press.code);
  return (press.shiftKey ? MOD_SHIFT : MOD).has(press.code);
}

/** Whether focus is on `host` or inside it (focus in a shadow root shows as its host). */
export function hasFocusWithin(host: HTMLElement): boolean {
  const active = host.ownerDocument.activeElement;
  return active !== null && (active === host || host.contains(active));
}

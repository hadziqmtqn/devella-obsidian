import { createTranslator, shortcutGroups } from '@devella/core';
import { describe, expect, it } from 'vitest';
import { canvasClaimsKey, type KeyPress } from '../src/keys';

const press = (code: string, mods: Partial<KeyPress> = {}): KeyPress => ({
  key: '',
  code,
  ctrlKey: false,
  metaKey: false,
  altKey: false,
  shiftKey: false,
  ...mods,
});

// The physical key of a character in the editor's shortcut list.
const CODES: Record<string, string> = { '+': 'Equal', '−': 'Minus', '\\': 'Backslash' };
const codeOf = (char: string) =>
  CODES[char] ?? (/^\d$/.test(char) ? `Digit${char}` : `Key${char.toUpperCase()}`);

describe('canvasClaimsKey', () => {
  it('claims every Ctrl/Cmd shortcut of the editor, on Windows and on a Mac', () => {
    const rows = shortcutGroups(createTranslator(), false)
      .flatMap((group) => group.rows)
      .filter((row) => row.keys.startsWith('Ctrl + ') && !row.keys.endsWith('scroll'));
    expect(rows.length).toBeGreaterThan(10);
    for (const row of rows) {
      const parts = row.keys.split(' + ');
      const code = codeOf(parts.at(-1) ?? '');
      const shiftKey = parts.includes('Shift');
      const altKey = parts.includes('Alt');
      expect(
        canvasClaimsKey(press(code, { ctrlKey: true, shiftKey, altKey }), false),
        row.keys,
      ).toBe(true);
      expect(
        canvasClaimsKey(press(code, { metaKey: true, shiftKey, altKey }), true),
        row.keys,
      ).toBe(true);
    }
  });

  it('claims keys without Ctrl/Cmd: tool letters, arrows, Enter, Esc, Tab', () => {
    for (const code of ['KeyV', 'KeyP', 'ArrowLeft', 'Enter', 'Escape', 'Tab', 'Delete']) {
      expect(canvasClaimsKey(press(code), false)).toBe(true);
      expect(canvasClaimsKey(press(code, { shiftKey: true }), true)).toBe(true);
    }
  });

  it("leaves Obsidian's own Ctrl/Cmd keys to Obsidian", () => {
    // Command palette, quick switcher, close tab, settings, new tab.
    for (const code of ['KeyP', 'KeyO', 'KeyW', 'Comma', 'KeyT']) {
      expect(canvasClaimsKey(press(code, { ctrlKey: true }), false)).toBe(false);
      expect(canvasClaimsKey(press(code, { metaKey: true }), true)).toBe(false);
    }
    expect(canvasClaimsKey(press('KeyF', { ctrlKey: true, shiftKey: true }), false)).toBe(false);
  });

  it('leaves Ctrl on a Mac and the Windows key elsewhere to Obsidian', () => {
    expect(canvasClaimsKey(press('Tab', { ctrlKey: true }), true)).toBe(false);
    expect(canvasClaimsKey(press('KeyZ', { metaKey: true }), false)).toBe(false);
  });
});

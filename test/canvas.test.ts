import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { describe, expect, it, vi } from 'vitest';
import { endTyping } from '../src/canvas';

// Node has no focus events; the editor only needs to hear of one.
vi.stubGlobal('FocusEvent', Event);

/** A canvas whose text field is being typed in, and ends the edit when it hears `blur`. */
function typingIn(focused: boolean) {
  let typing: string | null = 'text1';
  const field = Object.assign(new EventTarget(), {
    blur: () => field.dispatchEvent(new Event('blur')),
  });
  const heard = vi.fn(() => {
    typing = null;
  });
  field.addEventListener('blur', heard);
  const root = {
    activeElement: focused ? field : null,
    querySelector: () => (typing === null ? null : field),
  };
  return {
    end: () =>
      endTyping(root as unknown as ShadowRoot, {
        getActivity: () => ({ typing, placing: null, dragging: false }),
      }),
    heard,
  };
}

describe('endTyping', () => {
  it('takes focus out of the text field, which ends the edit', () => {
    const { end, heard } = typingIn(true);
    end();
    expect(heard).toHaveBeenCalledOnce();
  });

  it('ends the edit in a tab that is out of the page, where nothing has focus', () => {
    const { end, heard } = typingIn(false);
    end();
    expect(heard).toHaveBeenCalledOnce();
    end();
    expect(heard).toHaveBeenCalledOnce();
  });

  it('knows how the installed editor marks its text fields', () => {
    const editor = readFileSync(fileURLToPath(import.meta.resolve('@devella/core')), 'utf8');
    expect(editor).toContain('data-devella-text-editor');
  });
});

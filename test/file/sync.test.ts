import { describe, expect, it } from 'vitest';
import { FileSync } from '../../src/file/sync';

const idle = { unsaved: false, busy: false };

describe('FileSync', () => {
  it('ignores the text it loaded or wrote, such as its own save coming back', () => {
    const sync = new FileSync();
    sync.loaded('a');
    expect(sync.incoming('a', idle)).toBe('ignore');
    sync.wrote('b');
    expect(sync.incoming('b', { unsaved: true, busy: true })).toBe('ignore');
  });

  it('reloads other text when the view has nothing unsaved', () => {
    const sync = new FileSync();
    sync.loaded('a');
    expect(sync.incoming('c', idle)).toBe('reload');
  });

  it('waits while the user types or drags', () => {
    const sync = new FileSync();
    sync.loaded('a');
    expect(sync.incoming('c', { unsaved: false, busy: true })).toBe('later');
  });

  it('keeps unsaved work in the view', () => {
    const sync = new FileSync();
    sync.loaded('a');
    expect(sync.incoming('c', { unsaved: true, busy: false })).toBe('keep');
  });

  it('forgets the text when the file closes', () => {
    const sync = new FileSync();
    sync.loaded('a');
    sync.reset();
    expect(sync.text).toBeNull();
    expect(sync.incoming('a', idle)).toBe('reload');
  });
});

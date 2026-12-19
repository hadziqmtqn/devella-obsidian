import { describe, expect, it } from 'vitest';
import { t } from '../src/i18n';

describe('t', () => {
  it('returns the English text', () => {
    expect(t('view.title')).toBe('Devella canvas');
  });
});

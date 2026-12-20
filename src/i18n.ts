// UI text of the plugin itself (command names, view titles). The canvas has its own, in core.
// Every string goes through `t('key')` from `locales/en.json`, as in the editor.

import en from '../locales/en.json';

export type MessageKey = keyof typeof en;

/** The English text for `key`, with `{name}` placeholders filled from `values`. */
export function t(key: MessageKey, values: Record<string, string | number> = {}): string {
  return en[key].replace(/\{(\w+)\}/g, (match, name: string) =>
    name in values ? String(values[name]) : match,
  );
}

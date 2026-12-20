// The frontmatter of a `.devella.md` file. Only the `devella-plugin` key belongs to Devella;
// every other line the user (or another plugin) wrote, such as tags and aliases, is kept as it
// is, so no YAML parser is needed and nothing is reformatted.

/** The frontmatter key that marks a note as a Devella notebook. */
export const FRONTMATTER_KEY = 'devella-plugin';
/** Its value: the notebook data is in the file's JSON block. */
export const FRONTMATTER_VALUE = 'parsed';

const KEY_LINE = /^["']?devella-plugin["']?[ \t]*:.*$/m;

export interface SplitFile {
  /** The lines between the `---` fences, or null when the file has no frontmatter. */
  yaml: string | null;
  /** Everything after the frontmatter. */
  body: string;
}

/** Line endings as `\n` and no byte-order mark, so the other functions see one form. */
export function normalizeText(text: string): string {
  return text.replace(/^\uFEFF/, '').replace(/\r\n?/g, '\n');
}

/** Splits `text` into its frontmatter and the rest. Expects `normalizeText` output. */
export function splitFrontmatter(text: string): SplitFile {
  if (!text.startsWith('---\n')) return { yaml: null, body: text };
  const lines = text.split('\n');
  const end = lines.findIndex((line, i) => i > 0 && /^(---|\.\.\.)[ \t]*$/.test(line));
  if (end < 0) return { yaml: null, body: text };
  return {
    yaml: lines.slice(1, end).join('\n'),
    body: lines.slice(end + 1).join('\n'),
  };
}

/** Whether frontmatter `yaml` marks the note as a Devella notebook. */
export function hasDevellaKey(yaml: string | null): boolean {
  return yaml !== null && KEY_LINE.test(yaml);
}

/** `yaml` with `devella-plugin: parsed`, replacing an existing value or added as the first line. */
export function withDevellaKey(yaml: string | null): string {
  const line = `${FRONTMATTER_KEY}: ${FRONTMATTER_VALUE}`;
  if (yaml === null || yaml.trim() === '') return line;
  return KEY_LINE.test(yaml) ? yaml.replace(KEY_LINE, line) : `${line}\n${yaml}`;
}

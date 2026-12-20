// Which page an embed asks for: `![[Lecture.devella.md#Week 2]]` names the page "Week 2".

/** The page an embed names after `#` (`![[Notes.devella.md#Week 2]]`), if any. */
export function subpathOf(embed: HTMLElement): string | undefined {
  const src = embed.getAttribute('src') ?? '';
  const hash = src.indexOf('#');
  if (hash < 0) return undefined;
  const page = src.slice(hash + 1).trim();
  return page || undefined;
}

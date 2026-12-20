// `@devella/web` registers `<devella-canvas>` when it is imported. The plugin only takes its image
// worker and SVG sanitizer and mounts the editor itself (src/canvas.ts): a custom element defined
// by a plugin stays in Obsidian's window after the plugin is turned off or reloaded, holding the
// old code. So the bundle drops that one call.

const DEFINE_CALL = /^defineDevellaCanvas\(\);[ \t]*$/m;

/**
 * `code` (the `@devella/web` module) without its top-level `defineDevellaCanvas();`. Throws when
 * the call is not there exactly once, so a version that registers the element another way fails
 * the build instead of registering it.
 */
export function dropCustomElement(code: string): string {
  const matches = code.match(new RegExp(DEFINE_CALL.source, 'gm')) ?? [];
  if (matches.length !== 1) {
    throw new Error(
      `expected one defineDevellaCanvas() call in @devella/web, found ${matches.length}`,
    );
  }
  return code.replace(DEFINE_CALL, '');
}

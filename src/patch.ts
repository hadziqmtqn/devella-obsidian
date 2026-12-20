// Wraps a method of a shared object (an Obsidian prototype) so it can be removed again on unload
// without breaking other plugins that wrapped the same method after this one: removing it turns
// the wrapper into a pass-through when it is no longer the outermost one.

// biome-ignore lint/suspicious/noExplicitAny: wraps methods of any signature
type Method = (this: any, ...args: any[]) => any;

/**
 * Replaces `target[name]` with `wrap(original)`. Returns a function that undoes it. Each call
 * of the wrapper runs `wrap`'s method while installed and the original after removal.
 */
export function around<T extends object, K extends keyof T>(
  target: T,
  name: K,
  wrap: (original: T[K] & Method) => T[K] & Method,
): () => void {
  const original = target[name] as T[K] & Method;
  const replacement = wrap(original);
  let installed = true;
  const wrapper = function (this: unknown, ...args: unknown[]) {
    return (installed ? replacement : original).apply(this, args);
  } as T[K] & Method;
  target[name] = wrapper;
  return () => {
    if (!installed) return;
    installed = false;
    // Put the original back only when nobody wrapped this method after us.
    if (target[name] === wrapper) target[name] = original;
  };
}

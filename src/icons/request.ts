// `fetch` for GET requests over Obsidian's `requestUrl`, for code that takes a `fetch` option. No
// Obsidian import, so it is tested on its own.

import type { requestUrl } from 'obsidian';

/** Statuses a Response may not have a body with. */
const NO_BODY = new Set([204, 205, 304]);

/**
 * A `fetch` that asks `request`. `requestUrl` cannot be cancelled: an aborted request rejects at
 * once and its answer is dropped.
 */
export function fetchWith(request: typeof requestUrl): typeof fetch {
  return async (input, init) => {
    const signal = init?.signal;
    signal?.throwIfAborted();
    const url = input instanceof Request ? input.url : String(input);
    const aborted = new Promise<never>((_, reject) => {
      signal?.addEventListener('abort', () => reject(signal.reason), { once: true });
    });
    const answer = await Promise.race([request({ url, throw: false }), aborted]);
    return new Response(NO_BODY.has(answer.status) ? null : answer.arrayBuffer, {
      status: answer.status,
      headers: answer.headers,
    });
  };
}

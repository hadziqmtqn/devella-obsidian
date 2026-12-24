import type { requestUrl } from 'obsidian';
import { describe, expect, it, vi } from 'vitest';
import { fetchWith } from '../../src/icons/request';

const answer = (status: number, body: string) => ({
  status,
  headers: { 'content-type': 'application/json' },
  arrayBuffer: new TextEncoder().encode(body).buffer,
});
const requester = (run: () => Promise<unknown>) => {
  const request = vi.fn(run);
  return { request, fetch: fetchWith(request as unknown as typeof requestUrl) };
};

describe('fetchWith', () => {
  it('asks requestUrl and gives its answer as a Response', async () => {
    const { request, fetch } = requester(async () => answer(200, '{"a":1}'));
    const response = await fetch('https://api.iconify.design/collections');
    expect(request).toHaveBeenCalledWith({
      url: 'https://api.iconify.design/collections',
      throw: false,
    });
    expect(response.ok).toBe(true);
    expect(await response.json()).toEqual({ a: 1 });
  });

  it('gives an error status as a Response, not an exception', async () => {
    const { fetch } = requester(async () => answer(404, 'no'));
    expect(await fetch('https://example.com')).toMatchObject({ ok: false, status: 404 });
    const empty = requester(async () => answer(204, ''));
    expect((await empty.fetch('https://example.com')).status).toBe(204);
  });

  it('rejects when it is aborted, before or while it waits', async () => {
    const { request, fetch } = requester(() => new Promise(() => {}));
    await expect(fetch('https://a.example', { signal: AbortSignal.abort() })).rejects.toThrow();
    expect(request).not.toHaveBeenCalled();
    const controller = new AbortController();
    const waiting = fetch('https://a.example', { signal: controller.signal });
    controller.abort();
    await expect(waiting).rejects.toMatchObject({ name: 'AbortError' });
  });

  it('rejects with the reason, or with an AbortError when that is not an Error', async () => {
    const { fetch } = requester(() => new Promise(() => {}));
    const abortedWith = (reason: unknown) => {
      const controller = new AbortController();
      const waiting = fetch('https://a.example', { signal: controller.signal });
      controller.abort(reason);
      return waiting;
    };
    await expect(abortedWith(new TypeError('closed'))).rejects.toThrow('closed');
    await expect(abortedWith('closed')).rejects.toMatchObject({ name: 'AbortError' });
  });
});

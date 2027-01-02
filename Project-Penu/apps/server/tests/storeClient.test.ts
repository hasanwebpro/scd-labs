import { afterEach, describe, expect, it, vi } from 'vitest';
import { HttpImageFetcher, HttpStoreClient } from '../src/modules/imports/storeClient';

const reply = (status: number, body = '', headers: Record<string, string> = {}) => new Response(body, { status, headers });
const stub = (...answers: (Response | Error)[]) => {
  const fetchMock = vi.fn(async (..._args: unknown[]) => { const a = answers.shift()!; if (a instanceof Error) throw a; return a; });
  vi.stubGlobal('fetch', fetchMock);
  return fetchMock;
};
afterEach(() => vi.unstubAllGlobals());
const web = new HttpStoreClient();

describe('talking to a store', () => {
  it('returns the page', async () => {
    stub(reply(200, 'hello'));
    expect(await web.get('https://www.daraz.pk/x')).toBe('hello');
  });
  it('follows a redirect inside the known stores but never out of them', async () => {
    stub(reply(301, '', { location: '/y' }), reply(200, 'moved'));
    expect(await web.get('https://www.daraz.pk/x')).toBe('moved');
    const f = stub(reply(302, '', { location: 'http://169.254.169.254/latest' }), reply(200, 'secret'));
    await expect(web.get('https://www.daraz.pk/x')).rejects.toMatchObject({ code: 'STORE_UNAVAILABLE' });
    expect(f).toHaveBeenCalledTimes(1);
  });
  it('explains refusals, dead connections, redirect loops and oversized pages', async () => {
    stub(reply(403)); await expect(web.get('https://www.daraz.pk/x')).rejects.toThrow(/403/);
    stub(new TypeError('fetch failed')); await expect(web.get('https://www.daraz.pk/x')).rejects.toMatchObject({ code: 'STORE_UNAVAILABLE' });
    stub(...Array.from({ length: 9 }, () => reply(302, '', { location: '/again' }))); await expect(web.get('https://www.daraz.pk/x')).rejects.toMatchObject({ code: 'STORE_UNAVAILABLE' });
    stub(reply(200, 'x'.repeat(5_000_001))); await expect(web.get('https://www.daraz.pk/x')).rejects.toThrow(/large/);
  });
  it('downloads pictures only from known picture hosts', async () => {
    const f = stub(new Response(new Uint8Array([0x89, 0x50]), { status: 200 }));
    const img = new HttpImageFetcher();
    expect(await img.fetch('https://localhost/a.png')).toBeNull();
    expect(await img.fetch('https://evil.example/a.png')).toBeNull();
    expect(f).not.toHaveBeenCalled();
    expect((await img.fetch('https://static-01.daraz.pk/a.png'))?.length).toBe(2);
    stub(new TypeError('offline')); expect(await img.fetch('https://cdn.shopify.com/a.png')).toBeNull();
  });
});

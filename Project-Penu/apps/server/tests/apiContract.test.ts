/** The website and the server must agree: every call in the web API client reaches a real route. */
import fs from 'node:fs';
import path from 'node:path';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { client, login, setupApp } from './helpers';

let ctx: Awaited<ReturnType<typeof setupApp>>;
beforeAll(async () => { ctx = await setupApp(); });
afterAll(() => ctx.close());

const source = fs.readFileSync(path.resolve(import.meta.dirname, '../../web/src/api/endpoints.ts'), 'utf8');
const calls = [...source.matchAll(/http\.(get|post|put|patch|del)\b[^('`]*\(\s*(['`])(\/.*?)\2/g)]
  .map((m) => ({ method: m[1] as 'get' | 'post' | 'put' | 'patch' | 'del', url: `/api${m[3].replace(/\$\{[^}]*\}/g, '1')}` }));

describe('web API client and server routes', () => {
  it('has no call that the test failed to read', () => {
    expect(calls.length).toBe(source.match(/http\.(get|post|put|patch|del)\b/g)!.length);
  });

  it('sends every call to a route that exists', async () => {
    const account = async (email: string, password: string) => { const c = client(ctx.app); await login(c, email, password); return c; };
    const admin = await account('admin@temo.test', 'Admin123!');
    const seller = await account('seller1@temo.test', 'Seller123!');
    const shopper = await account('shopper@temo.test', 'Shopper123!');
    const missing: string[] = [];
    for (const { method, url } of calls) {
      // Signing out must not end a session the other calls still use.
      const c = url.startsWith('/api/auth/') ? client(ctx.app) : url.startsWith('/api/admin') ? admin : url.startsWith('/api/seller/') ? seller : shopper;
      const res = await c[method](url);
      if (String(res.body?.error?.message).startsWith('No route for')) missing.push(`${method.toUpperCase()} ${url}`);
    }
    expect(missing).toEqual([]);
  });
});

describe('yes/no filters sent in the address', () => {
  it.each(['freeShipping', 'onSale'])('treats %s=false as off', async (filter) => {
    const total = async (query: string) => (await client(ctx.app).get(`/api/catalog/products${query}`)).body.total as number;
    const all = await total('');
    expect(await total(`?${filter}=true`)).toBeLessThan(all);
    expect(await total(`?${filter}=false`)).toBe(all);
  });
});

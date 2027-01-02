/** Icons are stored and written as names; no emoji characters anywhere in the source. */
import fs from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';

const root = path.resolve(import.meta.dirname, '../../..');
// Ordinary text symbols that are not emoji pictures.
const EMOJI = /(?![©®™★✓✔✕✖↔])\p{Extended_Pictographic}/u;
const files = (dir: string): string[] => fs.readdirSync(dir, { withFileTypes: true }).flatMap((e) =>
  e.isDirectory() ? files(path.join(dir, e.name)) : /\.(ts|tsx|mjs|css|html)$/.test(e.name) ? [path.join(dir, e.name)] : []);

describe('no emoji', () => {
  it('has none in the source code', () => {
    const dirs = ['apps/server/src', 'apps/web/src', 'apps/web/e2e', 'packages/shared/src'];
    const hits = dirs.flatMap((d) => files(path.join(root, d))).filter((f) => EMOJI.test(fs.readFileSync(f, 'utf8')));
    expect(hits.map((f) => path.relative(root, f))).toEqual([]);
  });
});

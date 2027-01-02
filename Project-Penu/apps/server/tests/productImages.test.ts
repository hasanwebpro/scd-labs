/** A product uses its real photo when one is stored, and drawn artwork otherwise. */
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { afterAll, describe, expect, it } from 'vitest';
import { productImages } from '../src/db/seed/productImages';

const root = fs.mkdtempSync(path.join(os.tmpdir(), 'photos-'));
afterAll(() => fs.rmSync(root, { recursive: true, force: true }));

describe('product pictures', () => {
  it('uses the stored photo', () => {
    fs.mkdirSync(path.join(root, 'public', 'photos'), { recursive: true });
    fs.writeFileSync(path.join(root, 'public', 'photos', 'mug.jpg'), 'x');
    expect(productImages(root, 'mug', 'cup-soda', 1)).toEqual(['/static/photos/mug.jpg']);
  });

  it('draws four views when there is no photo', () => {
    const images = productImages(root, 'lamp', 'lightbulb', 2);
    expect(images).toHaveLength(4);
    for (const url of images) expect(url).toMatch(/\.svg\?v=\d+$/);
    for (const url of images) expect(fs.existsSync(path.join(root, 'public', url.replace('/static/', '').split('?')[0]))).toBe(true);
  });
});

import { describe, expect, it } from 'vitest';
import { safeLocalPath } from '@temo/shared';

describe('where sign-in sends people next', () => {
  it('keeps addresses inside Penu', () => {
    for (const ok of ['/', '/checkout', '/search?q=a&b=1', '/product/x#reviews']) expect(safeLocalPath(ok)).toBe(ok);
  });
  it('never leaves Penu, whatever the link says', () => {
    for (const bad of [null, '', 'https://evil.example', '//evil.example', '/\\evil.example', '\\\\evil.example', 'javascript:alert(1)', '/\t/evil.example', '/%0a/x\n']) expect(safeLocalPath(bad)).toBe('/');
  });
});

import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';

/** Port for storing uploaded product images. Local-disk adapter for the demo; S3 could replace it. */
export interface ImageStorage { save(buffer: Buffer, mimeType: string): string }

const EXT: Record<string, string> = { 'image/jpeg': 'jpg', 'image/png': 'png', 'image/webp': 'webp', 'image/gif': 'gif' };
export const ALLOWED_IMAGE_TYPES = Object.keys(EXT);

/** The picture type according to the file's first bytes, whatever its name or header claims. */
export function imageTypeOf(b: Buffer): string | null {
  if (b[0] === 0xff && b[1] === 0xd8) return 'image/jpeg';
  if (b[0] === 0x89 && b.subarray(1, 4).toString() === 'PNG') return 'image/png';
  if (b.subarray(0, 4).toString() === 'RIFF' && b.subarray(8, 12).toString() === 'WEBP') return 'image/webp';
  return b.subarray(0, 3).toString() === 'GIF' ? 'image/gif' : null;
}

export class LocalImageStorage implements ImageStorage {
  constructor(private readonly dir: string, private readonly publicPrefix = '/uploads') {
    fs.mkdirSync(dir, { recursive: true });
  }
  save(buffer: Buffer, mimeType: string): string {
    const ext = EXT[mimeType];
    if (!ext) throw new Error('Unsupported image type');
    const name = `${crypto.randomUUID()}.${ext}`;
    fs.writeFileSync(path.join(this.dir, name), buffer);
    return `${this.publicPrefix}/${name}`;
  }
}

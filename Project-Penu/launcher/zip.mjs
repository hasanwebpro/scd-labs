// Reads and writes ordinary .zip files with nothing but Node, so the launcher works on a PC without any unzip tool.
import fs from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';

const END = 0x06054b50, ENTRY = 0x02014b50, LOCAL = 0x04034b50;

/** Lists the files in a zip. Throws when the download is incomplete or is not a zip. */
export function listZip(fd) {
  const size = fs.fstatSync(fd).size;
  const tail = Buffer.alloc(Math.min(size, 65_557));
  fs.readSync(fd, tail, 0, tail.length, size - tail.length);
  let end = tail.length - 22;
  while (end >= 0 && tail.readUInt32LE(end) !== END) end--;
  if (end < 0) throw new Error('The file is damaged or is not a zip');
  const count = tail.readUInt16LE(end + 10);
  const dir = Buffer.alloc(tail.readUInt32LE(end + 12));
  fs.readSync(fd, dir, 0, dir.length, tail.readUInt32LE(end + 16));
  const entries = [];
  for (let i = 0, at = 0; i < count; i++) {
    if (at + 46 > dir.length || dir.readUInt32LE(at) !== ENTRY) throw new Error('The zip is damaged');
    const nameLength = dir.readUInt16LE(at + 28);
    entries.push({
      name: dir.toString('utf8', at + 46, at + 46 + nameLength), method: dir.readUInt16LE(at + 10), crc: dir.readUInt32LE(at + 16),
      packed: dir.readUInt32LE(at + 20), size: dir.readUInt32LE(at + 24), offset: dir.readUInt32LE(at + 42),
    });
    at += 46 + nameLength + dir.readUInt16LE(at + 30) + dir.readUInt16LE(at + 32);
  }
  return entries;
}

/**
 * Unpacks a zip into a folder. `rename` maps a name inside the zip to a path in the folder, or null to skip it.
 * Every file is checked against the checksum stored in the zip.
 */
export function unzip(file, folder, rename = (name) => name) {
  const fd = fs.openSync(file, 'r');
  try {
    let written = 0;
    for (const e of listZip(fd)) {
      const name = e.name.endsWith('/') ? null : rename(e.name);
      if (!name) continue;
      const target = path.resolve(folder, name);
      if (!target.startsWith(path.resolve(folder) + path.sep)) throw new Error(`Unsafe path in the zip: ${e.name}`);
      const head = Buffer.alloc(30);
      fs.readSync(fd, head, 0, 30, e.offset);
      if (head.readUInt32LE(0) !== LOCAL) throw new Error('The zip is damaged');
      const data = Buffer.alloc(e.packed);
      fs.readSync(fd, data, 0, e.packed, e.offset + 30 + head.readUInt16LE(26) + head.readUInt16LE(28));
      if (e.method !== 0 && e.method !== 8) throw new Error(`Unknown compression in the zip: ${e.name}`);
      const body = e.method === 0 ? data : zlib.inflateRawSync(data);
      if (body.length !== e.size || zlib.crc32(body) !== e.crc) throw new Error(`Damaged file in the zip: ${e.name}`);
      fs.mkdirSync(path.dirname(target), { recursive: true });
      fs.writeFileSync(target, body, { mode: 0o755 });
      written++;
    }
    return written;
  } finally { fs.closeSync(fd); }
}

/** Writes files as [{ name, file }] into a new zip. Names use forward slashes. */
export function writeZip(target, files) {
  if (files.length > 65_535) throw new Error('Too many files for one zip');
  const fd = fs.openSync(target, 'w');
  try {
    const directory = [];
    let offset = 0;
    const write = (b) => { fs.writeSync(fd, b); offset += b.length; };
    for (const { name, file } of files) {
      const body = fs.readFileSync(file);
      const deflated = zlib.deflateRawSync(body, { level: 6 });
      const method = deflated.length < body.length ? 8 : 0;
      const data = method ? deflated : body;
      const nameBytes = Buffer.from(name, 'utf8');
      const common = Buffer.alloc(26); // the part that both headers share
      common.writeUInt16LE(20, 0); common.writeUInt16LE(0x0800, 2); common.writeUInt16LE(method, 4); common.writeUInt16LE(0, 6); common.writeUInt16LE(0x5c21, 8);
      common.writeUInt32LE(zlib.crc32(body), 10); common.writeUInt32LE(data.length, 14); common.writeUInt32LE(body.length, 18); common.writeUInt16LE(nameBytes.length, 22);
      const local = Buffer.alloc(4); local.writeUInt32LE(LOCAL);
      const entry = Buffer.alloc(6); entry.writeUInt32LE(ENTRY); entry.writeUInt16LE(20, 4);
      const rest = Buffer.alloc(14); rest.writeUInt32LE(offset, 10);
      if (offset + data.length > 0xffff_ffff) throw new Error('The zip would be larger than 4 GB');
      directory.push(entry, common, rest, nameBytes);
      write(local); write(common); write(nameBytes); write(data);
    }
    const start = offset;
    const dir = Buffer.concat(directory);
    write(dir);
    const end = Buffer.alloc(22);
    end.writeUInt32LE(END); end.writeUInt16LE(files.length, 8); end.writeUInt16LE(files.length, 10); end.writeUInt32LE(dir.length, 12); end.writeUInt32LE(start, 16);
    write(end);
  } finally { fs.closeSync(fd); }
}

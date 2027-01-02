// Run with: npm run test:launcher
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import crypto from 'node:crypto';
import fs from 'node:fs';
import http from 'node:http';
import net from 'node:net';
import os from 'node:os';
import path from 'node:path';
import { after, describe, it } from 'node:test';
import { fileURLToPath } from 'node:url';
import { download, filesToPack, folderProblem, freePort, installMysql, linkWorkspaces, mysqlFileName, needsRuntime, sameStamp, stampOf, writeStamp } from '../steps.mjs';
import { unzip, writeZip } from '../zip.mjs';

const made = [];
const folder = (name = 'penu test ') => { const d = fs.mkdtempSync(path.join(os.tmpdir(), name)); made.push(d); return d; };
const put = (file, text = 'x') => { fs.mkdirSync(path.dirname(file), { recursive: true }); fs.writeFileSync(file, text); };
after(() => made.forEach((d) => fs.rmSync(d, { recursive: true, force: true })));

describe('zip files', () => {
  it('come back exactly as they went in, including empty and binary files', () => {
    const d = folder();
    const big = crypto.randomBytes(300_000);
    put(path.join(d, 'a.txt'), 'hello '.repeat(5000)); put(path.join(d, 'b.bin'), big); put(path.join(d, 'c'), '');
    writeZip(path.join(d, 'x.zip'), [['docs/a.txt', 'a.txt'], ['b.bin', 'b.bin'], ['c', 'c']].map(([name, f]) => ({ name, file: path.join(d, f) })));
    assert.equal(unzip(path.join(d, 'x.zip'), path.join(d, 'out')), 3);
    assert.equal(fs.readFileSync(path.join(d, 'out/docs/a.txt'), 'utf8'), 'hello '.repeat(5000));
    assert.deepEqual(fs.readFileSync(path.join(d, 'out/b.bin')), big);
    assert.equal(fs.readFileSync(path.join(d, 'out/c')).length, 0);
  });
  it('can be read by other programs', (t) => {
    if (spawnSync('python3', ['--version']).status !== 0) return t.skip('python3 is not installed');
    const d = folder();
    put(path.join(d, 'a.txt'), 'hello '.repeat(100));
    writeZip(path.join(d, 'x.zip'), [{ name: 'Penu/a.txt', file: path.join(d, 'a.txt') }]);
    const r = spawnSync('python3', ['-I', '-m', 'zipfile', '-t', path.join(d, 'x.zip')], { encoding: 'utf8' });
    assert.equal(r.status, 0, r.stderr);
  });
  it('are refused when cut short, damaged or trying to write outside the folder', () => {
    const d = folder();
    put(path.join(d, 'a.txt'), 'hello');
    const zip = path.join(d, 'x.zip');
    writeZip(zip, [{ name: 'a.txt', file: path.join(d, 'a.txt') }]);
    const good = fs.readFileSync(zip);
    fs.writeFileSync(zip, good.subarray(0, good.length - 30));
    assert.throws(() => unzip(zip, path.join(d, 'o')), /damaged/i);
    const bad = Buffer.from(good); bad[36] ^= 1; // one letter of the content
    fs.writeFileSync(zip, bad);
    assert.throws(() => unzip(zip, path.join(d, 'o')), /damaged/i);
    writeZip(zip, [{ name: '../evil.txt', file: path.join(d, 'a.txt') }]);
    assert.throws(() => unzip(zip, path.join(d, 'o')), /unsafe/i);
    assert.ok(!fs.existsSync(path.join(d, 'evil.txt')));
  });
});

describe('deciding what still has to be done', () => {
  it('notices a changed file, and nothing else', () => {
    const d = folder();
    put(path.join(d, 'src/a.ts'), '1'); put(path.join(d, 'src/b/c.ts'), '2'); put(path.join(d, 'other.ts'), '3');
    const stamp = () => stampOf(d, ['src', 'missing.json'], 'v1');
    const file = path.join(d, '.tools/done.txt');
    assert.equal(sameStamp(file, stamp()), false);
    writeStamp(file, stamp());
    assert.equal(sameStamp(file, stamp()), true);
    put(path.join(d, 'other.ts'), 'changed');
    assert.equal(sameStamp(file, stamp()), true);
    put(path.join(d, 'src/b/c.ts'), 'changed');
    assert.equal(sameStamp(file, stamp()), false);
    assert.notEqual(stampOf(d, ['src'], 'v1'), stampOf(d, ['src'], 'v2'));
  });
  it('links the workspaces again after the folder was moved', () => {
    const d = folder();
    for (const [dir, name] of [['apps/server', '@temo/server'], ['packages/shared', '@temo/shared']]) put(path.join(d, dir, 'package.json'), JSON.stringify({ name }));
    fs.mkdirSync(path.join(d, 'node_modules/@temo'), { recursive: true });
    fs.symlinkSync('/a/folder/that/is/gone', path.join(d, 'node_modules/@temo/shared'), 'junction');
    linkWorkspaces(d);
    linkWorkspaces(d); // a second run changes nothing
    for (const [link, dir] of [['shared', 'packages/shared'], ['server', 'apps/server']]) {
      assert.equal(fs.realpathSync(path.join(d, 'node_modules/@temo', link)), fs.realpathSync(path.join(d, dir)));
    }
    assert.ok(fs.existsSync(path.join(d, 'packages/shared/package.json')), 'the real folder must survive');
  });
  it('explains folders that cannot work', () => {
    assert.equal(folderProblem(folder()), null);
    const file = path.join(folder(), 'file'); put(file);
    assert.match(folderProblem(path.join(file, 'x')), /cannot write/i);
  });
});

describe('downloads', () => {
  const serve = async (handler) => {
    const s = http.createServer(handler).listen(0, '127.0.0.1');
    await new Promise((r) => s.once('listening', r));
    return { url: `http://127.0.0.1:${s.address().port}`, stop: () => s.close() };
  };
  it('are kept only when complete and with the right checksum', async () => {
    const body = crypto.randomBytes(200_000);
    const sha256 = crypto.createHash('sha256').update(body).digest('hex');
    const s = await serve((req, res) => { if (req.url === '/missing') { res.statusCode = 404; res.end(); } else res.end(body); });
    try {
      const out = path.join(folder(), 'dl/file.bin');
      await download(s.url, out, { sha256, quiet: true });
      assert.deepEqual(fs.readFileSync(out), body);
      fs.rmSync(out);
      await assert.rejects(download(s.url, out, { sha256: '0'.repeat(64), quiet: true }), /checksum/);
      await assert.rejects(download(`${s.url}/missing`, out, { quiet: true }), /404/);
      assert.deepEqual(fs.readdirSync(path.dirname(out)), [], 'nothing is left behind');
    } finally { s.stop(); }
  });
});

describe('ports', () => {
  it('skips a port that another program uses', async () => {
    const other = net.createServer().listen(0, '127.0.0.1');
    await new Promise((r) => other.once('listening', r));
    const taken = other.address().port;
    try { const p = await freePort(taken); assert.ok(p > taken && p < taken + 50); } finally { other.close(); }
    await new Promise((r) => other.once('close', r));
    assert.equal(await freePort(taken), taken);
  });
});

describe('portable MySQL', () => {
  it('unpacks what the server needs and drops the rest', () => {
    const root = 'mysql-8.4.9-winx64/';
    assert.equal(mysqlFileName(`${root}bin/mysqld.exe`), 'bin/mysqld.exe');
    assert.equal(mysqlFileName(`${root}bin/libprotobuf-lite.dll`), 'bin/libprotobuf-lite.dll');
    assert.equal(mysqlFileName(`${root}share/english/errmsg.sys`), 'share/english/errmsg.sys');
    assert.equal(mysqlFileName(`${root}lib/plugin/component_reference_cache.dll`), 'lib/plugin/component_reference_cache.dll');
    assert.equal(mysqlFileName(`${root}LICENSE`), 'LICENSE');
    for (const n of ['bin/mysqld.pdb', 'lib/mysqlclient.lib', 'include/mysql.h', 'docs/INFO_SRC', 'lib/plugin/debug/x.dll', 'bin/mysqldump.exe']) assert.equal(mysqlFileName(root + n), null, n);
  });
  it('brings the Visual C++ files only when Windows lacks them', () => {
    const d = folder();
    assert.equal(needsRuntime(d), true);
    for (const f of ['vcruntime140.dll', 'vcruntime140_1.dll', 'msvcp140.dll']) put(path.join(d, f));
    assert.equal(needsRuntime(d), false);
  });
});

describe('installing MySQL on a PC that has nothing', { skip: process.platform === 'win32' ? 'uses a stand-in for mysqld.exe' : false }, () => {
  // A stand-in for mysqld.exe that, like the real one, only runs when the Visual C++ files are beside it.
  const standIn = '#!/bin/sh\n[ -f "$(dirname "$0")/vcruntime140.dll" ]\n';
  const web = (files) => async (url) => (files[url] ? new Response(files[url]) : new Response('', { status: 404 }));
  const zipOf = (entries) => {
    const d = folder();
    const files = Object.entries(entries).map(([name, text], i) => { put(path.join(d, String(i)), text); return { name, file: path.join(d, String(i)) }; });
    writeZip(path.join(d, 'x.zip'), files);
    return fs.readFileSync(path.join(d, 'x.zip'));
  };
  const withWeb = async (files, fn) => { const real = globalThis.fetch; globalThis.fetch = web(files); try { await fn(); } finally { globalThis.fetch = real; } };
  const wheel = zipOf({ 'msvc_runtime.data/data/Scripts/vcruntime140.dll': 'dll', 'msvc_runtime.data/data/Scripts/msvcp140.dll': 'dll', 'msvc_runtime.dist-info/METADATA': 'x' });
  const runtime = { url: 'https://files.test/runtime.whl', sha256: crypto.createHash('sha256').update(wheel).digest('hex') };
  const mysql = zipOf({ 'mysql-8.4.9-winx64/bin/mysqld.exe': standIn, 'mysql-8.4.9-winx64/bin/mysqld.pdb': 'x', 'mysql-8.4.9-winx64/share/a': 'x' });

  it('finds the newest version that exists, skips a damaged one, and adds the Visual C++ files', async () => {
    const d = folder();
    await withWeb({
      'https://cdn.mysql.com/Downloads/MySQL-8.4/mysql-8.4.11-winx64.zip': mysql.subarray(0, 200),
      'https://cdn.mysql.com/archives/mysql-8.4/mysql-8.4.9-winx64.zip': mysql, [runtime.url]: wheel,
    }, async () => {
      const server = await installMysql(d, () => {}, runtime);
      assert.equal(server, path.join(d, '.tools/mysql/bin/mysqld.exe'));
      assert.deepEqual(fs.readdirSync(path.dirname(server)).sort(), ['msvcp140.dll', 'mysqld.exe', 'vcruntime140.dll']);
      assert.deepEqual(fs.readdirSync(path.join(d, '.tools')), ['mysql']);
    });
    await withWeb({}, () => installMysql(d, () => {}, runtime)); // the next start needs no internet
  });
  it('says what to do when downloads are blocked', async () => {
    await withWeb({}, () => assert.rejects(installMysql(folder(), () => {}, runtime), /start-penu\.bat pack/));
  });
});

describe('start-penu.bat', () => {
  const bat = fs.readFileSync(path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../start-penu.bat'), 'latin1');
  it('has Windows line ends, plain letters, and no jump to a missing label', () => {
    assert.ok(!/[^\r]\n/.test(bat) && !/[^\x00-\x7f]/.test(bat));
    const labels = new Set([...bat.matchAll(/^:(\w+)/gm)].map((m) => m[1]));
    for (const [, to] of bat.matchAll(/goto :(\w+)/g)) assert.ok(labels.has(to), to);
  });
});

describe('packing the project for another PC', () => {
  it('takes the code and tools but never private data', () => {
    const d = folder();
    const keep = ['package.json', 'start-penu.bat', 'apps/server/src/index.ts', 'apps/web/dist/index.html', 'apps/server/.env.example', '.tools/node/node.exe', '.tools/mysql/bin/mysqld.exe', '.tools/npm.txt', 'node_modules/zod/index.js'];
    const drop = ['apps/server/.env', '.mysql/data/ibdata1', 'apps/server/uploads/a.jpg', 'apps/server/outbox/1.txt', '.git/config', '.tools/penu.json', '.tools/downloads/x.zip', 'Penu-offline.zip', 'apps/web/node_modules/.vite/x'];
    [...keep, ...drop].forEach((f) => put(path.join(d, f)));
    put(path.join(d, 'packages/shared/package.json')); fs.mkdirSync(path.join(d, 'node_modules/@temo'), { recursive: true });
    fs.symlinkSync(path.join(d, 'packages/shared'), path.join(d, 'node_modules/@temo/shared'), 'junction');
    assert.deepEqual(filesToPack(d, { tools: true }).sort(), [...keep, 'packages/shared/package.json'].sort());
    assert.deepEqual(filesToPack(d, { tools: false }).sort(), ['package.json', 'packages/shared/package.json', 'start-penu.bat', 'apps/server/src/index.ts', 'apps/web/dist/index.html', 'apps/server/.env.example'].sort());
  });
});

describe('the project database server', { skip: !process.env.MYSQLD && spawnSync('mysqld', ['--version']).error ? 'MySQL is not installed' : false }, () => {
  const repo = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
  const project = () => {
    const d = folder('penu db ');
    put(path.join(d, 'database/mysql.mjs'), fs.readFileSync(path.join(repo, 'database/mysql.mjs')));
    fs.mkdirSync(path.join(d, 'apps/server'), { recursive: true });
    fs.symlinkSync(path.join(repo, 'node_modules'), path.join(d, 'node_modules'), 'junction');
    return d;
  };
  const run = (d, command, env = {}) => new Promise((resolve) => {
    const r = spawnSync(process.execPath, ['database/mysql.mjs', command], { cwd: d, encoding: 'utf8', env: { ...process.env, ...env }, timeout: 90_000 });
    resolve({ code: r.status, text: r.stdout + r.stderr });
  });
  const url = (d) => /^DATABASE_URL=(.+)$/m.exec(fs.readFileSync(path.join(d, 'apps/server/.env'), 'utf8'))[1];

  it('starts beside a program on its port, keeps the settings file, and survives a lost settings file', async () => {
    const d = project();
    const other = net.createServer().listen(0, '127.0.0.1');
    await new Promise((r) => other.once('listening', r));
    const taken = other.address().port;
    put(path.join(d, 'apps/server/.env'), 'IMPORT_LIVE=false\n');
    try {
      const first = await run(d, 'start', { TEMO_MYSQL_PORT: String(taken) });
      assert.equal(first.code, 0, first.text);
      assert.ok(!url(d).includes(`:${taken}/`), 'another port is chosen');
      assert.match(fs.readFileSync(path.join(d, 'apps/server/.env'), 'utf8'), /^IMPORT_LIVE=false$/m);
      assert.match((await run(d, 'start')).text, /already running/);
      assert.match((await run(d, 'stop')).text, /stopped/);
      fs.rmSync(path.join(d, 'apps/server/.env'));
      const again = await run(d, 'start');
      assert.equal(again.code, 0, again.text);
      assert.match((await run(d, 'start')).text, /already running/);
    } finally { other.close(); await run(d, 'stop'); }
  });
  it('recovers when the very first setup was interrupted', async () => {
    const d = project();
    put(path.join(d, '.mysql/data/ibdata1'), 'half written'); put(path.join(d, '.mysql/creating.txt'), '');
    try {
      const r = await run(d, 'start', { TEMO_MYSQL_PORT: '3399' });
      assert.equal(r.code, 0, r.text);
      assert.ok(!fs.existsSync(path.join(d, '.mysql/creating.txt')));
    } finally { await run(d, 'stop'); }
  });
});

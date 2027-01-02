// The building blocks of start-penu.bat. Only Node's own modules are used, because npm packages may not exist yet.
import { spawnSync } from 'node:child_process';
import crypto from 'node:crypto';
import fs from 'node:fs';
import net from 'node:net';
import path from 'node:path';
import { unzip } from './zip.mjs';

const GB = 1024 ** 3;
const read = (f) => { try { return fs.readFileSync(f, 'utf8'); } catch { return null; } };
const filesIn = (dir) => (fs.existsSync(dir) ? fs.readdirSync(dir, { recursive: true, withFileTypes: true }) : [])
  .filter((e) => e.isFile()).map((e) => path.join(e.parentPath, e.name));

// ---- what still has to be done ----

/** A fingerprint of some files and folders. The same content gives the same stamp on every PC. */
export function stampOf(root, names, version = '') {
  const hash = crypto.createHash('sha256').update(version);
  for (const name of names) {
    const at = path.join(root, name);
    const list = fs.existsSync(at) && fs.statSync(at).isDirectory() ? filesIn(at) : [at].filter((f) => fs.existsSync(f));
    for (const f of list.map((x) => path.relative(root, x).split(path.sep).join('/')).sort()) {
      hash.update(`\0${f}\0`).update(fs.readFileSync(path.join(root, f)));
    }
  }
  return hash.digest('hex');
}
export const sameStamp = (file, stamp) => read(file)?.trim() === stamp;
export const writeStamp = (file, stamp) => { fs.mkdirSync(path.dirname(file), { recursive: true }); fs.writeFileSync(file, `${stamp}\n`); };

/** npm links the project's own packages by full path, so the links break when the folder is moved or copied. */
export function linkWorkspaces(root) {
  for (const group of ['apps', 'packages']) {
    for (const dir of fs.existsSync(path.join(root, group)) ? fs.readdirSync(path.join(root, group)) : []) {
      const target = path.join(root, group, dir);
      const pkg = read(path.join(target, 'package.json'));
      if (!pkg) continue;
      const link = path.join(root, 'node_modules', JSON.parse(pkg).name);
      if (fs.existsSync(link) && fs.realpathSync(link) === fs.realpathSync(target)) continue;
      const old = fs.lstatSync(link, { throwIfNoEntry: false });
      if (old?.isSymbolicLink()) fs.unlinkSync(link); // removes the link only, never what it points to
      else if (old) fs.rmSync(link, { recursive: true });
      fs.mkdirSync(path.dirname(link), { recursive: true });
      fs.symlinkSync(target, link, 'junction'); // unlike other links, a junction needs no administrator
    }
  }
}

// ---- the folder ----

/** Why Penu cannot run from this folder, or null when it can. */
export function folderProblem(root) {
  const probe = path.join(root, `.penu-write-test-${process.pid}`);
  try { fs.writeFileSync(probe, ''); fs.rmSync(probe); return null; }
  catch { return `Windows cannot write to this folder: ${root}\n      Copy the Penu folder to a place you own, for example Documents or the Desktop.`; }
}
export function folderWarnings(root, needBytes) {
  const out = [];
  if (/onedrive/i.test(root)) out.push('This folder is inside OneDrive. If files are locked or slow, move it to a normal folder.');
  if (/[^\x20-\x7e]/.test(root)) out.push('The folder path has letters outside A-Z. If the database does not start, move Penu to a plain path such as C:\\Penu.');
  if (root.length > 90) out.push('The folder path is long. If files cannot be created, move Penu to a short path such as C:\\Penu.');
  try {
    const { bavail, bsize } = fs.statfsSync(root);
    if (bavail * bsize < needBytes) out.push(`Only ${(bavail * bsize / GB).toFixed(1)} GB of disk space is free. Penu needs about ${(needBytes / GB).toFixed(1)} GB for this step.`);
  } catch { /* some network drives do not say */ }
  return out;
}

// ---- downloads ----

const sha256Of = async (file) => {
  const hash = crypto.createHash('sha256');
  for await (const part of fs.createReadStream(file)) hash.update(part);
  return hash.digest('hex');
};

/** Downloads to `file`. The file appears only when it is complete and matches the checksum, if one is given. */
export async function download(url, file, { sha256, quiet = false } = {}) {
  fs.mkdirSync(path.dirname(file), { recursive: true });
  const part = `${file}.part`;
  try {
    // Windows' own curl shows progress, retries, and uses the proxy certificates installed on school PCs.
    const curl = path.join(process.env.windir ?? '', 'System32', 'curl.exe');
    const viaCurl = process.platform === 'win32' && fs.existsSync(curl)
      && spawnSync(curl, ['-L', '--fail', '--retry', '3', '--connect-timeout', '20', '--ssl-revoke-best-effort', quiet ? '-s' : '-#', '-o', part, url], { stdio: ['ignore', 'ignore', 'inherit'] }).status === 0;
    if (!viaCurl) await fetchTo(url, part, quiet);
    if (sha256 && await sha256Of(part) !== sha256) throw new Error(`The download is damaged (wrong checksum): ${url}`);
    fs.renameSync(part, file);
  } finally { fs.rmSync(part, { force: true }); }
}

async function fetchTo(url, file, quiet) {
  const res = await fetch(url).catch((e) => { throw new Error(`Could not reach ${new URL(url).host}: ${e.cause?.message ?? e.message}`); });
  if (!res.ok) throw new Error(`${new URL(url).host} answered ${res.status}`);
  const total = Number(res.headers.get('content-length'));
  let done = 0, shown = 0;
  const out = fs.openSync(file, 'w');
  try {
    for await (const part of res.body) {
      fs.writeSync(out, part);
      done += part.length;
      const percent = total ? Math.floor(done * 100 / total) : 0;
      if (!quiet && percent >= shown + 10) { shown = percent; console.log(`      ${percent}%`); }
    }
  } finally { fs.closeSync(out); }
  if (total && done !== total && !res.headers.get('content-encoding')) throw new Error('The connection was cut during the download');
}

// ---- ports ----

const canListen = (port, host) => new Promise((resolve) => {
  const s = net.createServer();
  s.once('error', (e) => resolve(e.code === 'EADDRNOTAVAIL' || e.code === 'EAFNOSUPPORT')); // no IPv6 on this PC
  s.listen({ port, host, exclusive: true }, () => s.close(() => resolve(true)));
});
/** The wanted port, or the next one that no program on this PC uses. */
export async function freePort(wanted) {
  for (let port = wanted; port < wanted + 50; port++) {
    if (await canListen(port, '127.0.0.1') && await canListen(port, '::1')) return port;
  }
  throw new Error(`No free port found from ${wanted} to ${wanted + 49}`);
}

// ---- portable MySQL and the Visual C++ files it needs ----

const RUNTIME = {
  url: 'https://files.pythonhosted.org/packages/57/99/0571bb13baed5596b7b941254a51ed1bb70fa81e6f8d2bac25b104a84aa3/msvc_runtime-14.51.36231-cp314-cp314-win_amd64.whl',
  sha256: '55a017355394fa78f87dbab6967cf2131398671ca0a77f8c97dadfc6c6f3de38',
};
export const needsRuntime = (folder) => ['vcruntime140.dll', 'vcruntime140_1.dll', 'msvcp140.dll'].some((f) => !fs.existsSync(path.join(folder, f)));

/** Where a file of the MySQL zip goes, or null for what the server does not need (about two thirds of it). */
export function mysqlFileName(name) {
  const file = name.slice(name.indexOf('/') + 1);
  if (/\.(pdb|lib)$/i.test(file) || /\/debug\//i.test(file)) return null;
  if (/^bin\//.test(file)) return /^bin\/(mysqld\.exe|.+\.dll)$/i.test(file) ? file : null;
  return /^(share\/|lib\/|LICENSE|README)/.test(file) ? file : null;
}

export async function installMysql(root, say, runtime = RUNTIME) {
  const folder = path.join(root, '.tools', 'mysql');
  const server = path.join(folder, 'bin', 'mysqld.exe');
  const works = () => fs.existsSync(server) && spawnSync(server, ['--version'], { windowsHide: true }).status === 0;
  if (!fs.existsSync(server)) {
    say('Downloading the MySQL database server (about 250 MB, only the first time)');
    const zip = path.join(root, '.tools', 'downloads', 'mysql.zip');
    const temp = `${folder}.part`;
    let problem;
    // The newest release is under Downloads, older ones under archives. Newest first.
    const urls = [14, 13, 12, 11, 10, 9, 8, 7, 6].flatMap((n) => ['Downloads/MySQL-8.4', 'archives/mysql-8.4'].map((dir) => `https://cdn.mysql.com/${dir}/mysql-8.4.${n}-winx64.zip`));
    for (const url of urls) {
      try {
        await download(url, zip);
        say('Unpacking MySQL');
        fs.rmSync(temp, { recursive: true, force: true });
        unzip(zip, temp, mysqlFileName); // also checks every file
        fs.rmSync(folder, { recursive: true, force: true });
        fs.renameSync(temp, folder);
        break;
      } catch (e) {
        problem = e;
        if (!/answered 40\d|damaged/.test(e.message)) break; // no internet, or a full disk: other versions will not help
      }
    }
    fs.rmSync(path.dirname(zip), { recursive: true, force: true });
    if (!fs.existsSync(server)) {
      throw new Error(`Could not get MySQL (${problem?.message}).\n      If this network blocks downloads, run "start-penu.bat pack" on another PC and copy Penu-offline.zip here.`);
    }
  }
  if (!works()) { // a PC without the Visual C++ runtime: put Microsoft's files beside the server, no administrator needed
    if (needsRuntime(path.dirname(server))) {
      say('Adding the Visual C++ files that MySQL needs');
      const wheel = path.join(root, '.tools', 'downloads', 'runtime.zip');
      await download(runtime.url, wheel, { sha256: runtime.sha256 });
      unzip(wheel, path.dirname(server), (n) => (/\/Scripts\/[^/]+\.dll$/i.test(n) ? path.posix.basename(n) : null));
      fs.rmSync(path.dirname(wheel), { recursive: true, force: true });
    }
    if (!works()) throw new Error('MySQL is downloaded but Windows does not let it run.\n      The PC may block programs outside "Program Files", or a file is damaged: try "start-penu.bat repair".');
  }
  return server;
}

// ---- packing ----

const PRIVATE = /^(\.git|\.mysql)(\/|$)|(^|\/)(\.env|outbox|uploads|\.vite|\.DS_Store|e2e-results\.json)(\/|$)|^\.tools\/(downloads|penu\.json|mysql\.part)|\.(zip|log|part)$/;
/** Files for a copy of the project: never the database, passwords, uploads or messages. */
export function filesToPack(root, { tools }) {
  const out = [];
  const walk = (dir) => {
    for (const e of fs.readdirSync(path.join(root, dir), { withFileTypes: true })) {
      const name = dir ? `${dir}/${e.name}` : e.name;
      // Links are made again on the other PC (see linkWorkspaces).
      if (e.isSymbolicLink() || (PRIVATE.test(name) && !name.startsWith('node_modules/')) || (!tools && /(^|\/)(\.tools|node_modules)$/.test(name))) continue;
      if (e.isDirectory()) walk(name); else if (e.isFile()) out.push(name);
    }
  };
  walk('');
  return out;
}

// Runs a private MySQL server for this project: its own data folder, port and user.
// It never touches any other MySQL server installed on the computer.
//   node database/mysql.mjs start | run | stop
import { spawn, spawnSync } from 'node:child_process';
import { randomBytes } from 'node:crypto';
import fs from 'node:fs';
import net from 'node:net';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import mysql from 'mysql2/promise';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const home = path.join(root, '.mysql');
const dataDir = path.join(home, 'data');
const tmpDir = path.join(home, 'tmp');
const envFile = path.join(root, 'apps', 'server', '.env');
const creating = path.join(home, 'creating.txt'); // exists only while the data folder is being made
const readUrl = () => fs.existsSync(envFile) ? /^DATABASE_URL=(.+)$/m.exec(fs.readFileSync(envFile, 'utf8'))?.[1].trim() : undefined;
let port = Number(process.env.TEMO_MYSQL_PORT ?? (URL.canParse(readUrl() ?? '') ? new URL(readUrl()).port : '')) || 3307;
const pidFile = path.join(home, 'mysqld.pid'); // MySQL deletes it once it has fully shut down

function findMysqld() {
  const base = 'C:/Program Files/MySQL';
  const installed = fs.existsSync(base) ? fs.readdirSync(base).filter((d) => d.startsWith('MySQL Server')).map((d) => `${base}/${d}/bin/mysqld.exe`) : [];
  const found = [process.env.MYSQLD, ...installed.reverse()].find((p) => p && fs.existsSync(p));
  if (found) return found;
  if (!spawnSync('mysqld', ['--version']).error) return 'mysqld';
  throw new Error('MySQL Server was not found. Install MySQL Community Server (on Windows, start-penu.bat does this for you), or set MYSQLD to the path of mysqld.');
}

const serverArgs = () => [
  '--no-defaults', `--datadir=${dataDir}`, `--tmpdir=${tmpDir}`, `--port=${port}`, '--bind-address=127.0.0.1', '--mysqlx=OFF', '--secure-file-priv=NULL', `--pid-file=${pidFile}`,
  // Linux and macOS also open a socket file; keep it away from any other MySQL on the computer.
  ...(process.platform === 'win32' ? [] : [`--socket=${path.join(os.tmpdir(), `penu-mysql-${port}.sock`)}`]),
  '--character-set-server=utf8mb4', '--innodb-ft-min-token-size=2', '--innodb-ft-enable-stopword=OFF',
  `--log-error=${path.join(home, 'error.log')}`,
  // Development server: no replication log, and flush to disk once a second instead of on every commit.
  '--skip-log-bin', '--innodb-flush-log-at-trx-commit=2', '--innodb-file-per-table=OFF', '--innodb-doublewrite=OFF',
];

/** Saves the address of the database and keeps every other setting in the file. */
function saveUrl(url) {
  const others = fs.existsSync(envFile) ? fs.readFileSync(envFile, 'utf8').split(/\r?\n/).filter((l) => l && !l.startsWith('DATABASE_URL=')) : [];
  fs.writeFileSync(envFile, [`DATABASE_URL=${url}`, ...others, ''].join('\n'));
}

/** Creates the empty data folder. If that is interrupted, the next start throws the half-made folder away. */
function createDataFolder(mysqld) {
  fs.mkdirSync(tmpDir, { recursive: true });
  fs.writeFileSync(creating, 'The data folder is not complete yet.');
  fs.rmSync(dataDir, { recursive: true, force: true });
  const init = spawnSync(mysqld, ['--no-defaults', '--initialize-insecure', '--secure-file-priv=NULL', `--datadir=${dataDir}`, `--log-error=${path.join(home, 'error.log')}`], { stdio: 'inherit', windowsHide: true });
  if (init.status !== 0) throw new Error(`Could not create the MySQL data folder. See ${path.join(home, 'error.log')}`);
}

/** Creates the database and a limited user, or gives that user a new password when the settings file is lost. */
function createUser() {
  const password = randomBytes(18).toString('base64url');
  const statements = [
    'CREATE DATABASE IF NOT EXISTS temo CHARACTER SET utf8mb4;',
    "CREATE USER IF NOT EXISTS 'temo'@'%';",
    `ALTER USER 'temo'@'%' IDENTIFIED BY '${password}';`,
    "GRANT ALL PRIVILEGES ON temo.* TO 'temo'@'%';",
    "GRANT ALL PRIVILEGES ON `temo\\_test\\_%`.* TO 'temo'@'%';",
    "GRANT SHUTDOWN ON *.* TO 'temo'@'%';",
    `ALTER USER 'root'@'localhost' IDENTIFIED BY '${randomBytes(32).toString('base64url')}';`,
  ];
  fs.writeFileSync(path.join(home, 'init.sql'), statements.join('\n'));
  // The server listens on this computer only, so fetching its public key to sign in is safe here.
  saveUrl(`mysql://temo:${password}@127.0.0.1:${port}/temo?allowPublicKeyRetrieval=true`);
}

const portIsFree = (p) => new Promise((resolve) => {
  const s = net.createServer().once('error', () => resolve(false));
  s.listen({ port: p, host: '127.0.0.1', exclusive: true }, () => s.close(() => resolve(true)));
});
/** Another program, or another copy of Penu, may use our port. Then take the next free one and remember it. */
async function choosePort() {
  const wanted = port;
  while (!(await portIsFree(port))) if (++port > wanted + 50) throw new Error(`No free port found from ${wanted} to ${port - 1}`);
  const url = readUrl();
  if (url && new URL(url).port !== String(port)) { const next = new URL(url); next.port = String(port); saveUrl(next.href); }
}

async function ping() {
  const url = readUrl();
  if (!url) return false;
  try { const c = await mysql.createConnection(url); await c.end(); return true; } catch { return false; }
}

async function main(command) {
  if (command === 'stop') {
    if (!(await ping())) return console.log('MySQL for this project is not running.');
    const c = await mysql.createConnection(readUrl()).catch(() => null);
    await c?.query('SHUTDOWN').catch(() => {}); // another window may be stopping it at the same moment
    c?.destroy();
    for (let i = 0; i < 120 && fs.existsSync(pidFile); i++) await new Promise((r) => setTimeout(r, 500));
    return console.log(fs.existsSync(pidFile) ? 'MySQL is still shutting down.' : 'MySQL stopped.');
  }
  if (command !== 'start' && command !== 'run') throw new Error('Use: node database/mysql.mjs start | run | stop');
  if (await ping()) return console.log(`MySQL is already running on port ${port}.`);
  const mysqld = findMysqld();
  const firstRun = !fs.existsSync(dataDir) || fs.existsSync(creating);
  await choosePort();
  if (firstRun) createDataFolder(mysqld);
  if (firstRun || !readUrl()) createUser();
  const initSql = path.join(home, 'init.sql');
  const args = fs.existsSync(initSql) ? [...serverArgs(), `--init-file=${initSql}`] : serverArgs();
  const child = spawn(mysqld, args, { detached: command === 'start', stdio: 'ignore', windowsHide: true });
  for (let i = 0; i < 120 && child.exitCode === null && !(await ping()); i++) await new Promise((r) => setTimeout(r, 500));
  if (!(await ping())) {
    child.kill(); // do not leave a half-started server behind
    throw new Error(`MySQL did not start. See ${path.join(home, 'error.log')}`);
  }
  fs.rmSync(initSql, { force: true }); // it holds passwords
  fs.rmSync(creating, { force: true });
  console.log(`MySQL ready on 127.0.0.1:${port}${firstRun ? ' (new database created)' : ''}.`);
  if (command === 'start') child.unref();
}

main(process.argv[2]).catch((e) => { console.error(e.message); process.exit(1); });

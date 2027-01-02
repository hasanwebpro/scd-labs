// Prepares this PC and runs Penu. start-penu.bat calls it after fetching Node itself.
//   node launcher/start.mjs [run | setup | reset | stop | pack]
import { spawn, spawnSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { filesToPack, folderProblem, folderWarnings, freePort, installMysql, linkWorkspaces, sameStamp, stampOf, writeStamp } from './steps.mjs';
import { writeZip } from './zip.mjs';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const at = (...p) => path.join(root, ...p);
const windows = process.platform === 'win32';
const runFile = at('.tools', 'penu.json'); // the address of the running copy
const ok = (m) => console.log(`  [ok] ${m}`);
const say = (m) => console.log(`\n  ${m}...`);
const env = { ...process.env, npm_config_update_notifier: 'false', npm_config_fund: 'false', npm_config_audit: 'false' };

function node(args, problem, cwd = root) {
  const r = spawnSync(process.execPath, args, { cwd, env, stdio: 'inherit', windowsHide: true });
  if (r.status !== 0) throw new Error(problem);
}
const server = (script) => ['--import', 'tsx', at('apps', 'server', 'src', script)];
const database = (command) => node([at('database', 'mysql.mjs'), command], `The database did not ${command}. Details: ${at('.mysql', 'error.log')}`);

/** npm comes with Node; calling its script directly avoids PowerShell and .cmd restrictions. */
function npmScript() {
  const beside = path.dirname(process.execPath);
  const found = [path.join(beside, 'node_modules', 'npm', 'bin', 'npm-cli.js'), path.join(beside, '..', 'lib', 'node_modules', 'npm', 'bin', 'npm-cli.js'), process.env.npm_execpath ?? '']
    .find((f) => f.endsWith('.js') && fs.existsSync(f));
  if (!found) throw new Error('npm was not found beside Node. Run "start-penu.bat repair".');
  return found;
}

function installPackages() {
  const stamp = stampOf(root, ['package-lock.json'], `${process.platform}-${process.arch}`);
  const file = at('.tools', 'npm.txt');
  if (!sameStamp(file, stamp) || !fs.existsSync(at('node_modules', 'tsx'))) {
    say('Installing the packages Penu is built with (a few minutes, only the first time)');
    fs.rmSync(file, { force: true });
    if (spawnSync(process.execPath, [npmScript(), 'ci'], { cwd: root, env, stdio: 'inherit' }).status !== 0) {
      console.log('  Trying once more...');
      node([npmScript(), 'ci'], 'The packages could not be installed. Check the internet connection and start again.');
    }
    writeStamp(file, stamp);
  }
  linkWorkspaces(root);
  ok('Packages');
}

function buildWebsite() {
  const stamp = stampOf(root, ['apps/web/src', 'apps/web/public', 'apps/web/index.html', 'apps/web/vite.config.ts', 'packages/shared/src']);
  const file = at('apps', 'web', 'dist', 'built-from.txt');
  if (!sameStamp(file, stamp)) {
    say('Building the website');
    node([at('node_modules', 'vite', 'bin', 'vite.js'), 'build', '--logLevel', 'warn'], 'The website could not be built. See the messages above.', at('apps', 'web'));
    writeStamp(file, stamp);
  }
  ok('Website');
}

async function prepare({ reset }) {
  const problem = folderProblem(root);
  if (problem) throw new Error(problem);
  const fresh = !fs.existsSync(at('node_modules'));
  folderWarnings(root, (fresh ? 2 : 0.3) * 1024 ** 3).forEach((w) => console.log(`  [!] ${w}`));
  if (windows) env.MYSQLD = await installMysql(root, say);
  ok('MySQL');
  installPackages();
  buildWebsite();
  say('Starting the database');
  database('start');
  if (reset) say('Loading fresh demo data');
  node(server(reset ? 'db/reset.ts' : 'db/prepare.ts'), 'The database tables or demo data could not be created. See the messages above.', at('apps', 'server'));
  ok('Database');
}

const healthy = async (url) => {
  try { return (await (await fetch(`${url}/api/health`, { headers: { 'X-Temo-Client': 'launcher' }, signal: AbortSignal.timeout(2000) })).json()).ok === true; } catch { return false; }
};
function openBrowser(url) {
  if (process.env.PENU_NO_BROWSER) return;
  if (windows) spawn(process.env.ComSpec ?? 'cmd.exe', ['/c', 'start', '""', url], { windowsVerbatimArguments: true, stdio: 'ignore', windowsHide: true });
  else spawn(process.platform === 'darwin' ? 'open' : 'xdg-open', [url], { stdio: 'ignore' }).on('error', () => {});
}
const running = async () => {
  try { const r = JSON.parse(fs.readFileSync(runFile, 'utf8')); return await healthy(r.url) ? r : null; } catch { return null; }
};

async function run() {
  const port = await freePort(Number(process.env.PORT) || 4000);
  const url = `http://localhost:${port}`;
  // Listening on this PC only also avoids the Windows firewall question, which asks for an administrator.
  const child = spawn(process.execPath, server('index.ts'), {
    cwd: at('apps', 'server'), stdio: ['ignore', 'inherit', 'inherit'],
    env: { ...env, NODE_ENV: 'production', HOST: '127.0.0.1', PORT: String(port), PUBLIC_URL: url, CLIENT_ORIGIN: url, LOG_LEVEL: process.env.LOG_LEVEL ?? 'error' },
  });
  let stopping = false, started = false;
  const ended = new Promise((resolve) => child.once('exit', resolve));
  const stop = () => { if (!stopping) { stopping = true; console.log('\n  Stopping Penu...'); child.kill(); } };
  for (const signal of ['SIGINT', 'SIGTERM', 'SIGHUP', 'SIGBREAK']) { try { process.on(signal, stop); } catch { /* not on this system */ } }

  for (let i = 0; i < 120 && child.exitCode === null && !stopping && !(await healthy(url)); i++) await new Promise((r) => setTimeout(r, 500));
  if (!stopping && child.exitCode === null) {
    writeStamp(runFile, JSON.stringify({ url, pid: child.pid }));
    started = true;
    console.log(`
  ==================================================
    Penu is running:  ${url}

    Shopper  shopper@temo.test   Shopper123!
    Seller   seller1@temo.test   Seller123!
    Admin    admin@temo.test     Admin123!

    Keep this window open while you use Penu.
    To stop, press Ctrl+C.
  ==================================================
`);
    openBrowser(url);
  }
  await ended;
  if (started && !fs.existsSync(runFile)) stopping = true; // "start-penu.bat stop" in another window removed it
  fs.rmSync(runFile, { force: true });
  database('stop');
  if (!stopping) throw new Error('The Penu server stopped by itself. See the messages above.');
}

async function pack() {
  const name = 'Penu-offline.zip';
  say(`Packing everything into ${name} (a few minutes)`);
  const files = filesToPack(root, { tools: true });
  const temp = at(`${name}.part`);
  try { writeZip(temp, files.map((f) => ({ name: `Penu/${f}`, file: at(f) }))); fs.renameSync(temp, at(name)); } finally { fs.rmSync(temp, { force: true }); }
  ok(`${at(name)} (${Math.round(fs.statSync(at(name)).size / 1024 ** 2)} MB)`);
  console.log('       Copy it to the other PC, unzip it and double-click start-penu.bat. It works without internet.');
}

async function main(command = 'run') {
  if (!['run', 'setup', 'reset', 'stop', 'pack'].includes(command)) throw new Error('Use: start-penu.bat [setup | reset | stop | repair | pack]');
  const other = await running();
  if (command === 'stop') {
    if (other) {
      fs.rmSync(runFile, { force: true });
      try { process.kill(other.pid); } catch { /* already gone */ }
    }
    if (fs.existsSync(at('node_modules', 'mysql2'))) database('stop');
    return;
  }
  if (other) {
    if (command !== 'run') throw new Error('Penu is running in another window. Stop it there first (Ctrl+C).');
    ok(`Penu is already running: ${other.url}`);
    return openBrowser(other.url);
  }
  try { await prepare({ reset: command === 'reset' }); }
  catch (e) { // do not leave the database running behind a closed window
    if (fs.existsSync(at('node_modules', 'mysql2'))) spawnSync(process.execPath, [at('database', 'mysql.mjs'), 'stop'], { stdio: 'ignore' });
    throw e;
  }
  if (command === 'run' || command === 'reset') return await run();
  database('stop');
  if (command === 'pack') return await pack();
  console.log('\n  Setup is finished. Double-click start-penu.bat to run Penu.');
}

main(process.argv[2]).catch((e) => { console.error(`\n  [X] ${e.message}`); process.exit(1); });

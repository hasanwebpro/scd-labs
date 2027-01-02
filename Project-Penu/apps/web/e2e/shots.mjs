// Captures screenshots of key pages (used for visual QA and the report).
import puppeteer from 'puppeteer-core';
const BASE = process.env.BASE_URL ?? 'http://localhost:4000';
const OUT = process.env.OUT ?? './screenshots';
const pages = (process.argv[2] ?? '/').split(',');
const browser = await puppeteer.launch({ executablePath: process.env.CHROME_PATH, args: ['--no-sandbox', '--font-render-hinting=none'] });
const page = await browser.newPage();
await page.setViewport({ width: Number(process.env.W ?? 1366), height: Number(process.env.H ?? 900) });
if (!process.env.POPUP) await page.evaluateOnNewDocument(() => { try { localStorage.setItem('temo.couponPopup.v1', 'dismissed'); } catch { /* about:blank has no storage */ } });
page.on('pageerror', (e) => console.log('PAGE ERROR', e.message));
page.on('console', (m) => m.type() === 'error' && console.log('CONSOLE', m.text()));
if (process.env.LOGIN) {
  const [email, pw] = process.env.LOGIN.split(':');
  await page.goto(`${BASE}/login`, { waitUntil: 'networkidle0' });
  await page.type('input[type=email]', email); await page.type('input[type=password]', pw);
  await page.click('main form button[type=submit]');
  await page.waitForFunction(() => location.pathname !== '/login');
  await page.waitForNetworkIdle();
}
for (const p of pages) {
  await page.goto(BASE + p, { waitUntil: 'networkidle0' });
  await new Promise((r) => setTimeout(r, 400));
  const name = (p.replace(/[^a-z0-9]+/gi, '_') || 'home').replace(/^_|_$/g, '') || 'home';
  await page.screenshot({ path: `${OUT}/${process.env.PREFIX ?? ''}${name}.png`, fullPage: process.env.FULL === '1' });
  console.log('shot', p);
}
await browser.close();

/**
 * Basic accessibility and layout checks on the main pages, desktop and phone.
 *   CHROME_PATH=... BASE_URL=http://localhost:4000 node e2e/checks.mjs
 */
import puppeteer from 'puppeteer-core';

const BASE = process.env.BASE_URL ?? 'http://localhost:4000';
const PAGES = [
  { as: null, paths: ['/', '/search?q=shoes', '/category/electronics', '/categories', '/deals', '/login', '/register', '/cart', '/forgot-password', '/reset-password?token=example-token'] },
  { as: ['shopper@temo.test', 'Shopper123!'], paths: ['/cart', '/checkout', '/account/orders', '/account/addresses', '/account/security', '/account/notifications', '/support', '/store/sunrise-apparel-co'] },
  { as: ['seller1@temo.test', 'Seller123!'], paths: ['/seller', '/seller/products', '/seller/products/new', '/seller/orders'] },
  { as: ['admin@temo.test', 'Admin123!'], paths: ['/admin', '/admin/users', '/admin/products', '/admin/products/new', '/admin/products/1/edit', '/admin/import', '/admin/orders', '/admin/promotions'] },
];
const SIZES = { desktop: { width: 1366, height: 900 }, phone: { width: 375, height: 812, isMobile: true, hasTouch: true } };

/** Runs in the page: returns a short description of every problem found. */
function findProblems() {
  const problems = [];
  const describe = (el) => `${el.tagName.toLowerCase()}.${String(el.className.baseVal ?? el.className).split(' ').slice(0, 3).join('.')}`;
  const visible = (el) => el.getClientRects().length > 0 && getComputedStyle(el).visibility !== 'hidden';
  const named = (el) => (el.getAttribute('aria-label') || el.getAttribute('aria-labelledby') || el.getAttribute('title')
    || el.textContent.trim() || el.querySelector('img[alt]:not([alt=""])'));
  for (const img of document.querySelectorAll('img:not([alt])')) problems.push(`picture without alt: ${img.getAttribute('src')}`);
  for (const el of document.querySelectorAll('button, a[href]')) if (visible(el) && !named(el)) problems.push(`control without a name: ${describe(el)}`);
  for (const el of document.querySelectorAll('input:not([type=hidden]), select, textarea')) {
    if (visible(el) && !(el.labels?.length || el.getAttribute('aria-label') || el.getAttribute('aria-labelledby'))) {
      problems.push(`field without a label: ${el.tagName.toLowerCase()} ${el.name || el.type} ${el.placeholder ?? ''}`.trim());
    }
  }
  const extra = document.documentElement.scrollWidth - window.innerWidth;
  if (extra > 1) {
    const wide = [...document.querySelectorAll('body *')].find((el) => visible(el) && el.getBoundingClientRect().right > document.documentElement.clientWidth + 1);
    problems.push(`page scrolls sideways by ${extra}px${wide ? ` (first: ${describe(wide)})` : ''}`);
  }
  return problems;
}

const browser = await puppeteer.launch({ executablePath: process.env.CHROME_PATH, args: ['--no-sandbox'] });
const found = new Map(); // problem -> pages
let checked = 0;
await Promise.all(Object.entries(SIZES).map(async ([size, viewport]) => {
  for (const { as, paths } of PAGES) {
    const context = await browser.createBrowserContext();
    const page = await context.newPage();
    await page.setViewport(viewport);
    await page.evaluateOnNewDocument(() => { try { localStorage.setItem('temo.couponPopup.v1', 'dismissed'); } catch { /* no storage yet */ } });
    let errors = [];
    page.on('pageerror', (e) => errors.push(`script error: ${e.message}`));
    page.on('console', (m) => m.type() === 'error' && !/status of 401/.test(m.text()) && errors.push(`console: ${m.text().slice(0, 160)}`));
    if (as) {
      await page.goto(`${BASE}/login`, { waitUntil: 'networkidle0' });
      await page.type('main input[type=email]', as[0]);
      await page.type('main input[type=password]', as[1]);
      await page.click('main form button[type=submit]');
      await page.waitForFunction(() => location.pathname !== '/login');
    }
    for (const path of paths) {
      errors = [];
      await page.goto(BASE + path, { waitUntil: 'networkidle0' });
      for (const p of [...await page.evaluate(findProblems), ...errors]) {
        if (!found.has(p)) found.set(p, []);
        found.get(p).push(`${size} ${path}`);
      }
      checked++;
    }
    await context.close();
  }
}));
await browser.close();
for (const [problem, pages] of found) console.log(`✘ ${problem}\n    on ${pages.slice(0, 4).join(', ')}${pages.length > 4 ? ` and ${pages.length - 4} more` : ''}`);
console.log(`\n${checked} page views checked, ${found.size} problems.`);
process.exit(found.size ? 1 : 0);

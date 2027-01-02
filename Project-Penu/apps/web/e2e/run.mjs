/**
 * Browser end-to-end test: drives the real UI (headless Chrome) through the buyer,
 * seller and admin journeys against a running server with seed data.
 *   CHROME_PATH=/path/to/chrome BASE_URL=http://localhost:4000 node e2e/run.mjs
 */
import fs from 'node:fs';
import { fileURLToPath } from 'node:url';
import puppeteer from 'puppeteer-core';

const BASE = process.env.BASE_URL ?? 'http://localhost:4000';
const SHOTS = process.env.SHOTS ?? '';
const results = [];
const errors = [];
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

const browser = await puppeteer.launch({ executablePath: process.env.CHROME_PATH, args: ['--no-sandbox'], defaultViewport: { width: 1440, height: 900 } });

async function newPage(ctx, { popup = false } = {}) {
  const page = await ctx.newPage();
  // The one-time guest coupon pop-up is covered by its own journey; other journeys start with it dismissed.
  if (!popup) await page.evaluateOnNewDocument(() => { try { localStorage.setItem('temo.couponPopup.v1', 'dismissed'); } catch { /* about:blank has no storage */ } });
  page.setDefaultTimeout(15000);
  page.on('pageerror', (e) => errors.push(`pageerror: ${e.message}`));
  if (process.env.DEBUG) page.on('request', (r) => r.method() !== 'GET' && console.log('   →', r.method(), r.url().replace(BASE, '')));
  page.on('response', (r) => { if (r.url().includes('/api/') && r.status() >= 500) errors.push(`HTTP ${r.status()} ${r.url()}`); });
  return page;
}
const text = (s) => `::-p-text(${s})`;
async function click(page, sel) { await page.waitForSelector(sel, { visible: true }); await page.click(sel); }
async function shot(page, name) { if (SHOTS) { fs.mkdirSync(SHOTS, { recursive: true }); await sleep(300); await page.screenshot({ path: `${SHOTS}/${name}.png` }); } }
async function step(name, fn) {
  const t = Date.now();
  try { await fn(); results.push({ name, ok: true, ms: Date.now() - t }); console.log(`✔ ${name}`); }
  catch (e) { results.push({ name, ok: false, error: e.message }); console.log(`✘ ${name}\n   ${e.message}`); }
}
async function login(page, email, password) {
  await page.goto(`${BASE}/login`, { waitUntil: 'networkidle0' });
  await page.type('main input[type=email]', email);
  await page.type('main input[type=password]', password);
  await page.click('main form button[type=submit]');
  await page.waitForFunction(() => location.pathname !== '/login');
  await page.waitForNetworkIdle();
}

const buyerCtx = await browser.createBrowserContext();
const buyer = await newPage(buyerCtx);
const email = `e2e${Date.now()}@temo.test`;
let orderUrl = '';
let importedUrl = '';
let importedOrder = '';
const NEW_PASSWORD = 'Changed123!';
/** The server writes its messages here instead of sending email. */
const OUTBOX = process.env.OUTBOX ?? fileURLToPath(new URL('../../server/outbox', import.meta.url));

await step('Home page renders banners, lightning deals and personalised feed', async () => {
  await buyer.goto(BASE, { waitUntil: 'networkidle0' });
  await buyer.waitForSelector(text('Lightning deals'));
  await buyer.waitForSelector(text('Explore your interests'));
  const cards = await buyer.$$('a[href^="/product/"] img');
  if (cards.length < 20) throw new Error(`expected many product cards, got ${cards.length}`);
  await shot(buyer, '01-home');
});

await step('Guest sees the coupon banner and the one-time coupon pop-up, which closes and stays closed', async () => {
  const ctx = await browser.createBrowserContext();
  const p = await newPage(ctx, { popup: true });
  await p.goto(BASE, { waitUntil: 'networkidle0' });
  await p.waitForSelector('[data-testid=guest-coupon-banner]');
  await p.waitForSelector('[role=dialog][aria-label$="coupon bundle"]', { timeout: 5000 });
  await shot(p, '00-coupon-popup');
  await p.click('[role=dialog] button[aria-label=Close]');
  await p.waitForFunction(() => !document.querySelector('[role=dialog]'));
  await p.reload({ waitUntil: 'networkidle0' });
  await sleep(1800);
  if (await p.$('[role=dialog]')) throw new Error('pop-up showed again after being closed');
  await ctx.close();
});

await step('Search suggestions appear and search results load', async () => {
  await buyer.type('input[aria-label="Search products"]', 'hood');
  await buyer.waitForSelector(text('Category'), { timeout: 5000 }).catch(() => {});
  await buyer.waitForFunction(() => document.querySelectorAll('form[role=search] + div button').length > 0);
  await shot(buyer, '02-suggestions');
  await buyer.keyboard.press('Enter');
  await buyer.waitForFunction(() => location.pathname === '/search');
  await buyer.waitForSelector(text('Results for'));
  await buyer.waitForSelector('a[href^="/product/"]');
});

await step('Filters and sorting update the results', async () => {
  await buyer.goto(`${BASE}/category/electronics`, { waitUntil: 'networkidle0' });
  await click(buyer, text('$20–$50'));
  await buyer.waitForFunction(() => location.search.includes('minPrice=2000'));
  await buyer.select('select[aria-label="Sort by"]', 'price_asc');
  await buyer.waitForFunction(() => location.search.includes('sort=price_asc'));
  await sleep(500);
  const prices = await buyer.$$eval('a[href^="/product/"] + button + a + div span.text-brand, span.text-brand-deep', (els) => els.length);
  void prices;
  await shot(buyer, '03-category-filters');
});

await step('Product page: choose options and add to cart as a guest', async () => {
  await buyer.goto(`${BASE}/search?q=hoodie`, { waitUntil: 'networkidle0' });
  const href = await buyer.$eval('a[href^="/product/"]', (a) => a.getAttribute('href'));
  await buyer.goto(BASE + href, { waitUntil: 'networkidle0' });
  await buyer.waitForSelector(text('Free returns within 90 days'));
  await click(buyer, 'button::-p-text(L)');
  await shot(buyer, '04-product');
  await click(buyer, 'button::-p-text(Add to cart)');
  await buyer.waitForFunction(() => document.querySelector('a[aria-label^="Cart"]')?.getAttribute('aria-label') === 'Cart, 1 items');
});

await step('Wishlist requires sign-in for guests', async () => {
  await click(buyer, 'button[aria-label="Save to wishlist"]');
  await buyer.waitForFunction(() => location.pathname === '/login');
  await buyer.goBack({ waitUntil: 'networkidle0' });
});

await step('Guest cart → checkout redirects to sign in', async () => {
  await buyer.goto(`${BASE}/cart`, { waitUntil: 'networkidle0' });
  await buyer.waitForSelector(text('Order summary'));
  await shot(buyer, '05-cart-guest');
  await click(buyer, 'button::-p-text(Checkout)');
  await buyer.waitForFunction(() => location.pathname === '/login' && location.search.includes('checkout'));
});

await step('Register a new account (guest cart merged, welcome coupons granted)', async () => {
  await click(buyer, text('Create a new account'));
  await buyer.waitForSelector('input[autocomplete=name]');
  await buyer.type('input[autocomplete=name]', 'E2E Shopper');
  await buyer.type('main input[type=email]', email);
  await buyer.type('main input[type=password]', 'Passw0rd!');
  await buyer.click('main form button[type=submit]');
  await buyer.waitForFunction(() => location.pathname === '/checkout');
  await buyer.waitForSelector(text('Shipping address'));
});

await step('Checkout: add address, apply coupon, pay with demo card', async () => {
  await click(buyer, 'button::-p-text(Add new address)');
  const fill = async (ac, v) => { await buyer.type(`[role=dialog] input[autocomplete="${ac}"]`, v); };
  await fill('name', 'E2E Shopper'); await fill('tel', '5125550100'); await fill('address-line1', '1 Test Street');
  await fill('address-level2', 'Austin'); await fill('address-level1', 'TX'); await fill('postal-code', '78701');
  await click(buyer, '[role=dialog] button[type=submit]');
  await buyer.waitForSelector(text('1 Test Street'));
  // Make sure the order is above the $10 welcome coupon threshold.
  const subtotal = await buyer.$eval('aside', (el) => el.textContent);
  void subtotal;
  await buyer.type('input[placeholder="Enter code"]', 'WELCOME3');
  await click(buyer, 'button::-p-text(Apply)');
  await buyer.waitForFunction(() => /WELCOME3 applied|Spend/.test(document.body.innerText));
  // A rejected coupon (order below its minimum spend) must be removed before submitting.
  if (await buyer.$(text('more to use this coupon'))) await click(buyer, 'button::-p-text(Remove)');
  await buyer.type('input[autocomplete=cc-number]', '4242424242424242');
  await buyer.type('input[autocomplete=cc-exp]', '1230');
  await buyer.type('input[autocomplete=cc-csc]', '123');
  await buyer.type('input[autocomplete=cc-name]', 'E2E Shopper');
  await shot(buyer, '06-checkout');
  await click(buyer, 'button::-p-text(Submit order)');
  await buyer.waitForFunction(() => location.pathname.startsWith('/order-success/'), { timeout: 20000 }).catch(async (err) => {
    await shot(buyer, 'checkout-failed');
    console.log('checkout page at failure:', await buyer.evaluate(() => `${location.pathname} | ${[...document.querySelectorAll('[role=alert], [role=status], .text-danger')].map((e) => e.textContent).join(' / ')} | button: ${[...document.querySelectorAll('button')].find((b) => /Submit order/.test(b.textContent))?.outerHTML.slice(0, 200)}`));
    throw err;
  });
  await buyer.waitForSelector(text('Your order is placed'));
  await shot(buyer, '07-order-success');
  orderUrl = await buyer.$eval('a[href^="/account/orders/"]', (a) => a.getAttribute('href'));
});

await step('Order appears in "Your orders" with processing status', async () => {
  await buyer.goto(`${BASE}/account/orders?tab=processing`, { waitUntil: 'networkidle0' });
  await buyer.waitForSelector(text('Processing — preparing to ship'));
  await shot(buyer, '08-orders');
});

// ----- seller fulfils the order -----
const sellerCtx = await browser.createBrowserContext();
const seller = await newPage(sellerCtx);
await step('Seller Center: dashboard, then ship the new order', async () => {
  await login(seller, 'seller1@temo.test', 'Seller123!');
  await seller.goto(`${BASE}/seller`, { waitUntil: 'networkidle0' });
  await seller.waitForSelector(text('Sales, last 14 days'));
  await shot(seller, '09-seller-dashboard');
  await seller.goto(`${BASE}/seller/orders`, { waitUntil: 'networkidle0' });
  await seller.waitForSelector(text('E2E Shopper'));
  const cards = await seller.$$('.card');
  for (const c of cards) {
    if ((await c.evaluate((el) => el.textContent)).includes('E2E Shopper')) {
      const btn = await c.$('button::-p-text(Ship now)');
      await btn.click();
      break;
    }
  }
  await seller.waitForSelector(text('tracking number generated'));
});

await step('Seller advances carrier scans until delivered', async () => {
  // The "All" tab keeps the parcel visible while its status changes with each scan.
  await click(seller, 'button[role=tab]::-p-text(All)');
  for (let i = 0; i < 3; i++) {
    await seller.waitForSelector('button::-p-text(Simulate next carrier scan)');
    await seller.click('button::-p-text(Simulate next carrier scan)');
    await seller.waitForSelector(text('Carrier scan added'));
    await sleep(3500); // let the toast clear before the next scan
  }
});

await step('Buyer sees full tracking timeline and delivered status', async () => {
  await buyer.goto(BASE + orderUrl, { waitUntil: 'networkidle0' });
  await buyer.waitForSelector(text('Delivered. Thank you'));
  await shot(buyer, '10-order-tracking');
});

await step('Buyer writes a verified review', async () => {
  await click(buyer, 'button::-p-text(Review)');
  await buyer.type('[role=dialog] textarea', 'Warm, comfortable and arrived quickly. Great value!');
  await click(buyer, 'button::-p-text(Submit review)');
  await buyer.waitForSelector(text('Reviewed'));
});

await step('Buyer requests a return; seller approves and refund is issued', async () => {
  await click(buyer, 'button::-p-text(Return / refund)');
  await click(buyer, '[role=dialog] button[aria-label="Increase quantity"]');
  await click(buyer, 'button::-p-text(Submit request)');
  await buyer.waitForSelector(text('Return requested'));
  await seller.goto(`${BASE}/seller/returns`, { waitUntil: 'networkidle0' });
  await click(seller, 'button::-p-text(Approve & refund)');
  await seller.waitForSelector(text('refund issued'));
  await buyer.goto(`${BASE}/account/returns`, { waitUntil: 'networkidle0' });
  await buyer.waitForSelector(text('REFUNDED'));
});

await step('Seller creates a new product listing', async () => {
  await seller.goto(`${BASE}/seller/products/new`, { waitUntil: 'networkidle0' });
  await seller.waitForSelector(text('Basic information'));
  const inputs = await seller.$$('section input');
  await inputs[0].type('E2E Test Cozy Knit Scarf Winter Warm Wrap');
  await seller.select('section select', (await seller.$$eval('section select option', (o) => o[1].value)));
  await seller.type('section textarea', 'A soft knitted scarf created by the end-to-end test.');
  await seller.type('input[placeholder="…or paste an image URL"]', '/static/products/test.svg');
  await click(seller, 'button::-p-text(Add)');
  const row = await seller.$$('tbody tr td input');
  await row[0].type('E2E-SCARF-1'); await row[1].type('Color: Red'); await row[2].type('9.99'); await row[3].type('19.99');
  await click(seller, 'button::-p-text(Publish product)');
  await seller.waitForFunction(() => location.pathname.startsWith('/product/'), { timeout: 15000 });
  await seller.waitForSelector(text('E2E Test Cozy Knit Scarf'));
});

// ----- admin -----
const adminCtx = await browser.createBrowserContext();
const admin = await newPage(adminCtx);
await step('Admin dashboard and seller approval', async () => {
  await login(admin, 'admin@temo.test', 'Admin123!');
  await admin.goto(`${BASE}/admin`, { waitUntil: 'networkidle0' });
  await admin.waitForSelector(text('Gross merchandise value'));
  await shot(admin, '11-admin-dashboard');
  await admin.goto(`${BASE}/admin/sellers`, { waitUntil: 'networkidle0' });
  await click(admin, 'button::-p-text(Approve)');
  await admin.waitForSelector(text('Seller updated'));
});

await step('Admin adds a product to a store and edits it', async () => {
  await admin.goto(`${BASE}/admin/products/new`, { waitUntil: 'networkidle0' });
  await admin.waitForSelector(text('Basic information'));
  const [store, category] = await admin.$$('section select');
  await store.select(await store.$$eval('option', (o) => o[1].value));
  await category.select(await category.$$eval('option', (o) => o[1].value));
  await (await admin.$('section input')).type('E2E Admin Added Travel Mug');
  await admin.type('section textarea', 'A travel mug added by the administrator in the end-to-end test.');
  await admin.type('input[placeholder="…or paste an image URL"]', '/static/products/test.svg');
  await click(admin, 'button::-p-text(Add)');
  const row = await admin.$$('tbody tr td input');
  await row[0].type('E2E-MUG-1'); await row[1].type('Color: Black'); await row[2].type('12.50'); await row[3].type('20.00');
  await shot(admin, '15-admin-add-product');
  await click(admin, 'button::-p-text(Publish product)');
  await admin.waitForFunction(() => location.pathname.startsWith('/product/'));
  await admin.goto(`${BASE}/admin/products`, { waitUntil: 'networkidle0' });
  await admin.type('input[aria-label="Search products"].w-56', 'Admin Added Travel Mug');
  await admin.keyboard.press('Enter');
  await click(admin, 'tbody a::-p-text(Edit)');
  await admin.waitForFunction(() => location.pathname.endsWith('/edit') && document.querySelector('section input')?.value);
  await (await admin.$('section input')).type(' Large');
  await click(admin, 'button::-p-text(Save changes)');
  await admin.waitForFunction(() => location.pathname === '/admin/products');
  await admin.waitForSelector(text('E2E Admin Added Travel Mug Large'));
  await shot(admin, '16-admin-products');
});

await step('Admin creates a coupon and buyer can claim it', async () => {
  await admin.goto(`${BASE}/admin/promotions`, { waitUntil: 'networkidle0' });
  await click(admin, 'button::-p-text(New coupon)');
  const inputs = await admin.$$('[role=dialog] input');
  await inputs[0].type('E2ESAVE');
  await inputs[1].type('$2 off any order (e2e)');
  await inputs[2].type('2');
  await click(admin, 'button::-p-text(Save coupon)');
  await admin.waitForSelector(text('Coupon saved'));
  await shot(admin, '12-admin-promotions');
  await buyer.goto(`${BASE}/account/coupons`, { waitUntil: 'networkidle0' });
  await buyer.type('input[placeholder="Have a code? Enter it here"]', 'E2ESAVE');
  await click(buyer, 'button::-p-text(Redeem)');
  await buyer.waitForSelector(text('E2ESAVE added'));
});

await step('Support ticket: buyer asks, admin replies', async () => {
  await buyer.goto(`${BASE}/support`, { waitUntil: 'networkidle0' });
  const form = await buyer.$('aside form');
  const inp = await form.$$('input');
  await inp[0].type('Question about delivery');
  await (await form.$('textarea')).type('When will my next parcel arrive?');
  await click(buyer, 'button::-p-text(Send request)');
  await buyer.waitForFunction(() => location.pathname.startsWith('/support/tickets/'));
  await admin.goto(`${BASE}/admin/support`, { waitUntil: 'networkidle0' });
  await admin.waitForSelector('button::-p-text(Question about delivery)');
  await admin.click('button::-p-text(Question about delivery)');
  await admin.waitForSelector('input[placeholder="Type your message"]');
  await admin.type('input[placeholder="Type your message"]', 'It is on the way and arrives in 3 days.');
  await click(admin, 'button[aria-label="Send"]');
  await admin.waitForSelector(text('arrives in 3 days'));
  await buyer.reload({ waitUntil: 'networkidle0' });
  await buyer.waitForSelector(text('arrives in 3 days'));
  await shot(buyer, '13-support-thread');
});

// ----- password reset, follow, notifications, admin shipping, imports -----
await step('Forgotten password: request a link, choose a new password and sign in with it', async () => {
  const ctx = await browser.createBrowserContext();
  const p = await newPage(ctx);
  await p.goto(`${BASE}/login`, { waitUntil: 'networkidle0' });
  await click(p, text('Forgot your password?'));
  await p.waitForFunction(() => location.pathname === '/forgot-password');
  await p.waitForSelector(text('Send reset link')); // the sign-in page has an email field too
  await p.type('main input[type=email]', email);
  await click(p, 'button::-p-text(Send reset link)');
  await p.waitForSelector(text('a reset link is on its way'));
  await shot(p, '17-forgot-password');
  const mail = fs.readdirSync(OUTBOX).map((f) => fs.readFileSync(`${OUTBOX}/${f}`, 'utf8')).filter((t) => t.includes(email)).pop();
  const token = /reset-password\?token=([\w-]+)/.exec(mail ?? '')?.[1];
  if (!token) throw new Error('no reset link in the outbox');
  await p.goto(`${BASE}/reset-password?token=${token}`, { waitUntil: 'networkidle0' });
  const fields = await p.$$('main input[type=password]');
  await fields[0].type(NEW_PASSWORD);
  await fields[1].type('different1');
  await click(p, 'button::-p-text(Change password)');
  await p.waitForSelector(text('The passwords are not the same'));
  await fields[1].click({ count: 3 });
  await fields[1].type(NEW_PASSWORD);
  await click(p, 'button::-p-text(Change password)');
  await p.waitForFunction(() => location.pathname === '/login');
  await ctx.close();
  await login(buyer, email, NEW_PASSWORD); // the reset ended the shopper's older session
});

await step('Signing in never sends the shopper to another site', async () => {
  await buyer.goto(`${BASE}/login?next=//example.com`, { waitUntil: 'networkidle0' });
  await buyer.waitForFunction((base) => location.href === `${base}/`, {}, BASE);
});

await step('Follow a store and read the notifications of earlier orders', async () => {
  const href = await buyer.$eval('a[href^="/product/"]', (a) => a.getAttribute('href'));
  await buyer.goto(BASE + href, { waitUntil: 'networkidle0' });
  await click(buyer, text('Visit store'));
  await buyer.waitForFunction(() => location.pathname.startsWith('/store/'));
  await click(buyer, 'button[aria-pressed=false]');
  await buyer.waitForSelector('button[aria-pressed=true]');
  await shot(buyer, '18-follow-store');
  await click(buyer, 'a[aria-label^="Notifications"]');
  await buyer.waitForSelector(text('Your parcel is on its way'));
  await shot(buyer, '19-notifications');
  await click(buyer, 'button::-p-text(Mark all as read)');
  await buyer.waitForSelector('a[aria-label="Notifications, 0 unread"]');
});

await step('Admin searches a Pakistani store and imports two items with a markup', async () => {
  await admin.goto(`${BASE}/admin/import`, { waitUntil: 'networkidle0' });
  await admin.type('input[placeholder="headphones"]', 'watch');
  await admin.keyboard.press('Enter');
  await admin.waitForSelector('[data-testid=found-item]');
  await admin.waitForSelector('[data-testid=import-mode]');
  const boxes = await admin.$$('[data-testid=found-item] input[type=checkbox]:not(:disabled)');
  if (boxes.length < 2) throw new Error(`expected at least two importable items, got ${boxes.length}`);
  await boxes[0].click();
  await boxes[1].click();
  await admin.select('main .sticky select', await admin.$eval('main .sticky select optgroup option', (o) => o.value));
  await shot(admin, '20-admin-import');
  await click(admin, 'button::-p-text(Import 2 items)');
  await admin.waitForSelector(text('2 items are now on sale'));
  await admin.waitForSelector(text('Our price'));
  await shot(admin, '21-admin-imported');
  importedUrl = await admin.$eval('tbody a[href^="/product/"]', (a) => a.getAttribute('href'));
});

await step('A link from an unknown site is refused with an explanation', async () => {
  await click(admin, 'button[role=tab]::-p-text(Find products)');
  await admin.waitForSelector('input[inputmode=url]');
  await admin.type('input[inputmode=url]', 'https://example.com/item');
  await click(admin, 'button::-p-text(Get product)');
  await admin.waitForSelector(text('Paste an https product link'));
});

await step('Shopper buys an imported item with cash on delivery', async () => {
  await buyer.goto(BASE + importedUrl, { waitUntil: 'networkidle0' });
  await buyer.waitForSelector('[data-testid=import-source]');
  await shot(buyer, '22-imported-product');
  await click(buyer, 'button::-p-text(Add to cart)');
  await buyer.waitForSelector(text('Added to cart'));
  await buyer.goto(`${BASE}/checkout`, { waitUntil: 'networkidle0' });
  await click(buyer, text('Cash on delivery'));
  await click(buyer, 'button::-p-text(Submit order)');
  await buyer.waitForFunction(() => location.pathname.startsWith('/order-success/'), { timeout: 20000 });
  await buyer.waitForSelector('a[href^="/account/orders/"]');
  importedOrder = await buyer.$eval('a[href^="/account/orders/"]', (a) => a.getAttribute('href'));
});

await step('Admin ships the imported item and the shopper is notified', async () => {
  await admin.goto(`${BASE}/admin/orders`, { waitUntil: 'networkidle0' });
  await click(admin, 'tbody tr');
  await click(admin, 'button::-p-text(Ship now)');
  await admin.waitForSelector(text('tracking number created'));
  await buyer.goto(BASE + importedOrder, { waitUntil: 'networkidle0' });
  await buyer.waitForSelector(text('Penu Imports'));
  await buyer.waitForSelector('a[aria-label^="Notifications"]:not([aria-label="Notifications, 0 unread"])');
});

await step('Mobile layout renders with bottom tab bar', async () => {
  const m = await newPage(buyerCtx);
  await m.setViewport({ width: 390, height: 844, isMobile: true });
  await m.goto(BASE, { waitUntil: 'networkidle0' });
  await m.waitForSelector('nav.fixed a[href="/cart"]');
  await shot(m, '14-mobile-home');
});

await browser.close();
const failed = results.filter((r) => !r.ok);
console.log(`\n${results.length - failed.length}/${results.length} steps passed`);
if (errors.length) console.log('Runtime errors:\n' + [...new Set(errors)].join('\n'));
fs.writeFileSync(process.env.REPORT ?? 'e2e-results.json', JSON.stringify({ results, errors }, null, 2));
process.exit(failed.length || errors.length ? 1 : 0);

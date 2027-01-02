/* eslint-disable no-console */
import fs from 'node:fs';
import path from 'node:path';
import { slugify } from '@temo/shared';
import { sql } from 'drizzle-orm';
import bcrypt from 'bcryptjs';
import { loadConfig } from '../../config/env';
import { openDatabase, runMigrations, type DB } from '../client';
import * as s from '../schema';
import { CATEGORIES, CATEGORY_SELLER, CITIES, FIRST_NAMES, LAST_INITIALS, PRODUCTS, REVIEW_SNIPPETS, SELLERS } from './catalogData';
import { productImages } from './productImages';
import { queryRows, insertReturning, inSequence } from '../sql';
import { MySqlUnitOfWork } from '../transaction';

/** Deterministic PRNG so every install gets the same demo catalogue. */
function rng(seed: number) {
  return () => { seed = (seed * 1664525 + 1013904223) % 4294967296; return seed / 4294967296; };
}
const rand = rng(20261219);
const int = (a: number, b: number) => Math.floor(rand() * (b - a + 1)) + a;
const pick = <T>(arr: T[]) => arr[Math.floor(rand() * arr.length)];
const daysAgo = (d: number, h = 0) => new Date(Date.now() - d * 86_400_000 - h * 3_600_000).toISOString();
const hoursFromNow = (h: number) => new Date(Date.now() + h * 3_600_000).toISOString();

function cartesian(options: Record<string, string[]>): Record<string, string>[] {
  return Object.entries(options).reduce<Record<string, string>[]>(
    (acc, [k, vals]) => acc.flatMap((a) => vals.map((v) => ({ ...a, [k]: v }))), [{}]).slice(0, 16);
}

export async function seed(db: DB, rootDir: string, opts: { quiet?: boolean } = {}) {
  const log = (...a: unknown[]) => { if (!opts.quiet) console.log(...a); };

  await new MySqlUnitOfWork(db).run(async () => {
    // ---------- users ----------
    const hash = (p: string) => bcrypt.hashSync(p, 10);
    const admin = await insertReturning(db, s.users, { name: 'Platform Admin', email: 'admin@temo.test', passwordHash: hash('Admin123!'), role: 'ADMIN' });
    const shopper = await insertReturning(db, s.users, { name: 'Demo Shopper', email: 'shopper@temo.test', phone: '+1 512 555 0142', passwordHash: hash('Shopper123!'), creditBalance: 2500, createdAt: daysAgo(40) });
    const sellerHash = hash('Seller123!');
    const sellerRows = await inSequence(SELLERS, async (x, i) => {
      const u = await insertReturning(db, s.users, { name: x.name, email: x.email, passwordHash: sellerHash, role: 'SELLER', createdAt: daysAgo(200 - i * 10) });
      return await insertReturning(db, s.sellers, { userId: u.id, storeName: x.storeName, slug: slugify(x.storeName), description: x.description, status: 'ACTIVE', followers: int(800, 52000), createdAt: daysAgo(190 - i * 10) });
    });
    const applicant = await insertReturning(db, s.users, { name: 'Priya Nair', email: 'newseller@temo.test', passwordHash: sellerHash });
    await db.insert(s.sellers).values({ userId: applicant.id, storeName: 'Crafty Corner Studio', slug: 'crafty-corner-studio', description: 'Handmade-style decor and craft supplies. Application awaiting review.', status: 'PENDING' });
    const customerHash = hash('Customer123!');
    const customers = await inSequence(Array.from({ length: 40 }), async (_, i) => await insertReturning(db, s.users, {
      name: `${FIRST_NAMES[i % FIRST_NAMES.length]} ${pick(LAST_INITIALS)}.`, email: `customer${i + 1}@temo.test`, passwordHash: customerHash, createdAt: daysAgo(int(60, 300)),
    }));
    log(`✔ users: admin, shopper, ${sellerRows.length} sellers, ${customers.length} customers`);

    // ---------- categories ----------
    const catIds = new Map<string, number>();
    for (const c of CATEGORIES) {
      const row = await insertReturning(db, s.categories, { name: c.name, slug: slugify(c.name), icon: c.icon });
      catIds.set(c.name, row.id);
      for (const ch of c.children ?? []) catIds.set(ch.name, (await insertReturning(db, s.categories, { name: ch.name, slug: slugify(ch.name), icon: ch.icon, parentId: row.id })).id);
    }

    // ---------- products & variants ----------
    const allVariants: { id: number; productId: number; price: number; sellerId: number; title: string; image: string; label: string }[] = [];
    let pCount = 0;
    for (const [catName, items] of Object.entries(PRODUCTS)) {
      const seller = sellerRows[CATEGORY_SELLER[catName]];
      for (const [idx, p] of items.entries()) {
        const slug = slugify(p.title).slice(0, 70);
        const images = productImages(rootDir, slug, p.emoji, pCount + idx);
        const description = [
          `${p.title}.`,
          '',
          'Highlights:',
          `• Carefully selected materials for everyday ${p.tags[0]} use`,
          '• Quality checked before shipping from our partner warehouse',
          '• Free standard shipping and free returns within 90 days',
          `• Great gift idea — popular in ${catName}`,
          '',
          'Package includes: 1 x item as described. Colors may vary slightly due to screen settings.',
        ].join('\n');
        const product = await insertReturning(db, s.products, {
          sellerId: seller.id, categoryId: catIds.get(p.sub ?? catName)!, title: p.title, slug, description, images, tags: p.tags,
          freeShipping: rand() > 0.1, status: 'ACTIVE', soldCount: Math.floor(Math.exp(rand() * 10.5)) + int(20, 200), createdAt: daysAgo(int(1, 180)),
        });
        const combos = p.options ? cartesian(p.options) : [{}];
        const markup = 1.6 + rand() * 1.8;
        for (const [vi, attrs] of combos.entries()) {
          const sizeBump = attrs.Size && ['XL', 'King', '11', '36', '30'].includes(attrs.Size) ? 100 : 0;
          const price = p.price + sizeBump;
          const stock = rand() < 0.05 ? 0 : rand() < 0.1 ? int(1, 8) : int(25, 480);
          const v = await insertReturning(db, s.productVariants, {
            productId: product.id, sku: `TM-${product.id}-${vi + 1}`, attributes: attrs, price,
            compareAtPrice: rand() < 0.85 ? Math.round((price * markup) / 100) * 100 - 1 : null, stock,
          });
          const label = Object.entries(attrs).map(([k, val]) => `${k}: ${val}`).join(', ') || 'Default';
          allVariants.push({ id: v.id, productId: product.id, price, sellerId: seller.id, title: p.title, image: images[0], label });
        }
      }
      pCount += items.length;
    }
    log(`✔ products: ${pCount} with ${allVariants.length} variants (artwork in public/products)`);

    // ---------- historical orders, shipments & verified reviews ----------
    let orderSeq = 1;
    const mkOrder = async (userId: number, lines: typeof allVariants, ageDays: number, state: 'DELIVERED' | 'SHIPPED' | 'AWAITING_SHIPMENT', city: [string, string], name: string) => {
      const qtys = lines.map(() => (rand() < 0.8 ? 1 : 2));
      const subtotal = lines.reduce((sum, l, i) => sum + l.price * qtys[i], 0);
      const shippingFee = subtotal >= 1000 ? 0 : 399;
      const created = daysAgo(ageDays, int(0, 12));
      const order = await insertReturning(db, s.orders, {
        orderNumber: `PO-${created.slice(2, 10).replace(/-/g, '')}-${String(10000000 + orderSeq++).slice(1)}`, userId, status: state,
        paymentStatus: 'PAID', paymentMethod: 'CARD', shippingMethod: 'STANDARD',
        shippingAddress: { fullName: name, phone: '+1 555 0100', line1: `${int(10, 9999)} Market St`, line2: null, city: city[0], state: city[1], postalCode: String(int(10000, 99999)), country: 'United States' },
        itemsSubtotal: subtotal, productSavings: 0, shippingFee, total: subtotal + shippingFee, createdAt: created, paidAt: created,
        deliveredAt: state === 'DELIVERED' ? daysAgo(Math.max(0, ageDays - 8)) : null,
      });
      await db.insert(s.payments).values({ orderId: order.id, method: 'CARD', provider: 'temo-demo-card', status: 'SUCCEEDED', amount: order.total,
        reference: `CH_SEED${order.id}`, cardLast4: '4242', cardBrand: 'Visa', message: 'Approved (demo processor)', createdAt: created });
      const bySeller = new Map<number, number>();
      const itemIds: { id: number; v: (typeof allVariants)[number] }[] = [];
      for (const [i, l] of lines.entries()) {
        if (!bySeller.has(l.sellerId)) {
          const shipStatus = state === 'DELIVERED' ? 'DELIVERED' : state === 'SHIPPED' ? 'IN_TRANSIT' : 'PENDING';
          const sh = await insertReturning(db, s.shipments, { orderId: order.id, sellerId: l.sellerId, status: shipStatus,
            carrier: shipStatus === 'PENDING' ? null : 'Penu Logistics (demo)', trackingNumber: shipStatus === 'PENDING' ? null : `TM${order.id}${l.sellerId}${int(1000, 9999)}`,
            shippedAt: shipStatus === 'PENDING' ? null : daysAgo(ageDays - 1), deliveredAt: state === 'DELIVERED' ? order.deliveredAt : null, lastEventAt: daysAgo(Math.max(0, ageDays - 2)), createdAt: created });
          bySeller.set(l.sellerId, sh.id);
          if (shipStatus !== 'PENDING') {
            const evs: [string, string, string, number][] = [['SHIPPED', 'Seller handed the parcel to the carrier', 'Origin sorting center', ageDays - 1], ['IN_TRANSIT', 'Parcel departed the regional hub and is on the way', 'Regional hub', ageDays - 3]];
            if (state === 'DELIVERED') evs.push(['OUT_FOR_DELIVERY', 'Out for delivery with the local courier', `${city[0]} delivery station`, ageDays - 7], ['DELIVERED', 'Delivered. Thank you for shopping with Penu!', city[0], ageDays - 8]);
            for (const [st, d, loc, ago] of evs) await db.insert(s.shipmentEvents).values({ shipmentId: sh.id, status: st, description: d, location: loc, createdAt: daysAgo(Math.max(0, ago)) });
          }
        }
        const item = await insertReturning(db, s.orderItems, { orderId: order.id, productId: l.productId, variantId: l.id, sellerId: l.sellerId, title: l.title, image: l.image,
          variantLabel: l.label, unitPrice: l.price, quantity: qtys[i], shipmentId: bySeller.get(l.sellerId)! });
        itemIds.push({ id: item.id, v: l });
      }
      return { order, itemIds };
    };

    const ratingDist = () => { const r = rand(); return r < 0.62 ? 5 : r < 0.86 ? 4 : r < 0.94 ? 3 : r < 0.98 ? 2 : 1; };
    let reviewCount = 0;
    for (const c of customers) {
      const city = pick(CITIES) as [string, string];
      for (let k = 0; k < int(5, 9); k++) {
        const lines = Array.from({ length: int(1, 3) }, () => pick(allVariants)).filter((v, i, a) => a.findIndex((x) => x.id === v.id) === i);
        const age = int(2, 70);
        const state = age > 12 ? 'DELIVERED' : age > 5 ? 'SHIPPED' : 'AWAITING_SHIPMENT';
        const { itemIds, order } = await mkOrder(c.id, lines, age, state, city, c.name);
        if (state !== 'DELIVERED') continue;
        for (const it of itemIds) {
          if (rand() > 0.75) continue;
          const rating = ratingDist();
          await db.insert(s.reviews).values({ productId: it.v.productId, userId: c.id, orderItemId: it.id, rating, body: pick(REVIEW_SNIPPETS[rating]),
            variantLabel: it.v.label, helpfulCount: int(0, 40), createdAt: daysAgo(Math.max(0, age - int(8, 14))) });
          reviewCount++;
        }
        void order;
      }
    }
    await db.execute(sql`UPDATE products SET rating = COALESCE((SELECT ROUND(AVG(rating), 1) FROM reviews r WHERE r.product_id = products.id), 0),
      review_count = (SELECT COUNT(*) FROM reviews r WHERE r.product_id = products.id)`);
    await db.execute(sql`UPDATE sellers SET rating = COALESCE((SELECT ROUND(AVG(p.rating), 1) FROM products p WHERE p.seller_id = sellers.id AND p.review_count > 0), 0)`);
    log(`✔ historical orders: ${orderSeq - 1}, verified reviews: ${reviewCount}`);

    // ---------- demo shopper state ----------
    const addr = await insertReturning(db, s.addresses, { userId: shopper.id, fullName: 'Demo Shopper', phone: '+1 512 555 0142', line1: '1200 Congress Ave', line2: 'Apt 4B', city: 'Austin', state: 'TX', postalCode: '78701', country: 'United States', isDefault: true });
    await db.insert(s.addresses).values({ userId: shopper.id, fullName: 'Demo Shopper (Office)', phone: '+1 512 555 0199', line1: '500 W 2nd St', city: 'Austin', state: 'TX', postalCode: '78701', country: 'United States' });
    void addr;
    const delivered = await mkOrder(shopper.id, [allVariants[3], allVariants[60]], 10, 'DELIVERED', ['Austin', 'TX'], 'Demo Shopper');
    await mkOrder(shopper.id, [allVariants[120]], 4, 'SHIPPED', ['Austin', 'TX'], 'Demo Shopper');
    await mkOrder(shopper.id, [allVariants[200]], 1, 'AWAITING_SHIPMENT', ['Austin', 'TX'], 'Demo Shopper');
    for (const v of [allVariants[15], allVariants[90]]) await db.insert(s.cartItems).values({ userId: shopper.id, variantId: v.id, quantity: 1 });
    for (const pid of [allVariants[30].productId, allVariants[150].productId, allVariants[250].productId]) await db.insert(s.wishlistItems).values({ userId: shopper.id, productId: pid }).onDuplicateKeyUpdate({ set: { userId: sql`user_id` } });
    const ticket = await insertReturning(db, s.supportTickets, { userId: shopper.id, orderId: delivered.order.id, subject: 'Question about my delivered order', category: 'ORDER', status: 'AWAITING_CUSTOMER', createdAt: daysAgo(2) });
    await db.insert(s.ticketMessages).values({ ticketId: ticket.id, authorId: shopper.id, body: 'Hi, can I still exchange one item from this order for a different color?', createdAt: daysAgo(2) });
    await db.insert(s.ticketMessages).values({ ticketId: ticket.id, authorId: admin.id, isStaff: true, body: 'Hi! Yes — you can start a return from the order page within 90 days of delivery, then order the new color. Refunds go back to your original payment method.', createdAt: daysAgo(1) });

    // ---------- promotions ----------
    const coupons = [
      { code: 'WELCOME3', description: '$3 off orders over $10 — new shopper gift', type: 'FIXED', value: 300, minSpend: 1000, newUsersOnly: true, isPublic: false },
      { code: 'WELCOME10', description: '$10 off orders over $49 — new shopper gift', type: 'FIXED', value: 1000, minSpend: 4900, newUsersOnly: true, isPublic: false },
      { code: 'WELCOME20', description: '$20 off orders over $99 — new shopper gift', type: 'FIXED', value: 2000, minSpend: 9900, newUsersOnly: true, isPublic: false },
      { code: 'SAVE15', description: '15% off (up to $15) on orders over $25', type: 'PERCENT', value: 15, minSpend: 2500, maxDiscount: 1500, perUserLimit: 3 },
      { code: 'FREESHIP', description: 'Free express-or-standard shipping, any order', type: 'FREE_SHIPPING', value: 0, minSpend: 0, perUserLimit: 5 },
      { code: 'BIGSALE8', description: '$8 off orders over $60', type: 'FIXED', value: 800, minSpend: 6000, usageLimit: 500 },
      { code: 'FLASH50', description: '50% off up to $5, limited to the first 100 shoppers', type: 'PERCENT', value: 50, minSpend: 0, maxDiscount: 500, usageLimit: 100 },
      { code: 'SUMMER24', description: 'Summer sale 20% off (expired)', type: 'PERCENT', value: 20, minSpend: 0, endsAt: daysAgo(120) },
    ] as const;
    for (const c of coupons) {
      await db.insert(s.coupons).values({ perUserLimit: 1, newUsersOnly: false, isPublic: true, maxDiscount: null, usageLimit: null, endsAt: null, ...c });
    }
    const welcome = await db.select().from(s.coupons).where(sql`${s.coupons.newUsersOnly} = 1`);
    for (const c of welcome) await db.insert(s.userCoupons).values({ userId: shopper.id, couponId: c.id });

    const banners = [
      { title: 'Up to 90% off', subtitle: 'Lightning deals refresh every few hours — grab them before they are gone', ctaLabel: 'Shop deals', link: '/deals', background: 'linear-gradient(100deg,#fb7701 0%,#ff4d00 55%,#ff9f1a 100%)', emoji: 'zap', position: 0 },
      { title: 'New shopper gift', subtitle: 'Get a $33 coupon bundle when you create an account', ctaLabel: 'Claim now', link: '/register', background: 'linear-gradient(100deg,#ff3b5c 0%,#ff7a59 100%)', emoji: 'gift', position: 1 },
      { title: 'Winter warm-up', subtitle: 'Cozy knits, puffers and boots from $5.99', ctaLabel: 'Explore', link: "/category/women-s-clothing", background: 'linear-gradient(100deg,#2b59c3 0%,#5fa8ff 100%)', emoji: 'shirt', position: 2 },
      { title: 'Home makeover', subtitle: 'Kitchen gadgets & decor with free shipping', ctaLabel: 'Shop home', link: '/category/home-kitchen', background: 'linear-gradient(100deg,#0f9d58 0%,#7ed957 100%)', emoji: 'house', position: 3 },
    ];
    for (const b of banners) await db.insert(s.banners).values(b);

    const dealVariants = allVariants.filter((_, i) => i % 9 === 4).slice(0, 26);
    for (const [i, v] of dealVariants.entries()) {
      await db.insert(s.flashDeals).values({
        variantId: v.id, dealPrice: Math.max(99, Math.round((v.price * (0.35 + rand() * 0.3)) / 10) * 10 - 1),
        startsAt: hoursFromNow(-int(1, 20)), endsAt: hoursFromNow(i < 10 ? int(6, 30) : int(48, 240)), quantityLimit: int(80, 400), soldCount: int(10, 70),
      });
    }
    log(`✔ promotions: ${coupons.length} coupons, ${banners.length} banners, ${dealVariants.length} lightning deals`);
  });
}

const isMain = process.argv[1] && path.resolve(process.argv[1]).includes(path.join('db', 'seed'));
if (isMain) {
  const config = loadConfig();
  const db = openDatabase(config.DATABASE_URL);
  await runMigrations(db);
  const existing = (await queryRows<{ c: number }>(db, sql`SELECT COUNT(*) AS c FROM users`))[0]?.c ?? 0;
  if (existing > 0 && !process.argv.includes('--force')) {
    console.log('Database already has data. Use `npm run db:reset` to wipe and re-seed.');
    process.exit(0);
  }
  await seed(db, config.rootDir);
  console.log('✔ Seed complete');
}

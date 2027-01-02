# Penu — a Temu clone (university project)

Penu is a full-stack e-commerce marketplace that replicates the shopping experience of Temu:
dense product discovery, lightning deals with countdowns, new-shopper coupon bundles, free shipping
and 90-day free returns, multi-seller orders with per-package tracking, a Seller Center and an admin
back office. It was built for the Software Construction and Development course, Fall 2026.

> **Academic project.** Penu is a Temu-style marketplace with its own name, icon and artwork. No Temu logo files, product photos or data are used.
> Product pictures are free photos from Pixabay and Wikimedia Commons (sources in apps/server/public/photos/SOURCES.md). Payments and delivery are simulated.

![Home](documentation/screenshots/app-final/01-home.png)

## Features

| Area | What works end to end |
|---|---|
| Storefront | Home with rotating banners, category rail, lightning deals (live countdown, % claimed), coupon center, "Explore your interests" personalised infinite feed |
| Discovery | Full-text search (MySQL FULLTEXT, prefix matching, title-weighted ranking), live suggestions, category pages with sub-categories, filters (price, rating, free shipping, on sale), 6 sort orders, pagination, store pages |
| Product | Image gallery, store to follow, option picker (colour/size → SKU, sold-out combinations), stock warnings, flash-deal pricing, verified reviews with rating breakdown, filters and "helpful" votes, similar items |
| Cart | Guest cart (localStorage, priced by the API) merged on sign-in; select/deselect, quantity, stock checks, free-shipping progress, savings summary |
| Checkout | Address book, standard/express shipping, coupon codes and claimed coupons, card (Luhn/expiry/CVC validated demo processor), store-credit balance, cash on delivery; atomic stock reservation |
| Orders | Tabs (unpaid, processing, shipped, delivered, cancelled), retry failed payments, cancel before shipping (auto refund + restock), per-seller package tracking timeline, confirm receipt, reviews, returns within 90 days |
| Returns & refunds | Request by item & quantity, refund to card or instant store credit, seller/admin approval, automatic restock and order refund status |
| Account | Profile, password change (signs out other devices), forgotten-password link, notifications (orders, refunds, support replies, price drops, new items from followed stores), addresses, coupons wallet, wishlist, browsing history, returns, support tickets |
| Seller Center | Apply to sell → admin approval, KPI dashboard & 14-day sales chart, listing CRUD with image upload, SKU matrix generator, inline stock & price edits, ship orders (tracking numbers), simulate carrier scans, approve returns, store settings |
| Product import | Search Daraz.pk and other Pakistani stores or paste a product link, add a markup, sell the items here, check prices again |
| Admin | KPI dashboard, users (roles, suspend), sellers (approve/reject/suspend), product moderation, all orders (ship, cancel/refund, mark delivered, advance tracking), coupons, lightning deals and banners CRUD, returns, support inbox, categories, audit log |

## Tech stack

* **Monorepo** (npm workspaces): `apps/server`, `apps/web`, `packages/shared`
* **Backend:** Node.js 22 · TypeScript · Express 5 · Drizzle ORM · MySQL 8 (mysql2, InnoDB, FULLTEXT) · Zod · Pino · Helmet · bcrypt
* **Frontend:** React 19 · Vite · TypeScript · React Router · TanStack Query · Tailwind CSS 4 · lucide icons
* **Shared:** Zod request schemas, DTO types and enums used by both sides
* **Tests:** Vitest + Supertest (API/domain), Puppeteer (browser end-to-end)

See [`docs/ARCHITECTURE.md`](docs/ARCHITECTURE.md) for the research, architecture and SOLID mapping.
The prompts used to build the project are in `documentation/Penu-Report.docx`.

## Project documentation

| File | Contents |
|---|---|
| `documentation/Penu-Report.docx` | The prompts used to build the project |
| `documentation/design-templates/` | PSP design documents (OST, FST, SST, LST) and traceability |
| `documentation/research/` | Temu research and requirements |
| `documentation/architecture.md` | Folder structure and layers |
| `documentation/testing/` | Recorded test output |

## Run it on any Windows PC

1. Unzip the project (or clone it) to a folder you own, for example Documents.
2. Double-click **`start-penu.bat`**.

The first start downloads Node.js, MySQL and the packages into the project folder, creates the database, adds the
demo data and opens the shop in the browser. It needs about 2 GB of disk space, a few minutes and internet. Later
starts take seconds and need no internet. No administrator rights are used, nothing is installed in Windows, and no
other MySQL on the PC is touched. If port 4000 or 3307 is busy, Penu takes the next free one.

| Command | What it does |
|---|---|
| `start-penu.bat` | Prepare the PC if needed, then run Penu. Ctrl+C stops it and its database |
| `start-penu.bat pack` | Make `Penu-offline.zip`, with every tool inside, for a PC that blocks downloads |
| `start-penu.bat reset` | Load fresh demo data, then run |
| `start-penu.bat setup` / `stop` / `repair` | Prepare only / stop / download the tools again (the database stays) |

`pack` never includes your database, passwords or uploads; the other PC starts with fresh demo data. To take your
data along, stop Penu and copy the whole folder instead. A PC that forbids running programs outside
"Program Files" cannot run Penu.

## Importing products from Pakistani stores

Sign in as the admin and open **Admin > Import products**.

1. Choose a store (Daraz.pk, Outfitters, Mi Store, Bonanza Satrangi or Zero Lifestyle) and search, or paste a product
   link from one of those, PriceOye, Telemart or iShopping.pk.
2. Tick the items, choose a category, your markup and the stock, and press **Import**.
3. The items are on sale in the store "Penu Imports". Shoppers buy them with the normal cart and checkout. Penu never
   places an order at the source store. "Check price" reads the source again and updates price and availability.

Prices are converted from rupees with `PKR_PER_USD` (default 276). If a store cannot be read, a yellow notice says why and
clearly marked sample items are shown, so the feature can always be demonstrated. `npm run import:check` reports
which stores answer from your network. These stores offer no public product API for this use and can change or block it
at any time. Daraz's robots rules disallow automated reading of its search pages, so keep this to small, manual
demonstrations and ask a store for permission before any real use.

## Development

**Requirements:** Node.js **22 or newer** (see `.nvmrc`), npm 10+ and MySQL Server 8.
`npm run db:start` runs a private copy on port 3307 with its data in `.mysql/`; it does not touch any MySQL
service already on the computer. Set `MYSQLD` to the path of `mysqld` if it is not in the default folder.

```bash
npm run setup        # install, start MySQL, create and seed the database
npm run dev          # API on :4000, web app with hot reload on http://localhost:5173

npm run build && npm start   # or: one server on http://localhost:4000
```

`npm run db:start` writes `apps/server/.env` with the database password on first use. Other settings are listed in
`apps/server/.env.example`. Password-reset messages are saved in `apps/server/outbox`, because the demo has no mail server.

### Demo accounts (created by the seed)

| Role | Email | Password |
|---|---|---|
| Shopper (has orders, cart, wishlist, coupons, $25 credit) | `shopper@temo.test` | `Shopper123!` |
| Seller (Sunrise Apparel Co.) — also `seller2`…`seller6` | `seller1@temo.test` | `Seller123!` |
| Pending seller application | `newseller@temo.test` | `Seller123!` |
| Admin | `admin@temo.test` | `Admin123!` |
| Seed customers | `customer1@temo.test` … `customer40@…` | `Customer123!` |

The login page has one-click buttons that fill these in. New accounts automatically receive the
WELCOME3 / WELCOME10 / WELCOME20 coupon bundle.

### Demo payment cards

| Card number | Result |
|---|---|
| `4242 4242 4242 4242` | Approved |
| `4000 0000 0000 0002` | Declined (order stays unpaid — retry from the order page) |
| `4000 0000 0000 9995` | Insufficient funds |

Any future expiry date and any 3-digit CVC. Other Luhn-valid numbers are approved.

## Scripts

| Command | Purpose |
|---|---|
| `npm run setup` | Install everything, start MySQL and load demo data |
| `npm run dev` | Run API + web app with hot reload |
| `npm run build` / `npm start` | Build the SPA and serve app + API on one port |
| `npm run db:start` / `npm run db:stop` | Start / stop the project's MySQL server |
| `npm run db:reset` | Delete the database, re-run migrations and re-seed (stop the server first) |
| `npm run db:migrate` / `npm run db:seed` | Apply migrations / seed an empty database |
| `npm run import:check` | Try every import store from this network |
| `npm run test:launcher` | Tests of the Start button and the project database |
| `npm test` | API and domain tests (throwaway MySQL database) |
| `npm run typecheck` | TypeScript checks for all workspaces |
| `npm run test:e2e` | Browser end-to-end test (see below) |

### Browser end-to-end test

The E2E script drives headless Chrome through 28 journeys (guest browsing, coupon pop-up, search, cart merge,
registration, checkout & payment, seller shipping, tracking, review, return & refund, product
creation, admin approvals, coupons, support chat, password reset, following a store, notifications, importing and
buying a product, mobile layout). Start the server with `IMPORT_LIVE=false` so that it does not contact real stores.

```bash
npm run db:reset && npm run build && npm start        # terminal 1
CHROME_PATH="/path/to/chrome" npm run test:e2e        # terminal 2
```

`CHROME_PATH` can point to any installed Chrome/Chromium. Screenshots are saved when `SHOTS=./screenshots` is set.

## Implemented vs. demo integrations

| Concern | Status |
|---|---|
| Accounts, sessions, roles, carts, orders, inventory, coupons, deals, reviews, returns, support, seller & admin tools | **Fully implemented** with real persistence |
| Card payments | **Demo processor** (`MockCardGateway`) behind a `PaymentGateway` port — real validation, no money moves. Swap in Stripe by adding one class. |
| Store credit & cash on delivery | **Implemented** (credit is a real ledger; COD is captured when the parcel is delivered) |
| Shipping carrier | **Demo carrier** (`MockCarrier`) that issues tracking numbers; a background job (or the seller/admin "advance" button) produces scan events |
| Product images | Free photos stored in the project and linked in the database; sellers can upload JPG/PNG/WEBP/GIF images |
| Notifications | **Implemented** inside the site |
| Email | **Demo outbox**: messages are written to `apps/server/outbox` behind a `Mailer` port |
| Product import | **Real requests** to the stores, with marked sample items when a store cannot be read |

## Project structure

```
apps/
  server/            Express API (clean, layered modules)
    src/config         typed env config
    src/core           errors, logger, clock, pagination
    src/db             schema, migrations, seed, unit of work
    src/infrastructure payment gateways, carrier, image storage, security adapters
    src/modules        auth, account, catalog, cart, checkout, orders, shipping, returns, imports,
                       notifications, follows, reviews, promotions, sellers, support, admin, reporting, wishlist
    src/http           app factory, middleware, validation
    src/container.ts   composition root (dependency injection)
    tests/             Vitest + Supertest
  web/               React SPA
    src/api            typed API client
    src/components     layout + UI kit
    src/features       storefront, cart, checkout, orders, account, support, seller, admin
    e2e/               Puppeteer journeys
launcher/            what start-penu.bat runs: tools, packages, database, server
packages/shared      Zod schemas, DTO types, enums, formatters
docs/                architecture notes
documentation/       report, research, design templates, test results
```

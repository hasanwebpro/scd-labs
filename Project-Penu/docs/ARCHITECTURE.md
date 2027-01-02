# Temo — Research & Architecture

This document covers **Phase 1 (research and architecture analysis)** and **Phase 3 (engineering
standards)** of the assignment. It separates what is publicly verified about Temu from what is inferred,
then describes the architecture Temo implements and how it applies SOLID and clean-architecture rules.

## 1. Research: how Temu works

### 1.1 Verified public facts (with sources)

| Topic | Fact | Source |
|---|---|---|
| Ownership & launch | Temu is operated by PDD Holdings (parent of Pinduoduo) and launched in the US in late August / September 2022. It quickly topped the US App Store. | TechCrunch, 22 Nov 2022; Modern Retail, 19 Sep 2022 |
| Sourcing model | Products are sourced from manufacturers and shipped directly to customers, cutting intermediaries; prices are heavily subsidised. | TechCrunch, 2022 |
| Engagement | Gamification (casual games), social sharing for rewards, and group-style discounts ("team up, price down"). | TechCrunch, 2022 |
| Fully managed model | Temu sets the consumer price, runs marketing, and handles logistics: merchants deliver stock to Temu-controlled warehouses and Temu ships orders. | Tech Buzz China, "Temu Watch #5", Nov 2024 |
| Semi-managed model | Launched in North America in March 2024: merchants keep stock in local warehouses and are responsible for delivery (typically 2–5 days); Temu supplies traffic and promotion. | Tech Buzz China, Nov 2024 |
| Buyer guarantees | Temu advertises a purchase-protection programme: free shipping, free returns within a return window (90 days in many regions), price adjustment within 30 days, delivery guarantees and safe payments. Exact terms vary by country. | temu.com "Purchase Protection" pages (regional versions) |
| Engineering stack signals | Temu engineering job posts (order system) ask for Java, MySQL, Redis, message queues, RPC, distributed transactions, sharding/archiving of massive data, high concurrency and high availability. | Temu "Software Engineer – Order System" job posting (arc.dev listing) |

Links: techcrunch.com/2022/11/22/pinduoduos-sister-shopping-app-temu-tops-us-app-store ·
modernretail.co/technology/pinduoduos-u-s-app-temu-is-growing-but-it-faces-a-tough-road-ahead ·
techbuzzchina.substack.com (Temu Watch #5) · temu.com/temu-purchase-protection.html ·
arc.dev/remote-jobs/j/temu-software-engineer-order-system-opeg2gcv82

### 1.2 Observed product & UX patterns (from Temu's public website and app)

* Dark header with logo, quick links (Best-Selling Items, 5-Star Rated, New In, Categories), a wide rounded
  search bar with suggestions, and account / support / cart shortcuts.
* A trust strip promoting free shipping, free returns and price adjustment, usually in green.
* Home page built from stacked modules: promotional banner, category icons, **lightning deals** with a
  countdown and "% claimed" bars, coupon offers for new shoppers, and an endless **"Explore your interests"**
  feed with category tabs.
* Dense product grid tiles: square image, two-line title, prominent sale price, struck-through reference
  price, discount badge, "X sold" social proof, star rating, "almost sold out" urgency, quick add-to-cart.
* Product page: gallery, price block (deal banner when applicable), option chips, quantity, large orange
  add-to-cart button, shipping/returns guarantees, store card, verified reviews and similar items.
* Orders split by status tabs, per-package tracking, returns/refunds to card or store credit.

### 1.3 Reasonable inferences (not confirmed by Temu)

These guided our design but are **assumptions**, not facts:

* Temu almost certainly runs a microservice / distributed architecture (implied by job posts mentioning RPC,
  MQ and distributed transactions), with separate services for catalogue, search, recommendation, pricing,
  orders, payments and logistics.
* Recommendations likely combine behavioural signals (views, cart, purchases) with popularity, as is
  standard for feed-style marketplaces.
* Inventory is probably reserved at order creation and released on cancellation/time-out.
* Multi-merchant orders are fulfilled as separate parcels with independent tracking (visible in the UI,
  inferred in the backend).

## 2. Architecture of Temo

### 2.1 Why a modular monolith?

Temu's scale needs distributed services; a university project needs something that **installs on any laptop
in one command and can be fully tested**. Temo therefore uses a **modular monolith**: the same bounded
contexts Temu would split into services (catalogue, cart, checkout, orders, payments, fulfilment, returns,
promotions, sellers, support, admin) are separate modules with explicit interfaces, wired together in one
composition root. Any module could later be extracted into a service without changing its business logic.

```mermaid
flowchart LR
  subgraph Web[React SPA - apps/web]
    UI[Pages & UI kit] --> Q[TanStack Query hooks] --> API[Typed API client]
  end
  API -- JSON / httpOnly cookie --> HTTP
  subgraph Server[Express API - apps/server]
    HTTP[Controllers + middleware<br/>auth, CSRF, validation, errors] --> SVC[Application services<br/>use cases]
    SVC --> DOM[Domain rules<br/>pricing, coupons, order state]
    SVC --> PORTS{{Ports / interfaces}}
    PORTS --> REPO[Drizzle repositories]
    PORTS --> EXT[Adapters: payment gateways,<br/>carrier, image storage, hashing]
    REPO --> DB[(MySQL 8 + FULLTEXT)]
  end
  Shared[packages/shared<br/>Zod schemas, DTOs, enums] -.-> Web
  Shared -.-> Server
```

### 2.2 Layers and their responsibilities

| Layer | Location | Responsibility | Depends on |
|---|---|---|---|
| Presentation (web) | `apps/web/src/features`, `components` | Screens, interaction, client-side validation | API client, shared schemas |
| HTTP adapter | `apps/server/src/modules/*/*.controller.ts`, `src/http` | Routing, auth/role guards, CSRF, request parsing with Zod, error mapping | Services |
| Application | `*.service.ts` | Use cases (place order, approve return, ship parcel…), transactions | Repository & gateway **interfaces** |
| Domain | `orderStatusPolicy.ts`, `couponRules.ts`, `pricing.ts`, `pricing.service.ts` | Pure business rules, no I/O | Nothing |
| Infrastructure | `*.repository.ts` (Drizzle classes), `src/infrastructure/*` | Persistence and external integrations | DB / libraries |
| Composition root | `src/container.ts` | Instantiates concrete classes and injects them | Everything (only place) |

### 2.3 Data model

```mermaid
erDiagram
  USERS ||--o{ SESSIONS : has
  USERS ||--o{ ADDRESSES : has
  USERS ||--o| SELLERS : "may own"
  SELLERS ||--o{ PRODUCTS : lists
  CATEGORIES ||--o{ PRODUCTS : classifies
  CATEGORIES ||--o{ CATEGORIES : parent
  PRODUCTS ||--o{ PRODUCT_VARIANTS : "has SKUs"
  PRODUCT_VARIANTS ||--o{ FLASH_DEALS : discounted_by
  PRODUCT_VARIANTS ||--o{ INVENTORY_MOVEMENTS : audited_by
  USERS ||--o{ CART_ITEMS : has
  USERS ||--o{ WISHLIST_ITEMS : saves
  USERS ||--o{ USER_COUPONS : claims
  COUPONS ||--o{ USER_COUPONS : claimed_as
  USERS ||--o{ ORDERS : places
  ORDERS ||--o{ ORDER_ITEMS : contains
  ORDERS ||--o{ PAYMENTS : "charges & refunds"
  ORDERS ||--o{ SHIPMENTS : "one per seller"
  SHIPMENTS ||--o{ SHIPMENT_EVENTS : tracking
  ORDER_ITEMS ||--o| REVIEWS : "verified review"
  ORDERS ||--o{ RETURN_REQUESTS : has
  RETURN_REQUESTS ||--o{ RETURN_ITEMS : lists
  USERS ||--o{ SUPPORT_TICKETS : opens
  SUPPORT_TICKETS ||--o{ TICKET_MESSAGES : thread
```

Key decisions: money as **integer cents**; order lines store a **snapshot** of title, image, variant and price;
removed variants are **deactivated, not deleted**, to keep history; MySQL **FULLTEXT** indexes power search; `inventory_movements` and `audit_logs` give traceability. 27 tables
(`apps/server/src/db/schema.ts`, migrations in `src/db/migrations`).

### 2.4 Checkout and payment flow

```mermaid
sequenceDiagram
  participant B as Browser
  participant C as CheckoutService
  participant P as PricingService
  participant I as InventoryService
  participant Pay as PaymentService
  participant G as PaymentGateway (Card/Credit/COD)
  participant F as FulfillmentService
  B->>C: POST /api/orders (address, shipping, coupon, payment)
  activate C
  Note over C: Transaction 1
  C->>P: quote(selected cart lines, shipping, coupon)
  C->>C: create order PENDING_PAYMENT (price snapshot)
  C->>I: reserve stock (atomic, fails if sold out)
  C->>C: redeem coupon, clear purchased cart lines
  deactivate C
  C->>Pay: pay(order, payment)
  Note over Pay: Transaction 2
  Pay->>G: charge(amount)
  alt approved / COD
    Pay->>F: onOrderPaid → AWAITING_SHIPMENT, one shipment per seller
  else declined
    Pay-->>B: order stays unpaid → retry from order page (auto-cancel after 30 min)
  end
```

Order status is **derived** from shipments (`OrderStatusPolicy`): all delivered → DELIVERED, any shipped →
SHIPPED. Cash-on-delivery money is captured when the last parcel is delivered.

### 2.5 Search, ranking and recommendations

* **Search:** MySQL FULLTEXT in boolean mode; punctuation is stripped and each word becomes a required prefix
  (plural endings are cut, as MySQL has no stemmer). Title matches weigh 10 times more, then popularity.
* **Filters/sorting** are computed in SQL, including a flash-deal-aware *effective price* expression.
* **Suggestions:** popular past searches (from `search_logs`), matching categories and top product hits.
* **Personalised feed (Strategy pattern):** `PersonalizedFeedStrategy` weights categories from views (1),
  wishlist (3), cart (4) and purchases (5) and boosts them over popularity; `TrendingFeedStrategy` is the
  cold-start fallback for guests.

## 3. SOLID in practice

| Principle | Where to look | How |
|---|---|---|
| **S**ingle responsibility | `CheckoutService` (orchestrates), `PricingService` (calculates), `InventoryService` (stock), `PaymentService` (money), `FulfillmentService` (parcels), `ProductPresenter` (mapping), `ProductCardAssembler` (loading) | Each class has one reason to change; controllers only translate HTTP |
| **O**pen/closed | `PaymentGatewayRegistry` + `PaymentGateway`; `CouponRuleRegistry` + `CouponRule`; `FeedStrategy`; `ShippingRatePolicy` | New payment methods, coupon types, feed algorithms or shipping methods are added as new classes, without editing checkout |
| **L**iskov substitution | `MockCardGateway`, `CreditBalanceGateway`, `CashOnDeliveryGateway` | All honour the same `charge/refund` contract so `PaymentService` treats them identically |
| **I**nterface segregation | `CreditWallet` (2 methods) vs `UserRepository`; `PurchaseHistory` port used by coupons; `AuditLog` | Consumers depend only on the methods they use |
| **D**ependency inversion | `src/container.ts` | Services depend on interfaces (`OrderRepository`, `ShippingCarrier`, `PasswordHasher`, `Clock`…); only the composition root knows concrete classes. Tests inject a throwaway MySQL database and fast hashing |

### Other patterns used

Repository · Unit of Work (`MySqlUnitOfWork`) · Strategy · Registry · Presenter/Mapper · Observer
(`UserRegisteredListener` grants the welcome coupon bundle) · Composition Root / Dependency Injection ·
State-machine policy (`OrderStatusPolicy`) · CQRS-style read model (`SqlReportingRepository`) ·
Adapter (payment, carrier, storage) · Shared-kernel package for contracts.

## 4. Security, validation and reliability

* **Authentication:** opaque 256-bit session tokens in an **httpOnly, SameSite=Lax** cookie; only the SHA-256
  hash is stored, so a database leak cannot be replayed. Sessions expire and are revoked on logout, ban and
  password change. Passwords hashed with **bcrypt**.
* **Authorisation:** role guards (`requireRole`, `requireActiveSeller`) plus **ownership checks** in services
  (a seller can only touch their own products, parcels and returns; buyers only their orders).
* **CSRF:** SameSite cookies + a required custom header on every state-changing request.
* **Validation:** every request body/query parsed with shared Zod schemas; field-level errors returned to forms.
* **Injection:** parameterised queries via Drizzle; FTS input sanitised.
* **Uploads:** 5 MB limit, MIME whitelist and magic-byte check, random file names.
* **Hardening:** Helmet headers, CORS allow-list, JSON body limit, login rate limiting in production,
  redacted structured logs (Pino), central error handler that hides internals.
* **Consistency:** stock changes use conditional `UPDATE … WHERE stock + Δ >= 0` inside transactions, so two
  shoppers can never buy the last unit twice; coupon limits are enforced per user and globally.
* **Accountability:** admin actions write to `audit_logs`; every stock change writes to `inventory_movements`.

## 5. Testing strategy

| Level | Tool | Coverage |
|---|---|---|
| Unit | Vitest | Luhn/brand/decline rules, coupon strategies, order state derivation, FTS query builder, shipping tiers |
| API integration | Vitest + Supertest on a throwaway seeded MySQL database | CSRF, auth, roles, welcome coupons, search/filter/sort, full buyer journey (wishlist → cart → declined card → retry → stock → seller ships → delivered → review → return → refund → restock), credit balance + cancel refund, COD capture, guest-cart merge, seller onboarding & listing management, admin moderation, coupons, deals, banners, tickets, bans |
| Browser E2E | Puppeteer (headless Chrome) | 19 real-UI journeys for buyer, seller and admin, desktop and mobile |

All 20 API tests and all 19 browser journeys pass on the delivered code.

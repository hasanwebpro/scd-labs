# Requirements: status at the start and at the end

"Test" names the check that proves each requirement. "Journey" means a step of the browser test in apps/web/e2e; "API test" means apps/server/tests.

| ID | Requirement | Test | Status at the start | Status at the end | Verified by |
|---|---|---|---|---|---|
| R1 | Home page with banners, deals and recommended products | Journey: home page | Done | Done | flows: home; journey 1 |
| R2 | Browse categories and product listings | Journey: filters and sorting | Done | Done | flows: search; journeys |
| R3 | Product page with options, price, stock and reviews | Journey: product page; API test: product detail | Done | Done | flows: product detail |
| R4 | Search with suggestions, sorting and filters | API test: search, filter, sort | Partly done: a filter sent as "false" is treated as true | Done | flows: search; apiContract: filters |
| R5 | Register, sign in, sign out, change password | API tests: security and auth | Done | Done | flows: auth; security |
| R6 | Cart for guests and signed-in shoppers, merged at sign-in | Journeys: guest cart, register | Partly done: stored guest cart is not validated | Done | cartLines; journeys: guest cart |
| R7 | Wishlist | Journey: wishlist needs sign-in | Done | Done | journeys: wishlist |
| R8 | Checkout with address, shipping, coupon and payment | Journey: checkout; API test: buyer journey | Done | Done | flows: buyer journey; concurrency |
| R9 | Order history, tracking, cancel and confirm receipt | Journeys: orders and tracking | Partly done: admin "mark delivered" succeeds while a parcel is unshipped | Done | stateDesign; concurrency: admin delivery |
| R10 | Returns and refunds within 90 days | API test: buyer journey | Partly done: repeated lines in one request can over-refund | Done | security: repeated lines; concurrency: returns |
| R11 | Profile and saved addresses | Journey: add address | Done | Done | journeys: add address |
| R12 | Admin dashboard and product management | Journey: admin dashboard | Partly done: admin can only remove or restore a listing | Done | adminProducts; journeys: admin product |
| R13 | Seller product management: create, edit, stock, price | Journey: seller creates a listing | Done | Done | flows: seller listing |
| R14 | Coupons, flash deals and banners | API test: admin manages promotions | Partly done: a coupon may end before it starts | Done | concurrency: coupon dates and limit, deal limit |
| R15 | Verified product reviews | Journey: buyer writes a review | Done | Done | journeys: review |
| R16 | Support tickets | Journey: support ticket | Done | Done | journeys: support ticket |
| R17 | Security: hashed passwords, sessions, roles, request checks | API tests: security and auth | Partly done: no Content-Security-Policy header | Done | security |
| R18 | Data kept in a relational database with correct stock | API test: stock after order and cancel | Done | Done | concurrency; flows: stock |
| R19 | Only free tools that run on one PC | Search for external services and keys | Done | Done | code search: no external services |
| R20 | Usable on phone and desktop, with basic accessibility | Journey: mobile layout; page checks | Partly done: accessibility not yet checked | Done | page checks (checks.mjs); journeys: mobile |
| R21 | Use MySQL, a real database server that Temu also uses | All API tests run on MySQL; database setup script | Missing: the starting code used SQLite | Done | all server tests run on MySQL |
| R22 | Import products from Daraz.pk and other Pakistani stores and sell them here | API tests: importSources, imports, storeClient; journeys: import and buy | Missing | Done | imports; journeys: import, buy, ship |
| R23 | Start with one click on another Windows PC without administrator rights | Launcher tests; first start in an empty folder | Missing: needed an administrator for the Visual C++ runtime | Done | launcher tests |
| R24 | Forgotten password | API test: passwordReset; journey: forgotten password | Missing | Done | passwordReset |
| R25 | Notifications and following a store | API test: notifications; journey: follow and notifications | Missing: advertised in the footer | Done | notifications |
| R26 | Admin can ship an order | Journey: admin ships an imported item | Missing | Done | notifications; journeys |

The problems listed as "Partly done" for R4, R6, R9, R10, R14 and R17 were found by reading the code. Each is proved by a failing test before it is fixed.

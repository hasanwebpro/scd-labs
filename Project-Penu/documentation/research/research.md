# Temu research (checked 20 December 2026)

Status meanings: **Confirmed** = stated by the named source. **Assumed** = reasonable reading of indirect evidence. **Unknown** = no credible public source found.

## Findings

| Topic | Finding | Status | Source |
|---|---|---|---|
| Company and model | Temu is run by PDD Holdings, launched in the US in September 2022, and uses game-style rewards and group discounts. | Confirmed | S1, S2 |
| Selling model | Fully managed and semi-managed seller models (semi-managed since March 2024). | Confirmed | S3 |
| Web frontend | React, bundled with webpack, with server-side rendering markers on the page; static files served from a CDN. | Confirmed (observed on temu.com) | O1 |
| Web framework | The asset path contains "modernjs", which suggests the Modern.js framework. | Assumed | O1 |
| Mobile apps | Native iOS (Swift, Objective-C) and Android (Kotlin, Java). | Confirmed by job advert (aggregator copy) | S4 |
| Backend language | Java. | Confirmed by job advert (aggregator copy) | S5 |
| Database and cache | MySQL and Redis, with sharding and archiving for large data. | Confirmed by job advert (aggregator copy) | S5 |
| Messaging and services | Message queues, remote procedure calls, distributed service frameworks and distributed transactions. | Confirmed by job advert (aggregator copy) | S5 |
| Architecture | Distributed services rather than one program. | Assumed | S5 |
| MVC or another code pattern | No public description. | Unknown | - |
| Hosting | User data is stored on Microsoft Azure or similar cloud providers. | Confirmed (official) | S6 |
| Sign-in | Accounts can be created through third parties such as Google or Facebook. | Confirmed (official) | S6 |
| Payments | Payment processors are used and card data follows the PCI-DSS standard. | Confirmed (official) | S6 |
| Seller APIs | Partner platform with App Key, App Secret, a per-shop access token and signed requests. | Confirmed by a third-party guide; official docs not retrievable | S7 |
| Product management | Internal catalogue design. | Unknown | - |
| Cart and checkout internals | How carts are stored and how checkout is processed. | Unknown | - |
| Order system | A dedicated order system built for high concurrency and stability. | Confirmed by job advert (aggregator copy) | S5 |
| Returns | "Your orders" then "Return/Refund"; refund to Temu credit or the original payment; 90-day window for most items; first return per order free. | Confirmed (official) | S8 |
| Recommendations | Personal information is used to recommend products. The EU requires Temu to disclose the main recommender parameters and offer a non-profiling option. | Confirmed | S6, S9 |
| Search, filter and ranking weights | Engine and weights. | Unknown | - |
| Scalability | High-concurrency and high-availability design, performance tuning, sharding. | Confirmed by job advert (aggregator copy) | S5 |

## Sources

- S1 TechCrunch, 22 November 2022 (link in docs/ARCHITECTURE.md).
- S2 PDD Holdings investor site, https://investor.pddholdings.com
- S3 Tech Buzz China, Temu Watch #5, November 2024 (link in docs/ARCHITECTURE.md).
- S4 Temu "Mobile Engineer" advert, https://jobright.ai/jobs/info/6a4e4d9a0ea38951a6ff29a2
- S5 Temu "Java Engineer (Order System)" advert, https://jobright.ai/jobs/info/6aaf6a6a6956574eac8ba02c
- S6 Temu Privacy and Cookie Policy, https://www.temu.com/privacy-and-cookie-policy.html
- S7 LitCommerce guide to Temu access tokens, https://help.litcommerce.com/marketplace-integration/supported-platforms/temu/how-to-get-a-temu-access-token
- S8 Temu Purchase Protection, https://www.temu.com/temu-purchase-protection.html
- S9 European Commission, 31 October 2024, https://digital-strategy.ec.europa.eu/en/news/commission-opens-formal-proceedings-against-temu-under-digital-services-act
- O1 My own inspection of a temu.com page in a browser (page scripts, asset paths and rendering markers).

## Technology comparison: Temu and this project

Rule: only free tools that run on one PC. No paid service, cloud account, merchant account or API key.

| Concern | Temu | Why not for this clone | Free alternative used here |
|---|---|---|---|
| Backend | Java distributed services | Many services to run for one student project | One TypeScript + Express application split into modules |
| Database | MySQL with sharding | Sharding is for data far larger than one PC holds | MySQL 8.0 Community (free), one server, accessed through Drizzle ORM |
| Cache | Redis | No official native Windows build, and no load that needs it | MySQL's own memory cache, plus caching in the browser (TanStack Query) |
| Queues and RPC | Message queues, RPC | Extra servers | Direct calls inside database transactions; a timer for shipment updates |
| Search | Unknown | - | MySQL FULLTEXT search |
| Recommendations | Personalised models | Needs data and training | Rules based on views, wishlist, cart, orders and popularity |
| Payments | Payment processors | Paid and needs a merchant account | Test card gateway, cash on delivery, store credit |
| Sign-in | Google or Facebook | Needs developer accounts and keys | Email and password (bcrypt) with server sessions |
| Hosting | Microsoft Azure | Paid | Runs on localhost |
| Images | CDN | Paid | Files served by the application |
| Delivery | Real carriers | Needs contracts | Simulated carrier with tracking events |
| Frontend | React with server rendering | Extra complexity | React 19 single-page app built with Vite |
| Mobile | Native apps | Two extra codebases | Responsive web pages |

## Recommendation

Use TypeScript, React, Express and **MySQL**. MySQL is the database Temu's job advert names, it is free, and it runs on one PC. It brings real client-server behaviour (connections, transactions, row locks) that a single database file does not.

The project I started from used SQLite. The first version of this recommendation kept it; after I asked for a real database, the recommendation changed to MySQL.

The backend stays in TypeScript. A Java backend would be closer to Temu but would mean rewriting the whole working server.

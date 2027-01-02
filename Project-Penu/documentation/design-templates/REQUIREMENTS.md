# Requirements and where each one is designed

| ID | Requirement | Designed in |
|---|---|---|
| R1 | Home page with banners, deals and recommended products | OST scenario 1; FST RecommendationService: feed(request); FST RecommendationService: similar(productId, limit); FST PromotionService: home(userId) |
| R2 | Browse categories and product listings | OST scenario 1; FST CatalogService: categoryTree(); FST CatalogService: search(query, userId): Paginated<ProductCard> |
| R3 | Product page with options, price, stock and reviews | OST scenario 2; FST CatalogService: productDetail(slugOrId, userId); FST RecommendationService: similar(productId, limit); FST ReviewService: list(productId, filter, page) |
| R4 | Search with suggestions, sorting and filters | OST scenario 1; FST CatalogService: search(query, userId): Paginated<ProductCard>; FST CatalogService: suggestions(prefix) |
| R5 | Register, sign in, sign out, change password | OST scenario 3; FST AuthService: register(input, userAgent): Session; FST AuthService: login(input, userAgent): Session; FST AuthService: logout(tokenHash); FST AuthService: changePassword(userId, tokenHash, input) |
| R6 | Cart for guests and signed-in shoppers, merged at sign-in | OST scenario 2; FST CartLines: static fromUnknown(value): CartLines; FST CartLines: add(variantId, quantity): CartLines; FST CartLines: setQuantity(variantId, quantity): CartLines; FST CartLines: remove(variantId): CartLines; FST CartService: get(userId, shippingMethod, couponCode); FST CartService: add(userId, variantId, quantity); FST CartService: update(userId, itemId, data) / remove(userId, itemIds); FST CartService: merge(userId, items) |
| R7 | Wishlist | OST scenario 2; FST WishlistService: list / add / remove(userId, productId) |
| R8 | Checkout with address, shipping, coupon and payment | OST scenario 4; FST CheckoutService: quote(userId, shippingMethod, couponCode); FST CheckoutService: placeOrder(userId, input); FST PricingService: quote(userId, lines, method, couponCode); FST PaymentService: pay(orderId, userId, payment) |
| R9 | Order history, tracking, cancel and confirm receipt | OST scenario 5; FST OrderService: listForUser(userId, tab, q, page) / detail(orderId, viewer); FST OrderService: cancel(orderId, actor, reason); FST OrderService: expireUnpaid(maxAgeMinutes); FST OrderStatusPolicy: deriveFromShipments(current, shipments); FST OrderStatusPolicy: canCancel(status, shipments); FST FulfillmentService: ship(sellerId, shipmentId, carrierName) / advance(shipmentId); FST FulfillmentService: confirmReceived(userId, orderId); FST FulfillmentService: deliverAll(orderId); FST FulfillmentService: syncOrder(orderId) |
| R10 | Returns and refunds within 90 days | OST scenario 6; FST PaymentService: refund(orderId, amount, destination, note); FST ReturnService: request(userId, orderId, input); FST ReturnService: decide(id, reviewer, decision) |
| R11 | Profile and saved addresses | OST scenario 3; FST AccountService: updateProfile(userId, data); FST AccountService: addAddress(userId, input) / updateAddress / deleteAddress |
| R12 | Admin dashboard and product management | OST scenario 7; FST SellerProductService: create(sellerId, input) / update(sellerId, productId, input); FST AdminService: stats() / listUsers / listSellers / auditLog; FST AdminService: setProductStatus(actorId, productId, status); FST AdminService: admin product routes: create, get, update |
| R13 | Seller product management: create, edit, stock, price | OST scenario 7; FST SellerProductService: create(sellerId, input) / update(sellerId, productId, input); FST SellerProductService: adjustStock(sellerId, variantId, delta) / updatePrice |
| R14 | Coupons, flash deals and banners | OST scenario 7; FST PromotionService: createBanner / createDeal(data); FST CouponService: evaluate(code, userId, amounts); FST CouponService: create(data) / update(id, data) |
| R15 | Verified product reviews | OST scenario 6; FST ReviewService: create(userId, input); FST ReviewService: list(productId, filter, page) |
| R16 | Support tickets | OST scenario 6; FST SupportService: open / reply / setStatus / detail |
| R17 | Security: hashed passwords, sessions, roles, request checks | OST scenario 3; FST AuthService: register(input, userAgent): Session; FST Security middleware: request checks |
| R18 | Data kept in a relational database with correct stock | OST scenario 4; FST CheckoutService: placeOrder(userId, input); FST InventoryService: reserve(lines, orderId); FST InventoryService: release(lines, reason, referenceId); FST MySqlUnitOfWork: run(work): Promise<T> |
| R19 | Only free tools that run on one PC | OST scenario 4; FST MockCardGateway: charge(request) / refund(request) |
| R20 | Usable on phone and desktop, with basic accessibility | OST scenario 1 |
| R21 | Use MySQL, a real database server that Temu also uses | FST MySqlUnitOfWork: run(work): Promise<T> |

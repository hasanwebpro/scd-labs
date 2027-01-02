"""Builds design.json, the single source for the four PSP design forms.

Run:  python documentation/tools/make_design.py
Names match the code.
"""
import json
from pathlib import Path

HERE = Path(__file__).parent.parent / "design-templates"
REQUIREMENTS_FILE = HERE.parent / "research" / "requirements.md"


def requirements():
    """R1..Rn come from the requirements table so the two documents cannot disagree."""
    found = []
    for line in REQUIREMENTS_FILE.read_text(encoding="utf-8").splitlines():
        cells = [c.strip() for c in line.strip("|").split("|")]
        if len(cells) >= 2 and cells[0].startswith("R") and cells[0][1:].isdigit():
            found.append({"id": cells[0], "text": cells[1]})
    return found


def scenario(number, user_objective, scenario_objective, *steps):
    rows = [{"source": s, "step": str(i), "action": a, "comments": c} for i, (s, a, c) in enumerate(steps, 1)]
    return {"number": str(number), "userObjective": user_objective, "scenarioObjective": scenario_objective, "steps": rows}


SCENARIOS = [
    scenario(1, "Find a product", "R1, R2, R4, R20: browse, search, filter; empty and wrong input",
             ("Shopper", "Opens the home page on a phone or desktop", "Banners, deals, recommended products (R1, R20)"),
             ("Shopper", "Opens a category or types a search word", "Suggestions appear while typing (R2, R4)"),
             ("System", "Returns matching products, 24 per page", "MySQL FULLTEXT search"),
             ("Shopper", "Sorts and filters by price, rating, free shipping, sale", "A filter sent as \"false\" counts as off (R4)"),
             ("System", "Shows \"no results\" for a word that matches nothing", "Error case, not a failure")),
    scenario(2, "Choose a product and keep it", "R3, R6, R7: product page, wishlist, cart; stock and guest errors",
             ("Shopper", "Opens a product and picks options", "Price, stock and reviews shown (R3)"),
             ("Shopper", "Adds it to the cart as a guest", "Guest cart kept in the browser (R6)"),
             ("Shopper", "Adds it to the wishlist as a guest", "System asks the guest to sign in (R7)"),
             ("System", "Refuses a quantity above the stock", "Message: \"Only N left in stock\""),
             ("System", "Drops broken entries from a stored guest cart", "CartLines.fromUnknown (R6)")),
    scenario(3, "Have an account", "R5, R11, R17: register, sign in, profile; wrong password and forged requests",
             ("Shopper", "Registers with name, email and password", "Password stored only as a bcrypt hash (R5, R17)"),
             ("System", "Signs the shopper in and merges the guest cart", "Session cookie is HttpOnly"),
             ("Shopper", "Signs in with a wrong password", "Same message for unknown email and wrong password"),
             ("Shopper", "Edits profile and saved addresses", "R11"),
             ("System", "Rejects a change request without the client header", "Cross-site request protection (R17)")),
    scenario(4, "Buy the cart", "R8, R18, R19: checkout and payment; declined card and sold-out item",
             ("Shopper", "Chooses address, shipping method and coupon", "Server computes every price (R8)"),
             ("System", "Creates the order and reserves stock in one transaction", "R18"),
             ("Shopper", "Pays by test card, cash on delivery or store credit", "No real money or payment account (R19)"),
             ("System", "Reports a declined card and keeps the order unpaid", "Shopper may retry within 30 minutes"),
             ("System", "Stops checkout when an item is sold out", "Nothing is reserved or charged")),
    scenario(5, "Follow an order", "R9: history, tracking, cancel, confirm receipt; invalid actions",
             ("Shopper", "Opens order history and tracking", "One parcel per seller"),
             ("Shopper", "Cancels before anything ships", "Stock, coupon and money are returned"),
             ("System", "Refuses to cancel a shipped order", "NOT_CANCELLABLE"),
             ("Shopper", "Confirms receipt of a shipped parcel", "Order becomes DELIVERED"),
             ("Admin", "Marks delivered while a parcel is unshipped", "Refused: UNSHIPPED_PARCEL")),
    scenario(6, "Return goods and review them", "R10, R15, R16: return, refund, review, support; over-return and other users",
             ("Shopper", "Requests a return within 90 days", "Only delivered items (R10)"),
             ("System", "Refuses more units than were bought", "Repeated lines are added up first"),
             ("Seller", "Approves or rejects the return", "Refund and restock on approval"),
             ("Shopper", "Writes a review for a bought item", "One review per order item (R15)"),
             ("Shopper", "Opens a support ticket", "Only the owner and staff can read it (R16)")),
    scenario(7, "Run the shop", "R12, R13, R14: admin and seller management; bad dates and missing role",
             ("Seller", "Creates and edits listings, stock and price", "R13"),
             ("Admin", "Reviews the dashboard, users, stores and orders", "R12"),
             ("Admin", "Creates, edits and removes any product", "Same form and rules as sellers (R12)"),
             ("Admin", "Creates coupons, flash deals and banners", "R14"),
             ("System", "Refuses a coupon that ends before it starts", "R14"),
             ("System", "Refuses admin pages to other roles", "HTTP 403")),
]


def cls(name, attributes, *methods, parents="none"):
    return {"name": name, "parents": parents, "attributes": attributes,
            "methods": [{"declaration": d, "specification": s} for d, s in methods]}


CLASSES = [
    cls("AuthService", "users, sessions, hasher, tokens, clock",
        ("register(input, userAgent): Session", "R5, R17. Hashes the password; rejects a used email (409)."),
        ("login(input, userAgent): Session", "R5. Rejects wrong credentials and suspended users (401/403)."),
        ("logout(tokenHash)", "R5. Deletes the session."),
        ("changePassword(userId, tokenHash, input)", "R5. Checks the current password, then ends other sessions.")),
    cls("AccountService", "users, addresses, auth, uow",
        ("updateProfile(userId, data)", "R11. Changes name and phone."),
        ("addAddress(userId, input) / updateAddress / deleteAddress", "R11. Only the owner's addresses; unknown id gives 404.")),
    cls("CatalogService", "products, categories, sellers, deals, assembler, clock",
        ("categoryTree()", "R2. Categories with sub-categories."),
        ("search(query, userId): Paginated<ProductCard>", "R2, R4. Filters, sorts and pages active products; 404 for an unknown store."),
        ("suggestions(prefix)", "R4. Titles and popular searches."),
        ("productDetail(slugOrId, userId)", "R3. Options, price, stock, rating; 404 if hidden.")),
    cls("RecommendationService", "strategies: FeedStrategy[], products, assembler",
        ("feed(request)", "R1. First strategy that supports the request (personal, else trending)."),
        ("similar(productId, limit)", "R1, R3. Related products.")),
    cls("PromotionService", "banners, deals, coupons, catalog, clock",
        ("home(userId)", "R1. Banners, lightning deals and feed."),
        ("createBanner / createDeal(data)", "R14. Admin only; validated by shared schemas.")),
    cls("CouponService", "coupons, rules: CouponRule registry, history, clock",
        ("evaluate(code, userId, amounts)", "R14. Returns the discount or the reason it does not apply."),
        ("create(data) / update(id, data)", "R14. Rejects endsAt not after startsAt.")),
    cls("CartLines", "lines: {variantId, quantity}[] with unique variantId, 1 <= quantity <= 99",
        ("static fromUnknown(value): CartLines", "R6. Keeps valid entries of stored data, merges repeats, drops the rest."),
        ("add(variantId, quantity): CartLines", "R6. New value; adds to an existing line, capped at 99."),
        ("setQuantity(variantId, quantity): CartLines", "R6. Quantity below 1 removes the line."),
        ("remove(variantId): CartLines", "R6. New value without that line.")),
    cls("CartService", "cart, products, lines, pricing",
        ("get(userId, shippingMethod, couponCode)", "R6. Lines with current price, stock and totals."),
        ("add(userId, variantId, quantity)", "R6. Throws OUT_OF_STOCK when stock is too low."),
        ("update(userId, itemId, data) / remove(userId, itemIds)", "R6. Only the owner's lines."),
        ("merge(userId, items)", "R6. Adds the guest cart at sign-in.")),
    cls("WishlistService", "wishlist, products",
        ("list / add / remove(userId, productId)", "R7. Signed-in shoppers; adding twice changes nothing.")),
    cls("CheckoutService", "cart, pricing, addresses, orders, coupons, inventory, payments, uow",
        ("quote(userId, shippingMethod, couponCode)", "R8. Prices the selected lines on the server."),
        ("placeOrder(userId, input)", "R8, R18. See LST. Errors: EMPTY_CART, ITEM_UNAVAILABLE, COUPON_INVALID.")),
    cls("PricingService", "shipping rates, coupons, clock, taxRateBps",
        ("quote(userId, lines, method, couponCode)", "R8. Subtotal, savings, discount, shipping, tax, total.")),
    cls("InventoryService", "products, deals",
        ("reserve(lines, orderId)", "R18. Takes stock with a conditional update; throws if any line is short."),
        ("release(lines, reason, referenceId)", "R18. Puts stock back after cancel or return.")),
    cls("PaymentService", "orders, gateways: PaymentGateway registry, fulfillment, uow",
        ("pay(orderId, userId, payment)", "R8. Owner only; unpaid orders only."),
        ("refund(orderId, amount, destination, note)", "R10. Never more than was paid.")),
    cls("MockCardGateway", "clock",
        ("charge(request) / refund(request)", "R19. Test cards only; no network and no real money.")),
    cls("OrderService", "orders, inventory, payments, coupons, uow",
        ("listForUser(userId, tab, q, page) / detail(orderId, viewer)", "R9. History and tracking; others get 403."),
        ("cancel(orderId, actor, reason)", "R9. See LST."),
        ("expireUnpaid(maxAgeMinutes)", "R9. Cancels unpaid orders and restocks.")),
    cls("OrderStatusPolicy", "adminTransitions table",
        ("deriveFromShipments(current, shipments)", "R9. Order status from parcel statuses."),
        ("canCancel(status, shipments)", "R9. True before anything has shipped.")),
    cls("FulfillmentService", "orders, products, carrier, clock, uow",
        ("ship(sellerId, shipmentId, carrierName) / advance(shipmentId)", "R9. Moves a parcel one step and records the event."),
        ("confirmReceived(userId, orderId)", "R9. Shipped parcels become DELIVERED."),
        ("deliverAll(orderId)", "R9. Admin override; refused while a parcel is unshipped."),
        ("syncOrder(orderId)", "R9. Re-derives order status; collects cash on delivery.")),
    cls("ReturnService", "returns, orders, payments, inventory, clock, uow, windowDays",
        ("request(userId, orderId, input)", "R10. See LST. Errors: NOT_DELIVERED, WINDOW_CLOSED, QUANTITY."),
        ("decide(id, reviewer, decision)", "R10. Admin or owning seller; refunds and restocks once.")),
    cls("ReviewService", "reviews, orders, products, uow",
        ("create(userId, input)", "R15. Only for a delivered order item, once."),
        ("list(productId, filter, page)", "R3, R15.")),
    cls("SupportService", "tickets, orders, uow",
        ("open / reply / setStatus / detail", "R16. Owner and staff only.")),
    cls("SellerProductService", "products, categories, clock, uow",
        ("create(sellerId, input) / update(sellerId, productId, input)", "R13, R12. sellerId null means admin."),
        ("adjustStock(sellerId, variantId, delta) / updatePrice", "R13. Stock never below zero.")),
    cls("AdminService", "users, sellers, products, categories, orders, audit, uow",
        ("stats() / listUsers / listSellers / auditLog", "R12. Dashboard and lists."),
        ("setProductStatus(actorId, productId, status)", "R12. Writes the audit log."),
        ("admin product routes: create, get, update", "R12. Reuse SellerProductService and write the audit log.")),
    cls("MySqlUnitOfWork", "database handle, AsyncLocalStorage connection",
        ("run(work): Promise<T>", "R18, R21. One transaction; nested calls join it; deadlocks retried 3 times.")),
    cls("Security middleware", "authenticate, requireAuth, requireRole, requireClientHeader, helmet",
        ("request checks", "R17. 401 without a session, 403 for the wrong role; Content-Security-Policy.")),
]


def machine(obj, routine, states):
    """states: (name, description, attributes, {target: condition}); unnamed targets are impossible."""
    names = [s[0] for s in states]
    out = []
    for name, description, attributes, moves in states:
        transitions = {n: moves.get(n, "no change: request refused or ignored" if n == name else "impossible") for n in names}
        out.append({"name": name, "description": description, "attributes": attributes, "transitions": transitions})
    return {"object": obj, "routine": routine, "states": out}


STATE_MACHINES = [
    machine("Order", "OrderStatusPolicy, PaymentService, OrderService, ReturnService", [
        ("PENDING_PAYMENT", "Placed, stock reserved", "paymentStatus UNPAID or FAILED",
         {"AWAITING_SHIPMENT": "card or credit succeeds, or cash on delivery chosen", "CANCELLED": "buyer or admin cancels, or 30 minutes pass"}),
        ("AWAITING_SHIPMENT", "Paid or cash on delivery", "all parcels PENDING",
         {"SHIPPED": "any parcel ships", "CANCELLED": "cancel() while every parcel is PENDING"}),
        ("SHIPPED", "At least one parcel on the way", "some parcel not DELIVERED",
         {"DELIVERED": "every parcel DELIVERED"}),
        ("DELIVERED", "All parcels received", "deliveredAt set",
         {"REFUNDED": "approved returns reach the order total"}),
        ("CANCELLED", "Final", "cancelledAt set", {}),
        ("REFUNDED", "Final", "refundedAmount equals total", {}),
    ]),
    machine("Shipment", "FulfillmentService", [
        ("PENDING", "Waiting for the seller", "no tracking number",
         {"SHIPPED": "ship()", "CANCELLED": "order cancelled"}),
        ("SHIPPED", "With the carrier", "tracking number set",
         {"IN_TRANSIT": "advance()", "DELIVERED": "buyer confirms"}),
        ("IN_TRANSIT", "Between hubs", "event recorded",
         {"OUT_FOR_DELIVERY": "advance()", "DELIVERED": "buyer confirms"}),
        ("OUT_FOR_DELIVERY", "With the local courier", "event recorded",
         {"DELIVERED": "advance() or buyer confirms"}),
        ("DELIVERED", "Final", "deliveredAt set", {}),
        ("CANCELLED", "Final", "never shipped", {}),
    ]),
    machine("Return", "ReturnService", [
        ("REQUESTED", "Waiting for a decision", "refundAmount fixed",
         {"REFUNDED": "decide(approve) succeeds", "REJECTED": "decide(reject)"}),
        ("APPROVED", "Declared in the code but not used", "never set", {}),
        ("REFUNDED", "Final", "money and stock returned", {}),
        ("REJECTED", "Final", "decision note set", {}),
    ]),
]


def logic(obj, function, declaration, types, *lines):
    """Each line is (ref, code)."""
    return {"object": obj, "function": function, "includes": "", "typeDefinitions": types, "declaration": declaration,
            "reference": f"FST {obj}", "lines": [{"ref": r, "code": c} for r, c in lines]}


LOGIC = [
    logic("CheckoutService", "placeOrder", "placeOrder(userId, input): {orderId, orderNumber, payment}",
          "input = {addressId, shippingMethod, couponCode?, payment}",
          ("1", "begin transaction"), ("2", "    lock the shopper's row"), ("3", "    lines = selected cart lines"),
          ("4", "    if lines is empty: fail EMPTY_CART"), ("5", "    if a line is unavailable: fail ITEM_UNAVAILABLE"),
          ("6", "    address = owner's address, else fail NotFound"), ("7", "    lock the coupon row, quote = PricingService.quote(...)"),
          ("8", "    if coupon given and invalid: fail COUPON_INVALID"), ("9", "    save order as PENDING_PAYMENT"),
          ("10", "    InventoryService.reserve(lines)"), ("11", "    count the coupon use"), ("12", "    remove the bought lines from the cart"),
          ("13", "commit, or roll everything back"), ("14", "payment = PaymentService.pay(orderId)"), ("15", "return order number and payment result")),
    logic("PaymentService", "pay", "pay(orderId, userId, payment): PaymentOutcome", "status = SUCCEEDED | PENDING | FAILED",
          ("1", "begin transaction"), ("2", "    order = lock and find the order, else fail NotFound"),
          ("3", "    if order belongs to someone else: fail Forbidden"), ("4", "    if status is not PENDING_PAYMENT: fail ALREADY_PAID"),
          ("5", "    result = gateway(method).charge(total)"), ("6", "    record the payment attempt"),
          ("7", "    if FAILED: mark payment failed"), ("8", "    else FulfillmentService.onOrderPaid(orderId)"), ("9", "commit and return result")),
    logic("OrderService", "cancel", "cancel(orderId, actor, reason): Order", "actor = {id, isAdmin}",
          ("1", "begin transaction"), ("2", "    order = lock it, else fail NotFound"),
          ("3", "    if actor is not owner or admin: fail Forbidden"), ("4", "    if not canCancel(status, parcels): fail NOT_CANCELLABLE"),
          ("5", "    InventoryService.release(items)"), ("6", "    give back the coupon use"),
          ("7", "    if PAID: refund what is left"), ("8", "    reduce sold counts"), ("9", "    for each parcel: status = CANCELLED"),
          ("10", "    order.status = CANCELLED"), ("11", "commit")),
    logic("ReturnService", "request", "request(userId, orderId, input): Return", "line = {orderItemId, quantity}",
          ("1", "begin transaction"), ("2", "    order = lock it, else fail NotFound"),
          ("3", "    if not owner: fail Forbidden"), ("4", "    if not DELIVERED: fail NOT_DELIVERED"),
          ("5", "    if more than 90 days since delivery: fail WINDOW_CLOSED"),
          ("6", "    merge lines that name the same item"), ("7", "    for each line"),
          ("8", "        left = bought - already requested"), ("9", "        if quantity > left: fail QUANTITY"),
          ("10", "        amount = amount + price * quantity * coupon ratio"), ("11", "    amount = min(amount, paid - refunded)"),
          ("12", "    save the return as REQUESTED"), ("13", "commit")),
    logic("ReturnService", "decide", "decide(id, reviewer, decision): Return", "decision = {approve, note?}",
          ("1", "begin transaction"), ("2", "    lock the order, read the return, else fail NotFound"),
          ("3", "    if reviewer is not admin or owning seller: fail Forbidden"), ("4", "    if status is not REQUESTED: fail already processed"),
          ("5", "    if rejected: status = REJECTED, stop"), ("6", "    PaymentService.refund(amount)"),
          ("7", "    record returned quantities"), ("8", "    InventoryService.release(items)"),
          ("9", "    if order fully refunded: order.status = REFUNDED"), ("10", "    status = REFUNDED"), ("11", "commit")),
    logic("CatalogService", "search", "search(query, userId): Paginated<ProductCard>", "query = {q?, category?, filters, sort, page}",
          ("1", "categoryIds = category and its children"), ("2", "if store given and unknown: fail NotFound"),
          ("3", "if q given"), ("4", "    words = first 8 words, plural endings cut"), ("5", "    require every word as a prefix (MySQL boolean mode)"),
          ("6", "rows = active products matching words and filters"), ("7", "sort; relevance weights title matches 10 times"),
          ("8", "return one page and the total"), ("9", "if first page of a search: log the word")),
    logic("CartLines", "add", "add(variantId, quantity): CartLines", "line = {variantId: positive integer, quantity: 1..99}",
          ("1", "if variantId or quantity is not a positive integer: fail"), ("2", "line = line with this variantId"),
          ("3", "if line exists: new quantity = min(99, line.quantity + quantity)"), ("4", "else append {variantId, min(99, quantity)}"),
          ("5", "return a new CartLines; the old one is unchanged")),
    logic("FulfillmentService", "syncOrder", "syncOrder(orderId)", "OrderStatus, ShipmentStatus",
          ("1", "status = OrderStatusPolicy.deriveFromShipments(order.status, parcels)"),
          ("2", "if status becomes DELIVERED"), ("3", "    set deliveredAt"),
          ("4", "    if cash on delivery: record the collected payment"), ("5", "else if status changed: save it")),
]

DESIGN = {
    "header": {"student": "Syed Hassan Bukhari (23FA-040-SE)", "date": "2026-12-20", "program": "Temu Clone (Penu)",
               "programNumber": "1", "instructor": "", "language": "TypeScript"},
    "requirements": requirements(),
    "scenarios": SCENARIOS,
    "classes": CLASSES,
    "stateMachines": STATE_MACHINES,
    "logic": LOGIC,
}

if __name__ == "__main__":
    text = json.dumps(DESIGN, indent=1)
    missing = [r["id"] for r in DESIGN["requirements"]
               if not __import__("re").search(rf"\b{r['id']}\b", json.dumps([SCENARIOS, CLASSES]))]
    if missing:
        raise SystemExit(f"Requirements with no scenario or method: {missing}")
    (HERE / "design.json").write_text(text, encoding="utf-8")
    print(f"design.json written: {len(DESIGN['requirements'])} requirements, {len(CLASSES)} classes")

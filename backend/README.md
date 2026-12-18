# Zenith Systems API

REST API for an online laptop store (prices in PHP). Node.js + Express, MySQL (`mysql2`), JWT, bcrypt.

## Setup

1. **Install** – `npm install`
2. **Configure** – copy `.env.example` to `.env` and fill it in (`PORT`, `DB_HOST`, `DB_USER`, `DB_PASSWORD`, `DB_NAME=zenith_db`, `JWT_SECRET`).
3. **Create the database and tables** – `mysql -u root -p < db/schema.sql` (or paste `db/schema.sql` into phpMyAdmin's SQL tab). It creates `zenith_db`.
3b. **Already have the database from before?** Run `npm run migrate` instead. It adds the new order columns and the `addresses` table without touching your data (safe to run twice).
4. **Add your data** – put your `laptops.json` in `db/`, then run `npm run seed`.
   - Safe to re-run: laptops are upserted by `slug`, no duplicates. Extra keys (`price_verified`, `price_source`, ...) are ignored.
   - Re-seeding resets `stock_qty` to what is in the JSON.
   - Keys can be camelCase (`pricePhp`) or snake_case (`price_php`). If `stockQty` is missing, 10 is used. If `imageUrl` is missing, `/images/laptops/<slug>.png` is used.
5. **Run** – `npm start` (or `npm run dev` to auto-restart). API at `http://localhost:3000/api`.

Images go in `public/images/laptops/<slug>.png` and are served at `/images/laptops/<slug>.png`. A missing image only returns a 404 for that file; the API is unaffected.

Errors always look like `{ "error": "message" }`. For protected routes add the header `Authorization: Bearer <token>`.

**Availability:** `stock_qty` 0 = `Out of Stock`, 1-5 = `Low Stock`, 6+ = `In Stock`. Every laptop object carries it.

---

## Thunder Client / Postman examples

Base URL: `http://localhost:3000`. All bodies are `Content-Type: application/json`.

### Auth

**POST /api/auth/register**
```json
{ "fullName": "Juan Dela Cruz", "email": "juan@example.com", "password": "secret123" }
```
201 → `{ "token": "...", "user": { "id": 1, "fullName": "Juan Dela Cruz", "email": "juan@example.com" } }` · 409 if email exists

**POST /api/auth/login**
```json
{ "email": "juan@example.com", "password": "secret123" }
```
200 → `{ "token": "...", "user": {...} }` · 401 on bad credentials

**GET /api/auth/me** – header `Authorization: Bearer <token>`
200 → `{ "user": { "id": 1, "fullName": "...", "email": "..." } }`

### Laptops (public)

**GET /api/laptops** – all params optional
`/api/laptops?category=gaming&brand=Acer&useCase=gaming&minPrice=30000&maxPrice=80000&q=nitro&availability=in&sort=price_asc&page=1&limit=12`
200 → `{ "items": [LaptopObject], "total": 25, "page": 1, "limit": 12 }`

**GET /api/laptops/:id** – e.g. `/api/laptops/1` → LaptopObject · 404 if missing

**GET /api/laptops/compare?ids=1,2,3** → `{ "items": [LaptopObject] }` · 400 unless 2-3 ids · 404 if any id is missing

**GET /api/laptops/featured** → `{ "items": [LaptopObject x 6] }`

LaptopObject:
```json
{ "id": 1, "brand": "Acer", "model": "Aspire 5", "category": "everyday", "pricePhp": 32990,
  "cpu": "Core i5", "gpu": null, "ramGb": 16, "storageGb": 512, "display": "15.6\" FHD",
  "batteryHours": 8.5, "weightKg": 1.7, "os": "Windows 11", "imageUrl": "/images/laptops/acer-aspire-5.png",
  "summary": "...", "useCases": ["school", "office"], "stockQty": 12, "availability": "In Stock" }
```

### Quiz (public)

**POST /api/quiz/recommend**
```json
{ "use": "school", "portability": "carry", "budget": "30to50k", "priority": "battery", "brand": "any" }
```
200 → `{ "matches": [ { "rank": 1, "laptop": LaptopObject, "reason": "A good fit for school with up to 12 hours of battery life." } ] }` (top 3)

Notes: only active, in-stock laptops matching `use`. Budget tiers: under30k `< 30000`, 30to50k `30000-50000`, 50to80k `> 50000 to 80000`, 80kplus `> 80000`. If fewer than 3 match, the budget is relaxed by one tier (next tier up; for 80kplus, the tier below), with in-budget laptops always ranked first. `carry` boosts laptops under 1.6 kg; a chosen brand boosts that brand; then the priority decides the order.

### Cart (auth required)

**GET /api/cart** → `{ "items": [ { "id": 5, "quantity": 2, "laptop": LaptopObject } ], "totalPhp": 65980 }`

**POST /api/cart**
```json
{ "laptopId": 1, "quantity": 1 }
```
200 → updated cart. Adding a laptop already in the cart adds to its quantity. 400 if out of stock or quantity exceeds stock · 404 if laptop not found.

**PATCH /api/cart/:itemId** – e.g. `/api/cart/5`
```json
{ "quantity": 3 }
```
200 → updated cart · 400 if quantity exceeds stock · 404 if the item is not yours

**DELETE /api/cart/:itemId** – e.g. `/api/cart/5` → updated cart · 404 if not found

### Addresses (auth required)

**GET /api/addresses** → `{ "addresses": [ { "id": 1, "label": "Catarman", "first": "Maria", "middle": "S", "last": "Cruz", "mobile": "9171234567", "backup": null, "street": "...", "subdivision": "...", "zip": "6400", "city": "...", "province": "...", "country": "Philippines", "region": "Visayas" } ] }`

**POST /api/addresses** – same fields as above (without `id`). `first`, `last`, `mobile` (10 digits starting with 9), `street`, `city`, `province` and `region` are required; `region` must be one of the delivery regions. 201 → `{ "address": {...} }` · 400 on bad input (max 10 saved addresses)

**DELETE /api/addresses/:id** → `{ "ok": true }` · 404 if it is not yours

### Orders (auth required)

**POST /api/orders** – checks out the whole cart in one transaction (verify stock, work out the totals, create order + items, save delivery details, reduce stock, clear cart; rolls back on any failure). The **server** calculates subtotal, discount, delivery fee and total.
```json
{ "paymentMethod": "E-Wallet", "promoCode": "ZENITH5",
  "address": { "first": "Maria", "middle": "S", "last": "Cruz", "mobile": "9171234567", "backup": "", "street": "12 Rizal St",
               "subdivision": "Sunrise Village", "zip": "6400", "city": "Catarman", "province": "Northern Samar", "country": "Philippines", "region": "Visayas" } }
```
201 → `{ "orderId": 2, "subtotalPhp": 158980, "discountPhp": 7949, "deliveryFeePhp": 200, "totalPhp": 151231, "status": "pending", "branch": "Cebu branch" }`
400 if the cart is empty, stock is insufficient, `paymentMethod` is not `Debit/Credit Card` or `E-Wallet` (no cash on delivery), the promo code is invalid, or the address is invalid.
Delivery fees by region: Metro Manila 150, Luzon (outside Metro Manila) 250, Visayas 200, Mindanao 250 (see `config.js`).

**GET /api/orders** → the customer's orders, newest first, each with `subtotalPhp`, `discountPhp`, `deliveryFeePhp`, `promoCode`, `paymentMethod`, `region`, `branch`, `shipping { name, phone, backupPhone, address }`, `status`, `createdAt` and `items [ { id, quantity, unitPricePhp, laptop } ]`.

### Admin (admin role required)

Every `/api/admin` route needs a valid token **and** the `admin` role (the server checks the role in the database on every request: no token → 401, customer → 403).
Make an admin account with `npm run make-admin -- admin@zenith.ph Admin12345` (creates it) or `npm run make-admin -- someone@email.com` (promotes an existing account).

**GET /api/admin/stats** → `{ "orders": 4, "revenuePhp": 447331, "customers": 1, "byStatus": { "pending": 2, "paid": 0, "shipped": 0, "delivered": 1, "cancelled": 1 }, "lowStock": 8, "outOfStock": 2 }` (revenue ignores cancelled orders)

**GET /api/admin/orders?status=pending** → every customer's orders, newest first, with `customer { name, email }`, items, delivery details and `status`. `status` is optional (`pending`, `paid`, `shipped`, `delivered`, `cancelled`).

**PATCH /api/admin/orders/:id/status** – `{ "status": "paid" }` → `{ "id": 3, "status": "paid" }`
Orders only move forward: `pending → paid → shipped → delivered`, and `pending` or `paid` can be `cancelled`. Anything else returns 400 (for example "An order that is delivered cannot be changed to cancelled"). Cancelling puts the laptops back into stock inside the same transaction.

**GET /api/admin/laptops** → the whole catalog, including hidden laptops, with `pricePhp`, `stockQty`, `isActive`.

**PATCH /api/admin/laptops/:id** – any of `{ "stockQty": 12, "pricePhp": 45990, "isActive": false }` → `{ "laptop": {...} }`. 400 on invalid values or an empty body, 404 for an unknown laptop. Past orders keep the price they were bought at, and a laptop with `isActive: false` disappears from the store.

Customers see their order's `status` in `GET /api/orders`.

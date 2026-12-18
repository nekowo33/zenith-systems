# Zenith Systems API

REST API for the Zenith Systems laptop store. Node.js + Express, PostgreSQL on Supabase (`pg`), JWT + bcrypt.
Interactive docs with "Try it out": **http://localhost:3000/api/docs** (raw spec: `/api/openapi.json`).

## Scripts

| Command | What it does |
|---|---|
| `npm run setup` | Runs `db/schema.sql` on Supabase and loads the demo data (resets the store) |
| `npm start` | Starts the API on port 3000 (and serves the built store if `frontend/dist` exists) |
| `npm run dev` | Same, restarting on file changes |
| `npm test` | 11 integration tests against the running server |

Configuration lives in `.env`: `PORT`, `DATABASE_URL` (Supabase Session pooler string), `JWT_SECRET`.

## Conventions

- JSON in, JSON out. Errors are always `{ "error": "message" }` with the right status code:
  `400` bad input · `401` not logged in · `403` not an admin · `404` not found · `409` conflict · `429` too many failed logins · `503` database unreachable.
- Protected routes need `Authorization: Bearer <token>` (from login or register; valid for 7 days).
- Money is whole pesos (`pricePhp`, `totalPhp`, ...). Availability: stock 0 = Out of Stock, 1–5 = Low Stock, 6+ = In Stock.

## Endpoints (36)

| Method | Path | Auth | Purpose |
|---|---|---|---|
| GET | `/api/health` | – | API and database status |
| POST | `/api/auth/register` | – | Create an account (rate limited) |
| POST | `/api/auth/login` | – | Log in, returns a JWT (rate limited) |
| GET | `/api/auth/me` | user | Current user |
| GET | `/api/laptops` | – | List with `q`, `category`, `brand`, `useCase`, `minPrice`, `maxPrice`, `availability`, `sort`, `page`, `limit` |
| GET | `/api/laptops/featured` | – | 6 newest in-stock laptops |
| GET | `/api/laptops/brands` | – | Brands with counts |
| GET | `/api/laptops/compare?ids=1,2,3` | – | 2–3 laptops side by side |
| GET | `/api/laptops/:id` | – | One laptop (with rating) |
| GET | `/api/laptops/:id/reviews` | – | Reviews, average and star breakdown, "verified buyer" flag |
| POST | `/api/laptops/:id/reviews` | user | Write or edit your review (one per laptop) |
| DELETE | `/api/laptops/:id/reviews/mine` | user | Delete your review |
| POST | `/api/quiz/recommend` | – | Top 3 matches for 5 answers + near-budget alternatives |
| GET | `/api/promos/:code?subtotal=` | – | Check a promo code |
| GET | `/api/cart` | user | Saved cart |
| POST | `/api/cart` | user | Add a laptop |
| POST | `/api/cart/merge` | user | Merge the guest cart after login |
| PATCH | `/api/cart/:itemId` | user | Change quantity |
| DELETE | `/api/cart/:itemId` | user | Remove an item |
| GET | `/api/addresses` | user | Address book |
| POST | `/api/addresses` | user | Save an address (max 10) |
| DELETE | `/api/addresses/:id` | user | Delete an address |
| POST | `/api/orders` | user | Check out the cart (one transaction) |
| GET | `/api/orders` | user | My orders with items and history |
| GET | `/api/orders/:id` | user | One of my orders |
| GET | `/api/admin/stats` | admin | Revenue, orders by status, stock alerts, top sellers, revenue by region |
| GET | `/api/admin/orders?status=` | admin | All orders |
| PATCH | `/api/admin/orders/:id/status` | admin | Move an order forward or cancel it |
| GET | `/api/admin/laptops` | admin | Whole catalog incl. hidden, with units sold |
| POST | `/api/admin/laptops` | admin | Add a laptop |
| PATCH | `/api/admin/laptops/:id` | admin | Edit any field |
| DELETE | `/api/admin/laptops/:id` | admin | Delete (only if never ordered; otherwise 409, hide it instead) |
| GET | `/api/admin/promos` | admin | Promo codes with usage counts |
| POST | `/api/admin/promos` | admin | Create a promo code |
| PATCH | `/api/admin/promos/:code` | admin | Turn a code on or off |
| GET | `/api/docs` | – | Swagger UI |

## Database (Supabase PostgreSQL)

`users` · `laptops` · `laptop_use_cases` · `promo_codes` · `cart_items` · `addresses` · `orders` · `order_items` · `order_status_history` · `reviews`
plus the view `laptop_ratings` (average rating per laptop) and the trigger function `set_updated_at()`. See `db/schema.sql`.

## Example (Postman / Thunder Client)

```http
POST /api/orders
Authorization: Bearer <token>
Content-Type: application/json

{ "paymentMethod": "E-Wallet", "promoCode": "ZENITH5",
  "address": { "first": "Maria", "last": "Cruz", "mobile": "9171234567", "street": "12 Rizal St",
               "city": "Catarman", "province": "Northern Samar", "region": "Visayas" } }
```
→ `201 { "orderId": 7, "subtotalPhp": 43995, "discountPhp": 2200, "deliveryFeePhp": 200, "totalPhp": 41995, "status": "pending", "branch": "Cebu branch" }`

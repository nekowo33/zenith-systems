# Zenith Systems

An online laptop store for the Philippines (prices in PHP), built for our IPT subject.
Shoppers can take a 5-question quiz that matches them to a laptop, browse and filter the catalog, compare up to 3 laptops,
read and write reviews, check out with a promo code, and track their order. Staff manage orders, inventory and promo codes from an admin dashboard.

**Stack:** React 18 + Vite (front end) · Node.js + Express REST API · **PostgreSQL on Supabase** (`pg` driver) · JWT + bcrypt · Swagger (OpenAPI 3)

---

## Quick start (3 steps)

You need **Node.js 18 or newer** and an internet connection (the database is hosted on Supabase).

```bash
npm run setup     # installs everything, builds the store, and creates + fills the database
npm start         # starts the server
```

Then open **http://localhost:3000**.

| What | Where |
|---|---|
| The store | http://localhost:3000 |
| Admin dashboard | http://localhost:3000/#/admin |
| Interactive API docs (Swagger) | http://localhost:3000/api/docs |
| Health check | http://localhost:3000/api/health |

**Demo accounts**

| Role | Email | Password |
|---|---|---|
| Admin | admin@zenith.ph | Admin12345 |
| Customer | juan@zenith.ph | Customer123 |
| Customer | maria@zenith.ph | Customer123 |
| Customer | carlo@zenith.ph | Customer123 |

Promo codes to try: `ZENITH5` (5% off), `STUDENT8` (8% off ₱25,000+), `PASKO10` (10% off ₱50,000+). `SUMMER15` is switched off on purpose.

> `npm run setup` **resets** the database to the demo data. To start the server again later, `npm start` is enough.

### If the server says it cannot reach Supabase

Free Supabase projects **pause after 7 days without use**. Either:

1. ask us to press **Restore** on the project, or
2. use your own free Supabase project: create one at supabase.com, open **Connect → Direct → Session pooler**, copy the connection string,
   put it in `backend/.env` as `DATABASE_URL=...` (write a `,` in the password as `%2C`), then run `npm run setup` again.
   The setup script builds every table and all demo data from scratch.

### Optional: development mode

```bash
npm run dev:api   # API with auto-restart on http://localhost:3000
npm run dev:web   # React with hot reload on http://localhost:5173 (calls the API through a proxy)
npm test          # 11 API integration tests (run while the server is running)
```

---

## How it fits together

```
React store (Vite build)  ──HTTP/JSON──▶  Express REST API  ──SQL over SSL (pg)──▶  Supabase PostgreSQL
  pages, cart UI, forms                   routes → middleware → controllers         10 tables + 1 view
```

- **Everything the store shows comes from the database:** laptops, stock, ratings, reviews, carts, addresses, orders, order history and promo codes.
  The browser only remembers small preferences (theme, compare list, quiz answers) and a guest's cart until they log in.
- **The server decides prices.** Checkout runs in **one database transaction**: it locks the laptop rows, checks stock, re-checks the promo code,
  computes subtotal, discount and delivery fee, saves the order, its items and its first status-history row, reduces stock and empties the cart.
  Any failure rolls everything back.
- **Orders only move forward** (pending → paid → shipped → delivered, or cancelled early). Cancelling restocks the laptops in the same transaction,
  and every change is written to `order_status_history`, which powers the customer's tracking timeline.
- **Security:** bcrypt password hashes, JWT on protected routes, admin role checked in the database on every admin request,
  parameterized SQL everywhere (no SQL injection), Helmet security headers, a rate limit on failed logins,
  Row Level Security on every table (Supabase's public Data API can't read anything), and database `CHECK` constraints
  (for example stock can never go below 0, and `total = subtotal − discount + delivery fee`).

## Project structure

```
zenith-systems/
├─ package.json            one-command scripts: setup, start, build, test
├─ backend/
│  ├─ server.js            Express app: security middleware, routes, Swagger, serves the built store
│  ├─ config.js            store rules (regions and delivery fees, payment methods, order status flow)
│  ├─ routes/              URL → controller mapping (auth, laptops, quiz, promos, cart, addresses, orders, admin)
│  ├─ controllers/         request handling and SQL for each resource
│  ├─ middleware/          auth (JWT), admin role check, validation, error handler
│  ├─ db/
│  │  ├─ schema.sql        tables, constraints, indexes, trigger, view, Row Level Security
│  │  ├─ setup.js          builds the database and loads the demo data
│  │  ├─ laptops.json      the 20 laptops
│  │  └─ pool.js           Supabase connection pool + transaction helper
│  ├─ docs/openapi.js      the API description shown at /api/docs
│  └─ tests/api.test.js    API integration tests
└─ frontend/
   ├─ src/store.jsx        app state; every API call goes through one helper
   ├─ src/pages/           Home, Browse, Product, Quiz, Compare, Cart, Checkout, Order, Login, Profile, Help, Admin
   └─ public/images/       laptop photos
```

Full endpoint reference: `backend/README.md`, or open `/api/docs` while the server runs.

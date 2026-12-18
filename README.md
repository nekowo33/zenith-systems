# Zenith Systems

An online laptop store for the Philippines (prices in PHP), made in partial fulfillment of the requirements for our subject IPT.
Shoppers can take a quiz that matches them to a laptop, browse and filter, compare up to 3 laptops, and check out.

**Tech:** React + Vite (front-end) · Node.js + Express REST API · MySQL · JWT + bcrypt for accounts.

## Run it locally

1. Start MySQL (for example from XAMPP).
2. **Backend** (`backend/`): `npm install`, copy `.env.example` to `.env` and fill it in, create the database with `db/schema.sql`
   (or run `npm run migrate` if you already have the database from an earlier version), then `npm run seed` and `npm start`.
   The API runs at `http://localhost:3000/api`. Full endpoint list: `backend/README.md`.
   For the admin side, run `npm run make-admin -- admin@zenith.ph YourPassword1` once, then log in with that account and open **Admin**.
3. **Front-end** (`frontend/`): `npm install` then `npm run dev`, and open the link Vite prints (usually `http://localhost:5173`).
   The footer shows "Connected to Zenith API (MySQL)" when the backend is reachable.

## How it fits together

- Laptops, accounts, saved addresses and orders live in MySQL and are served by the API (`/api/laptops`, `/api/auth`, `/api/addresses`, `/api/cart`, `/api/orders`).
- Checkout runs in one database transaction, so stock can't be oversold and a failed order leaves nothing half-saved.
- The server works out the order totals (subtotal, promo discount, delivery fee by region) itself.
- Admin side (`/admin`): staff can see every order and move it through pending, paid, shipped and delivered (or cancel it, which restocks the laptops), and edit prices, stock and visibility.
- Still in the browser for now: the cart while shopping, reviews, and the quiz scoring.

// API integration tests. Start the server first (npm start), then run: npm test
// They use the demo data from `npm run setup` and clean up after themselves.
const { test } = require('node:test');
const assert = require('node:assert/strict');

const BASE = process.env.API_URL || 'http://localhost:3000/api';
const call = async (path, { method = 'GET', body, token } = {}) => {
  const r = await fetch(BASE + path, {
    method, headers: { 'Content-Type': 'application/json', ...(token ? { Authorization: 'Bearer ' + token } : {}) },
    body: body ? JSON.stringify(body) : undefined,
  });
  return { status: r.status, body: await r.json().catch(() => ({})) };
};
const login = async (email, password) => (await call('/auth/login', { method: 'POST', body: { email, password } })).body.token;

test('health check reports the Supabase database as connected', async () => {
  const r = await call('/health');
  assert.equal(r.status, 200);
  assert.equal(r.body.database, 'connected');
});

test('catalog: list, filter, search and paginate', async () => {
  const all = await call('/laptops?limit=100');
  assert.equal(all.status, 200);
  assert.ok(all.body.total >= 20);
  const gaming = await call('/laptops?category=gaming&sort=price_asc');
  assert.ok(gaming.body.items.every((l) => l.category === 'gaming'));
  const prices = gaming.body.items.map((l) => l.pricePhp);
  assert.deepEqual(prices, [...prices].sort((a, b) => a - b));
  const page2 = await call('/laptops?limit=5&page=2');
  assert.equal(page2.body.items.length, 5);
  assert.equal((await call('/laptops?category=spaceship')).status, 400);
});

test('search input cannot inject SQL', async () => {
  const r = await call("/laptops?q=" + encodeURIComponent("' OR 1=1; DROP TABLE laptops; --"));
  assert.equal(r.status, 200);
  assert.equal(r.body.total, 0);
  assert.equal((await call('/health')).body.database, 'connected');
});

test('one laptop, compare, and 404s', async () => {
  assert.equal((await call('/laptops/1')).status, 200);
  assert.equal((await call('/laptops/999999')).status, 404);
  assert.equal((await call('/laptops/compare?ids=1,2')).body.items.length, 2);
  assert.equal((await call('/laptops/compare?ids=1')).status, 400);
  assert.equal((await call('/nothing-here')).status, 404);
});

test('quiz returns at most 3 in-budget matches', async () => {
  const r = await call('/quiz/recommend', { method: 'POST', body: { use: 'gaming', portability: 'desk', budget: '50to80k', priority: 'power', platform: 'any' } });
  assert.equal(r.status, 200);
  assert.ok(r.body.matches.length <= 3);
  assert.ok(r.body.matches.every((m) => m.laptop.pricePhp >= 50000 && m.laptop.pricePhp < 80000 && m.laptop.useCases.includes('gaming')));
  assert.equal((await call('/quiz/recommend', { method: 'POST', body: { use: 'x' } })).status, 400);
});

test('promo codes are checked against the database rules', async () => {
  assert.equal((await call('/promos/PASKO10?subtotal=60000')).body.promo.discountPhp, 6000);
  assert.equal((await call('/promos/PASKO10?subtotal=1000')).status, 400); // below minimum spend
  assert.equal((await call('/promos/SUMMER15?subtotal=60000')).status, 400); // switched off
  assert.equal((await call('/promos/FAKE?subtotal=60000')).status, 400);
});

test('auth: protected routes need a valid token, admin routes need the admin role', async () => {
  assert.equal((await call('/cart')).status, 401);
  assert.equal((await call('/cart', { token: 'not-a-real-token' })).status, 401);
  assert.equal((await call('/auth/login', { method: 'POST', body: { email: 'juan@zenith.ph', password: 'wrong-password' } })).status, 401);
  const customer = await login('juan@zenith.ph', 'Customer123');
  assert.equal((await call('/admin/stats', { token: customer })).status, 403);
  const admin = await login('admin@zenith.ph', 'Admin12345');
  assert.equal((await call('/admin/stats', { token: admin })).status, 200);
});

test('register rejects duplicates and weak passwords', async () => {
  assert.equal((await call('/auth/register', { method: 'POST', body: { fullName: 'X', email: 'juan@zenith.ph', password: 'whatever123' } })).status, 409);
  assert.equal((await call('/auth/register', { method: 'POST', body: { fullName: 'X', email: 'new@zenith.ph', password: 'short' } })).status, 400);
});

test('checkout runs as one transaction: stock goes down, cancel puts it back', async () => {
  const token = await login('carlo@zenith.ph', 'Customer123');
  const admin = await login('admin@zenith.ph', 'Admin12345');
  const laptopId = 7;
  const before = (await call('/laptops/' + laptopId)).body.stockQty;

  // Asking for more than the stock is refused
  assert.equal((await call('/cart', { method: 'POST', token, body: { laptopId, quantity: before + 1 } })).status, 400);

  await call('/cart', { method: 'POST', token, body: { laptopId, quantity: 1 } });
  const address = { first: 'Test', last: 'Buyer', mobile: '9171234567', street: '1 Test St', city: 'Quezon City', province: 'Metro Manila', region: 'Metro Manila' };
  const order = await call('/orders', { method: 'POST', token, body: { paymentMethod: 'E-Wallet', promoCode: 'ZENITH5', address } });
  assert.equal(order.status, 201);
  assert.equal(order.body.totalPhp, order.body.subtotalPhp - order.body.discountPhp + order.body.deliveryFeePhp);
  assert.equal((await call('/laptops/' + laptopId)).body.stockQty, before - 1);
  assert.equal((await call('/cart', { token })).body.items.length, 0);

  // Orders only move forward
  assert.equal((await call(`/admin/orders/${order.body.orderId}/status`, { method: 'PATCH', token: admin, body: { status: 'delivered' } })).status, 400);
  assert.equal((await call(`/admin/orders/${order.body.orderId}/status`, { method: 'PATCH', token: admin, body: { status: 'cancelled' } })).status, 200);
  assert.equal((await call('/laptops/' + laptopId)).body.stockQty, before);
  const mine = await call('/orders/' + order.body.orderId, { token });
  assert.deepEqual(mine.body.order.history.map((h) => h.status), ['pending', 'cancelled']);
});

test('an empty cart cannot be checked out', async () => {
  const token = await login('maria@zenith.ph', 'Customer123');
  const r = await call('/orders', { method: 'POST', token, body: { paymentMethod: 'E-Wallet', address: { first: 'M', last: 'S', mobile: '9171234567', street: 'x', city: 'x', province: 'x', region: 'Mindanao' } } });
  assert.equal(r.status, 400);
});

test('admin can add, edit and delete a laptop', async () => {
  const admin = await login('admin@zenith.ph', 'Admin12345');
  const created = await call('/admin/laptops', { method: 'POST', token: admin, body: {
    brand: 'Testbrand', model: 'Integration ' + Date.now(), category: 'everyday', pricePhp: 19999, cpu: 'Test CPU', ramGb: 8, storageGb: 256, os: 'Windows 11 Home', stockQty: 3, useCases: ['school'] } });
  assert.equal(created.status, 201);
  const id = created.body.laptop.id;
  const edited = await call('/admin/laptops/' + id, { method: 'PATCH', token: admin, body: { pricePhp: 18999 } });
  assert.equal(edited.body.laptop.pricePhp, 18999);
  assert.equal((await call('/admin/laptops/' + id, { method: 'PATCH', token: admin, body: { pricePhp: -5 } })).status, 400);
  assert.equal((await call('/admin/laptops/' + id, { method: 'DELETE', token: admin })).status, 200);
  assert.equal((await call('/laptops/' + id)).status, 404);
  // A laptop that has been ordered can only be hidden, not deleted
  assert.equal((await call('/admin/laptops/12', { method: 'DELETE', token: admin })).status, 409);
});

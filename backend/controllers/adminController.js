const { query, tx } = require('../db/pool');
const { LAPTOP_SELECT, toLaptop } = require('../db/mapper');
const { shapeOrders } = require('../db/orderShape');
const { HttpError, wrap } = require('../middleware/error');
const { toPosInt } = require('../middleware/validate');
const { ORDER_STATUSES, NEXT_STATUS, LOW_STOCK, CATEGORIES, USE_CASES } = require('../config');

// GET /api/admin/stats  - dashboard numbers, all worked out with SQL aggregates
exports.stats = wrap(async (req, res) => {
  const [o] = await query(
    `SELECT COUNT(*) AS orders,
            COALESCE(SUM(total_php) FILTER (WHERE status <> 'cancelled'), 0) AS revenue,
            COALESCE(ROUND(AVG(total_php) FILTER (WHERE status <> 'cancelled')), 0) AS avg_order,
            COUNT(*) FILTER (WHERE status = 'pending')   AS pending,
            COUNT(*) FILTER (WHERE status = 'paid')      AS paid,
            COUNT(*) FILTER (WHERE status = 'shipped')   AS shipped,
            COUNT(*) FILTER (WHERE status = 'delivered') AS delivered,
            COUNT(*) FILTER (WHERE status = 'cancelled') AS cancelled
     FROM orders`);
  const [c] = await query(`SELECT COUNT(*) AS customers FROM users WHERE role = 'customer'`);
  const [s] = await query(
    `SELECT COUNT(*) FILTER (WHERE stock_qty BETWEEN 1 AND $1) AS low_stock, COUNT(*) FILTER (WHERE stock_qty = 0) AS out_of_stock,
            COUNT(*) AS active_laptops
     FROM laptops WHERE is_active`, [LOW_STOCK]);
  const top = await query(
    `SELECT l.id, l.brand, l.model, SUM(oi.quantity) AS units, SUM(oi.quantity * oi.unit_price_php) AS revenue
     FROM order_items oi JOIN orders o ON o.id = oi.order_id JOIN laptops l ON l.id = oi.laptop_id
     WHERE o.status <> 'cancelled' GROUP BY l.id ORDER BY units DESC, revenue DESC LIMIT 5`);
  const byRegion = await query(
    `SELECT region, COUNT(*) AS orders, SUM(total_php) AS revenue FROM orders WHERE status <> 'cancelled'
     GROUP BY region ORDER BY revenue DESC`);
  res.json({
    orders: o.orders, revenuePhp: o.revenue, averageOrderPhp: o.avg_order, customers: c.customers,
    byStatus: { pending: o.pending, paid: o.paid, shipped: o.shipped, delivered: o.delivered, cancelled: o.cancelled },
    lowStock: s.low_stock, outOfStock: s.out_of_stock, activeLaptops: s.active_laptops,
    topSellers: top.map((t) => ({ id: t.id, name: `${t.brand} ${t.model}`, units: t.units, revenuePhp: t.revenue })),
    byRegion: byRegion.map((r) => ({ region: r.region, orders: r.orders, revenuePhp: r.revenue })),
  });
});

// GET /api/admin/orders?status=pending  - every customer's orders, newest first
exports.orders = wrap(async (req, res) => {
  const { status } = req.query;
  if (status !== undefined && !ORDER_STATUSES.includes(status)) throw new HttpError(400, `status must be one of: ${ORDER_STATUSES.join(', ')}`);
  const orders = await query(
    `SELECT o.*, u.full_name AS customer_name, u.email AS customer_email
     FROM orders o JOIN users u ON u.id = o.user_id
     ${status ? 'WHERE o.status = $1' : ''} ORDER BY o.id DESC LIMIT 200`, status ? [status] : []);
  res.json({ orders: await shapeOrders(orders) });
});

// PATCH /api/admin/orders/:id/status  { status, note? }
// Only forward steps are allowed. Cancelling puts the laptops back into stock, all in one transaction.
exports.setStatus = wrap(async (req, res) => {
  const id = toPosInt(req.params.id);
  if (!id) throw new HttpError(404, 'Order not found');
  const { status, note } = req.body || {};
  if (!ORDER_STATUSES.includes(status)) throw new HttpError(400, `status must be one of: ${ORDER_STATUSES.join(', ')}`);
  const NOTES = { paid: 'Payment confirmed.', shipped: 'Packed and handed to the courier.', delivered: 'Delivered to the customer.', cancelled: 'Order cancelled. Laptops returned to stock.' };

  await tx(async (db) => {
    const [row] = await db.query('SELECT status FROM orders WHERE id = $1 FOR UPDATE', [id]);
    if (!row) throw new HttpError(404, 'Order not found');
    if (!(NEXT_STATUS[row.status] || []).includes(status))
      throw new HttpError(400, `An order that is ${row.status} cannot be changed to ${status}`);
    if (status === 'cancelled') {
      await db.query(
        `UPDATE laptops l SET stock_qty = l.stock_qty + oi.quantity FROM order_items oi WHERE oi.order_id = $1 AND oi.laptop_id = l.id`, [id]);
    }
    await db.query('UPDATE orders SET status = $1 WHERE id = $2', [status, id]);
    await db.query('INSERT INTO order_status_history (order_id, status, note, changed_by) VALUES ($1, $2, $3, $4)',
      [id, status, (typeof note === 'string' && note.trim().slice(0, 200)) || NOTES[status], req.user.id]);
  });
  res.json({ id, status });
});

// ---------- Inventory (full CRUD) ----------

// GET /api/admin/laptops  - the whole catalog, including hidden laptops
exports.laptops = wrap(async (req, res) => {
  const rows = await query(`${LAPTOP_SELECT} ORDER BY l.brand, l.model`);
  const sold = await query('SELECT laptop_id, SUM(quantity) AS units FROM order_items GROUP BY laptop_id');
  res.json({ laptops: rows.map((r) => ({ ...toLaptop(r), isActive: r.is_active, unitsSold: sold.find((s) => s.laptop_id === r.id)?.units || 0 })) });
});

const slugify = (s) => String(s).toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 180);

// Checks a laptop body. full=true for POST (every required field), false for PATCH (only what was sent).
function cleanLaptop(b, full) {
  const out = {};
  const err = (m) => { throw new HttpError(400, m); };
  const has = (k) => b[k] !== undefined;
  const text = (k, col, max, required) => {
    if (!has(k)) { if (full && required) err(`${k} is required`); return; }
    if (b[k] === null || b[k] === '') { if (required) err(`${k} is required`); out[col] = null; return; }
    if (typeof b[k] !== 'string' || b[k].trim().length > max) err(`${k} must be text up to ${max} characters`);
    out[col] = b[k].trim();
  };
  const int = (k, col, min, max, required) => {
    if (!has(k)) { if (full && required) err(`${k} is required`); return; }
    if (b[k] === null && !required) { out[col] = null; return; }
    if (!Number.isInteger(b[k]) || b[k] < min || b[k] > max) err(`${k} must be a whole number from ${min} to ${max}`);
    out[col] = b[k];
  };
  const dec = (k, col, min, max) => {
    if (!has(k)) return;
    if (b[k] === null || b[k] === '') { out[col] = null; return; }
    if (typeof b[k] !== 'number' || b[k] < min || b[k] > max) err(`${k} must be a number from ${min} to ${max}`);
    out[col] = b[k];
  };
  text('brand', 'brand', 50, true); text('model', 'model', 150, true); text('cpu', 'cpu', 150, true); text('os', 'os', 100, true);
  text('gpu', 'gpu', 150); text('display', 'display', 150); text('summary', 'summary', 2000); text('imageUrl', 'image_url', 255);
  int('pricePhp', 'price_php', 1, 1000000, true); int('ramGb', 'ram_gb', 1, 512, true); int('storageGb', 'storage_gb', 1, 16000, true);
  int('stockQty', 'stock_qty', 0, 10000, full); int('releaseYear', 'release_year', 2000, 2100);
  dec('batteryHours', 'battery_hours', 0, 99); dec('weightKg', 'weight_kg', 0.3, 9.99);
  if (has('category') || full) { if (!CATEGORIES.includes(b.category)) err(`category must be one of: ${CATEGORIES.join(', ')}`); out.category = b.category; }
  if (has('isActive')) { if (typeof b.isActive !== 'boolean') err('isActive must be true or false'); out.is_active = b.isActive; }
  let useCases;
  if (has('useCases') || full) {
    if (!Array.isArray(b.useCases) || !b.useCases.length || !b.useCases.every((u) => USE_CASES.includes(u)))
      err(`useCases must be a non-empty list of: ${USE_CASES.join(', ')}`);
    useCases = [...new Set(b.useCases)];
  }
  return { cols: out, useCases };
}

async function oneAdminLaptop(run, id) {
  const [r] = await run(`${LAPTOP_SELECT} WHERE l.id = $1`, [id]);
  return { ...toLaptop(r), isActive: r.is_active };
}

// POST /api/admin/laptops  - add a new laptop to the catalog
exports.createLaptop = wrap(async (req, res) => {
  const { cols, useCases } = cleanLaptop(req.body || {}, true);
  cols.slug = slugify(`${cols.brand} ${cols.model}`);
  if (!cols.image_url) cols.image_url = `/images/laptops/${cols.slug}.png`;
  const laptop = await tx(async (db) => {
    const keys = Object.keys(cols);
    let row;
    try {
      [row] = await db.query(
        `INSERT INTO laptops (${keys.join(', ')}) VALUES (${keys.map((_, i) => '$' + (i + 1)).join(', ')}) RETURNING id`, keys.map((k) => cols[k]));
    } catch (e) {
      if (e.code === '23505') throw new HttpError(409, 'A laptop with this brand and model already exists');
      throw e;
    }
    for (const u of useCases) await db.query('INSERT INTO laptop_use_cases (laptop_id, use_case) VALUES ($1, $2)', [row.id, u]);
    return oneAdminLaptop(db.query, row.id);
  });
  res.status(201).json({ laptop });
});

// PATCH /api/admin/laptops/:id  - change any field(s)
exports.updateLaptop = wrap(async (req, res) => {
  const id = toPosInt(req.params.id);
  if (!id) throw new HttpError(404, 'Laptop not found');
  const { cols, useCases } = cleanLaptop(req.body || {}, false);
  if (!Object.keys(cols).length && !useCases) throw new HttpError(400, 'Send at least one field to change');
  const laptop = await tx(async (db) => {
    const [exists] = await db.query('SELECT id FROM laptops WHERE id = $1', [id]);
    if (!exists) throw new HttpError(404, 'Laptop not found');
    const keys = Object.keys(cols);
    if (keys.length) {
      await db.query(`UPDATE laptops SET ${keys.map((k, i) => `${k} = $${i + 1}`).join(', ')} WHERE id = $${keys.length + 1}`,
        [...keys.map((k) => cols[k]), id]);
    }
    if (useCases) {
      await db.query('DELETE FROM laptop_use_cases WHERE laptop_id = $1', [id]);
      for (const u of useCases) await db.query('INSERT INTO laptop_use_cases (laptop_id, use_case) VALUES ($1, $2)', [id, u]);
    }
    return oneAdminLaptop(db.query, id);
  });
  res.json({ laptop });
});

// DELETE /api/admin/laptops/:id  - only for laptops that were never ordered (sold laptops are hidden instead, to keep order history)
exports.deleteLaptop = wrap(async (req, res) => {
  const id = toPosInt(req.params.id);
  if (!id) throw new HttpError(404, 'Laptop not found');
  try {
    const gone = await query('DELETE FROM laptops WHERE id = $1 RETURNING id', [id]);
    if (!gone.length) throw new HttpError(404, 'Laptop not found');
  } catch (e) {
    if (e.code === '23503') throw new HttpError(409, 'This laptop appears in past orders, so it cannot be deleted. Hide it instead.'); // foreign_key_violation
    throw e;
  }
  res.json({ ok: true });
});

// ---------- Promo codes ----------
const promoApi = (p) => ({
  code: p.code, description: p.description, discountPercent: p.discount_percent, minSpendPhp: p.min_spend_php,
  expiresAt: p.expires_at, isActive: p.is_active, timesUsed: p.times_used || 0,
});

// GET /api/admin/promos
exports.promos = wrap(async (req, res) => {
  const rows = await query(
    `SELECT p.*, COUNT(o.id) AS times_used FROM promo_codes p LEFT JOIN orders o ON o.promo_code = p.code
     GROUP BY p.code ORDER BY p.created_at DESC`);
  res.json({ promos: rows.map(promoApi) });
});

// POST /api/admin/promos  { code, description, discountPercent, minSpendPhp?, expiresAt? }
exports.createPromo = wrap(async (req, res) => {
  const b = req.body || {};
  const code = typeof b.code === 'string' ? b.code.trim().toUpperCase() : '';
  if (!/^[A-Z0-9]{3,30}$/.test(code)) throw new HttpError(400, 'code must be 3 to 30 letters or numbers');
  if (typeof b.description !== 'string' || !b.description.trim() || b.description.length > 150) throw new HttpError(400, 'description is required (max 150 characters)');
  if (!Number.isInteger(b.discountPercent) || b.discountPercent < 1 || b.discountPercent > 90) throw new HttpError(400, 'discountPercent must be 1 to 90');
  const min = b.minSpendPhp === undefined ? 0 : b.minSpendPhp;
  if (!Number.isInteger(min) || min < 0) throw new HttpError(400, 'minSpendPhp must be a whole number, 0 or more');
  const exp = b.expiresAt ? new Date(b.expiresAt) : null;
  if (exp && isNaN(exp)) throw new HttpError(400, 'expiresAt must be a date');
  try {
    const [p] = await query(
      'INSERT INTO promo_codes (code, description, discount_percent, min_spend_php, expires_at) VALUES ($1,$2,$3,$4,$5) RETURNING *',
      [code, b.description.trim(), b.discountPercent, min, exp]);
    res.status(201).json({ promo: promoApi(p) });
  } catch (e) {
    if (e.code === '23505') throw new HttpError(409, 'That code already exists');
    throw e;
  }
});

// PATCH /api/admin/promos/:code  { isActive }
exports.updatePromo = wrap(async (req, res) => {
  const { isActive } = req.body || {};
  if (typeof isActive !== 'boolean') throw new HttpError(400, 'isActive must be true or false');
  const [p] = await query('UPDATE promo_codes SET is_active = $1 WHERE code = $2 RETURNING *', [isActive, String(req.params.code).toUpperCase()]);
  if (!p) throw new HttpError(404, 'Promo code not found');
  res.json({ promo: promoApi(p) });
});

const pool = require('../db/pool');
const { HttpError, wrap } = require('../middleware/error');
const { toPosInt } = require('../middleware/validate');
const { shapeOrders } = require('../db/orderShape');
const { ORDER_STATUSES, NEXT_STATUS, LOW_STOCK } = require('../config');

// GET /api/admin/stats  - numbers for the dashboard
exports.stats = wrap(async (req, res) => {
  const [[o]] = await pool.query(
    `SELECT COUNT(*) AS orders,
       COALESCE(SUM(CASE WHEN status <> 'cancelled' THEN total_php END), 0) AS revenue,
       COALESCE(SUM(status = 'pending'), 0) AS pending, COALESCE(SUM(status = 'paid'), 0) AS paid,
       COALESCE(SUM(status = 'shipped'), 0) AS shipped, COALESCE(SUM(status = 'delivered'), 0) AS delivered,
       COALESCE(SUM(status = 'cancelled'), 0) AS cancelled
     FROM orders`
  );
  const [[c]] = await pool.query("SELECT COUNT(*) AS customers FROM users WHERE role = 'customer'");
  const [[s]] = await pool.query(
    `SELECT COALESCE(SUM(stock_qty BETWEEN 1 AND ?), 0) AS lowStock, COALESCE(SUM(stock_qty = 0), 0) AS outOfStock
     FROM laptops WHERE is_active = 1`, [LOW_STOCK]
  );
  res.json({
    orders: Number(o.orders), revenuePhp: Number(o.revenue), customers: Number(c.customers),
    byStatus: { pending: Number(o.pending), paid: Number(o.paid), shipped: Number(o.shipped), delivered: Number(o.delivered), cancelled: Number(o.cancelled) },
    lowStock: Number(s.lowStock), outOfStock: Number(s.outOfStock),
  });
});

// GET /api/admin/orders?status=pending  - every customer's orders, newest first
exports.orders = wrap(async (req, res) => {
  const { status } = req.query;
  if (status !== undefined && !ORDER_STATUSES.includes(status)) throw new HttpError(400, `status must be one of: ${ORDER_STATUSES.join(', ')}`);
  const [orders] = await pool.query(
    `SELECT o.*, u.full_name AS customer_name, u.email AS customer_email
     FROM orders o JOIN users u ON u.id = o.user_id
     ${status ? 'WHERE o.status = ?' : ''} ORDER BY o.id DESC LIMIT 200`,
    status ? [status] : []
  );
  const shaped = await shapeOrders(orders);
  res.json({ orders: shaped.map((o, i) => ({ ...o, customer: { name: orders[i].customer_name, email: orders[i].customer_email } })) });
});

// PATCH /api/admin/orders/:id/status  body: { "status": "paid" }
// Only forward steps are allowed. Cancelling puts the laptops back into stock (all in one transaction).
exports.setStatus = wrap(async (req, res) => {
  const id = toPosInt(req.params.id);
  if (!id) throw new HttpError(404, 'Order not found');
  const status = (req.body || {}).status;
  if (!ORDER_STATUSES.includes(status)) throw new HttpError(400, `status must be one of: ${ORDER_STATUSES.join(', ')}`);

  const conn = await pool.getConnection();
  try {
    await conn.beginTransaction();
    const [rows] = await conn.query('SELECT id, status FROM orders WHERE id = ? FOR UPDATE', [id]);
    if (!rows.length) throw new HttpError(404, 'Order not found');
    const current = rows[0].status;
    if (!(NEXT_STATUS[current] || []).includes(status))
      throw new HttpError(400, `An order that is ${current} cannot be changed to ${status}`);
    if (status === 'cancelled') {
      const [items] = await conn.query('SELECT laptop_id, quantity FROM order_items WHERE order_id = ?', [id]);
      for (const it of items) await conn.query('UPDATE laptops SET stock_qty = stock_qty + ? WHERE id = ?', [it.quantity, it.laptop_id]);
    }
    await conn.query('UPDATE orders SET status = ? WHERE id = ?', [status, id]);
    await conn.commit();
    res.json({ id, status });
  } catch (err) {
    await conn.rollback();
    throw err;
  } finally {
    conn.release();
  }
});

const laptopRow = (r) => ({
  id: r.id, slug: r.slug, brand: r.brand, model: r.model, category: r.category,
  pricePhp: r.price_php, stockQty: r.stock_qty, isActive: !!r.is_active,
});

// GET /api/admin/laptops  - the whole catalog, including hidden laptops
exports.laptops = wrap(async (req, res) => {
  const [rows] = await pool.query('SELECT id, slug, brand, model, category, price_php, stock_qty, is_active FROM laptops ORDER BY brand, model');
  res.json({ laptops: rows.map(laptopRow) });
});

// PATCH /api/admin/laptops/:id  body: any of { stockQty, pricePhp, isActive }
exports.updateLaptop = wrap(async (req, res) => {
  const id = toPosInt(req.params.id);
  if (!id) throw new HttpError(404, 'Laptop not found');
  const b = req.body || {};
  const sets = [], vals = [];
  if (b.stockQty !== undefined) {
    if (!Number.isInteger(b.stockQty) || b.stockQty < 0 || b.stockQty > 10000) throw new HttpError(400, 'stockQty must be a whole number from 0 to 10000');
    sets.push('stock_qty = ?'); vals.push(b.stockQty);
  }
  if (b.pricePhp !== undefined) {
    if (!Number.isInteger(b.pricePhp) || b.pricePhp < 1 || b.pricePhp > 1000000) throw new HttpError(400, 'pricePhp must be a whole number from 1 to 1,000,000');
    sets.push('price_php = ?'); vals.push(b.pricePhp);
  }
  if (b.isActive !== undefined) {
    if (typeof b.isActive !== 'boolean') throw new HttpError(400, 'isActive must be true or false');
    sets.push('is_active = ?'); vals.push(b.isActive ? 1 : 0);
  }
  if (!sets.length) throw new HttpError(400, 'Send at least one of: stockQty, pricePhp, isActive');
  const [exists] = await pool.query('SELECT id FROM laptops WHERE id = ?', [id]);
  if (!exists.length) throw new HttpError(404, 'Laptop not found');
  await pool.query(`UPDATE laptops SET ${sets.join(', ')} WHERE id = ?`, [...vals, id]);
  const [rows] = await pool.query('SELECT id, slug, brand, model, category, price_php, stock_qty, is_active FROM laptops WHERE id = ?', [id]);
  res.json({ laptop: laptopRow(rows[0]) });
});

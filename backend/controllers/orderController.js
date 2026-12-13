const pool = require('../db/pool');
const { hydrate } = require('../db/mapper');
const { HttpError, wrap } = require('../middleware/error');
const { cleanAddress } = require('../middleware/validate');
const { REGIONS, PROMOS, PAYMENTS } = require('../config');

// POST /api/orders  body: { paymentMethod, promoCode?, address: {...} }
// The server works out subtotal, discount, delivery fee and total itself, then saves everything in one transaction.
exports.checkout = wrap(async (req, res) => {
  const body = req.body || {};
  if (!PAYMENTS.includes(body.paymentMethod)) throw new HttpError(400, `paymentMethod must be one of: ${PAYMENTS.join(', ')}`);
  const a = cleanAddress(body.address);
  const region = REGIONS.find((r) => r.name === a.region);
  const promoCode = typeof body.promoCode === 'string' ? body.promoCode.trim().toUpperCase() : '';
  if (promoCode && !Object.prototype.hasOwnProperty.call(PROMOS, promoCode)) throw new HttpError(400, 'That promo code is not valid');

  const conn = await pool.getConnection();
  try {
    await conn.beginTransaction();

    // Lock the cart rows and the laptop rows so stock can't change underneath us.
    const [items] = await conn.query(
      `SELECT ci.laptop_id, ci.quantity, l.price_php, l.stock_qty, l.is_active, l.brand, l.model
       FROM cart_items ci JOIN laptops l ON l.id = ci.laptop_id
       WHERE ci.user_id = ? ORDER BY ci.id FOR UPDATE`,
      [req.user.id]
    );
    if (!items.length) throw new HttpError(400, 'Your cart is empty');

    let subtotal = 0;
    for (const it of items) {
      if (!it.is_active) throw new HttpError(400, `${it.brand} ${it.model} is no longer available`);
      if (it.quantity > it.stock_qty)
        throw new HttpError(400, `Not enough stock for ${it.brand} ${it.model} (only ${it.stock_qty} left)`);
      subtotal += it.price_php * it.quantity;
    }
    const discount = promoCode ? Math.round(subtotal * PROMOS[promoCode]) : 0;
    const fee = region.fee;
    const total = subtotal - discount + fee;

    const [order] = await conn.query(
      `INSERT INTO orders (user_id, total_php, subtotal_php, discount_php, delivery_fee_php, promo_code, payment_method,
         region, branch, ship_name, ship_phone, ship_backup_phone, ship_address)
       VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?)`,
      [req.user.id, total, subtotal, discount, fee, promoCode || null, body.paymentMethod, region.name, region.branch,
        [a.first, a.middle, a.last].filter(Boolean).join(' '), '+63' + a.mobile, a.backup ? '+63' + a.backup : null,
        [a.street, a.subdivision, a.city, a.province, a.zip, a.country].filter(Boolean).join(', ')]
    );
    for (const it of items) {
      await conn.query(
        'INSERT INTO order_items (order_id, laptop_id, quantity, unit_price_php) VALUES (?, ?, ?, ?)',
        [order.insertId, it.laptop_id, it.quantity, it.price_php]
      );
      const [upd] = await conn.query(
        'UPDATE laptops SET stock_qty = stock_qty - ? WHERE id = ? AND stock_qty >= ?',
        [it.quantity, it.laptop_id, it.quantity]
      );
      if (!upd.affectedRows) throw new HttpError(400, `Not enough stock for ${it.brand} ${it.model}`);
    }
    await conn.query('DELETE FROM cart_items WHERE user_id = ?', [req.user.id]);

    await conn.commit();
    res.status(201).json({
      orderId: order.insertId, subtotalPhp: subtotal, discountPhp: discount, deliveryFeePhp: fee,
      totalPhp: total, status: 'pending', branch: region.branch,
    });
  } catch (err) {
    await conn.rollback();
    throw err;
  } finally {
    conn.release();
  }
});

exports.list = wrap(async (req, res) => {
  const [orders] = await pool.query('SELECT * FROM orders WHERE user_id = ? ORDER BY id DESC', [req.user.id]);
  if (!orders.length) return res.json({ orders: [] });

  const [rows] = await pool.query(
    `SELECT l.*, oi.id AS item_id, oi.order_id, oi.quantity AS item_quantity, oi.unit_price_php
     FROM order_items oi JOIN laptops l ON l.id = oi.laptop_id
     WHERE oi.order_id IN (?) ORDER BY oi.id`,
    [orders.map((o) => o.id)]
  );
  const laptops = await hydrate(rows);
  const byOrder = new Map();
  rows.forEach((r, i) => {
    if (!byOrder.has(r.order_id)) byOrder.set(r.order_id, []);
    byOrder.get(r.order_id).push({
      id: r.item_id,
      quantity: r.item_quantity,
      unitPricePhp: r.unit_price_php,
      laptop: laptops[i],
    });
  });

  res.json({
    orders: orders.map((o) => ({
      id: o.id,
      totalPhp: o.total_php,
      subtotalPhp: o.subtotal_php || o.total_php,
      discountPhp: o.discount_php,
      deliveryFeePhp: o.delivery_fee_php,
      promoCode: o.promo_code,
      paymentMethod: o.payment_method,
      region: o.region,
      branch: o.branch,
      shipping: { name: o.ship_name, phone: o.ship_phone, backupPhone: o.ship_backup_phone, address: o.ship_address },
      status: o.status,
      createdAt: new Date(o.created_at).toISOString(),
      items: byOrder.get(o.id) || [],
    })),
  });
});

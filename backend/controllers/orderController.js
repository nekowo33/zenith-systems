const { query, tx } = require('../db/pool');
const { shapeOrders } = require('../db/orderShape');
const { checkPromo } = require('./promoController');
const { HttpError, wrap } = require('../middleware/error');
const { cleanAddress, toPosInt } = require('../middleware/validate');
const { REGIONS, PAYMENTS } = require('../config');

// POST /api/orders  { paymentMethod, promoCode?, address: {...} }
// Checks out the customer's saved cart in ONE database transaction:
//   lock cart + laptop rows -> check stock -> work out totals -> insert order + items + first history row
//   -> reduce stock -> empty the cart -> COMMIT.  Any failure = ROLLBACK, so nothing is half-saved.
exports.checkout = wrap(async (req, res) => {
  const body = req.body || {};
  if (!PAYMENTS.includes(body.paymentMethod)) throw new HttpError(400, `paymentMethod must be one of: ${PAYMENTS.join(', ')}`);
  const a = cleanAddress(body.address);
  const region = REGIONS.find((r) => r.name === a.region);

  const result = await tx(async (db) => {
    // FOR UPDATE locks these laptop rows until COMMIT, so two people can't buy the last unit at the same time.
    const items = await db.query(
      `SELECT ci.laptop_id, ci.quantity, l.price_php, l.stock_qty, l.is_active, l.brand, l.model
       FROM cart_items ci JOIN laptops l ON l.id = ci.laptop_id
       WHERE ci.user_id = $1 ORDER BY ci.laptop_id FOR UPDATE OF l`,
      [req.user.id]
    );
    if (!items.length) throw new HttpError(400, 'Your cart is empty');

    let subtotal = 0;
    for (const it of items) {
      if (!it.is_active) throw new HttpError(400, `${it.brand} ${it.model} is no longer available`);
      if (it.quantity > it.stock_qty) throw new HttpError(400, `Not enough stock for ${it.brand} ${it.model} (only ${it.stock_qty} left)`);
      subtotal += it.price_php * it.quantity;
    }
    const promo = await checkPromo(body.promoCode, subtotal, db.query);
    const discount = promo ? promo.discountPhp : 0;
    const fee = region.fee;
    const total = subtotal - discount + fee;

    const [order] = await db.query(
      `INSERT INTO orders (user_id, subtotal_php, discount_php, delivery_fee_php, total_php, promo_code, payment_method,
         region, branch, ship_name, ship_phone, ship_backup_phone, ship_address)
       VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13) RETURNING id`,
      [req.user.id, subtotal, discount, fee, total, promo ? promo.code : null, body.paymentMethod, region.name, region.branch,
        [a.first, a.middle, a.last].filter(Boolean).join(' '), '+63' + a.mobile, a.backup ? '+63' + a.backup : null,
        [a.street, a.subdivision, a.city, a.province, a.zip, a.country].filter(Boolean).join(', ')]
    );
    for (const it of items) {
      await db.query('INSERT INTO order_items (order_id, laptop_id, quantity, unit_price_php) VALUES ($1, $2, $3, $4)',
        [order.id, it.laptop_id, it.quantity, it.price_php]);
      await db.query('UPDATE laptops SET stock_qty = stock_qty - $1 WHERE id = $2', [it.quantity, it.laptop_id]);
    }
    await db.query(`INSERT INTO order_status_history (order_id, status, note, changed_by) VALUES ($1, 'pending', $2, $3)`,
      [order.id, `Order placed. Waiting for ${body.paymentMethod} payment confirmation.`, req.user.id]);
    await db.query('DELETE FROM cart_items WHERE user_id = $1', [req.user.id]);

    return { orderId: order.id, subtotalPhp: subtotal, discountPhp: discount, deliveryFeePhp: fee, totalPhp: total,
      promoCode: promo ? promo.code : null, status: 'pending', branch: region.branch };
  });
  res.status(201).json(result);
});

// GET /api/orders  - the customer's own orders, newest first
exports.list = wrap(async (req, res) => {
  const orders = await query('SELECT * FROM orders WHERE user_id = $1 ORDER BY id DESC', [req.user.id]);
  res.json({ orders: await shapeOrders(orders) });
});

// GET /api/orders/:id  - one of the customer's orders, with its tracking history
exports.getOne = wrap(async (req, res) => {
  const id = toPosInt(req.params.id);
  if (!id) throw new HttpError(404, 'Order not found');
  const orders = await query('SELECT * FROM orders WHERE id = $1 AND user_id = $2', [id, req.user.id]);
  if (!orders.length) throw new HttpError(404, 'Order not found');
  res.json({ order: (await shapeOrders(orders))[0] });
});

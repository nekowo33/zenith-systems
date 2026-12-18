const { query, tx } = require('../db/pool');
const { LAPTOP_SELECT, toLaptop } = require('../db/mapper');
const { HttpError, wrap } = require('../middleware/error');
const { toPosInt } = require('../middleware/validate');

// The cart lives in the cart_items table, so it follows the customer to any device.
async function buildCart(userId) {
  const rows = await query(
    `SELECT x.*, ci.id AS item_id, ci.quantity AS item_quantity
     FROM cart_items ci JOIN (${LAPTOP_SELECT}) x ON x.id = ci.laptop_id
     WHERE ci.user_id = $1 ORDER BY ci.id`,
    [userId]
  );
  const items = rows.map((r) => ({ id: r.item_id, quantity: r.item_quantity, laptop: toLaptop(r) }));
  const totalPhp = items.reduce((sum, it) => sum + it.laptop.pricePhp * it.quantity, 0);
  return { items, totalPhp, count: items.reduce((n, it) => n + it.quantity, 0) };
}

// GET /api/cart
exports.get = wrap(async (req, res) => res.json(await buildCart(req.user.id)));

// POST /api/cart  { laptopId, quantity }  - adds to the quantity if the laptop is already in the cart
exports.add = wrap(async (req, res) => {
  const { laptopId, quantity } = req.body || {};
  const lid = toPosInt(laptopId), qty = toPosInt(quantity);
  if (!lid) throw new HttpError(400, 'laptopId must be a positive integer');
  if (!qty) throw new HttpError(400, 'quantity must be a positive integer');

  const [lap] = await query('SELECT stock_qty FROM laptops WHERE id = $1 AND is_active', [lid]);
  if (!lap) throw new HttpError(404, 'Laptop not found');
  if (lap.stock_qty <= 0) throw new HttpError(400, 'This laptop is out of stock');
  const [existing] = await query('SELECT quantity FROM cart_items WHERE user_id = $1 AND laptop_id = $2', [req.user.id, lid]);
  const newQty = (existing ? existing.quantity : 0) + qty;
  if (newQty > lap.stock_qty) throw new HttpError(400, `Only ${lap.stock_qty} in stock`);

  // Upsert: insert the row, or update the quantity if this user already has this laptop in the cart.
  await query(
    `INSERT INTO cart_items (user_id, laptop_id, quantity) VALUES ($1, $2, $3)
     ON CONFLICT (user_id, laptop_id) DO UPDATE SET quantity = EXCLUDED.quantity`,
    [req.user.id, lid, newQty]
  );
  res.json(await buildCart(req.user.id));
});

// POST /api/cart/merge  { items: [{ laptopId, quantity }] }
// Called right after login: the guest cart from the browser is merged into the saved cart (capped at stock).
exports.merge = wrap(async (req, res) => {
  const list = Array.isArray((req.body || {}).items) ? req.body.items.slice(0, 50) : null;
  if (!list) throw new HttpError(400, 'items must be an array');
  await tx(async (db) => {
    for (const it of list) {
      const lid = toPosInt(it && it.laptopId), qty = toPosInt(it && it.quantity);
      if (!lid || !qty) continue;
      await db.query(
        `INSERT INTO cart_items (user_id, laptop_id, quantity)
         SELECT $1, l.id, LEAST($3, l.stock_qty) FROM laptops l WHERE l.id = $2 AND l.is_active AND l.stock_qty > 0
         ON CONFLICT (user_id, laptop_id) DO UPDATE
           SET quantity = LEAST(cart_items.quantity + EXCLUDED.quantity, (SELECT stock_qty FROM laptops WHERE id = $2))`,
        [req.user.id, lid, qty]
      );
    }
  });
  res.json(await buildCart(req.user.id));
});

// PATCH /api/cart/:itemId  { quantity }
exports.update = wrap(async (req, res) => {
  const itemId = toPosInt(req.params.itemId);
  const qty = toPosInt((req.body || {}).quantity);
  if (!itemId) throw new HttpError(404, 'Cart item not found');
  if (!qty) throw new HttpError(400, 'quantity must be a positive integer');
  const [row] = await query(
    `SELECT l.stock_qty FROM cart_items ci JOIN laptops l ON l.id = ci.laptop_id WHERE ci.id = $1 AND ci.user_id = $2`,
    [itemId, req.user.id]
  );
  if (!row) throw new HttpError(404, 'Cart item not found');
  if (qty > row.stock_qty) throw new HttpError(400, `Only ${row.stock_qty} in stock`);
  await query('UPDATE cart_items SET quantity = $1 WHERE id = $2 AND user_id = $3', [qty, itemId, req.user.id]);
  res.json(await buildCart(req.user.id));
});

// DELETE /api/cart/:itemId
exports.remove = wrap(async (req, res) => {
  const itemId = toPosInt(req.params.itemId);
  if (!itemId) throw new HttpError(404, 'Cart item not found');
  const gone = await query('DELETE FROM cart_items WHERE id = $1 AND user_id = $2 RETURNING id', [itemId, req.user.id]);
  if (!gone.length) throw new HttpError(404, 'Cart item not found');
  res.json(await buildCart(req.user.id));
});

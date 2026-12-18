const pool = require('./pool');
const { hydrate } = require('./mapper');

// Turns order rows into API objects with their items and laptops attached (2 queries total).
async function shapeOrders(orders) {
  if (!orders.length) return [];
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
    byOrder.get(r.order_id).push({ id: r.item_id, quantity: r.item_quantity, unitPricePhp: r.unit_price_php, laptop: laptops[i] });
  });
  return orders.map((o) => ({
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
  }));
}

module.exports = { shapeOrders };

const { query } = require('./pool');

// Turns order rows into API objects with their items and status history attached (2 extra queries, not 1 per order).
async function shapeOrders(orders) {
  if (!orders.length) return [];
  const ids = orders.map((o) => o.id);
  const items = await query(
    `SELECT oi.id, oi.order_id, oi.quantity, oi.unit_price_php, l.id AS laptop_id, l.slug, l.brand, l.model, l.image_url
     FROM order_items oi JOIN laptops l ON l.id = oi.laptop_id
     WHERE oi.order_id = ANY($1::int[]) ORDER BY oi.id`, [ids]);
  const history = await query(
    `SELECT order_id, status, note, changed_at FROM order_status_history
     WHERE order_id = ANY($1::int[]) ORDER BY changed_at, id`, [ids]);

  const group = (rows, map) => rows.reduce((m, r) => m.set(r.order_id, [...(m.get(r.order_id) || []), map(r)]), new Map());
  const itemsBy = group(items, (r) => ({
    id: r.id, quantity: r.quantity, unitPricePhp: r.unit_price_php,
    laptop: { id: r.laptop_id, slug: r.slug, brand: r.brand, model: r.model, imageUrl: r.image_url },
  }));
  const historyBy = group(history, (r) => ({ status: r.status, note: r.note, at: r.changed_at }));

  return orders.map((o) => ({
    id: o.id,
    subtotalPhp: o.subtotal_php,
    discountPhp: o.discount_php,
    deliveryFeePhp: o.delivery_fee_php,
    totalPhp: o.total_php,
    promoCode: o.promo_code,
    paymentMethod: o.payment_method,
    region: o.region,
    branch: o.branch,
    shipping: { name: o.ship_name, phone: o.ship_phone, backupPhone: o.ship_backup_phone, address: o.ship_address },
    status: o.status,
    createdAt: o.created_at,
    updatedAt: o.updated_at,
    items: itemsBy.get(o.id) || [],
    history: historyBy.get(o.id) || [],
    ...(o.customer_name ? { customer: { name: o.customer_name, email: o.customer_email } } : {}),
  }));
}

module.exports = { shapeOrders };

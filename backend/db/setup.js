// npm run setup  ->  builds the whole database on Supabase from scratch:
//   1. runs db/schema.sql (tables, constraints, indexes, trigger, view, Row Level Security)
//   2. loads the 20 laptops from db/laptops.json
//   3. adds promo codes, demo accounts, addresses, sample orders (with tracking history) and reviews
// Safe to run again at any time: it resets the store to this clean demo state.
const fs = require('fs');
const path = require('path');
const bcrypt = require('bcrypt');
const { pool, tx } = require('./pool');
const { REGIONS } = require('../config');

const DAY = 24 * 60 * 60 * 1000;
const ago = (days, hours = 0) => new Date(Date.now() - days * DAY - hours * 3600 * 1000);

const PROMOS = [
  ['ZENITH5', '5% off any order', 5, 0, null, true],
  ['STUDENT8', 'Back-to-school: 8% off orders of ₱25,000 or more', 8, 25000, '2027-06-30T23:59:59+08:00', true],
  ['PASKO10', 'Christmas sale: 10% off orders of ₱50,000 or more', 10, 50000, '2027-01-06T23:59:59+08:00', true],
  ['SUMMER15', 'Summer sale (ended)', 15, 30000, '2026-05-31T23:59:59+08:00', false],
];

const USERS = [
  { key: 'admin', name: 'Zenith Admin', email: 'admin@zenith.ph', pw: 'Admin12345', role: 'admin', joined: 60 },
  { key: 'juan', name: 'Juan Dela Cruz', email: 'juan@zenith.ph', pw: 'Customer123', role: 'customer', joined: 45 },
  { key: 'maria', name: 'Maria Santos', email: 'maria@zenith.ph', pw: 'Customer123', role: 'customer', joined: 30 },
  { key: 'carlo', name: 'Carlo Reyes', email: 'carlo@zenith.ph', pw: 'Customer123', role: 'customer', joined: 14 },
];

const ADDRESSES = {
  juan: { label: 'Home', first: 'Juan', middle: 'P', last: 'Dela Cruz', mobile: '9171234567', street: '12 Rizal St', subdivision: 'Brgy. Dalakit', zip: '6400', city: 'Catarman', province: 'Northern Samar', region: 'Visayas' },
  maria: { label: 'Condo', first: 'Maria', middle: 'L', last: 'Santos', mobile: '9189876543', street: 'Unit 8B, Abreeza Residences, J.P. Laurel Ave', subdivision: 'Bajada', zip: '8000', city: 'Davao City', province: 'Davao del Sur', region: 'Mindanao' },
  carlo: { label: 'Dorm', first: 'Carlo', middle: '', last: 'Reyes', mobile: '9054441122', street: '45 Katipunan Ave', subdivision: 'Loyola Heights', zip: '1108', city: 'Quezon City', province: 'Metro Manila', region: 'Metro Manila' },
};

// status path: which statuses the order went through, and how many hours after it was placed
const ORDERS = [
  { user: 'maria', days: 20, pay: 'Debit/Credit Card', items: [['lenovo-ideapad-slim-3-ryzen-5-7530u', 2]], promo: 'STUDENT8',
    path: [['pending', 0], ['paid', 1], ['shipped', 30], ['delivered', 110]] },
  { user: 'juan', days: 12, pay: 'E-Wallet', items: [['asus-tuf-gaming-a15-fa506nf', 1]], promo: 'ZENITH5',
    path: [['pending', 0], ['paid', 2], ['shipped', 26], ['delivered', 100]] },
  { user: 'carlo', days: 5, pay: 'E-Wallet', items: [['hp-envy-x360-14', 1]], promo: null,
    path: [['pending', 0], ['cancelled', 20, 'Cancelled at the customer\'s request. Laptop returned to stock.']] },
  { user: 'juan', days: 3, pay: 'Debit/Credit Card', items: [['apple-macbook-air-13-m5', 1], ['lenovo-100e-chromebook-gen4', 1]], promo: 'PASKO10',
    path: [['pending', 0], ['paid', 3], ['shipped', 40]] },
  { user: 'maria', days: 1, pay: 'E-Wallet', items: [['lenovo-thinkpad-e14-gen6-amd', 1]], promo: null,
    path: [['pending', 0], ['paid', 4]] },
  { user: 'carlo', days: 0, hours: 2, pay: 'E-Wallet', items: [['acer-nitro-v-15-anv15-52-585u', 1]], promo: 'ZENITH5',
    path: [['pending', 0]] },
];

const NOTES = { pending: 'Order placed. Waiting for payment confirmation.', paid: 'Payment confirmed.', shipped: 'Packed and handed to the courier.', delivered: 'Delivered to the customer.' };

const REVIEWS = [
  ['juan', 'asus-tuf-gaming-a15-fa506nf', 5, 'Best value gaming laptop', 'Runs Valorant at high settings with no stutter. Gets warm, but the fans keep it under control. Delivery to Catarman took 5 days.', 6],
  ['maria', 'lenovo-ideapad-slim-3-ryzen-5-7530u', 4, 'Solid for school', 'Bought two for my siblings. Fast enough for online classes and Office. Battery is about 7 hours of real use.', 15],
  ['carlo', 'apple-macbook-neo-256', 4, 'Light and colorful', 'Tried it in the store first. Very light and the screen is sharp. 8GB is enough for my college work.', 9],
  ['maria', 'apple-macbook-air-13-m5', 5, 'Worth every peso', 'Silent, cool and the battery lasts the whole day. Perfect for design work.', 11],
  ['juan', 'lenovo-100e-chromebook-gen4', 3, 'Good for the price', 'Fine for Google Docs and browsing. Not for heavy apps, but my little brother loves it.', 1],
  ['carlo', 'acer-nitro-v-15-anv15-52-585u', 5, 'RTX on a budget', 'Great performance for the price. The 144Hz screen is smooth.', 2],
  ['maria', 'lenovo-thinkpad-e14-gen6-amd', 5, 'Reliable work machine', 'Excellent keyboard and very sturdy. IT department approved.', 0],
  ['juan', 'asus-vivobook-14-ryzen-5-7520u', 4, 'Everyday workhorse', 'Light enough for my commute. Good speakers for the price.', 20],
];

async function main() {
  console.log('\nSetting up the Zenith database on Supabase...');
  const schema = fs.readFileSync(path.join(__dirname, 'schema.sql'), 'utf8');
  await pool.query(schema);
  console.log('  ✓ Tables, constraints, indexes, trigger, view and Row Level Security created');

  const laptops = JSON.parse(fs.readFileSync(path.join(__dirname, 'laptops.json'), 'utf8'));
  const hashes = {};
  for (const u of USERS) hashes[u.key] = await bcrypt.hash(u.pw, 10);

  await tx(async (db) => {
    // Laptops + use cases
    const ids = {};
    for (const l of laptops) {
      const [row] = await db.query(
        `INSERT INTO laptops (slug, brand, model, category, price_php, cpu, gpu, ram_gb, storage_gb, display, battery_hours,
           weight_kg, os, image_url, summary, stock_qty, release_year, is_active)
         VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15,$16,$17,true) RETURNING id`,
        [l.slug, l.brand, l.model, l.category, l.price_php, l.cpu, l.gpu || null, l.ram_gb, l.storage_gb, l.display || null,
          l.battery_hours ?? null, l.weight_kg ?? null, l.os, l.image_url || `/images/laptops/${l.slug}.png`, l.summary || null,
          l.stock_qty ?? 10, l.release_year ?? null]);
      ids[l.slug] = { id: row.id, price: l.price_php };
      for (const u of new Set(l.use_cases || [])) await db.query('INSERT INTO laptop_use_cases (laptop_id, use_case) VALUES ($1, $2)', [row.id, u]);
    }
    console.log(`  ✓ ${laptops.length} laptops`);

    for (const p of PROMOS) {
      await db.query('INSERT INTO promo_codes (code, description, discount_percent, min_spend_php, expires_at, is_active, created_at) VALUES ($1,$2,$3,$4,$5,$6,$7)',
        [...p, ago(40)]);
    }
    console.log(`  ✓ ${PROMOS.length} promo codes`);

    const users = {};
    for (const u of USERS) {
      const [row] = await db.query('INSERT INTO users (full_name, email, password_hash, role, created_at) VALUES ($1,$2,$3,$4,$5) RETURNING id',
        [u.name, u.email, hashes[u.key], u.role, ago(u.joined)]);
      users[u.key] = row.id;
    }
    for (const [key, a] of Object.entries(ADDRESSES)) {
      await db.query(
        `INSERT INTO addresses (user_id, label, first_name, middle_initial, last_name, mobile, street, subdivision, zip, city, province, region)
         VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12)`,
        [users[key], a.label, a.first, a.middle || null, a.last, a.mobile, a.street, a.subdivision, a.zip, a.city, a.province, a.region]);
    }
    console.log(`  ✓ ${USERS.length} accounts with saved addresses`);

    for (const o of ORDERS) {
      const a = ADDRESSES[o.user], region = REGIONS.find((r) => r.name === a.region);
      const placed = ago(o.days, o.hours || 0);
      const subtotal = o.items.reduce((s, [slug, q]) => s + ids[slug].price * q, 0);
      const pct = o.promo ? PROMOS.find((p) => p[0] === o.promo)[2] : 0;
      const discount = Math.round((subtotal * pct) / 100);
      const status = o.path[o.path.length - 1][0];
      const [row] = await db.query(
        `INSERT INTO orders (user_id, subtotal_php, discount_php, delivery_fee_php, total_php, promo_code, payment_method, region, branch,
           ship_name, ship_phone, ship_address, status, created_at)
         VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14) RETURNING id`,
        [users[o.user], subtotal, discount, region.fee, subtotal - discount + region.fee, o.promo, o.pay, region.name, region.branch,
          [a.first, a.middle, a.last].filter(Boolean).join(' '), '+63' + a.mobile,
          [a.street, a.subdivision, a.city, a.province, a.zip, 'Philippines'].filter(Boolean).join(', '), status, placed]);
      for (const [slug, q] of o.items) {
        await db.query('INSERT INTO order_items (order_id, laptop_id, quantity, unit_price_php) VALUES ($1,$2,$3,$4)', [row.id, ids[slug].id, q, ids[slug].price]);
        if (status !== 'cancelled') await db.query('UPDATE laptops SET stock_qty = GREATEST(stock_qty - $1, 0) WHERE id = $2', [q, ids[slug].id]);
      }
      for (const [s, h, note] of o.path) {
        await db.query('INSERT INTO order_status_history (order_id, status, note, changed_by, changed_at) VALUES ($1,$2,$3,$4,$5)',
          [row.id, s, note || NOTES[s], s === 'pending' ? users[o.user] : users.admin, new Date(placed.getTime() + h * 3600 * 1000)]);
      }
      await db.query('UPDATE orders SET updated_at = $1 WHERE id = $2', [new Date(placed.getTime() + o.path[o.path.length - 1][1] * 3600 * 1000), row.id]);
    }
    console.log(`  ✓ ${ORDERS.length} sample orders with tracking history`);

    for (const [u, slug, rating, title, body, days] of REVIEWS) {
      await db.query('INSERT INTO reviews (laptop_id, user_id, rating, title, body, created_at) VALUES ($1,$2,$3,$4,$5,$6)',
        [ids[slug].id, users[u], rating, title, body, ago(days, 3)]);
    }
    console.log(`  ✓ ${REVIEWS.length} customer reviews`);
  });

  console.log('\nDone! Demo accounts:');
  console.log('  Admin     admin@zenith.ph / Admin12345');
  console.log('  Customer  juan@zenith.ph  / Customer123   (also maria@ and carlo@zenith.ph)\n');
  await pool.end();
}

main().catch(async (e) => {
  console.error('\nSetup failed:', e.message);
  if (/ENOTFOUND|ECONNREFUSED|timeout|password/i.test(e.message))
    console.error('Check DATABASE_URL in backend/.env (Supabase -> Connect -> Session pooler) and that the project is not paused.');
  await pool.end().catch(() => {});
  process.exit(1);
});

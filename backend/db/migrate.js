// Upgrades an existing zenith_db (adds order detail columns and the addresses table). Safe to run more than once.
const pool = require('./pool');

const ORDER_COLS = [
  ['subtotal_php', 'INT NOT NULL DEFAULT 0'], ['discount_php', 'INT NOT NULL DEFAULT 0'], ['delivery_fee_php', 'INT NOT NULL DEFAULT 0'],
  ['promo_code', 'VARCHAR(30) NULL'], ['payment_method', 'VARCHAR(40) NULL'], ['region', 'VARCHAR(60) NULL'], ['branch', 'VARCHAR(60) NULL'],
  ['ship_name', 'VARCHAR(150) NULL'], ['ship_phone', 'VARCHAR(20) NULL'], ['ship_backup_phone', 'VARCHAR(20) NULL'], ['ship_address', 'VARCHAR(500) NULL'],
];

async function main() {
  const db = process.env.DB_NAME || 'zenith_db';
  for (const [name, def] of ORDER_COLS) {
    const [r] = await pool.query(
      'SELECT 1 FROM information_schema.columns WHERE table_schema = ? AND table_name = ? AND column_name = ?', [db, 'orders', name]);
    if (!r.length) { await pool.query(`ALTER TABLE orders ADD COLUMN ${name} ${def}`); console.log('Added orders.' + name); }
  }
  const [hasRole] = await pool.query(
    'SELECT 1 FROM information_schema.columns WHERE table_schema = ? AND table_name = ? AND column_name = ?', [db, 'users', 'role']);
  if (!hasRole.length) { await pool.query("ALTER TABLE users ADD COLUMN role VARCHAR(20) NOT NULL DEFAULT 'customer'"); console.log('Added users.role'); }
  await pool.query('UPDATE orders SET subtotal_php = total_php WHERE subtotal_php = 0');
  await pool.query(`CREATE TABLE IF NOT EXISTS addresses (
    id INT AUTO_INCREMENT PRIMARY KEY,
    user_id INT NOT NULL,
    label VARCHAR(60) NOT NULL,
    first_name VARCHAR(60) NOT NULL,
    middle_initial VARCHAR(2) NULL,
    last_name VARCHAR(60) NOT NULL,
    mobile VARCHAR(10) NOT NULL,
    backup_mobile VARCHAR(10) NULL,
    street VARCHAR(150) NOT NULL,
    subdivision VARCHAR(100) NULL,
    zip VARCHAR(10) NULL,
    city VARCHAR(80) NOT NULL,
    province VARCHAR(80) NOT NULL,
    country VARCHAR(60) NOT NULL DEFAULT 'Philippines',
    region VARCHAR(60) NOT NULL,
    created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
  )`);
  console.log('Database is up to date.');
  await pool.end();
}
main().catch(async (e) => { console.error('Migration failed:', e.message || e.code || e); await pool.end(); process.exit(1); });

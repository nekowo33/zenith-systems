// Usage:  npm run make-admin -- someone@email.com            (promote an existing account)
//         npm run make-admin -- admin@zenith.ph Admin12345    (create the account if it doesn't exist yet)
const bcrypt = require('bcrypt');
const pool = require('./pool');

async function main() {
  const [email, password] = process.argv.slice(2);
  if (!email) throw new Error('Usage: npm run make-admin -- <email> [password]');
  const clean = email.trim().toLowerCase();
  const [rows] = await pool.query('SELECT id FROM users WHERE email = ?', [clean]);
  if (rows.length) {
    await pool.query("UPDATE users SET role = 'admin' WHERE id = ?", [rows[0].id]);
    console.log(`${clean} is now an admin.`);
  } else {
    if (!password || password.length < 8) throw new Error('That account does not exist yet. Add a password of at least 8 characters to create it.');
    await pool.query("INSERT INTO users (full_name, email, password_hash, role) VALUES (?, ?, ?, 'admin')", ['Zenith Admin', clean, await bcrypt.hash(password, 10)]);
    console.log(`Created admin account ${clean}.`);
  }
  await pool.end();
}
main().catch(async (e) => { console.error('Failed:', e.message); await pool.end(); process.exit(1); });

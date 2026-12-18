const pool = require('../db/pool');
const { HttpError, wrap } = require('./error');

// Use after `auth`. Checks the user's role in the database on every request, so removing admin rights takes effect immediately.
module.exports = wrap(async function requireAdmin(req, res, next) {
  const [rows] = await pool.query('SELECT role FROM users WHERE id = ?', [req.user.id]);
  if (!rows.length || rows[0].role !== 'admin') throw new HttpError(403, 'Admin access only');
  next();
});

const { query } = require('../db/pool');
const { HttpError, wrap } = require('./error');

// Use after `auth`. Checks the role in the database on every request, so removing admin rights takes effect immediately.
module.exports = wrap(async function requireAdmin(req, res, next) {
  const [user] = await query('SELECT role FROM users WHERE id = $1', [req.user.id]);
  if (!user || user.role !== 'admin') throw new HttpError(403, 'Admin access only');
  next();
});

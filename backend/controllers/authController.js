const bcrypt = require('bcrypt');
const jwt = require('jsonwebtoken');
const { query } = require('../db/pool');
const { HttpError, wrap } = require('../middleware/error');

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const sign = (u) => jwt.sign({ id: u.id }, process.env.JWT_SECRET, { expiresIn: '7d' });
const publicUser = (u) => ({ id: u.id, fullName: u.full_name, email: u.email, role: u.role || 'customer', memberSince: u.created_at });

// POST /api/auth/register  { fullName, email, password }
exports.register = wrap(async (req, res) => {
  const { fullName, email, password } = req.body || {};
  if (typeof fullName !== 'string' || !fullName.trim() || fullName.trim().length > 100)
    throw new HttpError(400, 'fullName is required (max 100 characters)');
  if (typeof email !== 'string' || !EMAIL_RE.test(email.trim()) || email.trim().length > 255)
    throw new HttpError(400, 'A valid email is required');
  if (typeof password !== 'string' || password.length < 8 || password.length > 72)
    throw new HttpError(400, 'password must be 8 to 72 characters');

  const hash = await bcrypt.hash(password, 10); // only the bcrypt hash is stored
  try {
    const [user] = await query(
      'INSERT INTO users (full_name, email, password_hash) VALUES ($1, $2, $3) RETURNING id, full_name, email, role, created_at',
      [fullName.trim(), email.trim().toLowerCase(), hash]
    );
    res.status(201).json({ token: sign(user), user: publicUser(user) });
  } catch (err) {
    if (err.code === '23505') throw new HttpError(409, 'Email already registered'); // unique_violation on users.email
    throw err;
  }
});

// POST /api/auth/login  { email, password }
exports.login = wrap(async (req, res) => {
  const { email, password } = req.body || {};
  if (typeof email !== 'string' || typeof password !== 'string' || !email.trim() || !password)
    throw new HttpError(400, 'email and password are required');
  const [user] = await query('SELECT id, full_name, email, password_hash, role, created_at FROM users WHERE email = $1', [email.trim().toLowerCase()]);
  const valid = user && (await bcrypt.compare(password, user.password_hash));
  if (!valid) throw new HttpError(401, 'Invalid email or password'); // same message either way, so emails can't be guessed
  res.json({ token: sign(user), user: publicUser(user) });
});

// GET /api/auth/me
exports.me = wrap(async (req, res) => {
  const [user] = await query('SELECT id, full_name, email, role, created_at FROM users WHERE id = $1', [req.user.id]);
  if (!user) throw new HttpError(401, 'User no longer exists');
  res.json({ user: publicUser(user) });
});

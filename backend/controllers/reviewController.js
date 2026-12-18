const { query } = require('../db/pool');
const { HttpError, wrap } = require('../middleware/error');
const { toPosInt } = require('../middleware/validate');

const laptopId = (req) => {
  const id = toPosInt(req.params.id);
  if (!id) throw new HttpError(404, 'Laptop not found');
  return id;
};

// GET /api/laptops/:id/reviews
// "verified" is worked out in SQL: did this reviewer actually receive this laptop in a delivered order?
exports.list = wrap(async (req, res) => {
  const id = laptopId(req);
  const rows = await query(
    `SELECT r.id, r.rating, r.title, r.body, r.created_at, u.full_name,
            EXISTS (SELECT 1 FROM orders o JOIN order_items oi ON oi.order_id = o.id
                    WHERE o.user_id = r.user_id AND oi.laptop_id = r.laptop_id AND o.status = 'delivered') AS verified
     FROM reviews r JOIN users u ON u.id = r.user_id
     WHERE r.laptop_id = $1 ORDER BY r.created_at DESC`, [id]);
  const [summary] = await query(
    `SELECT COALESCE(avg_rating, 0) AS average, COALESCE(review_count, 0) AS count FROM laptops l
     LEFT JOIN laptop_ratings r ON r.laptop_id = l.id WHERE l.id = $1`, [id]);
  const breakdown = await query('SELECT rating, COUNT(*) AS n FROM reviews WHERE laptop_id = $1 GROUP BY rating', [id]);
  res.json({
    summary: { ...(summary || { average: 0, count: 0 }), breakdown: Object.fromEntries([5, 4, 3, 2, 1].map((s) => [s, breakdown.find((b) => b.rating === s)?.n || 0])) },
    reviews: rows.map((r) => ({
      id: r.id, rating: r.rating, title: r.title, body: r.body, createdAt: r.created_at, verified: r.verified,
      author: r.full_name.split(' ')[0] + ' ' + (r.full_name.split(' ').slice(1).join(' ')[0] || '') + '.', // "Juan D." for privacy
    })),
  });
});

// POST /api/laptops/:id/reviews  { rating, title?, body }  - one review per customer per laptop (posting again edits it)
exports.upsert = wrap(async (req, res) => {
  const id = laptopId(req);
  const { rating, title, body } = req.body || {};
  if (!Number.isInteger(rating) || rating < 1 || rating > 5) throw new HttpError(400, 'rating must be a whole number from 1 to 5');
  if (typeof body !== 'string' || body.trim().length < 3 || body.trim().length > 1000) throw new HttpError(400, 'body must be 3 to 1000 characters');
  if (title !== undefined && title !== null && (typeof title !== 'string' || title.length > 100)) throw new HttpError(400, 'title must be at most 100 characters');
  const [lap] = await query('SELECT id FROM laptops WHERE id = $1 AND is_active', [id]);
  if (!lap) throw new HttpError(404, 'Laptop not found');
  const [row] = await query(
    `INSERT INTO reviews (laptop_id, user_id, rating, title, body) VALUES ($1, $2, $3, $4, $5)
     ON CONFLICT (laptop_id, user_id) DO UPDATE SET rating = EXCLUDED.rating, title = EXCLUDED.title, body = EXCLUDED.body, created_at = now()
     RETURNING id, (xmax = 0) AS created`,
    [id, req.user.id, rating, (title || '').trim() || null, body.trim()]
  );
  res.status(row.created ? 201 : 200).json({ id: row.id, created: row.created });
});

// DELETE /api/laptops/:id/reviews/mine
exports.removeMine = wrap(async (req, res) => {
  const gone = await query('DELETE FROM reviews WHERE laptop_id = $1 AND user_id = $2 RETURNING id', [laptopId(req), req.user.id]);
  if (!gone.length) throw new HttpError(404, 'You have not reviewed this laptop');
  res.json({ ok: true });
});

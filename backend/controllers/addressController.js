const { query } = require('../db/pool');
const { HttpError, wrap } = require('../middleware/error');
const { toPosInt, cleanAddress } = require('../middleware/validate');
const { MAX_ADDRESSES } = require('../config');

const toApi = (r) => ({
  id: r.id, label: r.label, first: r.first_name, middle: r.middle_initial, last: r.last_name,
  mobile: r.mobile, backup: r.backup_mobile, street: r.street, subdivision: r.subdivision,
  zip: r.zip, city: r.city, province: r.province, country: r.country, region: r.region,
});

// GET /api/addresses
exports.list = wrap(async (req, res) => {
  const rows = await query('SELECT * FROM addresses WHERE user_id = $1 ORDER BY id', [req.user.id]);
  res.json({ addresses: rows.map(toApi) });
});

// POST /api/addresses
exports.create = wrap(async (req, res) => {
  const a = cleanAddress(req.body);
  const [{ n }] = await query('SELECT COUNT(*) AS n FROM addresses WHERE user_id = $1', [req.user.id]);
  if (n >= MAX_ADDRESSES) throw new HttpError(400, `You can save up to ${MAX_ADDRESSES} addresses`);
  const [row] = await query(
    `INSERT INTO addresses (user_id, label, first_name, middle_initial, last_name, mobile, backup_mobile,
       street, subdivision, zip, city, province, country, region)
     VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14) RETURNING *`,
    [req.user.id, a.label, a.first, a.middle || null, a.last, a.mobile, a.backup || null,
      a.street, a.subdivision || null, a.zip || null, a.city, a.province, a.country, a.region]
  );
  res.status(201).json({ address: toApi(row) });
});

// DELETE /api/addresses/:id  (only your own)
exports.remove = wrap(async (req, res) => {
  const id = toPosInt(req.params.id);
  if (!id) throw new HttpError(404, 'Address not found');
  const gone = await query('DELETE FROM addresses WHERE id = $1 AND user_id = $2 RETURNING id', [id, req.user.id]);
  if (!gone.length) throw new HttpError(404, 'Address not found');
  res.json({ ok: true });
});

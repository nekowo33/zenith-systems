const pool = require('../db/pool');
const { HttpError, wrap } = require('../middleware/error');
const { toPosInt, cleanAddress } = require('../middleware/validate');
const { MAX_ADDRESSES } = require('../config');

const toApi = (r) => ({
  id: r.id, label: r.label, first: r.first_name, middle: r.middle_initial, last: r.last_name,
  mobile: r.mobile, backup: r.backup_mobile, street: r.street, subdivision: r.subdivision,
  zip: r.zip, city: r.city, province: r.province, country: r.country, region: r.region,
});

exports.list = wrap(async (req, res) => {
  const [rows] = await pool.query('SELECT * FROM addresses WHERE user_id = ? ORDER BY id', [req.user.id]);
  res.json({ addresses: rows.map(toApi) });
});

exports.create = wrap(async (req, res) => {
  const a = cleanAddress(req.body);
  const [[{ n }]] = await pool.query('SELECT COUNT(*) AS n FROM addresses WHERE user_id = ?', [req.user.id]);
  if (n >= MAX_ADDRESSES) throw new HttpError(400, `You can save up to ${MAX_ADDRESSES} addresses`);
  const [r] = await pool.query(
    `INSERT INTO addresses (user_id, label, first_name, middle_initial, last_name, mobile, backup_mobile,
       street, subdivision, zip, city, province, country, region) VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?)`,
    [req.user.id, a.label, a.first, a.middle || null, a.last, a.mobile, a.backup || null,
      a.street, a.subdivision || null, a.zip || null, a.city, a.province, a.country, a.region]
  );
  const [rows] = await pool.query('SELECT * FROM addresses WHERE id = ?', [r.insertId]);
  res.status(201).json({ address: toApi(rows[0]) });
});

exports.remove = wrap(async (req, res) => {
  const id = toPosInt(req.params.id);
  if (!id) throw new HttpError(404, 'Address not found');
  const [r] = await pool.query('DELETE FROM addresses WHERE id = ? AND user_id = ?', [id, req.user.id]);
  if (!r.affectedRows) throw new HttpError(404, 'Address not found');
  res.json({ ok: true });
});

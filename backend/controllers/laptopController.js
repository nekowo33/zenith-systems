const { query } = require('../db/pool');
const { LAPTOP_SELECT, toLaptop } = require('../db/mapper');
const { HttpError, wrap } = require('../middleware/error');
const { str, nonNegInt } = require('../middleware/validate');
const { CATEGORIES, USE_CASES, LOW_STOCK } = require('../config');

const SORTS = {
  price_asc: 'l.price_php ASC, l.id ASC',
  price_desc: 'l.price_php DESC, l.id ASC',
  newest: 'l.release_year DESC NULLS LAST, l.id DESC',
  rating: 'r.avg_rating DESC NULLS LAST, l.id ASC',
};
const AVAIL = { in: `l.stock_qty > ${LOW_STOCK}`, low: `l.stock_qty BETWEEN 1 AND ${LOW_STOCK}`, out: 'l.stock_qty = 0' };

// GET /api/laptops?category=&brand=&useCase=&minPrice=&maxPrice=&q=&availability=&sort=&page=&limit=
// Every filter becomes a numbered parameter ($1, $2, ...) so user input is never pasted into the SQL (no SQL injection).
exports.list = wrap(async (req, res) => {
  const q = req.query;
  const where = ['l.is_active'];
  const params = [];
  const add = (sql, value) => { params.push(value); where.push(sql.replace('?', '$' + params.length)); };

  if (q.category !== undefined) {
    const v = str(q.category, 'category');
    if (!CATEGORIES.includes(v)) throw new HttpError(400, 'Invalid category');
    add('l.category = ?', v);
  }
  if (q.brand !== undefined) add('l.brand ILIKE ?', str(q.brand, 'brand'));
  if (q.useCase !== undefined) {
    const v = str(q.useCase, 'useCase');
    if (!USE_CASES.includes(v)) throw new HttpError(400, 'Invalid useCase');
    add('EXISTS (SELECT 1 FROM laptop_use_cases u WHERE u.laptop_id = l.id AND u.use_case = ?)', v);
  }
  const min = q.minPrice !== undefined ? nonNegInt(q.minPrice, 'minPrice') : null;
  const max = q.maxPrice !== undefined ? nonNegInt(q.maxPrice, 'maxPrice') : null;
  if (min !== null && max !== null && min > max) throw new HttpError(400, 'minPrice cannot exceed maxPrice');
  if (min !== null) add('l.price_php >= ?', min);
  if (max !== null) add('l.price_php <= ?', max);
  if (q.q !== undefined) {
    const term = str(q.q, 'q');
    if (term) add(`(l.brand || ' ' || l.model || ' ' || l.cpu || ' ' || COALESCE(l.gpu, '')) ILIKE ?`, `%${term.replace(/[\\%_]/g, '\\$&')}%`);
  }
  if (q.availability !== undefined) {
    const v = str(q.availability, 'availability');
    if (!AVAIL[v]) throw new HttpError(400, 'availability must be in, low or out');
    where.push(AVAIL[v]);
  }
  let orderBy = 'l.id ASC';
  if (q.sort !== undefined) {
    const v = str(q.sort, 'sort');
    if (!SORTS[v]) throw new HttpError(400, `sort must be one of: ${Object.keys(SORTS).join(', ')}`);
    orderBy = SORTS[v];
  }
  let page = 1, limit = 12;
  if (q.page !== undefined) { page = nonNegInt(q.page, 'page'); if (page < 1) throw new HttpError(400, 'page must be at least 1'); }
  if (q.limit !== undefined) {
    limit = nonNegInt(q.limit, 'limit');
    if (limit < 1 || limit > 100) throw new HttpError(400, 'limit must be between 1 and 100');
  }

  const whereSql = where.join(' AND ');
  const [{ total }] = await query(`SELECT COUNT(*) AS total FROM laptops l WHERE ${whereSql}`, params);
  const rows = await query(
    `${LAPTOP_SELECT} WHERE ${whereSql} ORDER BY ${orderBy} LIMIT $${params.length + 1} OFFSET $${params.length + 2}`,
    [...params, limit, (page - 1) * limit]
  );
  res.json({ items: rows.map(toLaptop), total, page, limit, pages: Math.max(1, Math.ceil(total / limit)) });
});

// GET /api/laptops/:id
exports.getOne = wrap(async (req, res) => {
  if (!/^\d+$/.test(req.params.id)) throw new HttpError(404, 'Laptop not found');
  const rows = await query(`${LAPTOP_SELECT} WHERE l.id = $1 AND l.is_active`, [Number(req.params.id)]);
  if (!rows.length) throw new HttpError(404, 'Laptop not found');
  res.json(toLaptop(rows[0]));
});

// GET /api/laptops/compare?ids=1,2,3
exports.compare = wrap(async (req, res) => {
  const raw = str(req.query.ids === undefined ? '' : req.query.ids, 'ids');
  const ids = raw.split(',').map((s) => s.trim());
  if (!ids.every((s) => /^\d+$/.test(s))) throw new HttpError(400, 'ids must be comma-separated numbers');
  const unique = [...new Set(ids.map(Number))];
  if (unique.length < 2 || unique.length > 3) throw new HttpError(400, 'Provide 2 to 3 distinct ids');
  const rows = await query(`${LAPTOP_SELECT} WHERE l.id = ANY($1::int[]) AND l.is_active`, [unique]);
  if (rows.length !== unique.length) throw new HttpError(404, 'One or more laptops not found');
  const items = rows.map(toLaptop).sort((a, b) => unique.indexOf(a.id) - unique.indexOf(b.id));
  res.json({ items });
});

// GET /api/laptops/featured  (newest in-stock laptops)
exports.featured = wrap(async (req, res) => {
  const rows = await query(`${LAPTOP_SELECT} WHERE l.is_active AND l.stock_qty > 0 ORDER BY l.release_year DESC NULLS LAST, l.id ASC LIMIT 6`);
  res.json({ items: rows.map(toLaptop) });
});

// GET /api/laptops/brands  (each brand and how many laptops it has)
exports.brands = wrap(async (req, res) => {
  const rows = await query('SELECT brand, COUNT(*) AS count FROM laptops WHERE is_active GROUP BY brand ORDER BY brand');
  res.json({ brands: rows });
});
